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
/* 🧭 หน้าต้อนรับ + ตัวจับเบราว์เซอร์ในแอปไลน์ = ของกลาง ใช้ร่วมกับหน้าโกดัง/วางแผน
   (ห้ามทำสำเนาที่สอง — 15/12 ตกเพราะแก้แค่หน้านี้ หน้าโกดังเลยยังขึ้นให้ใส่คีย์) */
const { inAppBrowser, welcomePage } = require("./app-session");
const { appById } = require("./app-access");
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
        const meta = appById("driver") || {};
        return res.type("html").send(welcomePage({
          name: (staff.nickname || staff.name || "") + (staff.code ? " · " + staff.code : ""),
          url: full,
          ua: req.headers["user-agent"],
          appLabel: meta.label || "งานคนขับ",
          emoji: meta.emoji || "🚚",
        }));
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

  /**
   * 📍 สวิตช์แชร์ตำแหน่ง — คนขับเปิดค้างไว้ หัวหน้าเห็นรถบนแผนที่ (ภูม 2026-12-15)
   *
   * ภูม: *"ขาดปุ่มให้คนขับแชร์โลเคชั่นมาให้อะ ทำเป็นปุ่มสวิตเปิดโลเคชั่นค้างไว้ได้มั้ย"*
   *
   * 🔑 เก็บเป็น **รายคน** (ของเดิมเก็บรายเที่ยวที่ dp_trip) เพราะแอปนี้เป็นลิงก์ของคน
   *    หน้าวางแผนจัดส่งอ่านรวม 2 แหล่ง ⇒ ปุ่ม "ติดตามรถ" เห็นทั้งคู่โดยไม่ต้องแก้หน้านั้น
   * 🔒 ไม่เก็บประวัติเส้นทาง — จุดล่าสุดจุดเดียว · หน้าวางแผนมีด่านเวลา 2 ชม.
   *    ⇒ ปิดสวิตช์/เลิกงาน หมุดหายเอง ไม่ต้องมีใครมากดล้าง
   */
  app.post("/delivery/api/me/ping", express.json({ limit: "8kb" }), async (req, res) => {
    const staff = await who(req, res);
    if (!staff) return;
    const b = req.body || {};
    /* ไม่มีพิกัดมา = แค่บอกว่า "กดเปิดสวิตช์แล้ว กำลังหาสัญญาณ" (ยังไม่ขึ้นแผนที่) */
    const r = await staffRegistry.savePosition(staff.line_user_id, b.lat, b.lng);
    if (!r.ok) return res.status(400).json({ error: r.message || "ส่งตำแหน่งไม่ได้", needSql: !!r.needSql });
    res.json({ ok: true });
  });

  /** ลิงก์ไปทำงานจริงในระบบ Pacred (ปุ่มเหลือง) — โดเมนมาจาก env ที่เดียว */
  app.get("/delivery/api/me/base", (req, res) => {
    res.json({ base: String(process.env.PACRED_API_URL || "https://pacred.co.th").replace(/\/+$/, "") });
  });
}

module.exports = { mountDriverApp, needLinkPage, welcomePage, inAppBrowser, tokenFromCookie, COOKIE };
