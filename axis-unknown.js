/**
 * axis-unknown.js — สมุดจดคำที่ A.X.I.S. "ฟังไม่ออก"
 *
 * ภูม 2026-12-21: *"เอาเลย ให้มันจดคำที่ฟังไม่ออกไว้ด้วย"*
 *   (ต่อจากคำถามว่า *"แกเข้าใจมนุษย์มั้ยอะ ว่าแต่ละคนมันก็ใช้ศัพท์การพูดต่างกัน …
 *    ยิ่งคนไทยยิ่งคำศัพท์เยอะเลยอะ"*)
 *
 * 🔑 ปัญหาที่แก้
 *    คลังศัพท์ใน axis-words.js ผมนั่ง "เดา" เองว่าคนจะพูดคำไหน
 *    ⇒ คำที่คนใช้จริงแต่ผมนึกไม่ถึง จะเงียบหายไปตลอดกาล ไม่มีใครรู้ว่ามันพลาด
 *    สมุดเล่มนี้จดไว้เงียบๆ แล้วภูมเปิดดูได้ว่า "อาทิตย์นี้มีคำไหนที่มันไม่เข้าใจ"
 *    → เติมเข้า axis-words.js → รอบหน้ามันฉลาดขึ้นเอง โดยไม่ต้องรอผมเดา
 *
 * 🔒 ไม่ใช่ความจำ (axis-memory) — คนละเรื่องกัน
 *    memory  = สิ่งที่คน "สั่งให้จำ" (คนตั้งใจ · เอาไปตอบได้)
 *    unknown = สิ่งที่ระบบ "จดเอง" ว่าฟังไม่ออก (คนไม่รู้ตัว · ไม่เอาไปตอบ)
 *
 * 🪤 กลบเบอร์โทรก่อนจดเสมอ — คำถามจริงมีเบอร์ลูกค้าปนได้
 *    และเบอร์ไม่ได้ช่วยอะไรเลยในการดูว่า "คนใช้ศัพท์คำไหน"
 */

const { asksFromWords, routeFromWords } = require("./axis-words");

/** ยาวสุดที่จด — ยาวกว่านี้คือเล่าเรื่อง ไม่ใช่คำถามสั้นๆ ที่เอาไปทำศัพท์ได้ */
const MAX_ASK = 200;

/** สั้นกว่านี้ไม่จด — "ครับ" "ok" "อืม" ไม่ใช่คำถาม */
const MIN_ASK = 4;

/**
 * 💬 คำทักทาย/คุยเล่น — ไม่นับว่าฟังไม่ออก
 *
 * 🪤 ถ้าไม่กรองพวกนี้ออก สมุดจะเต็มไปด้วย "สวัสดี" "ขอบคุณ" "เก่งมาก"
 *    จนมองไม่เห็นคำศัพท์งานจริงที่มันพลาด
 */
const CHITCHAT = [
  /^(สวัสดี|หวัดดี|ดีครับ|ดีค่ะ|ฮัลโหล|hello|hi|hey)(?![a-zA-Z])/i,
  /^(ขอบคุณ|ขอบใจ|thank|thx)(?![a-zA-Z])/i,
  /^(เก่ง|ดีมาก|เยี่ยม|สุดยอด|โอเค|โอเคร|ok|okay)(?![a-zA-Z])/i,
  /^(ไม่มีอะไร|เปล่า|ลืมไปแล้ว|ช่างมัน)(?![a-zA-Z])/i,
  /^(ทดสอบ|เทส|test)(?![a-zA-Z])/i,
  /(เป็นไงบ้าง|สบายดี|กินข้าวยัง|ทำอะไรอยู่)/i,
  /^(แกคือใคร|คุณคือใคร|ชื่ออะไร|ทำอะไรได้บ้าง|ช่วยอะไรได้)/i,
];

/** เลขที่ระบบรู้จัก — มีอย่างใดอย่างหนึ่ง = มันมีที่จับแล้ว ไม่ใช่ "ฟังไม่ออก" */
const HAS_CODE = [
  /\b(PR|PW)[A-Z0-9]{1,12}\b/i,           /* รหัสลูกค้า */
  /\b(GZE|GZS|YWS)-?\s?\d{6}\b/i,          /* เลขตู้ */
  /\b\d{6,}\b/,                            /* เลขแทรค (6 หลักขึ้นไป) */
];

/**
 * 🧹 คำเติมที่ไม่ได้บอกความหมาย — ถอดก่อนทำคีย์
 *
 * ภูมลองแล้วเห็นว่า "ล็อตนี้วางผิดโซน" กับ "ล็อตเมื่อวานวางผิดโซน" แยกเป็น 2 แถว
 * ทั้งที่เป็นคำถามแบบเดียวกัน ⇒ สมุดอ่านยาก มองไม่เห็นว่าคำไหนเจอบ่อยจริง
 *
 * 🪤 ตัดเฉพาะคำลงท้าย + สรรพนามชี้ — ห้ามตัดคำบอกสถานะ ("ยัง" · "แล้ว" · "ไหม")
 *    เพราะนั่นคือตัวบอกว่าเขาถามอะไร ตัดทิ้ง = คำถามคนละเรื่องรวมกันมั่ว
 */
/**
 * 🧹 คำเติมที่ตัดได้ **ทุกตำแหน่ง** — ไทยเขียนติดกัน คำเติมจึงโผล่กลางประโยคได้
 *    ("ตู้นี้มากี่คิว" เป็นคำเดียวในสายตาโปรแกรม)
 *
 * 🔑 คีย์ตัวนี้ใช้ **จัดกลุ่มอย่างเดียว ไม่เอาไปโชว์** (ที่โชว์คือประโยคเต็มในช่อง ask)
 *    ⇒ ตัดเกินนิดหน่อยไม่เสียหาย ตราบใดที่ไม่รวมคำถามคนละเรื่องเข้าด้วยกัน
 */
const STOP_ANY = [
  "พวกนี้", "พวกนั้น", "นี้", "นี่", "นั้น", "นั่น", "เนี่ย", "มัน", "พวก",
  "ครับ", "ค่ะ", "ฮะ", "จ้า", "จ้ะ", "หน่อย",
];

/**
 * 🧹 คำที่ตัดเฉพาะ **ท้ายสุด** — ตัดกลางประโยคจะไปกินคำอื่น
 *    ("ขอ" กลางคำกินคำว่า "ขอนแก่น" · "ที" กินคำว่า "ทีละ")
 */
const STOP_END = ["นะ", "น่ะ", "อะ", "หละ", "ล่ะ", "ละ", "เอ่อ", "ที", "คะ", "คับ"];

/**
 * 🪤 ห้ามตัดคำบอกสถานะ ("ยัง" · "แล้ว" · "ไหม") — นั่นคือตัวบอกว่าเขาถามอะไร
 *    ตัดทิ้ง = "ตู้มาถึงยัง" กับ "ตู้มาถึงแล้ว" กลายเป็นคำถามเดียวกัน ทั้งที่คนละเรื่อง
 */
function stripFiller(word) {
  let w = String(word || "");
  for (const f of STOP_ANY) w = w.split(f).join("");
  let changed = true;
  while (changed && w) {
    changed = false;
    for (const f of STOP_END) {
      if (w === f) { w = ""; changed = true; break; }
      if (w.length > f.length && w.endsWith(f)) { w = w.slice(0, -f.length); changed = true; break; }
    }
  }
  return w;
}

/**
 * 🧹 ล้างคำถามก่อนจด
 *   - กลบเบอร์โทร 9–10 หลักที่ขึ้นต้น 0 (เบอร์ลูกค้า)
 *   - ยุบช่องว่าง · ตัดความยาว
 */
function cleanAsk(q) {
  let t = String(q == null ? "" : q).replace(/\s+/g, " ").trim();
  t = t.replace(/\b0\d{8,9}\b/g, "[เบอร์]");
  return t.slice(0, MAX_ASK);
}

/**
 * 🔑 คีย์ไว้ยุบคำถามที่ "เรื่องเดียวกัน" ให้เป็นแถวเดียว
 *
 *   "ตู้ 261214-1 มากี่คิว"  กับ  "ตู้ 261202-1 มากี่คิว"
 *   = คำถามเดียวกัน คนละตู้ ⇒ ควรนับเป็นคำเดียวกันที่เจอ 2 ครั้ง
 *   ⇒ ถอดตัวเลขออกก่อนทำคีย์
 */
function askKey(q) {
  return cleanAsk(q)
    .toLowerCase()
    .replace(/\[เบอร์\]/g, " ")
    .replace(/[0-9๐-๙]+/g, " ")
    .replace(/[^\u0E00-\u0E7Fa-z\s]/g, " ")
    .replace(/\s+/g, " ")
    .split(" ")
    .map(stripFiller)
    .filter(Boolean)
    .join(" ")
    .trim();
}

/** คุยเล่นหรือเปล่า */
function isChitchat(q) {
  const t = cleanAsk(q);
  return CHITCHAT.some((re) => re.test(t));
}

/** มีเลขที่ระบบจับได้ไหม */
function hasKnownCode(q) {
  const t = cleanAsk(q);
  return HAS_CODE.some((re) => re.test(t));
}

/**
 * 🎯 ตัวตัดสิน — คำถามนี้ "ฟังไม่ออก" หรือเปล่า
 *
 * คืน { unknown, why } — why ไว้ดูย้อนหลังว่าทำไมถึง (ไม่) จด
 *
 * จดเมื่อครบทุกข้อ:
 *   ① โหมดต่อระบบเปิดอยู่ (ถามเรื่องงาน — ไม่ใช่ถามความรู้ทั่วไป)
 *   ② ยาวพอจะเป็นคำถาม
 *   ③ ไม่ใช่คำทักทาย/คุยเล่น
 *   ④ ไม่ติดศัพท์งานในคลังเลย (ไม่รู้ว่าถามเรื่องอะไร + ไม่รู้ว่าทางไหน)
 *   ⑤ ไม่มีเลข PR / แทรค / ตู้ ให้จับ
 *   ⑥ AI ไม่ได้หยิบข้อมูลงานมาตอบเลย (ไม่เรียกเครื่องมือไหนสักตัว)
 *
 * 🪤 ข้อ ⑥ สำคัญที่สุด — ถึงจะไม่ติดคลังศัพท์ ถ้า AI ยังเดาถูกจนเรียกเครื่องมือได้
 *    ก็แปลว่า "เข้าใจแล้ว" ไม่ต้องจด (ไม่งั้นสมุดจะเต็มไปด้วยคำที่มันทำได้อยู่แล้ว)
 */
function judgeAsk(question, opts) {
  const o = opts || {};
  const t = cleanAsk(question);
  const no = (why) => ({ unknown: false, why });

  if (!o.pacredOn) return no("ไม่ได้ต่อระบบ");
  if (t.length < MIN_ASK) return no("สั้นเกิน");
  if (isChitchat(t)) return no("คุยเล่น");

  const asks = asksFromWords(t);
  const route = routeFromWords(t);
  if (asks.length || route) return no("ติดคลังศัพท์แล้ว");
  if (hasKnownCode(t)) return no("มีเลขให้จับ");

  const used = Array.isArray(o.usedTools) ? o.usedTools.filter(Boolean) : [];
  if (used.length) return no("เรียกเครื่องมือได้: " + used.join(" · "));

  return { unknown: true, why: "ไม่ติดศัพท์ ไม่มีเลข ไม่ได้หยิบข้อมูลงาน" };
}

/**
 * 📋 สรุปคำที่ฟังไม่ออก — เอาไปโชว์/ตอบ
 *
 * rows = แถวจากฐาน [{ ask, ask_key, hits, last_at, last_by }]
 * คืนรายการเรียง "เจอบ่อยสุดก่อน" พร้อมตัวอย่างประโยค
 */
function topUnknown(rows, limit) {
  const list = Array.isArray(rows) ? rows : [];
  const max = Number(limit) > 0 ? Number(limit) : 20;
  return list
    .slice()
    .sort((a, b) => (Number(b && b.hits) || 0) - (Number(a && a.hits) || 0))
    .slice(0, max)
    .map((r) => ({
      ตัวอย่างที่คนถาม: String((r && r.ask) || ""),
      เจอกี่ครั้ง: Number((r && r.hits) || 0),
      ครั้งล่าสุด: String((r && r.last_at) || ""),
      ใครถามล่าสุด: String((r && r.last_by) || ""),
    }));
}

/* ════════════════════════════════════════════════════════════
 * 🗄 ตัวเก็บลงฐาน — ส่วนที่แตะ Supabase
 *    (ข้างบนเป็นตรรกะล้วน เทสได้โดยไม่ต้องมีฐาน · แบบเดียวกับ axis-memory.js)
 * ════════════════════════════════════════════════════════════ */

function createUnknown(supabase) {
  const TABLE = "axis_unknown";

  /**
   * 📓 จดคำที่ฟังไม่ออก — เจอซ้ำ = บวกจำนวนครั้ง
   *
   * 🔒 "เงียบเสมอ" — จดไม่ได้ก็ไม่กระทบคำตอบที่คนรออยู่
   *    (คนถามไม่ควรเจอ error เพราะสมุดบันทึกมีปัญหา)
   */
  async function note(question, opts) {
    try {
      const j = judgeAsk(question, opts);
      if (!j.unknown) return { saved: false, why: j.why };

      const ask = cleanAsk(question);
      const k = askKey(question);
      if (!k) return { saved: false, why: "ไม่เหลือคำหลังล้าง" };

      const by = String((opts && opts.by) || "").slice(0, 80) || null;

      /* มีคีย์นี้แล้ว = บวกครั้ง · ยังไม่มี = จดใหม่
         🪤 2 คนถามคำเดียวกันพร้อมกันอาจนับขาด 1 — รับได้
            (นี่คือสมุดดูแนวโน้มศัพท์ ไม่ใช่ตัวเลขเงิน) */
      const { data } = await supabase.from(TABLE)
        .select("id,hits").eq("ask_key", k).limit(1);
      const row = (data || [])[0];

      if (row) {
        const hits = (Number(row.hits) || 0) + 1;
        await supabase.from(TABLE).update({
          ask, hits, last_at: new Date().toISOString(), last_by: by,
        }).eq("id", row.id);
        return { saved: true, hits };
      }

      await supabase.from(TABLE).insert({ ask, ask_key: k, hits: 1, last_by: by });
      return { saved: true, hits: 1 };
    } catch (e) {
      console.error("[axis-unknown/note]", (e && e.message) || e);
      return { saved: false, why: "จดไม่สำเร็จ" };
    }
  }

  /** 📋 คำที่ฟังไม่ออก เรียงเจอบ่อยสุดก่อน */
  async function list(limit) {
    const max = Number(limit) > 0 ? Math.min(Number(limit), 50) : 20;
    const { data, error } = await supabase.from(TABLE)
      .select("ask,ask_key,hits,last_at,last_by")
      .order("hits", { ascending: false })
      .limit(max);
    if (error) throw new Error(error.message || "อ่านสมุดไม่ได้");
    return topUnknown(data, max);
  }

  /**
   * 🧹 ลบคำที่แก้แล้วออกจากสมุด (สอนศัพท์คำนั้นแล้ว หรือเคลียร์เอง)
   *
   * 🪤 สมุดเก็บ**ทั้งประโยค** ไม่ใช่คำเดี่ยว — สอนคำว่า "ลงเฌอ" แล้วลบแบบตรงเป๊ะ
   *    จะไม่เจอแถว "ของลงเฌอยัง" ⇒ สมุดค้างคำที่แก้ไปแล้วตลอดกาล (ภูมลองแล้วเจอ 12-21)
   *    ⇒ ลบทุกแถวที่ **มีคำนี้อยู่**
   *
   * 🔒 คำสั้นกว่า 3 ตัวอักษรลบแบบตรงเป๊ะเท่านั้น — "มีคำนี้อยู่" กวาดแถวอื่นเสียหาย
   */
  async function forget(text) {
    const k = askKey(text);
    if (!k) return 0;
    const q = supabase.from(TABLE).delete();
    const { error } = k.length >= 3
      ? await q.ilike("ask_key", "%" + k + "%")
      : await q.eq("ask_key", k);
    if (error) throw new Error(error.message || "ลบไม่สำเร็จ");
    return 1;
  }

  return { note, list, forget };
}

module.exports = {
  cleanAsk, askKey, isChitchat, hasKnownCode, judgeAsk, topUnknown, createUnknown,
  CHITCHAT, MAX_ASK, MIN_ASK,
};
