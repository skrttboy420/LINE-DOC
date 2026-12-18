/**
 * axis-media.js — A.X.I.S. อ่านรูป · อ่านไฟล์ · ฟังเสียง
 *
 * ภูม 2026-12-18: *"ถ้าทำให้ช่วยอัดเสียงแล้ววิเคราะห์กับสรุปจากเสียงนั้นไปด้วยได้มั้ย
 *                   และทำให้สามารถ ส่งรูป หรือ ส่งไฟล์ ให้อ่านและตอบกลับมาด้วยได้ไหม"*
 *
 * 🔑 ใช้คนละเจ้ากัน เพราะแต่ละเจ้าถนัดคนละอย่าง (วัดแล้ว 2026-12-18):
 *    🎙 เสียง → Groq Whisper   (เร็วมาก · ไทยแม่น · กุญแจเดียวกับที่ใช้คุยอยู่แล้ว)
 *    👁 รูป/ไฟล์ → Gemini      (Groq ไม่มีรุ่นอ่านรูปแล้ว · Gemini อ่าน PDF/Excel ได้ด้วย)
 *
 * 🪤 ชื่อรุ่นห้ามตายตัวเกินไป — Groq เคยปลดรุ่นทิ้งเงียบๆ แล้วแอปตายทั้งระบบ
 *    ⇒ ใช้ชื่อที่เป็น "ตัวล่าสุด" เป็นหลัก แล้วมีตัวสำรองไล่ลงมา
 */

const axios = require("axios");

const GROQ_KEY = () => (process.env.GROQ_API_KEY || "").trim();
const GEM_KEY = () => (process.env.GEMINI_API_KEY || "").trim();

const WHISPER = process.env.AXIS_WHISPER_MODEL || "whisper-large-v3-turbo";
/** ไล่จากตัวแรก ล้มแล้วลองตัวถัดไป */
const VISION = String(
  process.env.AXIS_VISION_MODEL ||
  /* วัดจริง 2026-12-18: flash-latest 5.4s (ฉลาดสุด) · 3.5-flash-lite 1.8s · flash-lite-latest 1.2s
     🪤 gemini-2.5-flash ถูกปลดจากผู้ใช้ใหม่แล้ว (ตอบ 404) — อย่าใส่กลับมา */
  "gemini-flash-latest,gemini-3.5-flash-lite,gemini-flash-lite-latest",
)
  .split(",").map((x) => x.trim()).filter(Boolean);

/** เพดานไฟล์ที่รับ — ใหญ่กว่านี้ช้าและเปลืองโควตาเกินคุ้ม */
const MAX_AUDIO = 20 * 1024 * 1024;   // 20 MB ≈ เสียงยาวหลายสิบนาที
const MAX_FILE = 12 * 1024 * 1024;    // 12 MB ต่อไฟล์

/** ชนิดไฟล์ที่ Gemini อ่านรู้เรื่อง */
const READABLE = new Set([
  "image/png", "image/jpeg", "image/webp", "image/heic", "image/heif", "image/gif",
  "application/pdf", "text/plain", "text/csv", "text/markdown",
  "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
]);

function canRead(mime) { return READABLE.has(String(mime || "").toLowerCase().split(";")[0].trim()); }

/* ── 🎙 ถอดเสียง ───────────────────────────────────────────────────── */

/**
 * เสียง → ข้อความ
 * @param {Buffer} buf   ไฟล์เสียง (webm · m4a · mp3 · wav)
 * @param {string} mime  ชนิดไฟล์ที่เบราว์เซอร์แจ้ง
 * @returns {Promise<{text:string}>}
 */
async function transcribe(buf, mime, filename) {
  if (!GROQ_KEY()) throw new Error("ยังไม่ได้ตั้งกุญแจ AI ที่เซิร์ฟเวอร์ (GROQ_API_KEY)");
  if (!buf || !buf.length) throw new Error("ไม่มีไฟล์เสียง");
  if (buf.length > MAX_AUDIO) throw new Error("ไฟล์เสียงใหญ่เกินไป (เกิน 20 MB)");

  /* FormData ของ Node 18+ — ไม่ต้องลงไลบรารีเพิ่ม */
  const form = new FormData();
  form.append("file", new Blob([buf], { type: mime || "audio/webm" }), filename || "voice.webm");
  form.append("model", WHISPER);
  /* บอกภาษาไว้ก่อน = แม่นขึ้นและเร็วขึ้น (ไม่ต้องเดาภาษา) */
  form.append("language", "th");
  form.append("response_format", "json");

  const r = await axios.post("https://api.groq.com/openai/v1/audio/transcriptions", form, {
    headers: { Authorization: "Bearer " + GROQ_KEY() },
    timeout: 120000,
    maxBodyLength: Infinity,
  });
  return { text: String((r.data && r.data.text) || "").trim() };
}

/* ── 👁 อ่านรูป / ไฟล์ ─────────────────────────────────────────────── */

/**
 * ให้ Gemini ดูไฟล์แล้วตอบคำถาม
 * @param {Array<{buf:Buffer, mime:string, name:string}>} files
 * @param {string} prompt คำถาม/คำสั่งของคน
 */
async function readFiles(files, prompt) {
  if (!GEM_KEY()) throw new Error("ยังไม่ได้ตั้งกุญแจอ่านรูปที่เซิร์ฟเวอร์ (GEMINI_API_KEY)");
  const list = (Array.isArray(files) ? files : []).filter((f) => f && f.buf && f.buf.length);
  if (!list.length) throw new Error("ไม่มีไฟล์");

  const parts = [];
  for (const f of list) {
    if (f.buf.length > MAX_FILE) throw new Error("ไฟล์ " + (f.name || "") + " ใหญ่เกิน 12 MB");
    if (!canRead(f.mime)) throw new Error("อ่านไฟล์ชนิด " + (f.mime || "นี้") + " ไม่ได้ครับ");
    parts.push({ inline_data: { mime_type: f.mime, data: f.buf.toString("base64") } });
  }
  parts.push({
    text: (String(prompt || "").trim() || "ช่วยดูไฟล์นี้แล้วสรุปให้หน่อย") +
      "\n\n(ตอบเป็นภาษาไทย กระชับ ไม่เกิน 6 บรรทัด ภาษาไทยไม่ใส่จุดท้ายประโยค " +
      "ถ้าเห็นตัวเลขหรือข้อความสำคัญในไฟล์ ให้อ่านออกมาตรงๆ ห้ามเดา)",
  });

  let lastErr = null;
  for (const model of VISION) {
    try {
      const r = await axios.post(
        "https://generativelanguage.googleapis.com/v1beta/models/" + model + ":generateContent",
        { contents: [{ parts }] },
        { headers: { "Content-Type": "application/json", "x-goog-api-key": GEM_KEY() },
          timeout: 120000, maxBodyLength: Infinity },
      );
      const text = ((((r.data || {}).candidates || [])[0] || {}).content || {}).parts
        ?.map((p) => p.text || "").join("").trim();
      if (text) return { text, model };
      lastErr = new Error("อ่านได้แต่ไม่มีคำตอบกลับมา");
    } catch (e) {
      lastErr = e;
      const st = e?.response?.status;
      /* 404 = รุ่นนี้ถูกปลดแล้ว · 429 = โควตาเต็ม ⇒ ทั้งคู่ลองรุ่นถัดไปได้ */
      if (st && st !== 404 && st !== 429 && st !== 503) break;
    }
  }
  const st = lastErr?.response?.status;
  throw new Error(
    st === 429 ? "โควตาอ่านรูปเต็มชั่วคราว ลองใหม่อีกสักครู่ครับ"
    : st === 400 ? "ไฟล์นี้อ่านไม่ได้ครับ (อาจเสียหรือรูปแบบไม่รองรับ)"
    : (lastErr && lastErr.message) || "อ่านไฟล์ไม่สำเร็จ",
  );
}

module.exports = { transcribe, readFiles, canRead, READABLE, MAX_AUDIO, MAX_FILE, WHISPER, VISION };
