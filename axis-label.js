/**
 * 🏷 อ่านป้ายบนกล่อง → ดึงเลขแทรคออกมา — ภูม 2026-12-19
 *
 * ภูม: *"ถ่ายรูปป้ายแล้วถามได้"* — ถ่ายป้ายหน้ากล่อง แล้ว AXIS บอกเลยว่า
 * ของใคร อยู่ชั้นไหน ยิงรับเข้าหรือยัง
 *
 * 🔑 ทางเดิน: รูป → ตัวอ่านรูป (Gemini) → **ตรงนี้** ดึงเลขแทรค → หน้าเว็บถาม AXIS ต่อ
 *    ⇒ ได้คำตอบเต็มรูปแบบเหมือนพิมพ์ถามเอง โดยไม่ต้องแก้สมองเลย
 */

/** คำสั่งที่ส่งให้ตัวอ่านรูป — ขอเฉพาะเลข ไม่เอาคำบรรยาย */
const LABEL_PROMPT =
  "นี่คือป้ายติดกล่องพัสดุ อ่านเลขแทรคกิ้ง (Tracking No.) กับรหัสลูกค้า (ขึ้นต้นด้วย PR หรือ PW) " +
  "ที่เห็นในรูปออกมาให้หมด\n" +
  "ตอบเป็นรายการสั้นๆ บรรทัดละตัว ไม่ต้องบรรยายอะไรเพิ่ม เช่น\n" +
  "TRACK: SF1580047242488\nCODE: PR1156\n" +
  "ถ้าอ่านไม่ออกหรือไม่มี ให้ตอบว่า ไม่พบ";

/* เลขแทรคจริงในระบบ: ตัวอักษร+ตัวเลข ยาว 8-24 · มีตัวเลขอย่างน้อย 6 ตัว
   (กันไปจับคำทั่วไปอย่าง "WAREHOUSE" หรือเลขน้ำหนัก "12.5") */
const TRACK_RE = /\b[A-Z]{0,4}\d[A-Z0-9]{7,23}\b/g;
const CODE_RE = /\b(PR|PW)[A-Z0-9]{1,12}\b/g;

/**
 * ดึงเลขแทรค + รหัสลูกค้า จากข้อความที่ตัวอ่านรูปตอบกลับมา
 * @param {string} text
 * @returns {{tracks: string[], codes: string[]}}
 */
function pickFromLabel(text) {
  const t = String(text == null ? "" : text).toUpperCase().replace(/[^\w\s:/-]/g, " ");
  const tracks = [];
  const codes = [];
  const seenT = new Set();
  const seenC = new Set();

  for (const m of t.matchAll(CODE_RE)) {
    const v = m[0];
    if (!seenC.has(v)) { seenC.add(v); codes.push(v); }
  }
  for (const m of t.matchAll(TRACK_RE)) {
    const v = m[0];
    /* รหัสลูกค้าไม่ใช่เลขแทรค */
    if (seenC.has(v)) continue;
    /* 🪤 ต้องมีตัวเลข **ติดกัน** 6 ตัวขึ้นไป — ไม่ใช่แค่นับรวม
          เทสจับได้: ขนาดกล่อง "40X39X21" มีเลข 6 ตัวพอดี แต่กระจายเป็นกลุ่มละ 2
          ⇒ เคยถูกนับเป็นเลขแทรค (เลขแทรคจริงเรียงติดกันยาวเสมอ) */
    if (!/\d{6,}/.test(v)) continue;
    if (!seenT.has(v)) { seenT.add(v); tracks.push(v); }
  }
  return { tracks: tracks.slice(0, 10), codes: codes.slice(0, 5) };
}

/**
 * ประกอบคำถามที่จะส่งให้ AXIS ต่อ — เหมือนคนพิมพ์ถามเอง
 * @returns {string|null} null = อ่านอะไรไม่ได้เลย
 */
function askFromLabel(found) {
  const tracks = (found && found.tracks) || [];
  const codes = (found && found.codes) || [];
  if (tracks.length) {
    return "แทรค " + tracks.join(", ") + " เป็นของใคร อยู่ชั้นไหน ยิงรับเข้าแล้วหรือยัง";
  }
  if (codes.length) {
    return codes.join(", ") + " มีของอยู่ชั้นไหนบ้าง";
  }
  return null;
}

module.exports = { LABEL_PROMPT, pickFromLabel, askFromLabel, TRACK_RE, CODE_RE };
