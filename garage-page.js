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
const express = require("express");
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

/** ชนิดรูปที่ยอมให้เปิด */
const ART_KINDS = ["truck", "bg", "parts", "ui", "fx", "snd", "char"];

/**
 * 🔒 ด่านชื่อไฟล์รูป — คืน path ที่ปลอดภัย หรือ null ถ้าไม่ผ่าน
 *
 * 🪤 ห้ามเอา req.params ไปต่อ path ตรงๆ — คนใส่ ../ แล้วดูดไฟล์อื่นในเครื่องได้
 *    (.env · package.json · โค้ดทั้งโปรเจกต์)
 *    ⇒ รับเฉพาะตัวอักษร ตัวเลข ขีด และนามสกุลที่รู้จัก ไม่มีอย่างอื่นเลย
 */
function artPathOf(kind, file) {
  const k = String(kind || "");
  const f = String(file || "");
  if (!ART_KINDS.includes(k)) return null;
  if (!/^[a-zA-Z0-9-]+\.(png|jpg|webp|wav|mp3)$/.test(f)) return null;
  return k + "/" + f;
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
  /** ผ่านด่าน + คืนรหัสล็อกอิน · ตอบ res เองแล้วคืน "" ถ้าไม่ผ่าน */
  async function whoOf(req, res) {
    const staff = session ? await session.apiGuard(req, res, APP_ID) : null;
    if (!staff) return "";
    if (!game) { res.json({ ok: false, off: true, why: "ยังไม่ได้ต่อฐานโกดัง" }); return ""; }
    const me = personOf(staff);
    const who = String((me && me.login) || "").trim();
    if (!who) { res.json({ ok: false, off: true, why: "ไม่รู้ว่าเป็นใคร" }); return ""; }
    return who;
  }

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
    if (!game) return res.json({ ok: false, off: true, why: "ยังไม่ได้ต่อฐานโกดัง" });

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
  /* ── 🚚 รถของฉัน ───────────────────────────────────────────────── */
  app.get("/garage/api/depot", async (req, res) => {
    const staff = session ? await session.apiGuard(req, res, APP_ID) : null;
    if (!staff) return;
    if (!game) return res.json({ ok: false, off: true, why: "ยังไม่ได้ต่อฐานโกดัง" });

    const me = personOf(staff);
    const who = String((me && me.login) || "").trim();
    if (!who) return res.json({ ok: false, off: true, why: "ไม่รู้ว่าเป็นใคร" });

    try {
      const r = await game.myDepot(who);
      r.name = (me && (me.nickname || me.name)) || who;
      res.json(r);
    } catch (e) {
      res.json({ error: (e && e.message) || "อ่านข้อมูลโกดังไม่ได้" });
    }
  });

  /* ── 🔧 ร้าน — ของที่ซื้อได้ ──────────────────────────────────── */
  app.get("/garage/api/shop", async (req, res) => {
    const who = await whoOf(req, res);
    if (!who) return;
    try {
      res.json(await game.shelf(who));
    } catch (e) {
      res.json({ error: (e && e.message) || "เปิดร้านไม่ได้" });
    }
  });

  /* ── 💰 ซื้อ / เปลี่ยนรถ / ซ่อม ──────────────────────────────────
   * 🔒 เป็นทางเดียวที่เขียนเหรียญได้ — ด่านสิทธิ์เดียวกับหน้าอื่น
   *    และซื้อให้ตัวเองเท่านั้น ไม่มีช่องบอกว่าซื้อให้ใคร
   */
  app.post("/garage/api/buy", express.json({ limit: "2kb" }), async (req, res) => {
    const who = await whoOf(req, res);
    if (!who) return;
    const what = String((req.body && req.body.what) || "");
    const key = (req.body && req.body.key) !== undefined ? req.body.key : null;
    try {
      res.json(await game.buy(who, what, key));
    } catch (e) {
      res.json({ error: (e && e.message) || "ซื้อไม่สำเร็จ" });
    }
  });

  /* ── 🏁 วิ่ง ──────────────────────────────────────────────────
   * 🔒 เส้นเดียวที่เขียนสถิติได้ — วิ่งให้ตัวเองเท่านั้น
   *    ผลที่ส่งมาปลอมได้ แต่ตัวคิดบีบค่าไว้แล้ว (game-dock)
   */
  app.post("/garage/api/run", express.json({ limit: "2kb" }), async (req, res) => {
    const who = await whoOf(req, res);
    if (!who) return;
    /* 🔴 ผลที่หน้าจอส่งมาปลอมได้ — ตัวคิดบีบทุกค่าเข้ากรอบก่อนจ่ายเหรียญ (game-dock) */
    const b = req.body || {};
    try {
      res.json(await game.run(who, { hit: b.hit, miss: b.miss, ms: b.ms }));
    } catch (e) {
      res.json({ error: (e && e.message) || "ลงผลไม่สำเร็จ" });
    }
  });

  /**
   * 📦 ขอตู้ของรอบนี้
   * 🪤 ของในตู้มาจากฝั่งฐาน ไม่ใช่หน้าจอสุ่มเอง —
   *    ทุกคนในวันเดียวกัน รอบเดียวกัน ต้องเจอตู้เหมือนกัน
   */
  app.get("/garage/api/dock", async (req, res) => {
    const who = await whoOf(req, res);
    if (!who) return;
    try {
      res.json(await game.dockNow(who));
    } catch (e) {
      res.json({ error: (e && e.message) || "เปิดตู้ไม่ได้" });
    }
  });

  /* ── 🏆 กระดานอันดับ ───────────────────────────────────────── */
  app.get("/garage/api/board", async (req, res) => {
    const who = await whoOf(req, res);
    if (!who) return;
    try {
      res.json(await game.board(who));
    } catch (e) {
      res.json({ error: (e && e.message) || "เปิดกระดานไม่ได้" });
    }
  });

  /* ── 🏆 รอบแข่งสัปดาห์นี้ ──────────────────────────────────── */
  app.get("/garage/api/season", async (req, res) => {
    const who = await whoOf(req, res);
    if (!who) return;
    try {
      res.json(await game.seasonBoard(who));
    } catch (e) {
      res.json({ error: (e && e.message) || "เปิดกระดานรอบไม่ได้" });
    }
  });

  /* ── 🏭 ลานอู่ — ทั้งทีมอยู่ตรงไหนวันนี้ ────────────────────── */
  app.get("/garage/api/yard", async (req, res) => {
    const who = await whoOf(req, res);
    if (!who) return;
    try {
      /* วันไหนก็ดูได้ แต่ตั้งต้นเป็นวันนี้ (เวลาไทย) */
      const d = String(req.query.day || "").trim();
      res.json(await game.yardToday(/^\d{4}-\d{2}-\d{2}$/.test(d) ? d : null));
    } catch (e) {
      res.json({ error: (e && e.message) || "เปิดลานอู่ไม่ได้" });
    }
  });

  /* ── 📋 จุดส่งในรอบนั้น (กดช่องรถแล้วกาง) ──────────────────── */
  /**
   * 🅿️ ลากคนไปวางคู่กับรถ / เอาออกจากช่อง
   * ภูม 2026-12-30 — ของในอู่ล้วน ไม่ส่งอะไรกลับไปที่รอบส่งของจริง
   */
  app.post("/garage/api/bay", async (req, res) => {
    const who = await whoOf(req, res);
    if (!who) return;
    try {
      const b = req.body || {};
      const d = /^\d{4}-\d{2}-\d{2}$/.test(String(b.day || "")) ? String(b.day) : null;
      if (b.clear) return res.json(await game.clearBay(d, b.login));
      res.json(await game.setBay(d, b.bay, b.login, who.login));
    } catch (e) {
      res.json({ error: (e && e.message) || "ลากไม่สำเร็จ" });
    }
  });

  app.get("/garage/api/run-stops", async (req, res) => {
    const who = await whoOf(req, res);
    if (!who) return;
    try {
      res.json(await game.runStops(req.query.run));
    } catch (e) {
      res.json({ error: (e && e.message) || "เปิดรายการจุดส่งไม่ได้" });
    }
  });

  /* ── 🎨 สีรถ ───────────────────────────────────────────────── */
  app.get("/garage/api/paints", async (req, res) => {
    const who = await whoOf(req, res);
    if (!who) return;
    try {
      res.json(await game.paints(who));
    } catch (e) {
      res.json({ error: (e && e.message) || "เปิดสีไม่ได้" });
    }
  });

  /* ── 🏅 ป้ายสะสม ───────────────────────────────────────────── */
  app.get("/garage/api/badges", async (req, res) => {
    const who = await whoOf(req, res);
    if (!who) return;
    try {
      res.json(await game.badges(who));
    } catch (e) {
      res.json({ error: (e && e.message) || "เปิดป้ายไม่ได้" });
    }
  });

  /* ── 🤝 แข่งทีม ────────────────────────────────────────────── */
  app.get("/garage/api/team", async (req, res) => {
    const who = await whoOf(req, res);
    if (!who) return;
    try {
      res.json(await game.teamMatch(req.query && req.query.days));
    } catch (e) {
      res.json({ error: (e && e.message) || "เปิดผลแข่งไม่ได้" });
    }
  });

  /* ── 🏅 ภารกิจ ─────────────────────────────────────────────── */
  app.get("/garage/api/quests", async (req, res) => {
    const who = await whoOf(req, res);
    if (!who) return;
    try {
      res.json(await game.quests(who));
    } catch (e) {
      res.json({ error: (e && e.message) || "เปิดภารกิจไม่ได้" });
    }
  });

  app.post("/garage/api/claim", express.json({ limit: "2kb" }), async (req, res) => {
    const who = await whoOf(req, res);
    if (!who) return;
    try {
      res.json(await game.claim(who, (req.body && req.body.key) || ""));
    } catch (e) {
      res.json({ error: (e && e.message) || "รับรางวัลไม่สำเร็จ" });
    }
  });

  /* ── 🖼 รูปของอู่ — เสิร์ฟจากโฟลเดอร์ game-art ────────────────────
   * 🔒 ด่านชื่อไฟล์: รับเฉพาะตัวอักษร ตัวเลข ขีด และจุดเดียวท้ายชื่อ
   *    กันคนใส่ ../ แล้วดูดไฟล์อื่นในเครื่อง
   */
  app.get("/garage/art/:kind/:file", (req, res) => {
    const rel = artPathOf(req.params.kind, req.params.file);
    if (!rel) return res.status(404).end();
    const p = path.join(__dirname, "game-art", rel);
    if (!fs.existsSync(p)) return res.status(404).end();
    /* 🪤 ภูม 2026-12-30: *"ทำไมแมพยังเป็นแมพเก่าให้อยู่เลยอะ"*
       เดิมสั่งให้เครื่องจำรูปไว้ 7 วัน ⇒ เปลี่ยนผังแล้วก็ยังเห็นของเก่าจนครบอาทิตย์
       ตอนนี้ให้ถามก่อนใช้ทุกครั้ง — ไฟล์เดิมตอบ 304 (ไม่โหลดซ้ำ) ไฟล์ใหม่ได้ของใหม่ทันที */
    res.set("Cache-Control", "no-cache");
    res.sendFile(p);
  });
}

module.exports = { mountGarage, artPathOf, ART_KINDS, APP_ID };
