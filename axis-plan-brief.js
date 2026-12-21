/**
 * 📅 สรุปปฏิทินแพลนงานให้ AXIS ตอบ — ภูม 2026-12-20
 *
 * ภูม: *"ถามปฏิทินแพลนงานได้ เอาอันนี้ด้วย"*
 *
 * 🔑 ปฏิทินอยู่ในฐานของบอทเอง (plan-calendar.js) ไม่ต้องถามเว็บ Pacred
 *    ⇒ เร็วกว่า และไม่ไปแตะระบบเขาโดยไม่จำเป็น
 */

const { riskIcon } = require("./plan-risk");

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

/** ชื่อวันในสัปดาห์ภาษาไทย (ดัชนี = getUTCDay) */
const TH_DOW = ["อาทิตย์", "จันทร์", "อังคาร", "พุธ", "พฤหัสบดี", "ศุกร์", "เสาร์"];
/** ชื่อเดือนย่อภาษาไทย */
const TH_MON = ["ม.ค.", "ก.พ.", "มี.ค.", "เม.ย.", "พ.ค.", "มิ.ย.", "ก.ค.", "ส.ค.", "ก.ย.", "ต.ค.", "พ.ย.", "ธ.ค."];

/** YYYY-MM-DD → "25 ธ.ค." — คนอ่านรู้เรื่องกว่าเลขดิบ */
function thDay(day) {
  const [, m, d] = String(day).split("-").map(Number);
  return Number(d) + " " + (TH_MON[Number(m) - 1] || "");
}

/** วันในสัปดาห์ของ YYYY-MM-DD (0 = อาทิตย์) */
function dowOf(day) {
  const [y, m, d] = String(day).split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d)).getUTCDay();
}

/**
 * วันถัดไปที่ตรงกับวันในสัปดาห์ที่ขอ
 *
 * 🔑 ภูม 2026-12-21 — *"วันจันทร์มีนัดไหม"*
 *    คนพูด "วันจันทร์" กลางสัปดาห์ = **จันทร์ที่กำลังจะถึง** ไม่ใช่จันทร์ที่ผ่านมา
 *    ถ้าวันนี้ตรงกับที่ขอพอดี = วันนี้ (ไม่ใช่อีก 7 วัน)
 */
function nextDow(day, want) {
  const w = Number(want);
  if (!Number.isFinite(w) || w < 0 || w > 6) return day;
  const cur = dowOf(day);
  const step = (w - cur + 7) % 7;      /* 0 = วันนี้เลย */
  return addDays(day, step);
}

/**
 * วันที่ N ที่กำลังจะถึง
 *
 * 🔑 "วันที่ 25 มีนัดอะไร" ถามวันที่ 21 = 25 เดือนนี้
 *    ถามวันที่ 28 = 25 **เดือนหน้า** (เลยไปแล้ว ไม่มีใครถามย้อน)
 * 🪤 เดือนที่ไม่มีวันนั้น (31 ก.พ.) = เลื่อนเป็นวันสุดท้ายของเดือน
 */
function nextDate(day, n) {
  const want = Number(n);
  if (!Number.isFinite(want) || want < 1 || want > 31) return day;
  const [y, m, d] = String(day).split("-").map(Number);
  const pick = (yy, mm) => {
    const last = new Date(Date.UTC(yy, mm, 0)).getUTCDate();
    const dd = Math.min(want, last);
    return new Date(Date.UTC(yy, mm - 1, dd)).toISOString().slice(0, 10);
  };
  if (want >= d) return pick(y, m);
  return m === 12 ? pick(y + 1, 1) : pick(y, m + 1);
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

  /* 🔴 ภูม 2026-12-21 — "มะรืน" เคยถูกอ่านเป็น "พรุ่งนี้" = **ตอบผิดวัน**
        ตอบผิดวันอันตรายกว่าไม่ตอบ: คนเตรียมของผิดวันเลย */
  if (w === "day2") {
    const t = addDays(today, 2);
    return { from: t, to: t, label: "มะรืนนี้ (" + thDay(t) + ")" };
  }
  if (w === "back2") {
    const t = addDays(today, -2);
    return { from: t, to: t, label: "เมื่อวานซืน (" + thDay(t) + ")", past: true };
  }

  /* วันในสัปดาห์ — "วันจันทร์มีนัดไหม" (dow:1) */
  if (w.startsWith("dow:")) {
    const t = nextDow(today, w.slice(4));
    return { from: t, to: t, label: "วัน" + TH_DOW[dowOf(t)] + "นี้ (" + thDay(t) + ")" };
  }

  /* วันที่ที่ระบุ — "วันที่ 25 มีนัดอะไร" (date:25) */
  if (w.startsWith("date:")) {
    const t = nextDate(today, w.slice(5));
    return { from: t, to: t, label: thDay(t) + " (วัน" + TH_DOW[dowOf(t)] + ")" };
  }

  /* อีก N วัน — "3 วันข้างหน้ามีนัดอะไร" (in:3) = วันนี้ถึงอีก 3 วัน */
  if (w.startsWith("in:")) {
    const n = Math.max(1, Math.min(60, Number(w.slice(3)) || 1));
    return { from: today, to: addDays(today, n), label: n + " วันข้างหน้า" };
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
    /* 🚨 นัดที่จะไม่ทัน — ภูม 2026-12-21 *"เตือนแบบรู้เรื่อง ผูกกับปฏิทิน"*
       ไม่ใช่แค่ตอนเด้งเตือน ตอนถามก็ต้องรู้ด้วย ไม่งั้นต้องถามซ้ำว่า "แล้วอันไหนมีปัญหา" */
    ...(Array.isArray(o.risks) && o.risks.length
      ? {
          ["🚨 ต้องรีบเช็ค"]: o.risks.slice(0, 8).map((r) => riskIcon(r.level) + " " + r.why),
        }
      : {}),
    วิธีตอบ: late
      ? "พวกนี้**เลยกำหนดแล้ว** — บอกตรงๆ ว่าค้างกี่นัด แล้วไล่ว่าของใครบ้าง ไม่ต้องพูดเหมือนนัดที่กำลังจะถึง"
      : "พูด: มี \"ต้องรีบเช็ค\" ให้พูดเรื่องนั้นก่อนเลย แล้วค่อยบอกจำนวนนัดรวม · " +
        "ไม่มีก็บอกจำนวนแล้วไล่เฉพาะที่ยังไม่เสร็จ สั้นๆ รายละบรรทัด · " +
        "เขียนในแชท: ใส่เวลากับรหัสลูกค้าด้วย",
  };
}

module.exports = { briefPlans, rangeOf, todayTh, addDays, isDone, endOfMonth, nextDow, nextDate, dowOf, thDay, TH_DOW };
