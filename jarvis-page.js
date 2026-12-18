/**
 * jarvis-page.js — หน้า /jarvis + ท่อถาม (ภูม 2026-12-15)
 *
 * ภูม: *"อยากทำ javis ไว้ใช้เองได้มั้ย อยากเอาไว้ใช้แบบพูดถามมันได้เลย"*
 *
 * 🔒 ด่านสิทธิ์ใช้ของกลางตัวเดียวกับแอปอื่น (`app-session.js`) ⇒ คนที่ไม่ได้ติ๊กสิทธิ์
 *    "JARVIS" ในหน้าจัดการพนักงาน เปิดไม่ได้ และถามไม่ได้
 * 🔒 ท่อถามจำกัดจำนวนครั้ง — กันคนเดียวยิงรัวจนโควตา AI หมด
 * 🔒 อ่านอย่างเดียว — ไม่มีทางเขียนอะไรกลับเข้าระบบ Pacred
 */

const fs = require("node:fs");
const path = require("node:path");
const express = require("express");
const axios = require("axios");
const { mountPwa, injectPwa } = require("./pwa");
const { inAppBrowser, welcomePage } = require("./app-session");
const { appById } = require("./app-access");
/* 🧭 แถบเมนูซ้ายของกลาง — ภูม 2026-12-15: *"เพิ่มเมนู javis มาใน sidebar …
   จะได้ติดตั้งแค่แอปเดียวก็พอ"* ⇒ หน้านี้อยู่ในแอปเดียวกับวางแผนจัดส่ง/โกดัง/ศูนย์จัดการ */
const { injectRail } = require("./app-rail");

const APP_ID = "jarvis";

/* ── 🔊 เสียงไทยของ Microsoft Edge (ภูมหามาให้ 2026-12-15: *"ใช้ไฟล์ที่ภูมิส่งไปให้แทนได้หรือป่าว"*)
 *    ก่อนหน้านี้ใช้เสียงจาก Google Translate ⇒ ภูมบอก *"มันดูเป็นโรบอทเลยอะ"*
 *    Edge มีเสียงไทย 2 ตัว — Niwat (ชาย) · Premwadee (หญิง) · ฟังเป็นคนพูดจริง
 *    ฟรี ไม่ต้องใช้กุญแจ · ตั้งทับได้ด้วย env JARVIS_VOICE (เผื่ออยากสลับเป็นเสียงหญิง)
 */
const VOICE_NAME = process.env.JARVIS_VOICE || "th-TH-NiwatNeural";
const VOICE_PITCH = process.env.JARVIS_VOICE_PITCH || "-10Hz";   /* ทุ้มลงนิด แต่ยังฟังเป็นคน */
const VOICE_RATE = process.env.JARVIS_VOICE_RATE || "-5%";       /* ช้าลงนิด ฟังชัดขึ้น */

/* 🗄 เก็บเสียงที่เคยทำไว้ — ประโยคเดิมไม่ต้องขอใหม่
      (Microsoft กันคนขอถี่ ⇒ ตอบ 429 · เจอจริงตอนยิงทดสอบรัว 15/12) */
const voiceCache = new Map();
const VOICE_CACHE_MAX = 120;

/** แปลงข้อความไทยเป็นเสียงพูด (MP3) — มีที่เก็บ + ลองใหม่ตอนโดนกัน */
async function sayThai(text) {
  const key = VOICE_NAME + "|" + VOICE_PITCH + "|" + VOICE_RATE + "|" + text;
  const hit = voiceCache.get(key);
  if (hit) return hit;

  /* โหลดตอนใช้จริง — เครื่องที่ยังไม่ได้ติดตั้งจะได้ไม่ล้มทั้งแอปตอนเปิดเซิร์ฟเวอร์ */
  const { EdgeTTS } = require("@andresaya/edge-tts");

  let last = null;
  for (let round = 0; round < 3; round++) {
    try {
      const tts = new EdgeTTS();
      await tts.synthesize(text, VOICE_NAME, { rate: VOICE_RATE, pitch: VOICE_PITCH, volume: "0%" });
      const buf = Buffer.from(tts.toBase64(), "base64");
      if (!buf.length) throw new Error("ไม่ได้เสียงกลับมา");
      voiceCache.set(key, buf);
      /* เก็บไม่เกินเพดาน — ตัวเก่าสุดออกก่อน */
      if (voiceCache.size > VOICE_CACHE_MAX) voiceCache.delete(voiceCache.keys().next().value);
      return buf;
    } catch (e) {
      last = e;
      const busy = /429|too many|rate/i.test(String((e && e.message) || ""));
      if (!busy || round === 2) break;
      await new Promise((r) => setTimeout(r, 700 * (round + 1)));   /* รอแล้วลองใหม่ */
    }
  }
  throw last || new Error("ขอเสียงไม่สำเร็จ");
}

let cache = null;
function readPage() {
  if (process.env.NODE_ENV !== "production") {
    return fs.readFileSync(path.join(__dirname, "jarvis.html"), "utf8");
  }
  if (cache === null) cache = fs.readFileSync(path.join(__dirname, "jarvis.html"), "utf8");
  return cache;
}

/* 🚦 กันยิงรัว — คนละ 20 คำถาม/5 นาที (AI มีโควตา · คนใช้จริงถามไม่ถึง) */
const LIMIT = 20;
const WINDOW_MS = 5 * 60 * 1000;
const hits = new Map();
function tooFast(who) {
  const now = Date.now();
  const arr = (hits.get(who) || []).filter((t) => now - t < WINDOW_MS);
  arr.push(now);
  hits.set(who, arr);
  if (hits.size > 400) for (const [k, v] of hits) if (!v.length || now - v[v.length - 1] > WINDOW_MS) hits.delete(k);
  return arr.length > LIMIT;
}

/**
 * @param app         express app
 * @param jarvis      ผลของ createJarvis(pacredGet)
 * @param session     ด่านกลาง (createAppSession)
 */
function mountJarvis(app, jarvis, session) {
  /* ติดตั้งลงมือถือได้เหมือนแอปคนขับ */
  mountPwa(app, {
    base: "/jarvis",
    name: "JARVIS · Pacred",
    short: "JARVIS",
    themeColor: "#060504",
    bgColor: "#060504",
    startUrl: "/jarvis",
  });

  /* ── หน้าเว็บ ── */
  app.get("/jarvis", async (req, res) => {
    if (!session) return res.status(503).type("text/plain; charset=utf-8").send("ยังไม่ได้เปิดระบบสิทธิ์");

    /* กดลิงก์ในแอปไลน์ = โชว์หน้าชวนก๊อปไปเปิดใน Chrome (ของกลาง ใช้ร่วมกับแอปอื่น) */
    const staff = await session.pageGuard(req, res, APP_ID, { cleanUrl: "/jarvis" });
    if (!staff) return;

    const meta = appById(APP_ID) || {};
    if (inAppBrowser(req) && String(req.query.go || "") !== "1") {
      const base = String(process.env.RENDER_EXTERNAL_URL || process.env.SELF_URL || "").replace(/[/]+$/, "");
      return res.type("html").send(welcomePage({
        name: (staff.nickname || staff.name || "") + (staff.code ? " · " + staff.code : ""),
        url: base + "/jarvis",
        ua: req.headers["user-agent"],
        appLabel: meta.label || "JARVIS",
        emoji: meta.emoji || "🪐",
      }));
    }
    res.type("html").send(injectPwa(injectRail(readPage(), APP_ID, "jarvis.html"), "/jarvis"));
  });

  /* ── ชื่อคนใช้ (โชว์บนหัว) ── */
  app.get("/jarvis/api/me", async (req, res) => {
    const staff = session ? await session.apiGuard(req, res, APP_ID) : null;
    if (!staff) return;
    res.json({ name: (staff.nickname || staff.name || "PACRED") + (staff.code ? " · " + staff.code : "") });
  });

  /* ── 🔊 เสียงไทยจากเซิร์ฟเวอร์ ──────────────────────────────────────
   * ภูม 2026-12-15: *"เสียงมันดูแหลมไปอะ แถมพูดไทยไม่ค่อยชัดด้วย"*
   * เครื่องที่ไม่มีเสียงไทยติดตั้ง (Windows ส่วนใหญ่) เบราว์เซอร์จะเอาเสียงอังกฤษ
   * มาอ่านไทย ⇒ ฟังไม่รู้เรื่อง · ท่อนี้ดึงเสียงไทยจริงมาให้แทน
   * 🔒 ส่งออกแค่ข้อความที่ผู้ช่วยเพิ่งตอบ (ผ่านด่านสิทธิ์แล้ว) · ไม่เก็บอะไรไว้
   */
  app.get("/jarvis/api/voice", async (req, res) => {
    const staff = session ? await session.apiGuard(req, res, APP_ID) : null;
    if (!staff) return;
    const t = String(req.query.t || "").trim().slice(0, 600);
    if (!t) return res.status(400).json({ error: "ไม่มีข้อความ" });
    try {
      const buf = await sayThai(t);
      res.set("Content-Type", "audio/mpeg");
      res.set("Cache-Control", "no-store");
      res.send(buf);
    } catch (e) {
      console.error("[jarvis/voice]", (e && e.message) || e);
      res.status(502).json({ error: "ขอเสียงไม่สำเร็จ" });
    }
  });

  /* ── 👋 ทักตอนเปิดหน้า (ภูม 2026-12-17 "สรุปงานตอนเช้า") ──
     แยก endpoint จาก /ask เพราะไม่ใช่คำถามของคน — ไม่ต้องเข้าประวัติบทสนทนา
     ล้มเมื่อไหร่จอข้ามไปเฉยๆ (ดู jarvis.html) ไม่ขึ้นแดงให้ตกใจ */
  app.post("/jarvis/api/greet", express.json({ limit: "4kb" }), async (req, res) => {
    const staff = session ? await session.apiGuard(req, res, APP_ID) : null;
    if (!staff) return;
    try {
      const r = await jarvis.greet(
        { nickname: staff.nickname || null, name: staff.name || null, code: staff.code || null },
        !!(req.body && req.body.pacredOn),
      );
      res.json({ text: r.text || "", used: r.used || [] });
    } catch (e) {
      console.error("[jarvis/greet]", (e && e.message) || e);
      res.json({ text: "" }); // ทักไม่ได้ = ไม่ทัก ไม่ใช่เรื่องใหญ่
    }
  });

  /* ── ถาม ── */
  app.post("/jarvis/api/ask", express.json({ limit: "32kb" }), async (req, res) => {
    const staff = session ? await session.apiGuard(req, res, APP_ID) : null;
    if (!staff) return;

    const b = req.body || {};
    const q = String(b.q || "").trim();
    if (!q) return res.status(400).json({ error: "ยังไม่ได้พิมพ์คำถาม" });

    if (tooFast(staff.line_user_id || staff.code || "?")) {
      return res.status(429).json({ error: "ถามถี่ไปครับ พักสักครู่แล้วลองใหม่" });
    }

    const history = Array.isArray(b.history)
      ? b.history.filter((m) => m && (m.role === "user" || m.role === "assistant"))
          .map((m) => ({ role: m.role, content: String(m.content || "").slice(0, 1200) }))
          .slice(-6)
      : [];

    try {
      /* 👤 ภูม 2026-12-17 — ส่ง "คุยกับใคร" เข้าสมองด้วย ไม่งั้นเรียกชื่อไม่ได้
         (ชื่อมาจากหน้าตั้งสิทธิ์อยู่แล้ว เดิมส่งไปโชว์บนจอเฉยๆ) */
      const r = await jarvis.ask(q, !!b.pacredOn, history, {
        nickname: staff.nickname || null,
        name: staff.name || null,
        code: staff.code || null,
      });
      res.json({ text: r.text || "ขออภัยครับ ตอบไม่ได้", used: r.used || [] });
    } catch (e) {
      console.error("[jarvis/ask]", (e && e.message) || e);
      res.status(500).json({ error: "ระบบผู้ช่วยขัดข้องชั่วคราว" });
    }
  });
}

module.exports = { mountJarvis };
