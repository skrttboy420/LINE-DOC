/**
 * 🏁 garage-page.js — อู่รถ Pacred (ภูม 2026-12-28)
 *
 * ภูม: *"ในโกดังมันมีแต่ผู้ชาย ก็อยากทำอะไรไว้ดึงดูดให้ทุกคนตั้งใจทำงานกัน"*
 *      → *"แบบแต่งรถ แข่งความเร็ว เงินในเกมก็มาจากการทำงานจริง"*
 *
 * ⛔ อยู่คนละแอปคนละฐานกับระบบงานจริง (สเปก: เกมโกดัง-สเปก.md)
 *    อ่านงานจริงผ่านท่อ `?q=work-day` ซึ่งอ่านอย่างเดียว
 *
 * 🔑 รอบแรกมีหน้าเดียว — **งานของฉัน**
 *    เพราะถ้าตัวเลขไม่ตรงกับที่พนักงานรู้สึกว่าทำไป
 *    เกมจะถูกมองว่าเลขมั่วตั้งแต่สัปดาห์แรกแล้วไม่มีใครเล่น
 *    ⇒ ทำให้ถูกก่อน แล้วค่อยใส่รถ
 */

"use strict";

const fs = require("node:fs");
const path = require("node:path");
const { mountPwa, injectPwa } = require("./pwa");
const { inAppBrowser, welcomePage } = require("./app-session");
const { appById } = require("./app-access");
const { injectRail } = require("./app-rail");

const APP_ID = "garage";

let pageCache = null;
function readPage() {
  if (process.env.NODE_ENV !== "production") {
    return fs.readFileSync(path.join(__dirname, "garage.html"), "utf8");
  }
  if (!pageCache) pageCache = fs.readFileSync(path.join(__dirname, "garage.html"), "utf8");
  return pageCache;
}

function personOf(staff) {
  return (staff && staff.staff) || null;
}

/**
 * @param app     express app
 * @param session ด่านกลาง (createAppSession)
 * @param game    ผลของ createGameSync — ไม่ส่งมา = หน้ายังเปิดได้ แต่บอกว่ายังไม่พร้อม
 */
function mountGarage(app, session, game) {
  mountPwa(app, {
    base: "/garage",
    name: "อู่รถ Pacred",
    short: "GARAGE",
    themeColor: "#0d0d0f",
    bgColor: "#0d0d0f",
  });

  app.get("/garage", async (req, res) => {
    if (!session) return res.status(503).type("text/plain; charset=utf-8").send("ยังไม่ได้เปิดระบบสิทธิ์");
    const staff = await session.pageGuard(req, res, APP_ID, { cleanUrl: "/garage" });
    if (!staff) return;
    const me = personOf(staff);

    const meta = appById(APP_ID) || {};
    /* เปิดจากในแอปไลน์ = ชวนไปเปิดในเบราว์เซอร์จริงก่อน (เหมือนแอปอื่น) */
    if (inAppBrowser(req) && String(req.query.go || "") !== "1") {
      const base = String(process.env.RENDER_EXTERNAL_URL || process.env.SELF_URL || "").replace(/[/]+$/, "");
      return res.type("html").send(welcomePage({
        name: (me?.nickname || me?.name || "") + (me?.code ? " · " + me?.code : ""),
        url: base + "/garage",
        ua: req.headers["user-agent"],
        appLabel: meta.label || "อู่รถ",
        emoji: meta.emoji || "🏁",
      }));
    }
    res.type("html").send(injectPwa(injectRail(readPage(), APP_ID, "garage.html"), "/garage"));
  });

  /* ── 📋 งานของฉัน ────────────────────────────────────────────────
   * 🔒 เห็นแต่ของตัวเอง — ไม่ให้ส่องของคนอื่น
   * 🔑 bot_staff.login = admin_login_id ของเว็บ Pacred ⇒ ตรงกับรหัสคนยิงในระบบงาน
   */
  app.get("/garage/api/me", async (req, res) => {
    const staff = session ? await session.apiGuard(req, res, APP_ID) : null;
    if (!staff) return;
    if (!game) return res.json({ ok: false, off: true, why: "ยังไม่ได้ต่อฐานอู่รถ" });

    const me = personOf(staff);
    const who = String((me && me.login) || "").trim();
    if (!who) return res.json({ ok: false, off: true, why: "ไม่รู้ว่าเป็นใคร" });

    try {
      const r = await game.myWork(who, 7);
      /* ชื่อที่ขึ้นบนจอ — ใช้ชื่อเล่นถ้ามี ไม่งั้นรหัส */
      r.name = (me && (me.nickname || me.name)) || who;
      res.json(r);
    } catch (e) {
      res.json({ error: (e && e.message) || "อ่านงานไม่ได้" });
    }
  });
}

module.exports = { mountGarage, APP_ID };
