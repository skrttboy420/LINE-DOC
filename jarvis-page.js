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
const { mountAxisStart } = require("./axis-start");
const { mountAxisSound } = require("./axis-sound");
const { inAppBrowser, welcomePage } = require("./app-session");
const { appById } = require("./app-access");
/* 🧭 แถบเมนูซ้ายของกลาง — ภูม 2026-12-15: *"เพิ่มเมนู javis มาใน sidebar …
   จะได้ติดตั้งแค่แอปเดียวก็พอ"* ⇒ หน้านี้อยู่ในแอปเดียวกับวางแผนจัดส่ง/โกดัง/ศูนย์จัดการ */
const { injectRail } = require("./app-rail");
const { pushReady, publicKey, sendToSubs } = require("./jarvis-push");
const { transcribe, readFiles, canRead, MAX_AUDIO, MAX_FILE } = require("./axis-media");
const { LABEL_PROMPT, pickFromLabel, askFromLabel } = require("./axis-label");
const { sayable } = require("./axis-speech");
const { voiceSettings, cleanVoicePrefs, TEST_LINE } = require("./axis-voice");

const APP_ID = "jarvis";

/**
 * 👤 ข้อมูลคนที่เปิดหน้าอยู่ — **ด่านคืนก้อนห่อ `{kind, staff, reason}` ไม่ใช่ตัวคน**
 *
 * 🪤 กับดักที่เคยพลาดจริง (ภูม 2026-12-18 *"ลองเทสถามชื่อภูมิ มันยังตอบไม่รู้อยู่เลย"*):
 *    เขียน `me?.nickname` ตรงๆ = ได้ undefined เงียบๆ ทุกครั้ง ไม่มี error ให้เห็น
 *    ⇒ หัวหน้าจอขึ้น "PACRED" แทนชื่อคนมาตั้งแต่แรก และ JARVIS เรียกชื่อใครไม่ได้เลย
 *
 * 🔑 เจ้าของบอทที่เปิดด้วยคีย์ (`?key=…`) ไม่มีตัวคน ⇒ คืน null (ตัวเรียกต้องเผื่อไว้)
 */
function personOf(who) {
  return (who && who.staff) || null;
}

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

/* 🚦 คิวขอเสียง — ยิงพร้อมกันหลายอันคือทางตรงสู่การโดนกัน
      (เปิดหลายแท็บ หรือพูดจบแล้วถามต่อทันที) ⇒ ต่อคิวให้ทีละอัน */
let voiceQueue = Promise.resolve();

/** แปลงข้อความไทยเป็นเสียงพูด (MP3) — มีที่เก็บ + ลองใหม่ตอนโดนกัน */
function sayThai(text, voice) {
  const job = voiceQueue.then(() => sayThaiOnce(text, voice), () => sayThaiOnce(text, voice));
  /* คิวต้องเดินต่อแม้อันก่อนล้ม — ไม่งั้นพังครั้งเดียวแล้วเงียบตลอดกาล */
  voiceQueue = job.catch(() => {});
  return job;
}

async function sayThaiOnce(text, voice) {
  /* 🔊 ภูม 2026-12-20 — เลือกเสียงชาย/หญิง + ความเร็วได้ (axis-voice.js)
     ไม่ส่งมา = ค่าเดิมจาก env (เครื่องที่ยังไม่ได้ตั้งค่าจะได้เสียงเดิมเป๊ะ) */
  const V = voice && voice.name ? voice : { name: VOICE_NAME, pitch: VOICE_PITCH, rate: VOICE_RATE };
  const key = V.name + "|" + V.pitch + "|" + V.rate + "|" + text;
  const hit = voiceCache.get(key);
  if (hit) return hit;

  /* โหลดตอนใช้จริง — เครื่องที่ยังไม่ได้ติดตั้งจะได้ไม่ล้มทั้งแอปตอนเปิดเซิร์ฟเวอร์ */
  const { EdgeTTS } = require("@andresaya/edge-tts");

  /* 🪤 ภูม 2026-12-18: *"ถามว่าสรุปงานเมื่อวาน เสียงกลายเป็นเสียงแหลมๆ"*
        ต้นเหตุ: Microsoft ตอบ 429 เมื่อขอถี่ ⇒ เสียงคนจริงไม่มา ⇒ ตกไปใช้เสียงเครื่อง
        วัดจริง: ขอ 4 ครั้งใน 6 วินาที ครั้งที่ 4 โดนกันทันที
        เดิมรอแค่ 0.7 + 1.4 วิ แล้วยอมแพ้ — สั้นเกินกว่าที่เขาจะปล่อย
     ✅ รอนานขึ้นและลองหลายรอบ ยอมช้า 2-3 วิ ดีกว่าได้เสียงคนละตัว */
  let last = null;
  const waits = [1200, 2600, 5200];
  for (let round = 0; round <= waits.length; round++) {
    try {
      const tts = new EdgeTTS();
      await tts.synthesize(text, V.name, { rate: V.rate, pitch: V.pitch, volume: "0%" });
      const buf = Buffer.from(tts.toBase64(), "base64");
      if (!buf.length) throw new Error("ไม่ได้เสียงกลับมา");
      voiceCache.set(key, buf);
      /* เก็บไม่เกินเพดาน — ตัวเก่าสุดออกก่อน */
      if (voiceCache.size > VOICE_CACHE_MAX) voiceCache.delete(voiceCache.keys().next().value);
      return buf;
    } catch (e) {
      last = e;
      const busy = /429|too many|rate|timeout|ECONNRESET|socket/i.test(String((e && e.message) || ""));
      if (!busy || round === waits.length) break;
      await new Promise((r) => setTimeout(r, waits[round]));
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
/**
 * @param {object} staffReg ทะเบียนพนักงาน — ไว้เก็บการตั้งค่า JARVIS รายคน
 * @param {object} memory   ความจำที่คนสั่งให้จำ
 * @param {object} unknown  สมุดจดคำที่ฟังไม่ออก (ภูม 2026-12-21) — ไม่ส่งมาก็ไม่จด
 *                          (ไม่ส่งมา = หน้ายังใช้ได้ แค่ตั้งค่าไม่ได้)
 */
function mountJarvis(app, jarvis, session, staffReg, memory, unknown, files, chats, picks, cabChecks, game) {
  /* ติดตั้งลงมือถือได้เหมือนแอปคนขับ */
  mountAxisStart(app, { base: "/jarvis" });
  mountAxisSound(app, { base: "/jarvis" });

  mountPwa(app, {
    base: "/jarvis",
    name: "A.X.I.S. · Pacred",
    short: "AXIS",
    themeColor: "#060504",
    bgColor: "#060504",
    /* 🚪 เปิดแอปมาเจอหน้าเลือกระบบก่อน — ภูม 2026-12-26 *"ทำหน้า login ด้วยได้ไหม
       … ปุ่ม กดเข้าสู่ระบบ Axis กับ อีกปุ่ม เป็นกดเข้าไปหน้า /admin/me/hr"*
       พิมพ์ /jarvis ตรงๆ ยังเข้า AXIS ได้เหมือนเดิมทุกประการ */
    startUrl: "/jarvis/start",
  });

  /* ── หน้าเว็บ ── */
  app.get("/jarvis", async (req, res) => {
    if (!session) return res.status(503).type("text/plain; charset=utf-8").send("ยังไม่ได้เปิดระบบสิทธิ์");

    /* กดลิงก์ในแอปไลน์ = โชว์หน้าชวนก๊อปไปเปิดใน Chrome (ของกลาง ใช้ร่วมกับแอปอื่น) */
    const staff = await session.pageGuard(req, res, APP_ID, { cleanUrl: "/jarvis" });
    if (!staff) return;
    const me = personOf(staff);

    const meta = appById(APP_ID) || {};
    if (inAppBrowser(req) && String(req.query.go || "") !== "1") {
      const base = String(process.env.RENDER_EXTERNAL_URL || process.env.SELF_URL || "").replace(/[/]+$/, "");
      return res.type("html").send(welcomePage({
        name: (me?.nickname || me?.name || "") + (me?.code ? " · " + me?.code : ""),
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
    const me = personOf(staff);
    res.json({ name: (me?.nickname || me?.name || "PACRED") + (me?.code ? " · " + me?.code : "") });
  });

  /* ── 🔊 เสียงไทยจากเซิร์ฟเวอร์ ──────────────────────────────────────
   * ภูม 2026-12-15: *"เสียงมันดูแหลมไปอะ แถมพูดไทยไม่ค่อยชัดด้วย"*
   * เครื่องที่ไม่มีเสียงไทยติดตั้ง (Windows ส่วนใหญ่) เบราว์เซอร์จะเอาเสียงอังกฤษ
   * มาอ่านไทย ⇒ ฟังไม่รู้เรื่อง · ท่อนี้ดึงเสียงไทยจริงมาให้แทน
   * 🔒 ส่งออกแค่ข้อความที่ผู้ช่วยเพิ่งตอบ (ผ่านด่านสิทธิ์แล้ว) · ไม่เก็บอะไรไว้
   */
  /* ── 🏁 เกมอู่รถ: งานของฉัน ────────────────────────────────────────
   * ภูม 2026-12-28 — เกมแต่งรถที่เอาเหรียญมาจากงานจริง
   *
   * 🔑 หน้านี้ขาดไม่ได้ — วันที่สองพนักงานจะถามว่า "ทำไมกูได้แค่นี้"
   *    ถ้าตอบไม่ได้ เกมจะถูกมองว่าเลขมั่ว แล้วไม่มีใครเชื่อตั้งแต่สัปดาห์แรก
   *    ⇒ แจงรายบรรทัดว่าเหรียญมาจากงานไหน
   *
   * 🔒 เห็นแต่ของตัวเอง — ไม่ให้ส่องเหรียญคนอื่น
   */
  app.get("/jarvis/api/game/me", async (req, res) => {
    const staff = session ? await session.apiGuard(req, res, APP_ID) : null;
    if (!staff) return;
    if (!game) return res.json({ ok: false, off: true });
    const me = personOf(staff);
    /* 🔑 bot_staff.login = admin_login_id ของเว็บ Pacred — ตรงกับรหัสคนยิงที่ท่อสรุปงานคืนมา */
    const who = String((me && me.login) || "").trim();
    if (!who) return res.json({ ok: false, off: true });
    try {
      res.json(await game.myWork(who, 7));
    } catch (e) {
      res.json({ error: (e && e.message) || "อ่านงานไม่ได้" });
    }
  });
  app.get("/jarvis/api/voice", async (req, res) => {
    const staff = session ? await session.apiGuard(req, res, APP_ID) : null;
    if (!staff) return;
    const me = personOf(staff);
    /* 🎧 ปุ่มทดสอบเสียง — ภูม 2026-12-20 *"กดแล้วให้ตัวทดลองพูดว่า สวัสดีครับ มีอะไรให้ช่วยครับ"*
          ส่ง g= / r= มาด้วยได้ เพื่อฟังค่าที่กำลังเลือกอยู่ ก่อนกดบันทึก */
    const isTest = String(req.query.test || "") === "1";
    const raw = isTest ? TEST_LINE : String(req.query.t || "").trim().slice(0, 600);
    /* 🗣 สิ่งที่เห็นบนจอ กับ สิ่งที่หูได้ยิน ไม่ต้องเป็นตัวอักษรชุดเดียวกัน (ภูม 2026-12-18)
          ลิงก์ถูกสะกดทีละตัว · ชื่อบริษัทอ่านเพี้ยน · ชื่อย่อถูกอ่านทีละอักษร */
    const t = sayable(raw, process.env.AXIS_SAY_AS);
    if (!t) return res.status(400).json({ error: "ไม่มีข้อความ" });
    try {
      /* ค่าที่กำลังเลือกบนจอ (ตอนทดสอบ) ชนะค่าที่บันทึกไว้ — จะได้ฟังก่อนบันทึกได้ */
      const picked = (req.query.g || req.query.r)
        ? cleanVoicePrefs({ gender: req.query.g, rate: req.query.r })
        : cleanVoicePrefs((me && me.jarvis_prefs && me.jarvis_prefs.voicePick) || null);
      const buf = await sayThai(t, voiceSettings(picked));
      res.set("Content-Type", "audio/mpeg");
      res.set("Cache-Control", "no-store");
      res.send(buf);
    } catch (e) {
      console.error("[jarvis/voice]", (e && e.message) || e);
      res.status(502).json({ error: "ขอเสียงไม่สำเร็จ" });
    }
  });

  /* ── 🖼 ส่งรูป · ส่งไฟล์ · อัดเสียง (ภูม 2026-12-18) ──
     *"ช่วยอัดเสียงแล้ววิเคราะห์กับสรุปจากเสียงนั้น"* + *"ส่งรูป หรือ ส่งไฟล์ ให้อ่านและตอบกลับ"*

     🔑 รับเป็นไบต์ดิบ ไม่ใช่ฟอร์ม — ไม่ต้องลงไลบรารีรับไฟล์เพิ่ม
        ชื่อไฟล์/คำถามส่งมาทางหัวคำขอ (เข้ารหัส base64 กันตัวอักษรไทยพัง)
     🎙 เสียง → ถอดเป็นข้อความก่อน แล้วส่งเข้าสมองเหมือนคนพิมพ์มาเอง
     👁 รูป/ไฟล์ → ให้ตัวอ่านไฟล์ดูแล้วสรุป */
  app.post("/jarvis/api/media",
    express.raw({ type: () => true, limit: "24mb" }),
    async (req, res) => {
      const staff = session ? await session.apiGuard(req, res, APP_ID) : null;
      if (!staff) return;
      const me = personOf(staff);

      const buf = Buffer.isBuffer(req.body) ? req.body : null;
      if (!buf || !buf.length) return res.status(400).json({ error: "ไม่มีไฟล์ส่งมาครับ" });

      const mime = String(req.get("content-type") || "").split(";")[0].trim().toLowerCase();
      const b64 = (h) => {
        try { return Buffer.from(String(req.get(h) || ""), "base64").toString("utf8"); }
        catch { return ""; }
      };
      const name = b64("x-file-name").slice(0, 120);
      const ask = b64("x-ask").slice(0, 600);

      try {
        /* ── เสียง ── */
        if (mime.startsWith("audio/") || mime.startsWith("video/webm")) {
          if (buf.length > MAX_AUDIO) return res.status(413).json({ error: "ไฟล์เสียงยาวเกินไปครับ" });
          const t = await transcribe(buf, mime, name);
          if (!t.text) {
            return res.json({ kind: "audio", heard: "", text: "ฟังไม่ออกเลยครับ ลองพูดใกล้ไมค์อีกนิด" });
          }
          return res.json({
            kind: "audio",
            heard: t.text,      /* เอาไปโชว์เป็นฟองของคนพูด แล้วให้หน้าเว็บส่งถามต่อเอง */
          });
        }

        /* ── รูป / ไฟล์ ── */
        if (!canRead(mime)) {
          return res.status(415).json({ error: "ไฟล์ชนิดนี้ยังอ่านไม่ได้ครับ (รับรูป · PDF · Excel · Word · ข้อความ)" });
        }
        if (buf.length > MAX_FILE) return res.status(413).json({ error: "ไฟล์ใหญ่เกิน 12 MB ครับ" });
        /* 🏷 ถ่ายป้ายกล่องมา (รูป + ไม่ได้พิมพ์คำถามอะไรมาด้วย) — ภูม 2026-12-19
              อ่านเลขแทรคจากป้าย แล้วส่งคำถามกลับให้หน้าเว็บถาม AXIS ต่อ
              ⇒ ได้คำตอบเต็มรูปแบบ (ของใคร · อยู่ชั้นไหน · ยิงรับยัง) เหมือนพิมพ์ถามเอง
           🔑 พิมพ์คำถามมาด้วย = เขาอยากรู้อย่างอื่น ⇒ ทำตามที่ถาม ไม่ไปเดาว่าเป็นป้าย */
        const isPhoto = String(mime || "").startsWith("image/");
        if (isPhoto && !String(ask || "").trim()) {
          try {
            const lab = await readFiles([{ buf, mime, name }], LABEL_PROMPT);
            const found = pickFromLabel(lab.text);
            const follow = askFromLabel(found);
            if (follow) {
              return res.json({
                kind: "label",
                text: "อ่านป้ายได้แล้วครับ กำลังหาให้…",
                found,
                ask: follow,   /* หน้าเว็บเอาไปยิงถาม AXIS ต่อเอง */
              });
            }
            /* อ่านเลขไม่ได้ = ตอบตามที่เห็นไปก่อน ดีกว่าเงียบ */
            return res.json({ kind: "file", text: lab.text });
          } catch (e) {
            console.error("[jarvis/label]", (e && e.message) || e);
            /* อ่านป้ายไม่สำเร็จ ⇒ ถอยไปทางเดิม (สรุปรูปธรรมดา) */
          }
        }

        const r = await readFiles([{ buf, mime, name }], ask);
        return res.json({ kind: "file", text: r.text });
      } catch (e) {
        console.error("[jarvis/media]", mime, (e && e.message) || e);
        return res.status(500).json({ error: (e && e.message) || "อ่านไฟล์ไม่สำเร็จครับ" });
      }
    });

  /* ── 🧠 ความจำ: ดูว่าจำอะไรไว้ และลบได้ (ภูม 2026-12-18) ──
     🔴 เปิดให้ A.X.I.S. จำเองแล้ว แต่ไม่มีทางดูว่ามันจำอะไร และลบไม่ได้
        มันฟังผิดแล้วจำผิดเมื่อไหร่ = เอาไปตอบผิดเรื่อยๆ โดยไม่มีใครแก้ได้
     🔒 เห็นเฉพาะของตัวเอง + ของกลาง — ของคนอื่นมองไม่เห็นเลย */
  app.get("/jarvis/api/memory", async (req, res) => {
    const staff = session ? await session.apiGuard(req, res, APP_ID) : null;
    if (!staff) return;
    const me = personOf(staff);
    if (!memory) return res.json({ rows: [], off: true, note: "ยังต่อความจำไม่ได้" });
    if (!me?.line_user_id) return res.json({ rows: [], needLink: true });
    try {
      const rows = await memory.mine(me.line_user_id, 300);
      res.json({
        rows: rows.map((r) => ({
          id: r.id,
          topic: r.topic || "",
          body: r.body || "",
          shared: !r.owner,
          at: r.created_at || null,
          by: r.created_by || "",
        })),
      });
    } catch (e) {
      console.error("[jarvis/memory]", (e && e.message) || e);
      res.status(500).json({ error: "อ่านความจำไม่ได้ครับ" });
    }
  });

  app.post("/jarvis/api/memory/forget", express.json({ limit: "2kb" }), async (req, res) => {
    const staff = session ? await session.apiGuard(req, res, APP_ID) : null;
    if (!staff) return;
    const me = personOf(staff);
    if (!memory || !me?.line_user_id) return res.status(400).json({ error: "ลบไม่ได้ครับ" });
    try {
      const ok = await memory.forget(me.line_user_id, (req.body || {}).id);
      res.json({ ok, note: ok ? "ลืมแล้วครับ" : "ไม่เจอเรื่องนี้" });
    } catch (e) {
      res.status(400).json({ error: (e && e.message) || "ลืมไม่สำเร็จ" });
    }
  });

  /* ── ⚙️ ตั้งค่า JARVIS (ภูม 2026-12-17) ──
     *"อยากให้มีปุ่มตั้งค่า javis … จะได้ไม่ต้องมาตั้งบ่อยๆ"*
     🔑 เก็บต่อคน ⇒ ย้ายมือถือแล้วค่าตามไปด้วย (ไม่ใช่ localStorage) */
  app.get("/jarvis/api/prefs", async (req, res) => {
    const staff = session ? await session.apiGuard(req, res, APP_ID) : null;
    if (!staff) return;
    const me = personOf(staff);
    try {
      const prefs = staffReg ? await staffReg.jarvisPrefs(me?.line_user_id) : null;
      const subs = staffReg ? await staffReg.pushSubs(me?.line_user_id) : [];
      res.json({
        prefs: prefs || {},
        /* ยังไม่ตั้งกุญแจที่เซิร์ฟเวอร์ = ไม่ต้องโชว์สวิตช์แจ้งเตือนให้คนกดแล้วงง */
        pushReady: pushReady(),
        pushKey: pushReady() ? publicKey() : null,
        devices: Array.isArray(subs) ? subs.length : 0,
        canSave: !!(staffReg && me?.line_user_id),
      });
    } catch (e) {
      console.error("[jarvis/prefs]", (e && e.message) || e);
      res.status(500).json({ error: "อ่านการตั้งค่าไม่ได้" });
    }
  });

  app.post("/jarvis/api/prefs", express.json({ limit: "4kb" }), async (req, res) => {
    const staff = session ? await session.apiGuard(req, res, APP_ID) : null;
    if (!staff) return;
    const me = personOf(staff);
    if (!staffReg) return res.status(503).json({ error: "ยังบันทึกไม่ได้" });
    if (!me?.line_user_id) {
      return res.status(400).json({
        error: "ตั้งค่าได้เฉพาะตอนเปิดจากลิงก์ส่วนตัวของคุณ (ขอลิงก์ที่บอทไลน์)",
      });
    }
    try {
      const prefs = await staffReg.setJarvisPrefs(me?.line_user_id, req.body || {});
      res.json({ ok: true, prefs });
    } catch (e) {
      console.error("[jarvis/prefs:save]", (e && e.message) || e);
      res.status(500).json({ error: (e && e.message) || "บันทึกไม่ได้" });
    }
  });

  /* ── 📱 แจ้งเตือนบนมือถือแบบแอป ──
     *"แจ้งเตือนมือถือ แบบ android ก็ทำให้แจ้งเตือนแบบแอพจริงไปเลย"*
     🔑 สมัครจากเครื่องไหน เครื่องนั้นได้รับ · คนเดียวมีได้หลายเครื่อง */
  app.post("/jarvis/api/push/subscribe", express.json({ limit: "8kb" }), async (req, res) => {
    const staff = session ? await session.apiGuard(req, res, APP_ID) : null;
    if (!staff) return;
    const me = personOf(staff);
    if (!staffReg) return res.status(503).json({ error: "ยังบันทึกไม่ได้" });
    if (!pushReady()) return res.status(503).json({ error: "เซิร์ฟเวอร์ยังไม่ได้ตั้งกุญแจแจ้งเตือน" });
    try {
      const n = await staffReg.addPushSub(
        me?.line_user_id,
        (req.body && req.body.sub) || req.body,
        req.get("user-agent"),
      );
      /* เปิดสวิตช์ให้เลยตอนสมัครสำเร็จ — คนกดอนุญาตแล้วย่อมอยากได้ */
      await staffReg.setJarvisPrefs(me?.line_user_id, { push: true });
      res.json({ ok: true, devices: n });
    } catch (e) {
      console.error("[jarvis/push:sub]", (e && e.message) || e);
      res.status(500).json({ error: (e && e.message) || "สมัครไม่สำเร็จ" });
    }
  });

  app.post("/jarvis/api/push/unsubscribe", express.json({ limit: "8kb" }), async (req, res) => {
    const staff = session ? await session.apiGuard(req, res, APP_ID) : null;
    if (!staff) return;
    const me = personOf(staff);
    if (!staffReg) return res.status(503).json({ error: "ยังบันทึกไม่ได้" });
    try {
      const ep = (req.body && req.body.endpoint) || "";
      const n = await staffReg.removePushSub(me?.line_user_id, ep);
      await staffReg.setJarvisPrefs(me?.line_user_id, { push: false });
      res.json({ ok: true, devices: Math.max(0, n) });
    } catch (e) {
      console.error("[jarvis/push:unsub]", (e && e.message) || e);
      res.status(500).json({ error: "ปิดไม่สำเร็จ" });
    }
  });

  /* 🧪 ลองส่งให้ตัวเอง — กดจากแผงตั้งค่า เพื่อพิสูจน์ว่าเด้งจริงบนเครื่องนั้น */
  app.post("/jarvis/api/push/test", express.json({ limit: "2kb" }), async (req, res) => {
    const staff = session ? await session.apiGuard(req, res, APP_ID) : null;
    if (!staff) return;
    const me = personOf(staff);
    if (!staffReg) return res.status(503).json({ error: "ยังส่งไม่ได้" });
    try {
      const subs = await staffReg.pushSubs(me?.line_user_id);
      if (!subs.length) return res.json({ ok: false, error: "ยังไม่ได้เปิดแจ้งเตือนบนเครื่องไหนเลย" });
      const r = await sendToSubs(subs, {
        title: "JARVIS",
        body: "ลองแจ้งเตือน — ถ้าเห็นข้อความนี้แปลว่าใช้ได้แล้วครับ",
        url: "/jarvis",
        tag: "jarvis-test",
      });
      /* 🧹 endpoint ตายแล้วลบทิ้งทันที ไม่งั้นสะสมขยะและยิงช้าลงเรื่อยๆ */
      if (r.dead.length) await staffReg.removePushSub(me?.line_user_id, r.dead);
      res.json({ ok: r.sent > 0, sent: r.sent, dead: r.dead.length, failed: r.failed });
    } catch (e) {
      console.error("[jarvis/push:test]", (e && e.message) || e);
      res.status(500).json({ error: "ส่งไม่สำเร็จ" });
    }
  });

  /* ── 👋 ทักตอนเปิดหน้า (ภูม 2026-12-17 "สรุปงานตอนเช้า") ──
     แยก endpoint จาก /ask เพราะไม่ใช่คำถามของคน — ไม่ต้องเข้าประวัติบทสนทนา
     ล้มเมื่อไหร่จอข้ามไปเฉยๆ (ดู jarvis.html) ไม่ขึ้นแดงให้ตกใจ */
  app.post("/jarvis/api/greet", express.json({ limit: "4kb" }), async (req, res) => {
    const staff = session ? await session.apiGuard(req, res, APP_ID) : null;
    if (!staff) return;
    const me = personOf(staff);
    try {
      const r = await jarvis.greet(
        { line_user_id: me?.line_user_id || null, nickname: me?.nickname || null,
          name: me?.name || null, code: me?.code || null },
        !!(req.body && req.body.pacredOn),
      );
      res.json({ text: r.text || "", used: r.used || [] });
    } catch (e) {
      console.error("[jarvis/greet]", (e && e.message) || e);
      res.json({ text: "" }); // ทักไม่ได้ = ไม่ทัก ไม่ใช่เรื่องใหญ่
    }
  });

  /* ── ถาม ── */
  /* ═══════════════════════════════════════════════════════════════
     💬 ประวัติแชท — ภูม 2026-12-21
     *"ทำประวัติแชทแบบนี้ไว้ได้หรือป่าว เหมือน claude"* · *"แสดงแค่เฉพาะภูมิคนเดียว"*

     🔒 ทุกทางเช็ค 2 ชั้น: ① apiGuard (ล็อกอินอยู่ไหม) ② owner ในฐาน (ห้องของใคร)
        ชั้นที่ 2 อยู่ใน axis-chat.js — ที่นี่แค่ส่งชื่อคนที่ล็อกอินเข้าไป
     ═══════════════════════════════════════════════════════════════ */

  /** ชื่อที่ใช้เป็นเจ้าของห้อง — ต้องเป็นช่องเดียวกับตอนทำไฟล์ ไม่งั้นสับสน */
  function ownerOf(me) {
    return (me && (me.code || me.line_user_id || me.nickname)) || null;
  }

  /** รายการห้องแชทของฉัน */
  app.get("/jarvis/api/chats", async (req, res) => {
    const staff = session ? await session.apiGuard(req, res, APP_ID) : null;
    if (!staff) return;
    if (!chats) return res.json({ rows: [], off: true });
    const me = personOf(staff);
    const by = ownerOf(me);
    if (!by) return res.json({ rows: [], off: true });
    try {
      /* 🔍 มีคำค้น = ค้น · ไม่มี = รายการปกติ (ภูม 2026-12-21 "ค้นในประวัติ") */
      const q = String(req.query.q || "").trim();
      res.json({ rows: q ? await chats.search(by, q, 25) : await chats.list(by, 40), q });
    } catch (e) {
      /* 🪤 ยังไม่ได้รันไฟล์ schema = บอกตรงๆ ไม่ใช่ "ไม่มีแชท" (จะนึกว่าข้อมูลหาย) */
      res.json({ rows: [], error: (e && e.message) || "อ่านประวัติไม่ได้" });
    }
  });

  /** เปิดห้องเก่า */
  app.get("/jarvis/api/chats/:id", async (req, res) => {
    const staff = session ? await session.apiGuard(req, res, APP_ID) : null;
    if (!staff) return;
    if (!chats) return res.status(404).json({ error: "ยังเปิดประวัติไม่ได้" });
    const me = personOf(staff);
    const by = ownerOf(me);
    try {
      const room = await chats.open(req.params.id, by);
      if (!room) return res.status(404).json({ error: "ไม่พบห้องนี้" });
      res.json(room);
    } catch (e) {
      res.status(500).json({ error: (e && e.message) || "เปิดห้องไม่ได้" });
    }
  });

  /** บันทึกห้อง (ไม่ส่ง id = สร้างใหม่) */
  app.post("/jarvis/api/chats", express.json({ limit: "256kb" }), async (req, res) => {
    const staff = session ? await session.apiGuard(req, res, APP_ID) : null;
    if (!staff) return;
    if (!chats) return res.json({ off: true });
    const me = personOf(staff);
    const by = ownerOf(me);
    if (!by) return res.json({ off: true });
    const b = req.body || {};
    try {
      res.json(await chats.save(b.id || null, by, b.msgs, b.title));
    } catch (e) {
      res.status(400).json({ error: (e && e.message) || "บันทึกไม่ได้" });
    }
  });

  /** ลบห้อง
   *  🪤 ใช้ POST ไม่ใช่ DELETE — ทั้งโปรเจกต์นี้ไม่เคยใช้ DELETE เลย
   *     (เทสที่คุม index.js ทั้งเส้นจำลอง express ไว้เท่าที่ใช้จริง ⇒ app.delete ไม่มีให้เรียก) */
  app.post("/jarvis/api/chats/:id/delete", async (req, res) => {
    const staff = session ? await session.apiGuard(req, res, APP_ID) : null;
    if (!staff) return;
    if (!chats) return res.json({ ok: false });
    try {
      const me = personOf(staff);
      await chats.remove(req.params.id, ownerOf(me));
      res.json({ ok: true });
    } catch (e) {
      res.status(400).json({ error: (e && e.message) || "ลบไม่ได้" });
    }
  });

  /** ☑️ ติ๊กว่าหาของเจอแล้ว — body: { tracking, pr, on } (ภูม 2026-12-21) */
  app.post("/jarvis/api/pick", express.json({ limit: "2kb" }), async (req, res) => {
    const staff = session ? await session.apiGuard(req, res, APP_ID) : null;
    if (!staff) return;
    if (!picks) return res.json({ ok: false });
    try {
      const me = personOf(staff);
      const b = req.body || {};
      const by = (me && (me.nickname || me.name || me.code)) || "";
      const r = await picks.toggle(b.tracking, b.pr, by, b.on !== false);
      if (r.error) return res.status(400).json({ error: r.error });
      res.json({ ok: true, picked: r.ติ๊กแล้ว });
    } catch (e) {
      res.status(400).json({ error: (e && e.message) || "ติ๊กไม่สำเร็จ" });
    }
  });

  /**
   * 📦 เช็คตู้ — ติ๊กว่า "หาของเจอแล้ว" (ภูม 2026-12-22)
   * body: { tracking, cabinet, on }
   *
   * 🔴 นี่ไม่ใช่การยิงรับเข้า — เป็นแค่โน้ตว่าเดินไปหาเจอแล้ว
   *    ของต้องไปยิงที่หน้ายิงรับเข้าตามระบบเหมือนเดิม (ภูมสั่งไว้เองตอนทำหน้าเว็บ)
   * 🪤 คนละตารางกับ /jarvis/api/pick (เตรียมส่ง) — ติ๊กคนละงาน ห้ามปนกัน
   */
  app.post("/jarvis/api/cabcheck", express.json({ limit: "2kb" }), async (req, res) => {
    const staff = session ? await session.apiGuard(req, res, APP_ID) : null;
    if (!staff) return;
    if (!cabChecks) return res.json({ ok: false });
    try {
      const me = personOf(staff);
      const b = req.body || {};
      const by = (me && (me.nickname || me.name || me.code)) || "";
      const r = await cabChecks.toggle(b.tracking, b.cabinet, by, b.on !== false);
      if (r.error) return res.status(400).json({ error: r.error });
      res.json({ ok: true, found: r.หาเจอแล้ว });
    } catch (e) {
      res.status(400).json({ error: (e && e.message) || "ติ๊กไม่สำเร็จ" });
    }
  });
  /** 📌 ปักหมุด / ถอนหมุด — body: { on: true|false } */
  app.post("/jarvis/api/chats/:id/pin", express.json({ limit: "2kb" }), async (req, res) => {
    const staff = session ? await session.apiGuard(req, res, APP_ID) : null;
    if (!staff) return;
    if (!chats) return res.json({ ok: false });
    try {
      const me = personOf(staff);
      await chats.pin(req.params.id, ownerOf(me), (req.body || {}).on !== false);
      res.json({ ok: true });
    } catch (e) {
      res.status(400).json({ error: (e && e.message) || "ปักหมุดไม่ได้" });
    }
  });

  /** เปลี่ยนชื่อห้อง */
  app.post("/jarvis/api/chats/:id/rename", express.json({ limit: "2kb" }), async (req, res) => {
    const staff = session ? await session.apiGuard(req, res, APP_ID) : null;
    if (!staff) return;
    if (!chats) return res.json({ ok: false });
    try {
      const me = personOf(staff);
      await chats.rename(req.params.id, ownerOf(me), (req.body || {}).title);
      res.json({ ok: true });
    } catch (e) {
      res.status(400).json({ error: (e && e.message) || "เปลี่ยนชื่อไม่ได้" });
    }
  });

  /**
   * 📄 โหลดไฟล์ที่ AXIS ทำไว้ (ภูม 2026-12-21)
   *
   * 🔒 ① ต้องล็อกอินอยู่  ② ต้องเป็นคนที่ขอไฟล์นั้นเอง  ③ ลิงก์หมดอายุ 30 นาที
   *    ไม่ผ่านข้อไหนก็ตอบเหมือน "ไม่มีไฟล์" — ไม่บอกว่ามีแต่ไม่ใช่ของคุณ
   */
  app.get("/jarvis/api/file/:id", async (req, res) => {
    if (!files) return res.status(404).send("ไม่พบไฟล์");
    const staff = session ? await session.apiGuard(req, res, APP_ID) : null;
    if (!staff) return;                      /* apiGuard ตอบ 401 ให้แล้ว */
    const me = personOf(staff);
    /* 🔑 ต้องเป็นช่องเดียวกับตอนทำไฟล์ใน jarvis-brain ไม่งั้นเจ้าของเองก็โหลดไม่ได้ */
    const by = me?.code || me?.line_user_id || me?.nickname || null;
    const f = files.take(req.params.id, by);
    if (!f) return res.status(404).send("ไฟล์หมดอายุหรือไม่พบครับ (ลิงก์อยู่ได้ 30 นาที)");

    res.setHeader("Content-Type", "text/csv; charset=utf-8");
    /* 🪤 ชื่อไฟล์ภาษาไทยต้องส่งแบบ filename* ไม่งั้นเบราว์เซอร์ตั้งชื่อเป็นขยะ */
    res.setHeader(
      "Content-Disposition",
      "attachment; filename=\"axis-export.csv\"; filename*=UTF-8''" + encodeURIComponent(f.name),
    );
    res.setHeader("Cache-Control", "no-store");      /* ไฟล์มีข้อมูลลูกค้า — ห้ามแคช */
    res.send(f.csv);
  });

  app.post("/jarvis/api/ask", express.json({ limit: "32kb" }), async (req, res) => {
    const staff = session ? await session.apiGuard(req, res, APP_ID) : null;
    if (!staff) return;
    const me = personOf(staff);

    const b = req.body || {};
    const q = String(b.q || "").trim();
    if (!q) return res.status(400).json({ error: "ยังไม่ได้พิมพ์คำถาม" });

    if (tooFast(me?.line_user_id || me?.code || "?")) {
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
        line_user_id: me?.line_user_id || null,   /* ความจำต้องรู้ว่าจำให้ใคร */
        login: me?.login || null,                 /* สรุปงานรายคนใช้รหัสล็อกอินของเว็บ Pacred */
        nickname: me?.nickname || null,
        name: me?.name || null,
        code: me?.code || null,
      });
      res.json({
        text: r.text || "ขออภัยครับ ตอบไม่ได้",
        used: r.used || [],
        /* 📄 มีไฟล์ให้โหลด = หน้าเว็บขึ้นปุ่มให้ (ภูม 2026-12-21 *"ขอเป็นไฟล์ได้"*) */
        file: r.file || null,
        chart: r.chart || null,
        picklist: r.picklist || null,
      });

      /* 📓 จดคำที่ฟังไม่ออกไว้เงียบๆ — ภูม 2026-12-21 *"ให้มันจดคำที่ฟังไม่ออกไว้ด้วย"*
         🔑 ต้องอยู่**หลัง** res.json — คนถามไม่ต้องรอสมุดบันทึก
         🔒 .catch ว่าง = สมุดพังก็ไม่กระทบคำตอบที่ส่งไปแล้ว */
      if (unknown) {
        unknown.note(q, {
          pacredOn: !!b.pacredOn,
          usedTools: r.used || [],
          by: me?.nickname || me?.name || me?.code || null,
        }).catch(() => {});
      }
    } catch (e) {
      console.error("[jarvis/ask]", (e && e.message) || e);
      res.status(500).json({ error: "ระบบผู้ช่วยขัดข้องชั่วคราว" });
    }
  });
}

module.exports = { mountJarvis, personOf };
