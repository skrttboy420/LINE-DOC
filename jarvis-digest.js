/**
 * jarvis-digest.js — สรุปงาน "วันนี้ / เมื่อวาน" (ตัวตัดสินล้วน ไม่แตะฐาน ไม่ยิงเน็ต)
 *
 * ภูม 2026-12-17: *"ทำเป็นให้สามารถถามได้ \"สรุปงานวันนี้\" กับ \"สรุปงานเมื่อวาน\" ให้ด้วยได้มั้ย"*
 *
 * 🔑 ท่อของเข้าฝั่ง Pacred รับแค่ `days=N` (= ย้อนหลัง N วัน **รวมวันนี้**)
 *    ไม่มีทางขอ "เฉพาะเมื่อวาน" ตรงๆ
 *    ⇒ เมื่อวาน = (ยอด 2 วัน) − (ยอดวันนี้) — ลบเอา ไม่ต้องแก้ฝั่ง Pacred ไม่ต้องรอ deploy
 *
 * 🪤 ยิงท่อ 2 ครั้ง = ข้อมูลอาจขยับระหว่างทาง (ของเพิ่งถึงไทยพอดี)
 *    ⇒ ผลลบที่ติดลบให้ตัดเป็น 0 เสมอ — เลขติดลบบนจอหลอกตาหนักกว่าเลขขาดนิดหน่อย
 */

const FIELDS = ["tracks", "boxes", "weightKg", "cbm"];

const num = (v) => {
  const n = Number(v);
  return Number.isFinite(n) ? n : 0;
};

/** ตัวเลขฝั่งเดียว (โกดังจีน หรือ โกดังไทย) ให้ครบทุกช่องเสมอ */
function sideOf(raw) {
  const s = raw && typeof raw === "object" ? raw : {};
  const out = {};
  for (const f of FIELDS) out[f] = num(s[f]);
  return out;
}

/** ยอดช่วงกว้าง − ยอดช่วงแคบ = ยอดของวันที่หายไป · ติดลบตัดเป็น 0 */
function subtractSide(wide, narrow) {
  const a = sideOf(wide), b = sideOf(narrow);
  const out = {};
  for (const f of FIELDS) out[f] = Math.max(0, roundish(a[f] - b[f]));
  return out;
}

/** กัน 0.30000000000000004 จากการลบทศนิยม — คิว/กิโลใช้ทศนิยม 2 ตำแหน่งพอ */
function roundish(n) {
  return Math.round(n * 100) / 100;
}

/**
 * ผลดิบจากท่อ (days=1 และ days=2) → ยอดวันนี้ + ยอดเมื่อวาน
 * @param {object} one  ผลของ days=1 — { china, thai, day }
 * @param {object} two  ผลของ days=2 (ไม่มีก็ได้ ⇒ เมื่อวานเป็น null)
 */
function digestOf(one, two) {
  const d1 = one && typeof one === "object" ? one : {};
  const today = { china: sideOf(d1.china), thai: sideOf(d1.thai) };
  if (!two || typeof two !== "object") return { day: d1.day || null, today, yesterday: null };
  return {
    day: d1.day || null,
    today,
    yesterday: { china: subtractSide(two.china, d1.china), thai: subtractSide(two.thai, d1.thai) },
  };
}

const fmt = (v) => Number(v || 0).toLocaleString("th-TH", { maximumFractionDigits: 2 });

/** ฝั่งเดียวเป็นคำพูด — ไม่มีของเลยคืนค่าว่าง (ให้ตัวเรียกตัดสินว่าจะพูดยังไง) */
function sideText(label, s) {
  const x = sideOf(s);
  if (x.boxes <= 0 && x.tracks <= 0) return "";
  const bits = [];
  if (x.boxes > 0) bits.push(fmt(x.boxes) + " กล่อง");
  if (x.tracks > 0) bits.push(fmt(x.tracks) + " แทรค");
  if (x.cbm > 0) bits.push(fmt(x.cbm) + " คิว");
  if (x.weightKg > 0) bits.push(fmt(x.weightKg) + " กิโล");
  return label + " " + bits.join(" · ");
}

/**
 * สรุปเป็นประโยคพูด
 * @param {object} part  { china, thai } ของวันที่ต้องการ
 * @param {string} when  คำนำหน้า เช่น "วันนี้" / "เมื่อวาน"
 */
function digestText(part, when) {
  const w = String(when || "").trim();
  if (!part) return w ? "ยังดูยอด" + w + "ไม่ได้ครับ" : "ยังดูยอดไม่ได้ครับ";
  const lines = [sideText("โกดังไทยเข้า", part.thai), sideText("โกดังจีนเข้า", part.china)].filter(Boolean);
  if (!lines.length) return (w ? w : "ช่วงนี้") + "ยังไม่มีของเข้าครับ";
  return (w ? w : "") + lines.join(" · ") + " ครับ";
}

/** คนถามถึงวันไหน — "เมื่อวาน" · "เมื่อวานนี้" · "yesterday" = เมื่อวาน · ที่เหลือ = วันนี้ */
function whenOf(ask) {
  const s = String(ask || "").toLowerCase();
  return /เมื่อวาน|เมื่อวานนี้|yesterday/.test(s) ? "yesterday" : "today";
}

module.exports = { FIELDS, sideOf, subtractSide, digestOf, digestText, sideText, whenOf };
