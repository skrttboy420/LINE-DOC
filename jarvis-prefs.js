/**
 * jarvis-prefs.js — ตั้งค่า JARVIS รายคน (ตัวตัดสินล้วน ไม่แตะฐาน)
 *
 * ภูม 2026-12-17: *"อยากให้มีปุ่มตั้งค่า javis ด้วยได้มั้ย เป็นปุ่มเปิด-ปิดการสรุปงาน
 *                   ไรงี้อะจะได้ไม่ต้องมาตั้งบ่อยๆ"* + *"ปุ่ม ให้ javis แจ้งเตือนผ่านไลน์มั้ย"*
 *
 * 🔑 ตั้งค่า "ต่อคน" ไม่ใช่ต่อเครื่อง — ย้ายมือถือแล้วค่าตามไปด้วย
 *    ⇒ เก็บที่ bot_staff.jarvis_prefs (jsonb) ไม่ใช่ localStorage
 *
 * 🔒 ตัวนี้ **ไม่เชื่อค่าที่ส่งมาจากหน้าเว็บ** — คีย์แปลกปลอมทิ้งทั้งหมด
 *    ค่าที่ไม่ใช่ true/false แปลงเป็น true/false ให้ชัด (กัน "false" สตริงที่อ่านเป็นจริง)
 */

/** ค่าตั้งต้น — คนที่ไม่เคยตั้งอะไรเลยได้ชุดนี้ */
const DEFAULTS = Object.freeze({
  /** 👋 ทักตอนเปิดหน้า + สรุปของเข้าวันนี้ — ตั้งต้นเปิด (เป็นประโยชน์ตั้งแต่ครั้งแรก) */
  greet: true,
  /** 🔊 อ่านคำตอบออกเสียง — ตั้งต้นเปิด (เดิมเปิดค้างปิดไม่ได้ ตอนนี้ปิดได้) */
  voice: true,
  /** 💬 ส่งเรื่องสำคัญเข้าไลน์ส่วนตัว — ตั้งต้น **ปิด** (ไลน์เป็นพื้นที่ส่วนตัว ต้องขอก่อน) */
  line: false,
  /** 📱 เด้งแจ้งเตือนบนมือถือแบบแอป — ตั้งต้น **ปิด** (ต้องกดอนุญาตที่เครื่องก่อนอยู่แล้ว) */
  push: false,
});

/* 🔮 ชุดแต่งลูกแก้ว — ภูม 2026-12-18 *"อยากให้มันสามารถเปลี่ยนได้หลายรูปแบบ"*
   ค่าเป็นข้อความ ไม่ใช่เปิด/ปิด ⇒ ต้องแยกออกจากสวิตช์ ไม่งั้นโดนแปลงเป็น true/false */
const ORBS = Object.freeze(["mesh", "orbit", "cross", "halo", "spiral", "random"]);
const ORB_DEFAULT = "mesh";

/* 📒 ของที่ตัวอื่นฝากไว้ในค่าตั้งเดียวกัน (ตัวเฝ้าจดว่าเตือนเลขไหนไปแล้ว เมื่อไหร่)
   🔴 ต้องขึ้นทะเบียนทีละตัวแบบนี้ ห้ามเปิดรับคีย์อะไรก็ได้ — หน้าเว็บจะยัดอะไรลงฐานก็ได้
   ต่างจาก 4 สวิตช์ตรงที่ **ไม่มีค่าตั้งต้น** ⇒ ไม่เคยจดก็ไม่มีคีย์นี้เลย */
const SIDE_KEYS = Object.freeze(["orb", "watchAt", "watchSeen", "voicePick"]);

const KEYS = Object.keys(DEFAULTS);

/** true/false ให้ชัด — "false" · "0" · "" ที่หลุดมาจากฟอร์ม ต้องเป็นเท็จ */
function asBool(v, fallback) {
  if (v === true || v === false) return v;
  if (v === 1 || v === 0) return Boolean(v);
  if (typeof v === "string") {
    const s = v.trim().toLowerCase();
    if (["true", "1", "on", "yes"].includes(s)) return true;
    if (["false", "0", "off", "no", ""].includes(s)) return false;
  }
  return fallback;
}

/** ค่าที่อ่านจากฐาน (หรือ null/ขยะ) → ชุดตั้งค่าที่ครบทุกคีย์เสมอ */
/** ชุดแต่งที่รู้จักเท่านั้น — ค่าแปลกปลอมกลับไปใช้ตั้งต้น */
/** 🔊 ค่าเสียงที่เลือกไว้ (ภูม 2026-12-20) — ค่าแปลกกลับไปใช้ตั้งต้น */
function asVoicePick(v) {
  const { cleanVoicePrefs } = require("./axis-voice");
  return cleanVoicePrefs(v);
}

function asOrb(v) {
  const s = String(v == null ? "" : v).trim().toLowerCase();
  return ORBS.includes(s) ? s : ORB_DEFAULT;
}

function normalizePrefs(raw) {
  const src = raw && typeof raw === "object" && !Array.isArray(raw) ? raw : {};
  const out = {};
  for (const k of KEYS) out[k] = asBool(src[k], DEFAULTS[k]);
  /* 🔴 ภูม 2026-12-18: เดิมทิ้งทุกคีย์ที่ไม่ใช่ 4 สวิตช์
        ⇒ ของที่ตัวเฝ้าจดไว้หายทุกครั้งที่ใครกดบันทึก แล้วเตือนซ้ำเรื่องเดิมทุกรอบ
     ✅ คีย์ในทะเบียนเก็บไว้ แต่เฉพาะตอนที่มีค่าจริง (ไม่เคยมีก็ไม่ต้องเกิดคีย์) */
  for (const k of SIDE_KEYS) {
    if (src[k] === undefined || src[k] === null) continue;
    out[k] = k === "orb" ? asOrb(src[k]) : k === "voicePick" ? asVoicePick(src[k]) : src[k];
  }
  return out;
}

/**
 * ค่าปัจจุบัน + สิ่งที่คนกดเปลี่ยน → ค่าใหม่
 * รับเฉพาะคีย์ที่รู้จัก · คีย์ที่ไม่ได้ส่งมา = ค่าเดิม (ไม่รีเซ็ตเป็นตั้งต้น)
 */
function applyPrefs(current, patch) {
  const base = normalizePrefs(current);
  const p = patch && typeof patch === "object" && !Array.isArray(patch) ? patch : {};
  const out = { ...base };
  for (const k of KEYS) {
    if (Object.prototype.hasOwnProperty.call(p, k)) out[k] = asBool(p[k], base[k]);
  }
  /* คีย์ในทะเบียน — ส่งมาก็เขียนทับ ไม่ส่งก็คงของเดิม (ค่า null = เอาออก) */
  for (const k of SIDE_KEYS) {
    if (!Object.prototype.hasOwnProperty.call(p, k)) continue;
    if (p[k] === null || p[k] === undefined) { delete out[k]; continue; }
    out[k] = k === "orb" ? asOrb(p[k]) : k === "voicePick" ? asVoicePick(p[k]) : p[k];
  }
  return out;
}

/** เปลี่ยนจริงไหม — ไม่เปลี่ยนก็ไม่ต้องเขียนฐาน */
function prefsChanged(before, after) {
  const a = normalizePrefs(before), b = normalizePrefs(after);
  if (KEYS.some((k) => a[k] !== b[k])) return true;
  /* 🔴 คีย์ในทะเบียนเปลี่ยนก็ต้องนับว่าเปลี่ยน
        ไม่งั้นตัวเฝ้าจดอะไรก็ไม่เคยถูกบันทึกลงฐานเลย */
  for (const k of SIDE_KEYS) {
    if (JSON.stringify(a[k]) !== JSON.stringify(b[k])) return true;
  }
  return false;
}

module.exports = { DEFAULTS, KEYS, SIDE_KEYS, ORBS, ORB_DEFAULT, normalizePrefs, applyPrefs, prefsChanged, asBool, asOrb };
