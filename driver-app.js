// ============================================================
// 🚚 แอปคนขับ — งานส่งของวันนี้ของตัวเอง (ภูม 2026-12-14)
//
// ภูม: *"คนขับมันควรมีหน้าแยกของเขาไปเลย … ถ้าเราดึงหน้างาน /admin/drivers
//        ที่มอบหมายของคนขับแต่ละคนอะได้ไหม … ทำให้เป็นเหมือนแอพคนขับรถไปเลย
//        เหมือนพวกแอพพนักงาน flash … เสร็จกดปุ่มเหลืองๆถ่ายรูปจบงานได้เลย"*
//
// 🔴 ของเดิมคือ **ลิงก์ของเที่ยว** (`/delivery/driver?trip=123&t=…`):
//    • คนขับต้องรอหัวหน้าแชร์ลิงก์ใหม่ทุกเที่ยว
//    • ติดตั้งลงมือถือแล้ว **พรุ่งนี้เปิดมาเจอเที่ยวเมื่อวาน** (start_url ตายตัว)
//    • 1 ลิงก์ = 1 เที่ยว ⇒ วันไหนมี 6 รอบ ต้องเปิด 6 ลิงก์
//
// ✅ อันนี้คือ **ลิงก์ของคน** (`/delivery/me?t=<โทเคนส่วนตัว>`):
//    เปิดครั้งแรก → แลกเป็นคุกกี้ → เด้งไป URL สะอาด → กด "ติดตั้งลงเครื่อง" ได้เลย
//    เปิดวันไหนก็เห็นงานของวันนั้น · ทุกรอบรวมในจอเดียว
//
// 🔒 **ไม่มีปุ่มทำงานในนี้** — ปิดงาน/ถ่ายรูป/มอบหมาย ทำในระบบ Pacred เสมอ
//    (ข้อตกลงกับภูม: ระบบบอท = หน้ารวมงาน + ทางเข้า ไม่ใช่ที่ทำงาน)
//    ⇒ ที่นี่อ่านอย่างเดียว · ปุ่มเหลืองพาไป /admin/drivers/<รอบ>
// ============================================================

const fs = require("node:fs");
const path = require("node:path");
const { mountPwa, injectPwa } = require("./pwa");
const express = require("express");

const COOKIE = "drv_s";
const MAX_AGE_SEC = 60 * 24 * 60 * 60;            // 60 วัน — คนขับไม่ต้องขอลิงก์ใหม่บ่อยๆ

let cache = null;
function readPage() {
  if (cache === null) cache = fs.readFileSync(path.join(__dirname, "driver-app.html"), "utf8");
  return cache;
}

/** โทเคนจากคุกกี้ (ไม่อ่านจาก query — query ใช้ครั้งเดียวตอนแลกเป็นคุกกี้) */
function tokenFromCookie(req) {
  const raw = String(req.headers.cookie || "");
  for (const part of raw.split(";")) {
    const [k, ...v] = part.trim().split("=");
    if (k === COOKIE) return decodeURIComponent(v.join("="));
  }
  return "";
}

function setCookie(res, token) {
  res.append("set-cookie",
    `${COOKIE}=${encodeURIComponent(token)}; Max-Age=${MAX_AGE_SEC}; Path=/; HttpOnly; Secure; SameSite=Lax`);
}

/** หน้าบอกทางเมื่อไม่มีลิงก์ — ไม่ใช่หน้า 401 เปล่าๆ ที่คนขับอ่านไม่ออก */
function needLinkPage(reason) {
  const msg = reason === "expired"
    ? "ลิงก์นี้ใช้ไม่ได้แล้ว (อาจถูกออกใหม่ หรือบัญชีถูกปิด)"
    : "ยังไม่ได้เปิดจากลิงก์ส่วนตัว";
  return `<!doctype html><html lang="th"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<meta name="robots" content="noindex,nofollow"><title>งานคนขับ</title>
<style>
 body{margin:0;font-family:"Noto Sans Thai","Sarabun",system-ui,sans-serif;background:#f4f5f7;color:#1f2430;
   display:grid;place-items:center;min-height:100dvh;padding:24px}
 .c{background:#fff;border-radius:18px;padding:28px 24px;max-width:380px;text-align:center;
   box-shadow:0 8px 28px rgba(20,24,40,.1)}
 .e{font-size:44px;margin-bottom:10px}
 h1{font-size:18px;margin:0 0 8px}
 p{font-size:14px;line-height:1.75;color:#4b5563;margin:0 0 14px}
 ol{text-align:left;font-size:14px;line-height:1.9;color:#374151;margin:0;padding-left:22px}
 b{color:#B30000}
</style></head><body><div class="c">
 <div class="e">🚚</div><h1>งานคนขับ · Pacred</h1>
 <p>${msg}</p>
 <ol><li>เปิดแชทบอทไลน์ของบริษัท</li><li>พิมพ์ <b>งานของฉัน</b></li>
 <li>กดลิงก์ที่บอทส่งให้ — เป็นลิงก์ส่วนตัวของคุณคนเดียว</li></ol>
</div></body></html>`;
}

/** เปิดอยู่ในเบราว์เซอร์ในแอปไลน์ไหม (LINE · Messenger · ไอจี — พวกที่ติดตั้งแอปไม่ได้) */
function inAppBrowser(req) {
  const ua = String((req && req.headers && req.headers["user-agent"]) || "");
  return /\bLine\/|FBAN|FBAV|Instagram/i.test(ua);
}

/**
 * 🚪 หน้าต้อนรับตอนกดลิงก์ครั้งแรกจากในแอปไลน์ (ภูม 2026-12-15)
 *
 * 🔴 ปัญหาที่ภูมเจอ: ลิงก์เปิดในไลน์ได้ แต่ก๊อป URL ไปวางใน Chrome ไม่ได้
 *    ต้นเหตุ: เราแลกโทเคนเป็นคุกกี้แล้ว **เด้งไป URL สะอาดทันที**
 *    ⇒ ช่องที่อยู่ในไลน์เหลือแค่ /delivery/me (ไม่มีโทเคน)
 *    ⇒ กด "เปิดด้วยเบราว์เซอร์อื่น" หรือก๊อปไปวาง = ไม่มีกุญแจติดไป = เข้าไม่ได้
 *
 * ✅ เปิดจากในแอปไลน์ = **ไม่เด้ง** · โชว์ลิงก์เต็มให้ก๊อปก่อน แล้วค่อยเลือกว่าจะใช้ที่ไหน
 *    (เปิดจาก Chrome อยู่แล้ว = เด้งตามเดิม ไม่มีอะไรเปลี่ยน)
 */
function welcomePage(name, url, ua) {
  const safe = String(url).replace(/"/g, "&quot;");
  /* ✂️ โชว์แบบย่อ — โทเคนเต็มยาว 30+ ตัว เห็นแล้วตกใจ (ก๊อปได้ตัวเต็มเหมือนเดิม) */
  const shown = safe.replace(/\?t=.*$/, "?t=…");
  /* 📲 ปุ่มเปิดใน Chrome ตรงๆ — คนละรูปตามระบบ · เปิดไม่ได้ก็ยังมีปุ่มคัดลอกให้
     Android ใช้ intent:// · iOS ใช้ googlechrome:// (ตัดโปรโตคอลหน้าออก) */
  const isAndroid = /Android/i.test(String(ua || ""));
  const noScheme = String(url).replace(/^https?:\/\//, "");
  const chromeUrl = isAndroid
    ? "intent://" + noScheme + "#Intent;scheme=https;package=com.android.chrome;end"
    : "googlechrome://" + noScheme;
  return `<!doctype html><html lang="th"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<meta name="robots" content="noindex,nofollow"><title>ติดตั้งแอปงานคนขับ</title>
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
 h2{font-size:14px;margin:0 0 10px}
 ol{margin:0;padding-left:20px;font-size:13.5px;line-height:2;color:#374151}
 ol b{color:#B30000}
 .box{background:#f8f9fb;border:1px solid #eceef2;border-radius:11px;padding:10px 12px;margin:10px 0 0;
   font-size:11px;color:#6b7280;word-break:break-all;font-family:ui-monospace,monospace;line-height:1.6}
 button{width:100%;border:0;border-radius:12px;padding:13px;font-size:14px;font-weight:800;font-family:inherit;
   background:#FFC107;color:#3d2c00;margin-top:10px;box-shadow:0 2px 0 #d9a406}
 .note{font-size:12px;color:#9aa1ad;line-height:1.7;margin-top:14px}
</style></head><body><div class="c">
 <div class="e">🚚</div>
 <h1>งานคนขับ · Pacred</h1>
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
 <a class="go" href="${safe}&go=1">ไม่ติดตั้ง · ใช้ในไลน์เลย</a>
 <div class="note">🔒 ลิงก์นี้ของคุณคนเดียว เปิดงานของคุณได้ทันที — อย่าส่งต่อให้ใคร</div>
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
 * ขึ้นทะเบียนเส้นทางของแอปคนขับ
 * @param {object} app          express
 * @param {object} deps         { staffRegistry, warehouse }
 */
function mountDriverApp(app, deps) {
  const { staffRegistry, warehouse } = deps || {};
  if (!staffRegistry || !warehouse) throw new Error("mountDriverApp: ต้องมี staffRegistry + warehouse");

  /* 📱 ไฟล์ติดตั้งแอป — ไม่มีด่าน (เป็นชื่อ/ไอคอน ไม่มีข้อมูลงาน · มือถือขอตอนยังไม่มีคุกกี้) */
  mountPwa(app, {
    base: "/delivery/me",
    name: "งานคนขับ · Pacred",
    short: "งานคนขับ",
    desc: "งานส่งของวันนี้ของฉัน",
  });

  /* หน้าแอป */
  app.get("/delivery/me", async (req, res) => {
    const fromUrl = String(req.query.t || "").trim();
    /* 🔑 มากับลิงก์ ⇒ ตรวจก่อน แล้วแลกเป็นคุกกี้ + เด้งไป URL สะอาด
       (ไม่งั้นโทเคนไปโผล่ในประวัติเบราว์เซอร์ · ภาพหน้าจอที่ส่งต่อกัน) */
    if (fromUrl) {
      const staff = await staffRegistry.byAppToken(fromUrl);
      if (!staff) return res.status(401).type("html").send(needLinkPage("expired"));
      setCookie(res, fromUrl);
      /* 📲 เปิดในแอปไลน์ครั้งแรก = โชว์ลิงก์เต็มให้ก๊อปไปติดตั้งใน Chrome ก่อน
         (เด้งทันทีแบบเดิม = โทเคนหายจากช่องที่อยู่ ⇒ ก๊อปไป Chrome ไม่ได้ — ภูม 15/12)
         กด "เข้าใช้งานเลย" จะกลับมาพร้อม &go=1 ⇒ เด้งเข้าแอปตามปกติ */
      if (inAppBrowser(req) && String(req.query.go || "") !== "1") {
        const base = String(process.env.RENDER_EXTERNAL_URL || process.env.SELF_URL || "").replace(/[/]+$/, "");
        const full = (base || "") + "/delivery/me?t=" + encodeURIComponent(fromUrl);
        return res.type("html").send(welcomePage(
          (staff.nickname || staff.name || "") + (staff.code ? " · " + staff.code : ""),
          full, req.headers["user-agent"]));
      }
      return res.redirect(302, "/delivery/me");
    }
    const token = tokenFromCookie(req);
    if (!token) return res.status(200).type("html").send(needLinkPage("none"));
    const staff = await staffRegistry.byAppToken(token);
    if (!staff) return res.status(401).type("html").send(needLinkPage("expired"));
    res.type("html").send(injectPwa(readPage(), "/delivery/me"));
  });

  /** ด่านของทุกเส้นข้อมูล — คืนทะเบียนของคนที่เปิดอยู่ · null = ตอบ 401 ไปแล้ว */
  async function who(req, res) {
    const token = tokenFromCookie(req);
    const staff = token ? await staffRegistry.byAppToken(token) : null;
    if (!staff) { res.status(401).json({ error: "ลิงก์ใช้ไม่ได้แล้ว — ขอลิงก์ใหม่จากบอทไลน์" }); return null; }
    return staff;
  }

  /**
   * 📋 งานของฉันวันนี้
   *
   * 🔑 ยืมท่อเดิมทั้งหมด (`/api/bot?q=driver-runs` ของ Pacred) — ไม่เขียนสูตรที่สอง
   *    รอบไหนเป็นของเรา ตัดสินด้วย `driverCode` = รหัสพนักงานในทะเบียน (AD036)
   * 🔒 กรองฝั่งเรา **หลัง**ได้ข้อมูลมา ⇒ เห็นเฉพาะรอบของตัวเอง
   */
  app.get("/delivery/api/me/jobs", async (req, res) => {
    const staff = await who(req, res);
    if (!staff) return;

    const code = String(staff.code || "").trim().toUpperCase();
    if (!code) {
      return res.json({ ok: true, staff: { name: staff.nickname || staff.name, code: "" },
        day: null, runs: [], note: "บัญชีนี้ยังไม่มีรหัสพนักงาน (AD…) ในทะเบียน — แจ้งหัวหน้าให้ซิงค์ทะเบียนก่อน" });
    }

    const day = String(req.query.day || "").trim() || undefined;
    const head = await warehouse.driverRunsFromPacred(day);
    if (!head.ok) return res.json({ ok: false, error: head.error || "อ่านงานจากระบบ Pacred ไม่สำเร็จ" });

    const mine = (head.runs || []).filter((r) => String(r.driverCode || "").toUpperCase() === code);
    /* ของในแต่ละรอบต้องถามรายตัว (ท่อส่ง items เฉพาะตอน ?run=) — ถามขนานกัน ไม่เรียงทีละรอบ */
    const detail = await Promise.all(mine.map(async (r) => {
      const one = await warehouse.driverRunsFromPacred(head.day, r.id);
      return { ...r, items: (one.ok && one.items) || [], itemsOk: !!(one.ok && one.items) };
    }));

    res.json({
      ok: true,
      day: head.day,
      staff: { name: staff.nickname || staff.name, code },
      runs: detail,
    });
  });

  /**
   * 📍 คนขับยืนหน้าบ้านลูกค้าแล้วกดปักหมุด (ภูม 2026-11-25 · ยกมาใช้ในแอปนี้ 2026-12-14)
   *
   * 🔑 **ไม่เก็บหมุดไว้ที่เราเอง** — ยิงเข้าตัวเขียนเดิมของ Pacred ตัวเดียวกับปุ่มในเว็บ
   *    ⇒ หมุดมีแหล่งเดียว · ที่อยู่ลูกค้าได้พิกัดจริงไปใช้รอบหน้าด้วย
   * 🔒 ด่านทั้งหมด (อยู่ในรอบที่กำลังวิ่ง · ลูกค้ารายเดียว · ในกรอบไทย) ตรวจฝั่ง Pacred
   *    ที่นี่ไม่ตัดสินเอง จะได้ไม่มีกติกา 2 ชุดที่เถียงกัน
   */
  app.post("/delivery/api/me/pin", express.json({ limit: "64kb" }), async (req, res) => {
    const staff = await who(req, res);
    if (!staff) return;
    const b = req.body || {};
    const trackings = Array.isArray(b.trackings) ? b.trackings.filter(Boolean).map(String) : [];
    if (!trackings.length) return res.status(400).json({ error: "ไม่รู้ว่าปักหมุดให้แทรคไหน" });
    const r = await warehouse.pinInPacred({
      trackings, lat: b.lat, lng: b.lng, accuracyM: b.accuracyM,
      via: "แอปคนขับ · " + (staff.code || staff.login || ""),
    });
    if (!r.ok) return res.status(400).json({ error: r.error || "ปักหมุดไม่สำเร็จ" });
    res.json({ ok: true, lat: r.lat, lng: r.lng, rows: r.rows });
  });

  /** ลิงก์ไปทำงานจริงในระบบ Pacred (ปุ่มเหลือง) — โดเมนมาจาก env ที่เดียว */
  app.get("/delivery/api/me/base", (req, res) => {
    res.json({ base: String(process.env.PACRED_API_URL || "https://pacred.co.th").replace(/\/+$/, "") });
  });
}

module.exports = { mountDriverApp, needLinkPage, welcomePage, inAppBrowser, tokenFromCookie, COOKIE };
