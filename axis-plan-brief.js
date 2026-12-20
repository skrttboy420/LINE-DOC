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

/**
 * คำที่คนพูด → ช่วงวัน
 * @returns {{from:string, to:string, label:string}}
 */
function rangeOf(when, nowMs) {
  const today = todayTh(nowMs);
  const w = String(when ?? "").trim().toLowerCase();
  if (w === "tomorrow") {
    const t = addDays(today, 1);
    return { from: t, to: t, label: "พรุ่งนี้" };
  }
  if (w === "week") return { from: today, to: addDays(today, 7), label: "7 วันข้างหน้า" };
  if (w === "month") return { from: today.slice(0, 8) + "01", to: addDays(today.slice(0, 8) + "01", 31), label: "เดือนนี้" };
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
 * @param {{label:string, pr?:string}} opt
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

  return {
    ช่วง: o.label || "วันนี้",
    พบ: list.length + " นัด",
    ยังไม่เสร็จ: open.length,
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
    วิธีตอบ:
      "พูด: บอกจำนวนก่อน แล้วไล่เฉพาะที่ยังไม่เสร็จ สั้นๆ รายละบรรทัด · " +
      "เขียนในแชท: ใส่เวลากับรหัสลูกค้าด้วย",
  };
}

module.exports = { briefPlans, rangeOf, todayTh, addDays, isDone };
