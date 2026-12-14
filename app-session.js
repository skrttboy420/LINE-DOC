// ============================================================
// 🎫 ใครเปิดหน้านี้อยู่ — ตัวกลางของทุกหน้าในบอท (ภูม 2026-12-14)
//
// ภูม: *"ส่งลิงค์ไปให้โกดังลองใช้ มันขึ้นให้ใส่คีย์อะ แก้ได้มั้ย"*
//      *"เดี๋ยวจัดการสิทธิ์เอาก็ได้ว่าให้ใครเข้าถึงหน้าวางแผนจัดส่งได้บ้าง"*
//
// 🔴 ของเดิมมีทางเข้าทางเดียว = กุญแจใบเดียว (MANAGER_KEY)
//    ⇒ ส่งให้พนักงาน = เขาเห็นทุกหน้า รวมคะแนนประเมินของเพื่อนร่วมงาน
//
// ✅ อันนี้มี 2 ทาง และ**ทั้งคู่ยังใช้ได้พร้อมกัน**:
//    ① ลิงก์ส่วนตัว (`?t=<โทเคน>`) → รู้ว่าใครเปิด → เห็นเฉพาะแอปที่ติ๊กสิทธิ์ให้
//    ② กุญแจเดิม (`?key=…` / คุกกี้ mgr_s) → เจ้าของบอท เห็นทุกแอปเหมือนเดิม
//
// 🪤 ทำไมต้องเก็บทาง ② ไว้: ถ้าถอดทิ้งแล้ววันไหนทะเบียนพนักงานล่ม (Supabase ล่ม ·
//    คีย์ service_role หมดอายุ) จะไม่มีใครเข้าได้เลยสักคน — รวมภูมเอง
// ============================================================

const COOKIE = "app_s";
const MAX_AGE_SEC = 60 * 24 * 60 * 60;            // 60 วัน

function cookieOf(req, name) {
  const raw = String((req && req.headers && req.headers.cookie) || "");
  for (const part of raw.split(";")) {
    const [k, ...v] = part.trim().split("=");
    if (k === name) return decodeURIComponent(v.join("="));
  }
  return "";
}

function setStaffCookie(res, token) {
  res.append("set-cookie",
    `${COOKIE}=${encodeURIComponent(token)}; Max-Age=${MAX_AGE_SEC}; Path=/; HttpOnly; Secure; SameSite=Lax`);
}

/** ลบคุกกี้ (โทเคนใช้ไม่ได้แล้ว — จะได้ไม่ถามฐานซ้ำทุกครั้งที่กด) */
function clearStaffCookie(res) {
  res.append("set-cookie", `${COOKIE}=; Max-Age=0; Path=/; HttpOnly; Secure; SameSite=Lax`);
}

/**
 * หน้าบอกทางเมื่อเข้าไม่ได้ — บอกว่าต้องทำอะไรต่อ ไม่ใช่ 401 เปล่าๆ
 * @param {"none"|"expired"|"denied"} reason
 * @param {string} appLabel ชื่อแอปที่พยายามเข้า
 */
function noAccessPage(reason, appLabel) {
  const head = reason === "denied"
    ? "ยังไม่มีสิทธิ์เข้า" + (appLabel ? " " + appLabel : "หน้านี้")
    : reason === "expired" ? "ลิงก์นี้ใช้ไม่ได้แล้ว" : "ต้องเปิดจากลิงก์ส่วนตัว";
  const body = reason === "denied"
    ? "บัญชีของคุณเข้าแอปนี้ไม่ได้ — แจ้งหัวหน้าให้เปิดสิทธิ์ให้ก่อนครับ"
    : "เปิดแชทบอทไลน์ของบริษัท พิมพ์ <b>งานของฉัน</b> แล้วกดลิงก์ที่บอทส่งให้";
  return `<!doctype html><html lang="th"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<meta name="robots" content="noindex,nofollow"><title>${head}</title>
<style>
 body{margin:0;font-family:"Noto Sans Thai","Sarabun",system-ui,sans-serif;background:#f4f5f7;color:#1f2430;
   display:grid;place-items:center;min-height:100dvh;padding:24px}
 .c{background:#fff;border-radius:18px;padding:28px 24px;max-width:400px;text-align:center;
   box-shadow:0 8px 28px rgba(20,24,40,.1)}
 .e{font-size:44px;margin-bottom:10px}
 h1{font-size:18px;margin:0 0 10px}
 p{font-size:14px;line-height:1.8;color:#4b5563;margin:0}
 b{color:#B30000}
</style></head><body><div class="c">
 <div class="e">${reason === "denied" ? "🔒" : "🔗"}</div><h1>${head}</h1><p>${body}</p>
</div></body></html>`;
}

/**
 * @param {object} staffRegistry  จาก createStaffRegistry
 * @param {object} keyAuth        { checkKey, cameWithKey, setSession } จาก manager-auth
 */
function createAppSession(staffRegistry, keyAuth) {
  const { canUse, appById, appsOf } = require("./app-access");

  /**
   * ใครเปิดหน้านี้
   * @returns {{kind:"owner"|"staff"|"none", staff:object|null, reason:string|null}}
   */
  async function whoOpened(req) {
    /* ① กุญแจเดิม — เจ้าของบอท (เช็คก่อน เพราะไม่ต้องถามฐาน) */
    if (keyAuth && keyAuth.checkKey && keyAuth.checkKey(req) === "ok") {
      return { kind: "owner", staff: null, reason: null };
    }
    /* ② ลิงก์ส่วนตัว */
    const token = cookieOf(req, COOKIE);
    if (!token) return { kind: "none", staff: null, reason: "none" };
    const staff = await staffRegistry.byAppToken(token);
    if (!staff) return { kind: "none", staff: null, reason: "expired" };
    return { kind: "staff", staff, reason: null };
  }

  /** คนนี้เข้าแอปนี้ได้ไหม (เจ้าของบอทได้ทุกแอป) */
  function allows(who, appId) {
    if (!who) return false;
    if (who.kind === "owner") return true;
    return who.kind === "staff" && canUse(who.staff, appId);
  }

  /** แอปที่คนนี้เห็นในแถบเมนู — เจ้าของบอทเห็นครบ */
  function railIdsFor(who) {
    const { APP_LIST } = require("./app-access");
    if (who && who.kind === "owner") return APP_LIST.filter((a) => a.rail).map((a) => a.id);
    if (who && who.kind === "staff") return appsOf(who.staff).filter((a) => a.rail).map((a) => a.id);
    return [];
  }

  /**
   * 🚪 ด่านหน้าเว็บ — จัดการตอบเองทุกกรณี
   * @returns {Promise<object|null>} who ถ้าผ่าน · null = ตอบไปแล้ว (อย่าเขียนต่อ)
   */
  async function pageGuard(req, res, appId, opts) {
    const o = opts || {};
    /* 🔑 มากับลิงก์ส่วนตัว ⇒ แลกเป็นคุกกี้ แล้วเด้งไป URL สะอาด */
    const fromUrl = String((req.query && req.query.t) || "").trim();
    if (fromUrl) {
      const staff = await staffRegistry.byAppToken(fromUrl);
      if (staff) {
        setStaffCookie(res, fromUrl);
        res.redirect(302, o.cleanUrl || req.path);
        return null;
      }
      res.status(401).type("html").send(noAccessPage("expired", (appById(appId) || {}).label));
      return null;
    }
    /* 🔑 มากับกุญแจเดิม ⇒ ให้ manager-auth จัดการ (ตั้งคุกกี้ + เด้ง) */
    if (keyAuth && keyAuth.cameWithKey && keyAuth.cameWithKey(req) && keyAuth.checkKey(req) === "ok") {
      keyAuth.setSession(res);
      res.redirect(302, o.cleanUrl || req.path);
      return null;
    }

    const who = await whoOpened(req);
    if (allows(who, appId)) return who;

    const label = (appById(appId) || {}).label || "";
    if (who.kind === "staff") {
      res.status(403).type("html").send(noAccessPage("denied", label));
      return null;
    }
    /* ยังไม่เคยเข้า — ถ้าหน้านั้นมีหน้ากรอกคีย์เดิมอยู่ ก็ให้ใช้ได้เหมือนเดิม */
    if (o.signInPage) { res.status(200).type("html").send(o.signInPage()); return null; }
    res.status(who.reason === "expired" ? 401 : 200).type("html")
      .send(noAccessPage(who.reason || "none", label));
    return null;
  }

  /** 🚪 ด่านของ API — ตอบ JSON · คืน who ถ้าผ่าน · null = ตอบไปแล้ว */
  async function apiGuard(req, res, appId) {
    const who = await whoOpened(req);
    if (allows(who, appId)) return who;
    res.status(who.kind === "staff" ? 403 : 401)
      .json({ error: who.kind === "staff" ? "ไม่มีสิทธิ์เข้าแอปนี้" : "ลิงก์ใช้ไม่ได้แล้ว — ขอลิงก์ใหม่จากบอทไลน์" });
    return null;
  }

  return { whoOpened, allows, railIdsFor, pageGuard, apiGuard,
    setStaffCookie, clearStaffCookie, COOKIE };
}

module.exports = { createAppSession, noAccessPage, cookieOf, setStaffCookie, clearStaffCookie, COOKIE };
