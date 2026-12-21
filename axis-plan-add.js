/**
 * 📅 axis-plan-add.js — จดนัดลงปฏิทินด้วยการพูด (ภูม 2026-12-21)
 *
 * ภูม: *"จดนัดไว้ PR1156 วันศุกร์ 9 โมง"* — พูดตอนรับแจ้งเลย ไม่ต้องจำไปกรอกทีหลัง
 * (เดิม CS/เซลแจ้งในไลน์กลุ่ม แล้วแชทดันขึ้นจนลืมกัน)
 *
 * 🔴 นี่คือการ **เขียนฐาน** ไม่ใช่แค่ถาม ⇒ กติกา:
 *    ① ไม่ยืนยัน = ไม่บันทึก — ทวนให้ฟังก่อนเสมอ แล้วรอคนบอกว่าใช่
 *    ② ขาดอะไรบอกให้ครบก่อน — ไม่เดาแทนคน
 *    ③ จดแล้วบอกเลขนัด เผื่อสั่งลบ/แก้ทีหลัง
 *
 * 🔑 คำบอกเวลาใช้ตัวเดียวกับ "ดูปฏิทิน" (`rangeOf`) ซึ่งมองไป **ข้างหน้า** — ถูกแล้ว
 *    เพราะนัดอยู่ในอนาคต (ต่างจากของเข้าโกดังที่มองย้อนหลัง · ดู axis-inbound.js)
 */

const { rangeOf, todayTh, thDay, TH_DOW, dowOf } = require("./axis-plan-brief");

const PR_RE = /\b(PR|PW)[A-Z0-9]{1,12}\b/i;
const TIME_RE = /^([01]\d|2[0-3]):[0-5]\d$/;

/** ดึงรหัสลูกค้าจากข้อความอะไรก็ได้ */
function prOf(...parts) {
  for (const p of parts) {
    const m = String(p || "").match(PR_RE);
    if (m) return m[0].toUpperCase();
  }
  return null;
}

/**
 * แปลงเวลาที่คนพูดเป็น HH:MM
 * รับ "9", "9 โมง", "09:00", "บ่าย 2", "14:30", "9.30"
 * @returns {string|null}
 */
function timeOf(raw) {
  const s = String(raw || "").trim();
  if (!s) return null;
  if (TIME_RE.test(s)) return s;

  /* 9.30 / 9:30 / 9 30 */
  let m = s.match(/(\d{1,2})[.:\s](\d{2})/);
  let h = null, mi = "00";
  if (m) { h = Number(m[1]); mi = m[2]; }
  else {
    m = s.match(/(\d{1,2})/);
    if (!m) return null;
    h = Number(m[1]);
  }
  if (!Number.isFinite(h)) return null;

  /* 🪤 คนไทยพูดเวลาแบบไทย — "บ่าย 2" = 14:00 · "ทุ่ม" = 19:00+ · "เย็น 5 โมง" = 17:00 */
  if (/บ่าย/.test(s) && h >= 1 && h <= 6) h += 12;
  else if (/ทุ่ม/.test(s)) h = h >= 1 && h <= 5 ? h + 18 : h;
  else if (/เย็น/.test(s) && h >= 1 && h <= 7) h += 12;
  else if (/(คืน|ดึก)/.test(s) && h >= 1 && h <= 5) h += 0;   /* ตี 1 = 01:00 */
  else if (/เที่ยง/.test(s) && h <= 1) h = 12;

  if (h < 0 || h > 23) return null;
  return String(h).padStart(2, "0") + ":" + mi;
}

/** วันที่จะนัด — จากคำบอกเวลา หรือวันที่เขียนมาตรงๆ */
function dayOf(a, nowMs) {
  const direct = String((a && a.day) || "").trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(direct)) return direct;
  const when = String((a && a.when) || "").trim();
  if (!when) return null;
  const r = rangeOf(when, nowMs);
  if (!r) return null;
  /* 🪤 คำที่หมายถึงช่วง (เดือนนี้ · 7 วัน) ใช้ตั้งนัดไม่ได้ — นัดต้องเป็นวันเดียว */
  if (r.from !== r.to) return null;
  return r.from;
}

/** พูดวันให้คนฟังรู้เรื่อง — "ศุกร์ 25 ธ.ค." */
function sayDay(day) {
  return "วัน" + TH_DOW[dowOf(day)] + " " + thDay(day);
}

/**
 * จดนัด — ทวนก่อน ยืนยันแล้วค่อยบันทึก
 * @param {object} plans ตัวปฏิทิน (plan-calendar)
 * @param {object} a { when|day, time, pr, customer, note, confirm }
 * @param {string} who ชื่อคนจด
 */
async function addPlan(plans, a, who, nowMs = Date.now()) {
  if (!plans) return { error: "ยังต่อปฏิทินไม่ได้ครับ" };
  const day = dayOf(a, nowMs);
  const pr = prOf(a && a.pr, a && a.customer, a && a.note);
  const time = timeOf(a && (a.time || a.at_time));

  /* ② ขาดอะไรบอกให้ครบ — ไม่เดาแทนคน */
  const missing = [];
  if (!day) missing.push("วันนัด (เช่น พรุ่งนี้ · วันศุกร์ · วันที่ 25)");
  if (!pr) missing.push("รหัสลูกค้า (เช่น PR1156)");
  if (missing.length) return { ต้องบอกเพิ่ม: missing.join(" · ") };

  const past = day < todayTh(nowMs);
  const row = {
    day, at_time: time || null, pr,
    customer: String((a && a.customer) || "").trim() || null,
    note: String((a && a.note) || "").trim() || null,
    asked_by: String((a && a.asked_by) || "").trim() || null,
  };

  /* ① ไม่ยืนยัน = ทวนอย่างเดียว ยังไม่เขียนฐาน */
  if (!a || a.confirm !== true) {
    const out = {
      ยังไม่ได้จด: "ทวนให้ฟังก่อน ถ้าถูกแล้วบอกว่า ใช่ หรือ จดเลย",
      วันนัด: sayDay(day) + (time ? " " + time + " น." : " (ไม่ได้บอกเวลา)"),
      ลูกค้า: pr + (row.customer ? " · " + row.customer : ""),
    };
    if (row.note) out.เรื่อง = row.note;
    if (past) out.เตือน = "⚠️ วันนี้ผ่านมาแล้วนะครับ แน่ใจไหม";
    return out;
  }

  const id = await plans.add(row, who);
  return {
    จดแล้ว: sayDay(day) + (time ? " " + time + " น." : "") + " · " + pr +
      (row.customer ? " (" + row.customer + ")" : ""),
    เลขนัด: id,
    แก้ได้: "ถ้าผิด บอกว่า ลบนัดเลขนี้ ได้เลย",
  };
}

module.exports = { addPlan, timeOf, dayOf, prOf, sayDay };
