/**
 * axis-teach.js — คำศัพท์ที่ทีมสอน A.X.I.S. เอง
 *
 * ภูม 2026-12-21: เลือก *"ตอบผิดแล้วสอนได้ทันที"*
 *   (ต่อจาก *"ให้มันจดคำที่ฟังไม่ออกไว้ด้วย"* — จดแล้วต้องสอนได้ ไม่งั้นสมุดก็แค่กองไว้เฉยๆ)
 *
 * 🔑 ต่างจากไฟล์ข้างเคียงยังไง
 *    axis-words.js   = ศัพท์ที่เขียนไว้ใน git (อ่านอย่างเดียว · deploy ไปด้วย)
 *    axis-unknown.js = คำที่มันฟังไม่ออก (จดเอง · ไว้ดูว่าควรสอนอะไร)
 *    axis-teach.js   = คำที่คน **สอน** ระหว่างใช้งาน (เขียนได้ · อยู่ในฐาน · มีผลทันทีไม่ต้องรอ deploy)
 *    axis-memory.js  = เรื่องที่สั่งให้จำ (ข้อเท็จจริง — ไม่ใช่คำแปล)
 *
 * 🔒 คำที่สอนเป็น **ของกลางทั้งทีม** ตั้งแต่แรก
 *    เพราะศัพท์โกดังคือภาษาที่ทุกคนใช้ร่วมกัน สอนแล้วควรได้ประโยชน์ทั้งทีม
 *    (ต่างจากความจำที่ตั้งต้นเป็นของส่วนตัว)
 */

const MAX_WORD = 40;
const MAX_MEANS = 200;
/** เพดานทั้งทีม — เกินแล้วคำใบ้ยาวจนสมองอ่านไม่ไหว */
const MAX_WORDS = 300;
/** ใส่ในคำใบ้ได้กี่คำต่อการถาม 1 ครั้ง */
const HINT_MAX = 8;

const norm = (s) => String(s == null ? "" : s).toLowerCase().replace(/\s+/g, " ").trim();

/**
 * 🧹 ตัดขยะก่อนบันทึก — คืน null ถ้าใช้ไม่ได้
 *
 * 🪤 คำที่สั้นเกิน 1 ตัวอักษรห้ามรับ — จะไปโผล่ในทุกคำถาม (คำใบ้เละ)
 */
function cleanTeach(word, means) {
  const w = String(word == null ? "" : word).replace(/\s+/g, " ").trim().slice(0, MAX_WORD);
  const m = String(means == null ? "" : means).replace(/\s+/g, " ").trim().slice(0, MAX_MEANS);
  if (w.length < 2 || !m) return null;
  return { word: w, means: m };
}

/**
 * 🔎 คำที่สอนไว้ ที่โผล่ในคำถามนี้
 *
 * @param {Array} taught [{word, means}]
 * @returns {Array} เฉพาะที่เกี่ยว เรียงคำยาวก่อน (คำยาวเจาะจงกว่า)
 */
function matchTaught(taught, question) {
  const q = norm(question);
  if (!q) return [];
  return (Array.isArray(taught) ? taught : [])
    .filter((t) => t && t.word && q.includes(norm(t.word)))
    .sort((a, b) => String(b.word).length - String(a.word).length)
    .slice(0, HINT_MAX);
}

/**
 * 📝 คำใบ้ที่ส่งให้สมอง — ว่างเปล่าถ้าไม่มีคำไหนเกี่ยว
 *
 * 🔑 บอกว่า "ทีมสอนไว้" ไม่ใช่ "เป็นความจริง" — เป็นภาษาของทีมนี้ ไม่ใช่ความรู้สากล
 */
function teachHint(taught, question) {
  const hit = matchTaught(taught, question);
  if (!hit.length) return "";
  return (
    "\n\n📖 ศัพท์ที่ทีมสอนไว้ (ใช้ตีความคำถามนี้):\n" +
    hit.map((t) => "• \"" + t.word + "\" = " + t.means).join("\n")
  );
}

/* ════════════════════════════════════════════════════════════
 * 🗄 ตัวเก็บลงฐาน
 * ════════════════════════════════════════════════════════════ */

function createTeach(supabase, unknown) {
  const TABLE = "axis_word";
  /* ⚡ คำศัพท์เปลี่ยนไม่บ่อย แต่ถูกอ่านทุกคำถาม ⇒ แคชไว้ 60 วิ
        ไม่แคช = ยิงฐานทุกครั้งที่มีคนถาม (ช้าโดยไม่จำเป็น) */
  let cache = null;
  let cacheAt = 0;
  const TTL = 60 * 1000;

  async function all(force) {
    const now = Date.now();
    if (!force && cache && now - cacheAt < TTL) return cache;
    const { data, error } = await supabase.from(TABLE)
      .select("word,means,taught_by,made_at")
      .order("made_at", { ascending: false })
      .limit(MAX_WORDS);
    if (error) throw new Error(error.message || "อ่านคลังศัพท์ไม่ได้");
    cache = Array.isArray(data) ? data : [];
    cacheAt = now;
    return cache;
  }

  /** คำใบ้สำหรับคำถามนี้ — พังก็เงียบ (คำตอบสำคัญกว่าคำใบ้) */
  async function hintFor(question) {
    try { return teachHint(await all(), question); }
    catch (e) { console.error("[axis-teach/hint]", (e && e.message) || e); return ""; }
  }

  /**
   * 📚 สอนคำใหม่ — สอนซ้ำคำเดิม = ทับความหมายเก่า
   *
   * 🔑 สอนแล้วลบออกจากสมุด "คำที่ฟังไม่ออก" ด้วย — ไม่งั้นสมุดค้างคำที่แก้ไปแล้ว
   */
  async function teach(word, means, by) {
    const c = cleanTeach(word, means);
    if (!c) throw new Error("ต้องบอกทั้งคำและความหมาย (คำต้องยาวอย่างน้อย 2 ตัวอักษร)");

    const { data } = await supabase.from(TABLE).select("id").eq("word", c.word).limit(1);
    const row = (data || [])[0];
    const by2 = String(by || "").slice(0, 80) || null;

    if (row) {
      const { error } = await supabase.from(TABLE)
        .update({ means: c.means, taught_by: by2, made_at: new Date().toISOString() })
        .eq("id", row.id);
      if (error) throw new Error(error.message || "สอนไม่สำเร็จ");
    } else {
      const { error } = await supabase.from(TABLE)
        .insert({ word: c.word, means: c.means, taught_by: by2 });
      if (error) throw new Error(error.message || "สอนไม่สำเร็จ");
    }

    cache = null;                                     /* คำใหม่ต้องมีผลทันที ไม่รอแคชหมดอายุ */
    if (unknown && unknown.forget) {
      try { await unknown.forget(c.word); } catch (e) { /* ลบไม่ได้ก็ไม่เป็นไร */ }
    }
    return { ...c, แก้ของเดิม: Boolean(row) };
  }

  /** 📋 คำที่ทีมสอนไว้ทั้งหมด */
  async function list(limit) {
    const max = Number(limit) > 0 ? Math.min(Number(limit), 100) : 30;
    return (await all(true)).slice(0, max).map((r) => ({
      คำ: r.word, หมายถึง: r.means, ใครสอน: r.taught_by || "", เมื่อ: r.made_at || "",
    }));
  }

  /** 🧹 ลบคำที่สอนผิด */
  async function unteach(word) {
    const w = String(word || "").trim().slice(0, MAX_WORD);
    if (!w) return 0;
    const { error } = await supabase.from(TABLE).delete().eq("word", w);
    if (error) throw new Error(error.message || "ลบไม่สำเร็จ");
    cache = null;
    return 1;
  }

  return { all, hintFor, teach, list, unteach };
}

module.exports = { cleanTeach, matchTaught, teachHint, createTeach, MAX_WORD, MAX_MEANS, HINT_MAX };
