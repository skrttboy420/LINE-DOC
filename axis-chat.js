/**
 * 💬 ประวัติแชทของ A.X.I.S. — ภูม 2026-12-21
 *
 * ภูม: *"ถ้าทำประวัติแชทแบบนี้ไว้ได้หรือป่าว เหมือน claude อะที่เราคุยกัน"*
 *      *"แสดงแค่เฉพาะภูมิคนเดียวอะ"*
 *
 * 🔑 ทำไมต้องมี
 *    เดิมบทสนทนาอยู่ในตัวแปรของหน้าเว็บเฉยๆ — **ปิดหน้า = หายหมด**
 *    ถามอะไรไว้เมื่อวาน วันนี้เปิดมาใหม่ก็ต้องถามซ้ำ
 *
 * 🔒 แยกตามคนเด็ดขาด — แชทมีข้อมูลลูกค้า (ชื่อ · ที่อยู่ · ยอดเงิน)
 *    คนอื่นเปิดห้องของเราไม่ได้ และเราก็ไม่เห็นของเขา
 *
 * 🪤 ทำไมเก็บข้อความเป็นก้อนเดียว ไม่แยกตาราง
 *    ห้องหนึ่งมีไม่กี่สิบข้อความ ⇒ ไม่ต้อง join · อ่านทีเดียวจบ · โค้ดสั้นกว่ามาก
 *    แลกกับการเขียนทับทั้งก้อนตอนบันทึก (ไม่กี่สิบ KB — รับได้)
 */

const TABLE = "axis_chat";

const MAX_ROOMS = 60;        /* ห้องต่อคน — เกินแล้วห้องเก่าสุดถูกลบ */
const MAX_MSGS = 120;        /* ข้อความต่อห้อง — เกินแล้วตัดหัวทิ้ง */
const MAX_BODY = 4000;       /* ตัวอักษรต่อข้อความ */
const MAX_TITLE = 80;

/** แปลคำบ่นของฐานเป็นภาษาคน */
function saySoft(err, fallback) {
  const m = String((err && err.message) || "");
  if (/schema cache|does not exist|relation .* not/i.test(m)) {
    return "ยังไม่มีตารางประวัติแชทในฐาน — เปิด Supabase ของบอท แล้วรันไฟล์ axis-chat-schema.sql ก่อนครับ";
  }
  return m || fallback;
}

/**
 * ตั้งหัวข้อห้องจากคำถามแรก
 *
 * 🔑 ไม่เรียก AI — เปลืองและช้า · คำถามแรกบอกเรื่องได้ดีพออยู่แล้ว
 * 🪤 ตัดคำลงท้ายทิ้ง ไม่งั้นหัวข้อเป็น "ตู้นี้มีกี่ใบครับ" ยาวเกินช่อง
 */
function titleOf(firstAsk) {
  let t = String(firstAsk == null ? "" : firstAsk).replace(/\s+/g, " ").trim();
  t = t.replace(/\b0\d{8,9}\b/g, "");                     /* 🔒 เบอร์โทรห้ามขึ้นเป็นหัวข้อ */
  t = t.replace(/(ครับ|ค่ะ|คับ|หน่อย|ด้วย|นะ|อะ|หละ)+$/u, "").trim();
  if (!t) return "แชทใหม่";
  return t.length > MAX_TITLE ? t.slice(0, MAX_TITLE - 1) + "…" : t;
}

/** ล้างข้อความก่อนเก็บ — รับเฉพาะรูปแบบที่หน้าเว็บส่งมาจริง */
function cleanMsgs(msgs) {
  const out = [];
  for (const m of Array.isArray(msgs) ? msgs : []) {
    if (!m) continue;
    const role = m.role === "assistant" ? "assistant" : m.role === "user" ? "user" : null;
    if (!role) continue;                                   /* role แปลกปลอม = ทิ้ง */
    const body = String(m.content == null ? "" : m.content).slice(0, MAX_BODY);
    if (!body.trim()) continue;
    out.push({ role, content: body });
  }
  /* เก็บท้ายไว้ — บทสนทนาล่าสุดสำคัญกว่าตอนต้น */
  return out.length > MAX_MSGS ? out.slice(out.length - MAX_MSGS) : out;
}

/** เวลาอ่านง่ายไว้โชว์ในรายการ */
function sayWhen(iso, nowMs) {
  const t = Date.parse(String(iso || ""));
  if (!Number.isFinite(t)) return "";
  const diff = (typeof nowMs === "number" ? nowMs : Date.now()) - t;
  const min = Math.floor(diff / 60000);
  if (min < 1) return "เมื่อครู่";
  if (min < 60) return min + " นาทีที่แล้ว";
  const hr = Math.floor(min / 60);
  if (hr < 24) return hr + " ชม.ที่แล้ว";
  const day = Math.floor(hr / 24);
  if (day === 1) return "เมื่อวาน";
  if (day < 7) return day + " วันก่อน";
  return new Date(t).toLocaleDateString("th-TH", { timeZone: "Asia/Bangkok", day: "numeric", month: "short" });
}

function createChats(supabase) {
  /** รายการห้องของคนนี้ — ไม่ดึงข้อความมาด้วย (เปลืองเปล่าๆ) */
  async function list(owner, limit = 40) {
    const who = String(owner || "").trim();
    if (!who) return [];
    const { data, error } = await supabase
      .from(TABLE).select("id,title,made_at,last_at")
      .eq("owner", who).order("last_at", { ascending: false })
      .limit(Math.max(1, Math.min(MAX_ROOMS, Number(limit) || 40)));
    if (error) throw new Error(saySoft(error, "อ่านประวัติแชทไม่ได้"));
    const now = Date.now();
    return (data || []).map((r) => ({ id: r.id, title: r.title || "แชทใหม่", when: sayWhen(r.last_at, now) }));
  }

  /** เปิดห้อง — 🔒 ต้องเป็นเจ้าของ ไม่งั้นได้ null (ไม่บอกว่ามีแต่ไม่ใช่ของคุณ) */
  async function open(id, owner) {
    const who = String(owner || "").trim();
    if (!who || !id) return null;
    const { data, error } = await supabase
      .from(TABLE).select("id,title,msgs,last_at").eq("id", id).eq("owner", who).maybeSingle();
    if (error) throw new Error(saySoft(error, "เปิดห้องแชทไม่ได้"));
    if (!data) return null;
    return { id: data.id, title: data.title || "แชทใหม่", msgs: cleanMsgs(data.msgs) };
  }

  /** ลบห้องเก่าสุดเมื่อเกินเพดาน — ไม่ให้ฐานบวมไปเรื่อยๆ */
  async function trim(owner) {
    const { data } = await supabase
      .from(TABLE).select("id").eq("owner", owner)
      .order("last_at", { ascending: false }).range(MAX_ROOMS, MAX_ROOMS + 50);
    const old = (data || []).map((r) => r.id);
    if (old.length) await supabase.from(TABLE).delete().in("id", old);
  }

  /**
   * บันทึกห้อง — ไม่มี id = สร้างใหม่
   * @returns {{id:number, title:string}}
   */
  async function save(id, owner, msgs, title) {
    const who = String(owner || "").trim();
    if (!who) throw new Error("ไม่รู้ว่าเป็นใคร");
    const list2 = cleanMsgs(msgs);
    if (!list2.length) throw new Error("ยังไม่มีข้อความให้บันทึก");

    const first = list2.find((m) => m.role === "user");
    const name = String(title || "").trim().slice(0, MAX_TITLE) || titleOf(first && first.content);
    const now = new Date().toISOString();

    if (id) {
      /* 🔒 .eq("owner") ด้วยเสมอ — ไม่งั้นเดา id แล้วเขียนทับห้องคนอื่นได้ */
      const { data, error } = await supabase
        .from(TABLE).update({ msgs: list2, title: name, last_at: now })
        .eq("id", id).eq("owner", who).select("id,title").maybeSingle();
      if (error) throw new Error(saySoft(error, "บันทึกแชทไม่ได้"));
      if (data) return { id: data.id, title: data.title };
      /* ห้องหายไปแล้ว (ถูกลบ/ไม่ใช่ของเรา) ⇒ สร้างใหม่ ดีกว่าทิ้งบทสนทนา */
    }

    const { data, error } = await supabase
      .from(TABLE).insert({ owner: who, title: name, msgs: list2, made_at: now, last_at: now })
      .select("id,title").maybeSingle();
    if (error) throw new Error(saySoft(error, "สร้างห้องแชทไม่ได้"));
    trim(who).catch(() => {});          /* กวาดห้องเก่าเบื้องหลัง — ล้มก็ไม่กระทบคนใช้ */
    return { id: data && data.id, title: (data && data.title) || name };
  }

  /** ลบห้อง */
  async function remove(id, owner) {
    const who = String(owner || "").trim();
    if (!who || !id) return false;
    const { error } = await supabase.from(TABLE).delete().eq("id", id).eq("owner", who);
    if (error) throw new Error(saySoft(error, "ลบห้องแชทไม่ได้"));
    return true;
  }

  /** เปลี่ยนชื่อห้อง */
  async function rename(id, owner, title) {
    const who = String(owner || "").trim();
    const name = String(title || "").trim().slice(0, MAX_TITLE);
    if (!who || !id || !name) return false;
    const { error } = await supabase.from(TABLE).update({ title: name }).eq("id", id).eq("owner", who);
    if (error) throw new Error(saySoft(error, "เปลี่ยนชื่อไม่ได้"));
    return true;
  }

  return { list, open, save, remove, rename, TABLE };
}

module.exports = { createChats, titleOf, cleanMsgs, sayWhen, MAX_ROOMS, MAX_MSGS, MAX_BODY, MAX_TITLE };
