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

/** เปิดอยู่ในเบราว์เซอร์ในแอปไลน์ไหม (LINE · Messenger · ไอจี — พวกที่ติดตั้งแอปไม่ได้) */
function inAppBrowser(req) {
  const ua = String((req && req.headers && req.headers["user-agent"]) || "");
  return /\bLine\/|FBAN|FBAV|Instagram/i.test(ua);
}

/**
 * 🚪 หน้าต้อนรับตอนกดลิงก์ส่วนตัวครั้งแรกจากในแอปไลน์ (ภูม 2026-12-15)
 *
 * 🔴 ปัญหาที่ภูมเจอ (เจอ 2 รอบ — คนขับก่อน แล้วโกดังตามมา):
 *    ลิงก์เปิดในไลน์ได้ แต่ก๊อป URL ไปวางใน Chrome ไม่ได้ ขึ้น "ต้องใส่คีย์"
 *    ต้นเหตุ: เราแลกโทเคนเป็นคุกกี้แล้ว **เด้งไป URL สะอาดทันที**
 *    ⇒ ช่องที่อยู่ในไลน์เหลือแค่ /delivery (ไม่มีโทเคน)
 *    ⇒ คุกกี้อยู่ในเบราว์เซอร์ของไลน์ · Chrome เป็นคนละเบราว์เซอร์ ⇒ ไม่มีทั้งคุกกี้และกุญแจ
 *
 * ✅ เปิดจากในแอปไลน์ = **ไม่เด้ง** · โชว์ลิงก์เต็มให้ก๊อปก่อน แล้วค่อยเลือกว่าจะใช้ที่ไหน
 *    (เปิดจาก Chrome อยู่แล้ว = เด้งตามเดิม ไม่มีอะไรเปลี่ยน)
 *
 * 🪤 ตัวเดียวใช้ทุกแอป — ห้ามก๊อปไปทำสำเนาที่สอง ไม่งั้นแก้ที่เดียวแล้วอีกหน้าตกอีก
 *
 * @param {{name:string, url:string, ua:string, appLabel:string, emoji?:string}} o
 */
function welcomePage(o) {
  const url = String((o && o.url) || "");
  const safe = url.replace(/"/g, "&quot;");
  /* ✂️ โชว์แบบย่อ — โทเคนเต็มยาว 30+ ตัว เห็นแล้วตกใจ (ก๊อปได้ตัวเต็มเหมือนเดิม) */
  const shown = safe.replace(/\?t=.*$/, "?t=…");
  const label = String((o && o.appLabel) || "Pacred");
  const emoji = String((o && o.emoji) || "📦");
  const name = String((o && o.name) || "");
  /* 📲 ปุ่มเปิดใน Chrome ตรงๆ — คนละรูปตามระบบ · เปิดไม่ได้ก็ยังมีปุ่มคัดลอกให้
     Android ใช้ intent:// · iOS ใช้ googlechrome:// (ตัดโปรโตคอลหน้าออก) */
  const isAndroid = /Android/i.test(String((o && o.ua) || ""));
  const noScheme = url.replace(/^https?:\/\//, "");
  const chromeUrl = isAndroid
    ? "intent://" + noScheme + "#Intent;scheme=https;package=com.android.chrome;end"
    : "googlechrome://" + noScheme;
  /* 🪤 ลิงก์ "ใช้ในไลน์เลย" ต้องต่อพารามิเตอร์ให้ถูก — ลิงก์มี ?t= อยู่แล้วจึงใช้ & */
  const goUrl = safe + (safe.includes("?") ? "&" : "?") + "go=1";
  return `<!doctype html><html lang="th"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<meta name="robots" content="noindex,nofollow"><title>ติดตั้งแอป${label}</title>
<style>
 *{box-sizing:border-box}
 body{margin:0;font-family:"Noto Sans Thai","Sarabun",system-ui,sans-serif;background:#f4f5f7;color:#1f2430;
   padding:22px 16px calc(28px + env(safe-area-inset-bottom))}
 .c{background:#fff;border-radius:18px;padding:22px 18px;max-width:440px;margin:0 auto;
   box-shadow:0 8px 28px rgba(20,24,40,.1)}
 .e{font-size:40px;text-align:center}
 h1{font-size:18px;margin:6px 0 4px;text-align:center}
 .who{text-align:center;font-size:13px;color:#6b7280;margin-bottom:16px}
 .go{display:block;background:#eef0f4;color:#3d4450;text-align:center;
   text-decoration:none;font-weight:800;font-size:14px;padding:13px;border-radius:12px}
 .hr{height:1px;background:#eceef2;margin:18px 0}
 .h2c{text-align:center;font-size:15px;margin:0 0 12px}
 .chrome{display:block;background:linear-gradient(135deg,#1a73e8,#4285f4);color:#fff;text-align:center;
   text-decoration:none;font-weight:800;font-size:15px;padding:14px;border-radius:13px}
 .or{text-align:center;font-size:12px;color:#9aa1ad;margin:14px 0 10px}
 ol{margin:0;padding-left:20px;font-size:13.5px;line-height:2;color:#374151}
 ol b{color:#B30000}
 .box{background:#f8f9fb;border:1px solid #eceef2;border-radius:11px;padding:10px 12px;margin:10px 0 0;
   font-size:11px;color:#6b7280;word-break:break-all;font-family:ui-monospace,monospace;line-height:1.6}
 button{width:100%;border:0;border-radius:12px;padding:13px;font-size:14px;font-weight:800;font-family:inherit;
   background:#FFC107;color:#3d2c00;margin-top:10px;box-shadow:0 2px 0 #d9a406}
 .note{font-size:12px;color:#9aa1ad;line-height:1.7;margin-top:14px}
</style></head><body><div class="c">
 <div class="e">${emoji}</div>
 <h1>${label} · Pacred</h1>
 <div class="who">${name}</div>
 <h2 class="h2c">📲 เก็บไว้เป็นแอปในเครื่อง</h2>
 <a class="chrome" href="${chromeUrl}">เปิดใน Chrome</a>
 <div class="or">ปุ่มข้างบนไม่ทำงาน? ทำตามนี้แทน</div>
 <ol>
   <li>กดปุ่ม <b>คัดลอกลิงก์</b> ข้างล่าง</li>
   <li>เปิดแอป <b>Chrome</b> แล้ววางในช่องที่อยู่เว็บ</li>
   <li>กดปุ่ม <b>⋮</b> มุมขวาบน → <b>ติดตั้งแอป</b> (หรือ "เพิ่มลงในหน้าจอหลัก")</li>
 </ol>
 <div class="box" id="u" data-full="${safe}">${shown}</div>
 <button type="button" id="cp">📋 คัดลอกลิงก์</button>
 <div class="hr"></div>
 <a class="go" href="${goUrl}">ไม่ติดตั้ง · ใช้ในไลน์เลย</a>
 <div class="note">🔒 ลิงก์นี้ของคุณคนเดียว เปิดได้ทันทีไม่ต้องใส่คีย์ — อย่าส่งต่อให้ใคร</div>
</div>
<script>
document.getElementById("cp").addEventListener("click", function () {
  var el = document.getElementById("u");
  var btn = this, url = (el.getAttribute("data-full") || el.textContent).trim();
  function done() { btn.textContent = "✓ คัดลอกแล้ว — ไปวางใน Chrome ได้เลย";
    setTimeout(function () { btn.textContent = "📋 คัดลอกลิงก์"; }, 2600); }
  if (navigator.clipboard && navigator.clipboard.writeText) {
    navigator.clipboard.writeText(url).then(done, fallback);
  } else { fallback(); }
  /* 🪤 เบราว์เซอร์ในแอปไลน์บางรุ่นไม่ให้ใช้ clipboard API ⇒ ถอยไปเลือกข้อความให้แทน */
  function fallback() {
    var r = document.createRange(); r.selectNodeContents(document.getElementById("u"));
    var sel = window.getSelection(); sel.removeAllRanges(); sel.addRange(r);
    try { document.execCommand("copy"); done(); }
    catch (e) { btn.textContent = "กดค้างที่ลิงก์ด้านบนแล้วเลือกคัดลอก"; }
  }
});
<\/script></body></html>`;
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
    /* ① กุญแจเดิม — เจ้าของบอท
       🪤 ภูม 2026-12-18 *"ทำไมมันยังไม่รู้ชื่ออีกอะ"* + *"ปุ่มแจ้งเตือนกดเปิดไม่ได้"*
          เดิมกุญแจชนะคุกกี้ลิงก์ส่วนตัวเสมอ ⇒ คนที่มีทั้งสองอย่างกลายเป็น "ไม่รู้ว่าใคร"
          A.X.I.S. เลยทักชื่อไม่ได้ และตั้งค่าส่วนตัวก็บันทึกไม่ลง (ไม่รู้จะบันทึกให้ใคร)
       🔒 สิทธิ์ยังเป็นเจ้าของบอทเหมือนเดิม แค่พก "ว่าเป็นใคร" มาด้วยถ้าพิสูจน์ตัวไว้แล้ว
          ชื่อมาจากคุกกี้ลิงก์ส่วนตัวเท่านั้น — ไม่เดาจากกุญแจ เพราะกุญแจใช้ร่วมกันหลายคนได้ */
    if (keyAuth && keyAuth.checkKey && keyAuth.checkKey(req) === "ok") {
      const ownerToken = cookieOf(req, COOKIE);
      const ownerStaff = ownerToken ? await staffRegistry.byAppToken(ownerToken) : null;
      return { kind: "owner", staff: ownerStaff || null, reason: null };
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
        /* 📲 เปิดในแอปไลน์ครั้งแรก = โชว์ลิงก์เต็มให้ก๊อปไปติดตั้งใน Chrome ก่อน (ภูม 15/12)
           🔴 เด้งทันทีแบบเดิม = โทเคนหายจากช่องที่อยู่ ⇒ ก๊อปไป Chrome แล้วเจอหน้าใส่คีย์
              (ภูมเจอ 2 รอบ: คนขับ 15/12 เช้า · โกดัง 15/12 สาย)
           กด "ใช้ในไลน์เลย" จะกลับมาพร้อม &go=1 ⇒ เด้งเข้าแอปตามปกติ */
        /* 🔒 ไม่มีสิทธิ์แอปนี้ = บอกตรงๆ ตรงนี้เลย — ห้ามโชว์หน้าต้อนรับให้ติดตั้ง
           (เจอตอนเทส 15/12: คนที่ไม่ได้ติ๊ก "ศูนย์จัดการ" กดลิงก์แล้วเห็นหน้าชวนติดตั้ง
            ทั้งที่กดเข้าไปก็โดนปฏิเสธ — หลอกตา + เสียเวลาเปล่า) */
        if (!canUse(staff, appId)) {
          res.status(403).type("html").send(noAccessPage("denied", (appById(appId) || {}).label));
          return null;
        }
        if (inAppBrowser(req) && String((req.query && req.query.go) || "") !== "1") {
          const meta = appById(appId) || {};
          const base = String(process.env.RENDER_EXTERNAL_URL || process.env.SELF_URL || "").replace(/[/]+$/, "");
          const full = base + (o.cleanUrl || req.path) + "?t=" + encodeURIComponent(fromUrl);
          res.type("html").send(welcomePage({
            name: (staff.nickname || staff.name || "") + (staff.code ? " · " + staff.code : ""),
            url: full,
            ua: req.headers["user-agent"],
            appLabel: meta.label || "",
            emoji: meta.emoji || "📦",
          }));
          return null;
        }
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

module.exports = { createAppSession, noAccessPage, inAppBrowser, welcomePage,
  cookieOf, setStaffCookie, clearStaffCookie, COOKIE };
