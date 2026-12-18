/**
 * axis-memory.js — ความจำของ A.X.I.S. (สิ่งที่คนสั่งให้จำตอนใช้งาน)
 *
 * ภูม 2026-12-17: *"ถ้าผู้ใช้งานพิมพ์หรือสั่งให้จดจำ ก็ให้ javis จำในสิ่งที่เราให้จำ
 *                   แล้วเอาข้อมูลมาเก็บไว้งี้ได้มั้ย javis จะได้ฉลาดขึ้นด้วย"*
 *
 * 🔑 ต่างจาก axis-brain.js ตรงไหน
 *    brain  = ความรู้ที่เราเขียนไว้ใน git (อ่านอย่างเดียว · deploy ไปด้วย)
 *    memory = สิ่งที่คนบอกให้จำระหว่างคุย (เขียนได้ · อยู่ในฐาน)
 *
 * 🪤 ทำไมต้องอยู่ในฐาน ไม่ใช่ไฟล์
 *    Render ลบไฟล์ที่เขียนใหม่ทุกครั้งที่ deploy ⇒ จำแล้วลืมทุกรอบที่อัปเดตโค้ด
 *
 * 🔒 ตั้งต้นเป็น "ความจำส่วนตัว" — คนอื่นไม่เห็น
 *    สั่ง "จำไว้ให้ทุกคน" ถึงจะเป็นของกลาง (เพราะของกลางคนอื่นเห็นหมด)
 */

const MAX_TOPIC = 80;
const MAX_BODY = 1500;
/** เพดานต่อคน — เกินแล้วตัวเก่าสุดถูกลืม (ความจำไม่ควรโตไม่รู้จบ) */
const MAX_PER_PERSON = 200;
/* 🎯 คะแนนขั้นต่ำถึงจะนับว่าเกี่ยว — ต่ำกว่านี้คือบังเอิญมีตัวอักษรซ้ำกัน
   ไม่ตั้งไว้ = ถามเรื่องของเข้าแล้วมันหยิบความจำเรื่องเรทหยวนมาตอบ */
const MIN_SCORE = 20;

const norm = (s) => String(s || "").toLowerCase().replace(/[\s\-_.]+/g, " ").trim();

/** ตัดขยะ + จำกัดความยาว — คืน null ถ้าใช้ไม่ได้ */
function cleanMemory(topic, body) {
  const t = String(topic || "").replace(/\s+/g, " ").trim().slice(0, MAX_TOPIC);
  const b = String(body || "").trim().slice(0, MAX_BODY);
  if (!b) return null;
  /* ไม่ได้ตั้งหัวข้อมา = ใช้ประโยคแรกของเนื้อเป็นหัวข้อ
     🪤 ห้ามตัดที่จุดทศนิยม — "เรท 5.25" เคยกลายเป็นหัวข้อ "เรท 5" */
  const first = b.split(/\n|(?<![0-9])[.!?]|[.!?](?![0-9])/)[0].trim();
  return { topic: t || (first || b).slice(0, MAX_TOPIC), body: b };
}

/**
 * ซอยข้อความเป็นชิ้นสั้นๆ — **ตัวช่วยสำคัญสำหรับภาษาไทย**
 *
 * 🪤 ไทยไม่เว้นวรรคระหว่างคำ ⇒ แยกคำด้วยช่องว่างไม่ได้
 *    "เรทหยวนเท่าไหร่" เป็นคำเดียวในสายตาโปรแกรม ⇒ หา "เรทหยวน" ไม่เจอ
 *    ซอยเป็นชิ้นละ 3 ตัวอักษรแล้วเทียบ จับ "เรท" "รทห" "ทหย" ได้ครบ
 *    🪤 เคยใช้ชิ้นละ 4 — หยาบไป "วันนี้เรทเท่าไหร่" หา "เรทหยวน" ไม่เจอ
 *       เพราะชิ้น "เรทเ" ไม่ตรงกับ "เรทห" ทั้งที่คนหมายถึงเรื่องเดียวกัน
 */
function grams(s, n = 3, step = 1) {
  const out = [];
  for (let i = 0; i + n <= s.length; i += step) out.push(s.slice(i, i + n));
  return out;
}

/** ให้คะแนนความเกี่ยว — หัวข้อหนักกว่าเนื้อ */
function scoreMemory(m, q) {
  const nq = norm(q);
  if (!nq) return 0;
  const t = norm(m && m.topic), b = norm(m && m.body);
  let score = 0;

  /* ① หัวข้อโผล่ในคำถามเต็มๆ = ตรงที่สุด */
  if (t.length >= 3 && nq.includes(t)) score += 60;

  /* ② คำที่เว้นวรรคมาแล้ว (อังกฤษ · รหัสงาน · ตัวเลข) */
  for (const w of nq.split(" ").filter((x) => x.length > 2)) {
    if (t.includes(w)) score += 30;
    if (b.includes(w)) score += 8;
  }

  /* ③ ชิ้นภาษาไทย — จับคำที่ไม่ได้เว้นวรรค */
  const gs = grams(nq);
  if (gs.length) {
    let ht = 0, hb = 0;
    for (const g of gs) { if (t.includes(g)) ht += 1; else if (b.includes(g)) hb += 1; }
    /* เพดานไว้ ไม่งั้นคำถามยาวๆ ได้คะแนนพุ่งจนกลบตัวที่ตรงจริง */
    score += Math.min(ht, 6) * 10 + Math.min(hb, 6) * 3;
  }
  return score;
}

/** ค้นในรายการความจำ (ตัวตัดสินล้วน — เทสได้ ไม่แตะฐาน) */
function searchMemories(list, q, limit = 4) {
  const arr = Array.isArray(list) ? list : [];
  const scored = arr
    .map((m) => ({ ...m, score: scoreMemory(m, q) }))
    .filter((m) => m.score >= MIN_SCORE);
  scored.sort((a, b) => b.score - a.score || String(b.created_at || "").localeCompare(String(a.created_at || "")));
  return scored.slice(0, Math.max(1, limit));
}

/** คนสั่งว่า "จำไว้ให้ทุกคน" ไหม — ตั้งต้นคือส่วนตัว */
function wantsShared(text) {
  return /ทุกคน|ส่วนกลาง|ของกลาง|ทั้งทีม|everyone|shared/i.test(String(text || ""));
}

/**
 * ตัวต่อฐาน
 * @param {object} supabase ตัวต่อฐานของบอท (service_role)
 */
function createMemory(supabase) {
  const TABLE = "axis_memory";

  /** ความจำที่คนนี้เห็นได้ = ของตัวเอง + ของกลาง */
  async function mine(lineUserId, limit = 300) {
    const { data, error } = await supabase
      .from(TABLE)
      .select("id,owner,topic,body,created_at,created_by")
      .or("owner.eq." + String(lineUserId || "-") + ",owner.is.null")
      .order("created_at", { ascending: false })
      .limit(limit);
    if (error) throw new Error(error.message || "อ่านความจำไม่ได้");
    return Array.isArray(data) ? data : [];
  }

  /** ค้นความจำที่เกี่ยวกับคำถาม */
  async function recall(lineUserId, q, limit = 4) {
    return searchMemories(await mine(lineUserId), q, limit);
  }

  /** จำเรื่องใหม่ · shared=true คือของกลาง (คนอื่นเห็นด้วย) */
  async function remember(lineUserId, topic, body, shared, byName) {
    const c = cleanMemory(topic, body);
    if (!c) throw new Error("ไม่มีเนื้อความให้จำ");
    if (!lineUserId && !shared) throw new Error("ไม่รู้ว่าจำให้ใคร");

    const { error } = await supabase.from(TABLE).insert({
      owner: shared ? null : lineUserId,
      topic: c.topic,
      body: c.body,
      created_by: String(byName || lineUserId || "").slice(0, 80) || null,
    });
    if (error) throw new Error(error.message || "จำไม่สำเร็จ");

    /* 🧹 เกินเพดานแล้วลืมตัวเก่าสุด — ของกลางไม่ตัด (คนตั้งใจใส่) */
    if (lineUserId && !shared) await trim(lineUserId);
    return c;
  }

  async function trim(lineUserId) {
    try {
      const { data } = await supabase.from(TABLE)
        .select("id").eq("owner", lineUserId)
        .order("created_at", { ascending: false })
        .range(MAX_PER_PERSON, MAX_PER_PERSON + 99);
      const old = (data || []).map((r) => r.id);
      if (old.length) await supabase.from(TABLE).delete().in("id", old);
    } catch (e) {
      console.error("[axis-memory/trim]", (e && e.message) || e);
    }
  }

  /** ลืมเรื่องที่สั่ง — ลบได้เฉพาะของตัวเอง (ของกลางต้องลบในฐาน) */
  /**
   * ลืมเรื่องหนึ่ง
   *
   * 🔒 ลบได้เฉพาะของตัวเอง — ของส่วนตัวดูที่เจ้าของ · ของกลางดูที่คนจด
   * 🪤 เดิมเช็คแค่ owner ⇒ ของกลาง (owner ว่าง) ไม่มีใครลบได้เลย แม้แต่คนที่จดเอง
   *    จำผิดทีเดียวก็ค้างถาวร ต้องให้ทีมพัฒนาเข้าฐานไปลบให้
   */
  async function forget(lineUserId, id) {
    const n = Number(id);
    /* 🪤 Number("") และ Number(null) ได้ 0 ซึ่งผ่าน isFinite ⇒ กลายเป็นไปหาแถว id 0
          รหัสจริงเริ่มที่ 1 เสมอ ⇒ บังคับว่าต้องมากกว่า 0 */
    if (!Number.isFinite(n) || n <= 0) throw new Error("ไม่รู้ว่าจะลืมเรื่องไหน");
    const who = String(lineUserId || "");
    if (!who) throw new Error("ไม่รู้ว่าเป็นใคร");

    const { data: row, error: readErr } = await supabase
      .from(TABLE).select("id,owner,created_by").eq("id", n).maybeSingle();
    if (readErr) throw new Error(readErr.message || "อ่านความจำไม่ได้");
    if (!row) return false;

    /* ของส่วนตัว = เจ้าของเท่านั้น · ของกลาง = ใครในทีมก็ลบได้
       🪤 คอลัมน์คนจดเก็บ "ชื่อเล่น" ไม่ใช่รหัสประจำตัว ⇒ เทียบหาเจ้าของไม่ได้
          ถ้าบังคับว่าต้องเป็นคนจด ของกลางจะกลายเป็นลบไม่ได้เลยสักเรื่อง
          ทีมใช้ของกลางร่วมกันอยู่แล้ว ⇒ ให้ลบได้ ดีกว่าค้างถาวร */
    const isMine = row.owner === who;
    const isShared = !row.owner;
    if (!isMine && !isShared) throw new Error("เรื่องนี้เป็นของคนอื่น ลบให้ไม่ได้ครับ");

    const { error } = await supabase.from(TABLE).delete().eq("id", n);
    if (error) throw new Error(error.message || "ลืมไม่สำเร็จ");
    return true;
  }

  return { mine, recall, remember, forget, TABLE };
}

module.exports = {
  createMemory, cleanMemory, scoreMemory, searchMemories, wantsShared, grams,
  MAX_TOPIC, MAX_BODY, MAX_PER_PERSON,
};
