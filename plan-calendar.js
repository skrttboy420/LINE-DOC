/**
 * plan-calendar.js — ปฏิทินแพลนงาน (นัดรับ/ส่งที่ CS กับเซลแจ้งมา)
 *
 * ภูม 2026-12-19: *"พวกพนักงานออฟฟิต CS กับ เซล มันชอบมาแจ้งในไลน์กลุ่มแบบ
 *                   PR นี่ ลูกค้าขอรับอาทิตย์หน้า 8 โมง ไรงี้ ซึ่งบางทีแชทไลน์
 *                   มันดันขึ้นมันก็ลืมกันได้ไง"*
 *
 * 🔑 นัดเก็บในฐานของบอท · สถานะ "ส่งแล้ว" ถามระบบ Pacred สดทุกครั้ง
 *    ภูมเคาะ 2026-12-19: ช่องเขียว = ผูกกับงานส่งในระบบ ไม่ใช่กดปิดเอง
 *    ⇒ ของจริงอยู่ที่ระบบ Pacred · ที่นี่เก็บแค่ "นัดว่าเมื่อไหร่"
 *
 * 🪤 ทำไมไม่ก๊อปสถานะมาเก็บ
 *    ของขยับได้ตลอด (ส่งเพิ่ม · ตีกลับ · แตกกล่อง) ก๊อปมาเมื่อไหร่ก็เพี้ยนทันที
 */

const { risksIn } = require("./plan-risk");

const TABLE = "dp_plan";

/** แปลคำบ่นของฐานเป็นภาษาคน — ที่เจอบ่อยสุดคือยังไม่ได้รันไฟล์ schema */
function saySoft(err, fallback) {
  const m = String((err && err.message) || "");
  if (/schema cache|does not exist|relation .* not/i.test(m)) {
    return "ยังไม่มีตารางปฏิทินในฐาน — เปิด Supabase ของบอท แล้วรันไฟล์ plan-calendar-schema.sql ก่อนครับ";
  }
  return m || fallback;
}

/** รหัสลูกค้าที่ใช้ได้ — กันค่าแปลกปลอมก่อนเขียนฐาน */
const PR_RE = /^PR\d{1,12}$/i;
/** วันแบบ YYYY-MM-DD */
const DAY_RE = /^\d{4}-\d{2}-\d{2}$/;
/** เวลาแบบ HH:MM (24 ชม.) */
const TIME_RE = /^([01]\d|2[0-3]):([0-5]\d)$/;

const MAX_NOTE = 300;
const MAX_NAME = 120;

/** ตัดรหัสลูกค้าออกจากข้อความ — "PR847 ลูกค้าขอรับ 8 โมง" → "PR847" */
function pickPr(text) {
  const m = String(text || "").toUpperCase().match(/PR\s*(\d{1,12})/);
  return m ? "PR" + m[1] : null;
}

/** เวลาไทยวันนี้แบบ YYYY-MM-DD */
function todayTh(now) {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Bangkok", year: "numeric", month: "2-digit", day: "2-digit",
  }).format(now ? new Date(now) : new Date());
}

/** บวก/ลบวัน จากวันแบบ YYYY-MM-DD (ไม่ผ่าน Date ⇒ ไม่โดนเขตเวลาเล่นงาน) */
function shiftDay(day, n) {
  if (!DAY_RE.test(String(day || ""))) return null;
  const d = new Date(day + "T12:00:00Z");
  d.setUTCDate(d.getUTCDate() + Number(n || 0));
  return d.toISOString().slice(0, 10);
}

/** ตรวจ + ตัดขยะของนัดหนึ่งรายการ — คืน {ok, row|error} */
function cleanPlan(input) {
  const src = input && typeof input === "object" ? input : {};
  const day = String(src.day || "").trim();
  if (!DAY_RE.test(day)) return { ok: false, error: "ต้องบอกวันนัด (เช่น 2026-12-22)" };

  const pr = pickPr(src.pr) || pickPr(src.customer) || pickPr(src.note);
  if (!pr) return { ok: false, error: "ต้องมีรหัสลูกค้า เช่น PR847" };
  if (!PR_RE.test(pr)) return { ok: false, error: "รหัสลูกค้าไม่ถูกแบบ (ต้องเป็น PR ตามด้วยตัวเลข)" };

  const t = String(src.at_time || src.time || "").trim();
  /* 🪤 เวลาไม่บังคับ — ลูกค้าบางรายบอกแค่ "วันจันทร์" ไม่บอกเวลา
        ถ้าบังคับ คนจะกรอก 00:00 มั่วแล้วปฏิทินเรียงเพี้ยน */
  if (t && !TIME_RE.test(t)) return { ok: false, error: "เวลาต้องเป็นแบบ 08:00" };

  return {
    ok: true,
    row: {
      day,
      at_time: t || null,
      pr: pr.toUpperCase(),
      customer: String(src.customer || "").replace(/\s+/g, " ").trim().slice(0, MAX_NAME) || null,
      note: String(src.note || "").replace(/\s+/g, " ").trim().slice(0, MAX_NOTE) || null,
      asked_by: String(src.asked_by || "").replace(/\s+/g, " ").trim().slice(0, MAX_NAME) || null,
    },
  };
}

/**
 * นัดหนึ่งรายการ + สถานะจากระบบ Pacred → สีที่จะขึ้นบนปฏิทิน
 * @returns "done" ส่งครบแล้ว · "late" เลยวันนัดแล้วยังไม่ครบ · "wait" ยังไม่ถึงวัน
 */
function planState(plan, status, today) {
  if (plan && plan.closed_at) return "done";          /* ปิดด้วยมือ (ลูกค้ามารับเอง ฯลฯ) */
  if (status && status.allDone) return "done";
  const day = String((plan && plan.day) || "");
  if (DAY_RE.test(day) && day < String(today || "")) return "late";
  return "wait";
}

/** เรียงนัดในวันเดียวกัน — มีเวลาขึ้นก่อน เรียงตามเวลา · ไม่มีเวลาไปท้าย */
function sortPlans(rows) {
  return (Array.isArray(rows) ? rows.slice() : []).sort((a, b) => {
    const ta = String((a && a.at_time) || ""), tb = String((b && b.at_time) || "");
    if (ta && tb) return ta < tb ? -1 : ta > tb ? 1 : 0;
    if (ta) return -1;
    if (tb) return 1;
    return Number((a && a.id) || 0) - Number((b && b.id) || 0);
  });
}

/**
 * ตัวจัดการนัด
 * @param {object} supabase ตัวต่อฐานของบอท (service_role)
 * @param {function} pacredGet ตัวถามเว็บ Pacred — ใส่ null ได้ (จะไม่มีสถานะ)
 */
function createPlans(supabase, pacredGet) {
  /** นัดในช่วงวัน (ปฏิทินเปิดทีละเดือน) พร้อมสถานะจากระบบ Pacred */
  async function range(from, to) {
    if (!DAY_RE.test(String(from || "")) || !DAY_RE.test(String(to || ""))) {
      throw new Error("ต้องบอกช่วงวันให้ถูกแบบ");
    }
    const { data, error } = await supabase
      .from(TABLE).select("*").gte("day", from).lte("day", to)
      .order("day").limit(2000);
    if (error) throw new Error(saySoft(error, "อ่านปฏิทินไม่ได้"));

    const rows = data || [];
    const status = await statusOf(rows.map((r) => r.pr));
    const today = todayTh();
    return rows.map((r) => ({
      ...r,
      state: planState(r, status[String(r.pr || "").toUpperCase()], today),
      live: status[String(r.pr || "").toUpperCase()] || null,
    }));
  }

  /** ถามระบบ Pacred ว่า PR พวกนี้ส่งครบหรือยัง — ถามไม่ได้ก็ไม่ล้ม แค่ไม่มีสถานะ */
  async function statusOf(prs) {
    const list = Array.from(new Set((prs || []).map((x) => String(x || "").toUpperCase()).filter(Boolean)));
    if (!list.length || typeof pacredGet !== "function") return {};
    try {
      const r = await pacredGet("plan-status", { prs: list.join(",") });
      return (r && r.status) || {};
    } catch (e) {
      /* 🪤 ระบบ Pacred ล่ม ≠ ปฏิทินใช้ไม่ได้ — ยังต้องเห็นนัดอยู่ แค่ไม่มีสีเขียว */
      console.error("[plan] ถามสถานะจากระบบ Pacred ไม่ได้: " + ((e && e.message) || e));
      return {};
    }
  }

  async function add(input, who) {
    const c = cleanPlan(input);
    if (!c.ok) throw new Error(c.error);
    const { data, error } = await supabase
      .from(TABLE).insert({ ...c.row, created_by: String(who || "").slice(0, MAX_NAME) || null })
      .select("id").maybeSingle();
    if (error) throw new Error(saySoft(error, "บันทึกนัดไม่สำเร็จ"));
    return (data && data.id) || null;
  }

  async function edit(id, input, who) {
    const n = Number(id);
    if (!Number.isFinite(n) || n <= 0) throw new Error("ไม่รู้ว่าจะแก้นัดไหน");
    const c = cleanPlan(input);
    if (!c.ok) throw new Error(c.error);
    const { error } = await supabase
      .from(TABLE)
      /* 🪤 ห้ามใส่ created_by ลงชุดที่อัปเดต — คนแก้ไม่ใช่คนสร้าง
            ส่ง undefined ไปก็ไม่ปลอดภัย เพราะแล้วแต่ library ว่าจะตัดให้ไหม */
      .update({ ...c.row, updated_at: new Date().toISOString() })
      .eq("id", n);
    if (error) throw new Error(saySoft(error, "แก้นัดไม่สำเร็จ"));
    void who;
    return true;
  }

  async function remove(id) {
    const n = Number(id);
    if (!Number.isFinite(n) || n <= 0) throw new Error("ไม่รู้ว่าจะลบนัดไหน");
    const { error } = await supabase.from(TABLE).delete().eq("id", n);
    if (error) throw new Error(saySoft(error, "ลบนัดไม่สำเร็จ"));
    return true;
  }

  /** ปิดงานด้วยมือ — สำหรับงานที่ไม่ได้ส่งทางรถเรา (ลูกค้ามารับเอง ฯลฯ) */
  async function close(id, who, on) {
    const n = Number(id);
    if (!Number.isFinite(n) || n <= 0) throw new Error("ไม่รู้ว่าจะปิดนัดไหน");
    const { error } = await supabase.from(TABLE).update({
      closed_at: on === false ? null : new Date().toISOString(),
      closed_by: on === false ? null : (String(who || "").slice(0, MAX_NAME) || null),
    }).eq("id", n);
    if (error) throw new Error(saySoft(error, "ปิดงานไม่สำเร็จ"));
    return true;
  }

  /** นัดของพรุ่งนี้ที่ยังไม่จบ — ตัวเฝ้าเอาไปเตือนล่วงหน้า 1 วัน */
  async function dueTomorrow(now) {
    const day = shiftDay(todayTh(now), 1);
    if (!day) return [];
    const { data, error } = await supabase
      .from(TABLE).select("*").eq("day", day).is("closed_at", null).limit(200);
    if (error) throw new Error(saySoft(error, "อ่านนัดพรุ่งนี้ไม่ได้"));
    const rows = sortPlans(data || []);
    const status = await statusOf(rows.map((r) => r.pr));
    /* ส่งครบแล้วไม่ต้องเตือน — เตือนไปก็ไม่มีอะไรให้ทำ */
    return rows.filter((r) => !(status[String(r.pr || "").toUpperCase()] || {}).allDone);
  }

  /**
   * 🚨 นัดที่น่าห่วง — ภูม 2026-12-21 *"เตือนแบบรู้เรื่อง ผูกกับปฏิทินให้เรียบร้อย"*
   *
   * ต่างจาก dueTomorrow ตรงไหน
   *   dueTomorrow = "พรุ่งนี้มีนัดอะไร"   (จริง แต่ไม่บอกว่าอันไหนต้องรีบ)
   *   risky       = "นัดไหนจะไม่ทัน"      (เอานัดมาจับกับของจริงในระบบ)
   *
   * 🔑 ดูย้อนหลังด้วย เพราะ "เลยวันแล้วยังไม่ปิด" คือเรื่องที่ตกหล่นจริง
   *    ย้อน 30 วันพอ — เก่ากว่านั้นไม่ใช่ของค้าง แต่คือเลิกทำไปแล้ว
   *
   * @param {number} nowMs
   * @param {number} [hour] ชั่วโมงเวลาไทย — ใช้ตัดสินว่า "บ่ายแล้วยังไม่ปิด"
   */
  async function risky(nowMs, hour) {
    const today = todayTh(nowMs);
    const from = shiftDay(today, -30);
    const to = shiftDay(today, 1);                    /* ถึงพรุ่งนี้ — ไกลกว่านี้ยังไม่ต้องปลุก */
    const { data, error } = await supabase
      .from(TABLE).select("*").gte("day", from).lte("day", to)
      .is("closed_at", null).order("day").limit(500);
    if (error) throw new Error(saySoft(error, "อ่านปฏิทินไม่ได้"));

    const rows = sortPlans(data || []);
    if (!rows.length) return [];
    const status = await statusOf(rows.map((r) => r.pr));
    return risksIn(rows, status, { today, hour });
  }

  return { range, add, edit, remove, close, dueTomorrow, statusOf, risky, TABLE };
}

module.exports = {
  createPlans, saySoft, cleanPlan, planState, sortPlans, pickPr, todayTh, shiftDay,
  PR_RE, DAY_RE, TIME_RE, TABLE,
};
