/**
 * 🔔 axis-remind.js — ตั้งเตือนตัวเอง (ภูม 2026-12-21)
 *
 * ภูม: *"เตือนฉันพรุ่งนี้บ่าย 2 ว่าต้องโทรเช็ค PR847"*
 *
 * ต่างจากตัวเฝ้าเดิม (`axis-watch` · `plan-watch`):
 *    ตัวเฝ้า = เรื่องที่ระบบคิดเอง (ของค้าง · นัดพรุ่งนี้) → ส่งทุกคนที่เปิดสวิตช์
 *    ตัวนี้  = เรื่องที่คนสั่งเอง                        → ส่งเฉพาะคนสั่ง
 *
 * 🪤 เวลา: คนพูดเวลาไทย ฐานเก็บ UTC ⇒ ต้องแปลงเสมอ (ไทย = UTC+7 ตลอดปี ไม่มี DST)
 * 🔒 เห็นแต่ของตัวเอง — ลบของคนอื่นไม่ได้ แม้รู้เลข
 */

const { rangeOf, todayTh, thDay, TH_DOW, dowOf } = require("./axis-plan-brief");
const { timeOf } = require("./axis-plan-add");

const TABLE = "axis_remind";
const MAX_BODY = 500;
const MAX_OPEN = 50;        /* ค้างได้คนละเท่านี้ — กันตั้งรัวจนตารางบวม */
const LATE_MS = 6 * 3600_000; /* เลยเวลาเกิน 6 ชม. = เครื่องดับไปนาน ไม่ต้องเด้งย้อน */

/** "2026-12-22" + "14:00" (เวลาไทย) → ISO ของจริง */
function thaiToIso(day, hhmm) {
  const t = /^([01]\d|2[0-3]):[0-5]\d$/.test(String(hhmm || "")) ? hhmm : "09:00";
  const ms = Date.parse(day + "T" + t + ":00Z") - 7 * 3600_000;
  return Number.isFinite(ms) ? new Date(ms).toISOString() : null;
}

/** ISO → "ศุกร์ 25 ธ.ค. 14:00" (เวลาไทย) */
function sayAt(iso) {
  const d = new Date(Date.parse(iso) + 7 * 3600_000);
  if (!Number.isFinite(d.getTime())) return String(iso || "");
  const day = d.toISOString().slice(0, 10);
  const hm = d.toISOString().slice(11, 16);
  return "วัน" + TH_DOW[dowOf(day)] + " " + thDay(day) + " " + hm + " น.";
}

/**
 * แปลงคำพูดเป็นเวลาเตือน
 * @returns {{iso:string, say:string}|{error:string}}
 */
function whenToIso(a, nowMs) {
  const day = (() => {
    const direct = String((a && a.day) || "").trim();
    if (/^\d{4}-\d{2}-\d{2}$/.test(direct)) return direct;
    const w = String((a && a.when) || "").trim();
    if (!w) return null;
    const r = rangeOf(w, nowMs);
    /* 🪤 คำที่เป็นช่วงใช้ไม่ได้ — เตือนต้องเป็นเวลาเดียว */
    return r && r.from === r.to ? r.from : null;
  })();
  if (!day) return { error: 'บอกด้วยครับว่าเตือนเมื่อไหร่ เช่น "พรุ่งนี้บ่าย 2" "วันศุกร์ 9 โมง"' };

  const hhmm = timeOf(a && (a.time || a.at_time));
  const iso = thaiToIso(day, hhmm);
  if (!iso) return { error: "อ่านเวลาไม่ออกครับ ลองบอกใหม่ เช่น 14:00" };

  /* เวลาที่ผ่านมาแล้ววันนี้ = คนน่าจะหมายถึงพรุ่งนี้ */
  if (Date.parse(iso) <= nowMs && day === todayTh(nowMs)) {
    return { error: "เวลานั้นผ่านไปแล้ววันนี้ครับ หมายถึงพรุ่งนี้ไหม" };
  }
  if (Date.parse(iso) <= nowMs) return { error: "ตั้งเตือนย้อนหลังไม่ได้ครับ" };
  return { iso, say: sayAt(iso), noTime: !hhmm };
}

function createReminders(supabase) {
  async function add(owner, lineUserId, iso, body) {
    const who = String(owner || "").trim();
    const text = String(body || "").replace(/\s+/g, " ").trim().slice(0, MAX_BODY);
    if (!who) return { error: "ไม่รู้ว่าใครสั่งครับ ลองเข้าสู่ระบบใหม่" };
    if (!text) return { error: "เตือนว่าอะไรครับ" };

    /* กันตั้งรัวจนตารางบวม */
    const cnt = await supabase.from(TABLE)
      .select("id", { count: "exact", head: true }).eq("owner", who).is("sent_at", null);
    if (!cnt.error && Number(cnt.count || 0) >= MAX_OPEN) {
      return { error: "มีเตือนค้างอยู่ " + cnt.count + " เรื่องแล้วครับ เคลียร์ก่อนค่อยตั้งใหม่" };
    }

    const { data, error } = await supabase.from(TABLE)
      .insert({ owner: who, line_user_id: lineUserId || null, at: iso, body: text })
      .select("id").maybeSingle();
    if (error) return { error: "ตั้งเตือนไม่สำเร็จครับ" };
    return { ok: true, id: (data && data.id) || null };
  }

  /** รายการที่ถึงเวลาแล้วยังไม่ส่ง — ตัวเฝ้าเรียก */
  async function due(nowMs) {
    const now = new Date(nowMs).toISOString();
    const floor = new Date(nowMs - LATE_MS).toISOString();
    const { data, error } = await supabase.from(TABLE)
      .select("id,owner,line_user_id,at,body")
      .is("sent_at", null).lte("at", now).gte("at", floor)
      .order("at").limit(50);
    if (error) return [];
    return data || [];
  }

  /** จดว่าส่งแล้ว — 🪤 ต้องจดแม้ส่งไม่สำเร็จ ไม่งั้นวนเด้งซ้ำทุก 5 นาที */
  async function markSent(ids, nowMs) {
    const list = (ids || []).map(Number).filter(Boolean);
    if (!list.length) return;
    await supabase.from(TABLE).update({ sent_at: new Date(nowMs).toISOString() }).in("id", list);
  }

  /** เตือนที่ยังค้างของคนนี้ */
  async function list(owner, limit = 20) {
    const { data, error } = await supabase.from(TABLE)
      .select("id,at,body").eq("owner", String(owner || ""))
      .is("sent_at", null).order("at").limit(limit);
    if (error) return [];
    return (data || []).map((r) => ({ id: r.id, เมื่อ: sayAt(r.at), เรื่อง: r.body }));
  }

  /** 🔒 ลบได้เฉพาะของตัวเอง */
  async function remove(id, owner) {
    const n = Number(id);
    if (!Number.isFinite(n) || n <= 0) return { error: "ไม่รู้ว่าจะลบอันไหน" };
    const { error } = await supabase.from(TABLE).delete().eq("id", n).eq("owner", String(owner || ""));
    return error ? { error: "ลบไม่สำเร็จครับ" } : { ok: true };
  }

  return { add, due, markSent, list, remove, TABLE };
}

module.exports = { createReminders, whenToIso, thaiToIso, sayAt, MAX_OPEN, LATE_MS };
