/**
 * 📅 สรุปปฏิทินแพลนงานให้ AXIS ตอบ — ภูม 2026-12-20
 *
 * ภูม: *"ถามปฏิทินแพลนงานได้ เอาอันนี้ด้วย"*
 *
 * 🔑 ปฏิทินอยู่ในฐานของบอทเอง (plan-calendar.js) ไม่ต้องถามเว็บ Pacred
 *    ⇒ เร็วกว่า และไม่ไปแตะระบบเขาโดยไม่จำเป็น
 */

/** วันนี้ตามเวลาไทย (YYYY-MM-DD) */
function todayTh(nowMs) {
  const d = new Date(typeof nowMs === "number" ? nowMs : Date.now());
  return d.toLocaleDateString("en-CA", { timeZone: "Asia/Bangkok" });
}

/** บวกวัน (รับ/คืน YYYY-MM-DD) */
function addDays(day, n) {
  const [y, m, d] = String(day).split("-").map(Number);
  const t = new Date(Date.UTC(y, m - 1, d));
  t.setUTCDate(t.getUTCDate() + Number(n || 0));
  return t.toISOString().slice(0, 10);
}

/** วันสุดท้ายของเดือนที่ day อยู่ (YYYY-MM-DD)
 *  🪤 เดิมใช้ "วันที่ 1 + 31 วัน" ⇒ ก.พ. (28 วัน) ลากไปถึง 4 มี.ค. = นับนัดเดือนหน้ามาด้วย */
function endOfMonth(day) {
  const [y, m] = String(day).split("-").map(Number);
  const t = new Date(Date.UTC(y, m, 0));          /* วันที่ 0 ของเดือนถัดไป = วันสุดท้ายของเดือนนี้ */
  return t.toISOString().slice(0, 10);
}

/** วันที่ 1 ของเดือนถัดไป */
function nextMonthFirst(day) {
  const [y, m] = String(day).split("-").map(Number);
  return new Date(Date.UTC(y, m, 1)).toISOString().slice(0, 10);
}

/**
 * คำที่คนพูด → ช่วงวัน
 *
 * 🔑 ภูม 2026-12-21: *"เดือนนี้มีตารางนัดอะไร**อีก**มั้ย"*
 *    คำว่า "อีก" = ที่**เหลือ** ⇒ "เดือนนี้" ต้องเริ่มนับจากวันนี้ ไม่ใช่วันที่ 1
 *    (เดิมนับจากวันที่ 1 ⇒ วันที่ 21 ถามแล้วได้นัดที่ผ่านไปแล้ว 20 วันมาด้วย)
 *    อยากได้ทั้งเดือนจริงๆ ใช้ monthall
 *
 * @returns {{from:string, to:string, label:string, past?:boolean}}
 */
function rangeOf(when, nowMs) {
  const today = todayTh(nowMs);
  const w = String(when ?? "").trim().toLowerCase();

  if (w === "tomorrow") {
    const t = addDays(today, 1);
    return { from: t, to: t, label: "พรุ่งนี้" };
  }
  if (w === "yesterday") {
    const t = addDays(today, -1);
    return { from: t, to: t, label: "เมื่อวาน", past: true };
  }
  if (w === "week") return { from: today, to: addDays(today, 7), label: "7 วันข้างหน้า" };
  if (w === "nextweek") return { from: addDays(today, 7), to: addDays(today, 14), label: "สัปดาห์หน้า" };

  /* เดือนนี้ = ที่เหลือ (วันนี้ → สิ้นเดือนจริง) */
  if (w === "month") return { from: today, to: endOfMonth(today), label: "ที่เหลือของเดือนนี้" };
  if (w === "monthall") return { from: today.slice(0, 8) + "01", to: endOfMonth(today), label: "ทั้งเดือนนี้" };
  if (w === "nextmonth") {
    const f = nextMonthFirst(today);
    return { from: f, to: endOfMonth(f), label: "เดือนหน้า" };
  }

  /* 🔴 นัดที่เลยกำหนดแล้วแต่ยังไม่ปิดงาน — ของที่ควรรีบตาม
     ย้อน 60 วันพอ (เก่ากว่านั้นไม่ใช่ "ค้าง" แล้ว คือเลิกทำไปแล้ว) */
  if (w === "overdue") {
    return { from: addDays(today, -60), to: addDays(today, -1), label: "ที่เลยกำหนดแล้ว", past: true };
  }

  return { from: today, to: today, label: "วันนี้" };
}

/** นัดที่ปิดงานแล้ว (ส่งของจบ) — ไม่ต้องเตือนซ้ำ */
function isDone(row) {
  const st = String((row && row.state) || "").toLowerCase();
  return st === "done" || Boolean(row && row.closed_by);
}

/**
 * ย่อยนัดเป็นข้อมูลที่สมองอ่านง่าย
 * @param {Array} rows นัดจาก plans.range()
 * @param {{label:string, pr?:string, past?:boolean}} opt
 */
function briefPlans(rows, opt) {
  const o = opt || {};
  let list = Array.isArray(rows) ? rows : [];

  if (o.pr) {
    const want = String(o.pr).toUpperCase().replace(/[^A-Z0-9]/g, "");
    list = list.filter((r) => String((r && r.pr) || "").toUpperCase().replace(/[^A-Z0-9]/g, "") === want);
  }

  if (!list.length) {
    return {
      ช่วง: o.label || "วันนี้",
      พบ: 0,
      note: o.pr ? `ไม่มีนัดของ ${String(o.pr).toUpperCase()} ใน${o.label || "ช่วงนี้"}` : `ไม่มีนัดใน${o.label || "ช่วงนี้"}`,
    };
  }

  const done = list.filter(isDone);
  const open = list.filter((r) => !isDone(r));

  /* 🔴 ช่วงที่ผ่านมาแล้ว — "ยังไม่เสร็จ" ในที่นี้แปลว่า **เลยกำหนดแล้วยังไม่ปิดงาน**
        ต้องเรียกให้ตรง ไม่งั้น AXIS ตอบเหมือนเป็นนัดที่กำลังจะถึง (ภูม 2026-12-21) */
  const late = Boolean(o.past);

  return {
    ช่วง: o.label || "วันนี้",
    พบ: list.length + " นัด",
    [late ? "เลยกำหนดแล้วยังไม่ปิด" : "ยังไม่เสร็จ"]: open.length,
    เสร็จแล้ว: done.length,
    /* 20 รายการพอ — มากกว่านี้ตอบยาวจนฟังไม่ไหว */
    รายการ: open.slice(0, 20).map((r) => ({
      วันที่: r.day,
      เวลา: r.at_time || null,
      รหัสลูกค้า: r.pr || null,
      ลูกค้า: r.customer || null,
      เรื่อง: r.note || null,
      แจ้งโดย: r.asked_by || null,
    })),
    วิธีตอบ: late
      ? "พวกนี้**เลยกำหนดแล้ว** — บอกตรงๆ ว่าค้างกี่นัด แล้วไล่ว่าของใครบ้าง ไม่ต้องพูดเหมือนนัดที่กำลังจะถึง"
      : "พูด: บอกจำนวนก่อน แล้วไล่เฉพาะที่ยังไม่เสร็จ สั้นๆ รายละบรรทัด · " +
        "เขียนในแชท: ใส่เวลากับรหัสลูกค้าด้วย",
  };
}

module.exports = { briefPlans, rangeOf, todayTh, addDays, isDone, endOfMonth };
