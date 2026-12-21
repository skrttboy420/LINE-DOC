/**
 * 🔔 remind-watch.js — ส่งเตือนที่คนตั้งเอง (ภูม 2026-12-21)
 *
 * เกาะรอบตรวจเดิม (ทุก 5 นาที) ไม่เพิ่ม timer ใหม่
 *
 * 🔑 ต่างจากตัวเฝ้าอื่น: ส่งเฉพาะ **คนที่สั่ง** ไม่ใช่ทุกคนที่เปิดสวิตช์
 *    และส่ง 2 ทาง — แจ้งเตือนบนเบราว์เซอร์ + ไลน์ส่วนตัว (ใครผูกไลน์ไว้)
 *
 * 🪤 ต้อง "จดว่าส่งแล้ว" ทุกกรณี แม้ส่งไม่สำเร็จ
 *    ไม่งั้นรอบหน้ามันขึ้นคิวอีก แล้ววนเด้งซ้ำทุก 5 นาทีไม่จบ
 */

/** หาแถวพนักงานจากรหัส/ไลน์ไอดีที่จดไว้ตอนตั้งเตือน */
function staffOf(list, owner) {
  const want = String(owner || "").toLowerCase();
  if (!want) return null;
  return (list || []).find((s) =>
    String(s.code || "").toLowerCase() === want ||
    String(s.line_user_id || "").toLowerCase() === want ||
    String(s.nickname || "").toLowerCase() === want) || null;
}

/**
 * รอบส่งเตือน
 * @param {{reminders, staffReg, push, lineSend, nowMs, log}} o
 */
async function runRemindWatch(o) {
  const { reminders, staffReg, push, lineSend, nowMs, log } = o || {};
  if (!reminders) return { sent: 0, found: 0 };

  const due = await reminders.due(nowMs);
  if (!due.length) return { sent: 0, found: 0 };

  let staff = [];
  try { staff = await staffReg.listLinked(); }
  catch (e) { if (log) log("[remind] อ่านทะเบียนไม่ได้: " + ((e && e.message) || e)); }

  let sent = 0;
  for (const r of due) {
    const who = staffOf(staff, r.owner);

    /* ① แจ้งเตือนบนเบราว์เซอร์ */
    if (push && who && who.push_subs) {
      try {
        const res = await push.sendToSubs(who.push_subs, {
          title: "🔔 ถึงเวลาแล้ว",
          body: r.body,
          url: "/jarvis",
          tag: "remind-" + r.id,
          keep: true,          /* คนตั้งเอง = ตั้งใจ ⇒ ค้างบนจอจนกด */
        });
        sent += (res && res.sent) || 0;
      } catch (e) { if (log) log("[remind] push ไม่ได้: " + ((e && e.message) || e)); }
    }

    /* ② ไลน์ส่วนตัว */
    const lineId = r.line_user_id || (who && who.line_user_id);
    if (lineSend && lineId) {
      try {
        await lineSend(lineId, "🔔 ถึงเวลาแล้วครับ\n" + r.body);
        sent += 1;
      } catch (e) { if (log) log("[remind] ไลน์ไม่ได้: " + ((e && e.message) || e)); }
    }
  }

  /* 🪤 จดว่าส่งแล้วทุกอัน แม้ส่งไม่สำเร็จ — กันวนเด้งซ้ำ */
  try { await reminders.markSent(due.map((r) => r.id), nowMs); }
  catch (e) { if (log) log("[remind] จดว่าส่งแล้วไม่ได้: " + ((e && e.message) || e)); }

  return { sent, found: due.length };
}

module.exports = { runRemindWatch, staffOf };
