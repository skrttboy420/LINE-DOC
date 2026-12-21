/**
 * plan-watch.js — เตือนล่วงหน้า 1 วันว่าพรุ่งนี้มีนัดอะไร (ภูม 2026-12-19)
 *
 * ภูม: *"บางทีแชทไลน์มันดันขึ้นมันก็ลืมกันได้ไง"*
 *      ⇒ ปฏิทินอย่างเดียวยังต้องมีคนเปิดดู · ตัวนี้เดินไปเคาะให้เอง
 *
 * 🔑 ต่างจาก axis-watch ตรงไหน
 *    axis-watch = เฝ้าของที่โผล่ใหม่ตลอดวัน (ทุก 30 นาที)
 *    ตัวนี้      = สรุปวันละครั้งตอนเย็น ว่าพรุ่งนี้ต้องเตรียมอะไร
 *
 * 🪤 ทำไมเย็นไม่ใช่เช้า
 *    เตือนเช้าวันนัด = สายไปแล้ว ของยังไม่ได้จัด
 *    เตือนเย็นก่อนหน้า = โกดังมีเวลาเตรียมทัน
 */

const { riskAlert } = require("./plan-risk");

/** ชั่วโมงที่ส่ง (เวลาไทย) — เย็นก่อนเลิกงาน */
const SEND_HOUR = 17;
/** เว้นอย่างน้อยเท่านี้ถึงจะส่งอีกรอบ — กันรอบตรวจที่วิ่งถี่ส่งซ้ำในชั่วโมงเดียวกัน */
const GAP_MS = 18 * 60 * 60 * 1000;

/** ถึงเวลาส่งหรือยัง */
function timeToSend(hourNow) {
  return Number(hourNow) === SEND_HOUR;
}

/** เคยส่งไปแล้วในรอบนี้หรือยัง */
function alreadySent(lastAt, nowMs) {
  if (!lastAt) return false;
  const t = Date.parse(String(lastAt));
  if (!Number.isFinite(t)) return false;
  return (Number(nowMs) - t) < GAP_MS;
}

/**
 * ข้อความเตือน — สั้น อ่านบนจอแจ้งเตือนมือถือได้
 * ภูม 2026-12-18 เคยสั่งแล้วว่า *"สรุปออกมา ไม่ใช่มันพูดยาวตามข้อมูล"*
 * ⇒ บอกจำนวน + เวลานัดแรก พอ ไม่ไล่ PR ทีละตัว
 */
function alertText(plans, risks) {
  /* 🚨 มีเรื่องที่จะไม่ทัน = บอกเรื่องนั้นก่อน (ภูม 2026-12-21 "เตือนแบบรู้เรื่อง")
        เพราะ "พรุ่งนี้มีนัด 5 งาน" จริงแต่ไม่บอกว่าอันไหนต้องรีบ */
  const warn = riskAlert(risks);
  if (warn) return warn;

  const rows = Array.isArray(plans) ? plans.filter(Boolean) : [];
  if (!rows.length) return "";
  const times = rows.map((r) => String(r.at_time || "")).filter(Boolean).sort();
  const first = times.length ? " เริ่ม " + times[0] : "";
  return "พรุ่งนี้มีนัด " + rows.length + " งาน" + first;
}

/** หัวข้อแจ้งเตือน — เรื่องน่าห่วงกับสรุปงานต้องดูต่างกันตั้งแต่ยังไม่กดอ่าน */
function alertTitle(risks) {
  const list = Array.isArray(risks) ? risks.filter(Boolean) : [];
  if (!list.length) return "📅 เตรียมงานพรุ่งนี้";
  const red = list.some((r) => r && r.level === "red");
  return red ? "🔴 นัดนี้จะไม่ทัน" : "🟠 นัดที่ต้องเช็ค";
}

/**
 * เดินรอบเตือน
 * @param {object} deps { staffReg, plans, push, hourNow, nowMs, log }
 */
async function runPlanWatch(deps) {
  const { staffReg, plans, push, hourNow, nowMs, log } = deps || {};
  if (!staffReg || !plans || !push) return { skipped: "ยังต่อไม่ครบ", sent: 0, found: 0 };
  if (!timeToSend(hourNow)) return { skipped: "ยังไม่ถึงเวลาส่ง", sent: 0, found: 0 };

  let people = [];
  try {
    people = (await staffReg.listLinked()).filter(
      (s) => s && s.active !== false &&
        s.jarvis_prefs && s.jarvis_prefs.push === true &&
        Array.isArray(s.push_subs) && s.push_subs.length,
    );
  } catch (e) {
    if (log) log("[plan-watch] อ่านทะเบียนไม่ได้: " + ((e && e.message) || e));
    return { skipped: "อ่านทะเบียนไม่ได้", sent: 0, found: 0 };
  }
  const due = people.filter((s) => !alreadySent(s.jarvis_prefs && s.jarvis_prefs.planAt, nowMs));
  if (!due.length) return { skipped: "ส่งไปแล้ววันนี้", sent: 0, found: 0 };

  /* ถามครั้งเดียว แจกทุกคน — ไม่ยิงตามจำนวนคน */
  let rows = [];
  try {
    rows = await plans.dueTomorrow(nowMs);
  } catch (e) {
    /* 🪤 อ่านปฏิทินไม่ได้ ≠ พรุ่งนี้ไม่มีนัด — เงียบไว้ดีกว่าบอกผิด */
    if (log) log("[plan-watch] อ่านปฏิทินไม่ได้: " + ((e && e.message) || e));
    return { skipped: "อ่านปฏิทินไม่ได้", sent: 0, found: 0 };
  }

  /* 🚨 นัดไหนจะไม่ทัน — อ่านไม่ได้ก็ไม่เป็นไร ยังเตือนสรุปงานพรุ่งนี้ได้ */
  let risks = [];
  if (typeof plans.risky === "function") {
    try {
      risks = await plans.risky(nowMs, hourNow);
    } catch (e) {
      if (log) log("[plan-watch] ดูนัดน่าห่วงไม่ได้: " + ((e && e.message) || e));
    }
  }

  const body = alertText(rows, risks);
  const title = alertTitle(risks);
  let sent = 0;
  for (const s of due) {
    /* จดเวลาก่อนส่งเสมอ — ส่งไม่ผ่านก็ไม่ควรวนส่งซ้ำทุกนาที */
    try {
      await staffReg.setJarvisPrefs(s.line_user_id, { planAt: new Date(nowMs).toISOString() });
    } catch (e) {
      if (log) log("[plan-watch] จดรอบไม่ได้: " + ((e && e.message) || e));
    }
    if (!body) continue;
    try {
      const r = await push.sendToSubs(s.push_subs, {
        title,
        body,
        url: "/plan",
        tag: "plan-tomorrow",
        /* เรื่องที่จะไม่ทัน = ค้างบนจอจนกด · สรุปงานเฉยๆ = ปล่อยหายเองได้ */
        keep: risks.some((r2) => r2 && r2.level === "red"),
      });
      sent += (r && r.sent) || 0;
    } catch (e) {
      if (log) log("[plan-watch] ส่งไม่ได้: " + ((e && e.message) || e));
    }
  }
  return { sent, found: rows.length };
}

module.exports = { runPlanWatch, alertText, alertTitle, timeToSend, alreadySent, SEND_HOUR, GAP_MS };
