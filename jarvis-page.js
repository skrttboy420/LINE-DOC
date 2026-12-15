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
      const url = "https://translate.google.com/translate_tts?ie=UTF-8&client=tw-ob&tl=th&q=" +
        encodeURIComponent(t);
      const r = await axios.get(url, {
        responseType: "arraybuffer",
        timeout: 15000,
        headers: { "User-Agent": "Mozilla/5.0", Referer: "https://translate.google.com/" },
      });
      res.set("Content-Type", "audio/mpeg");
      res.set("Cache-Control", "no-store");
      res.send(Buffer.from(r.data));
    } catch (e) {
      console.error("[jarvis/voice]", (e && e.message) || e);
      res.status(502).json({ error: "ขอเสียงไม่สำเร็จ" });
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
      const r = await jarvis.ask(q, !!b.pacredOn, history);
      res.json({ text: r.text || "ขออภัยครับ ตอบไม่ได้", used: r.used || [] });
    } catch (e) {
      console.error("[jarvis/ask]", (e && e.message) || e);
      res.status(500).json({ error: "ระบบผู้ช่วยขัดข้องชั่วคราว" });
    }
  });
}

module.exports = { mountJarvis };
