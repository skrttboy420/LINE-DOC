// ============================================================
// 🅿️ จับคู่คนขับกับรถในลาน (ภูม 2026-12-30)
//
// ภูม: *"ถ้าสมมุติมีงานมอบหมายในระบบมาแล้ว ให้แบบสามารถกดลากที่ตัวละคร
//        ไปวางที่รถขนนั้นๆแบบนี้ได้มั้ยอะ"*
//
// 🔒 ภูมเลือกทางที่ไม่แตะระบบงานจริง (2026-12-30):
//    ลากแล้วจำไว้ว่าใครคู่กับรถคันไหน — **ไม่ส่งอะไรกลับไปที่รอบส่งของจริง**
//    ⇒ ลากผิดก็แค่ลากใหม่ ไม่มีทางทำให้งานจริงเพี้ยน
// ============================================================

/** จำนวนช่องจอดในลาน — ตามผังที่ภูมวาด (BAY 01-04) */
const BAY_COUNT = 4;

/**
 * 🚚 รถประจำแต่ละช่อง — ตรงกับรูปในผัง
 * ภูม 2026-12-30: *"รถจริงๆของเรามันเป็นกระบะตู้ทึบ 3 คัน กับ 6 ล้อ 1 คัน"*
 */
const BAY_TRUCKS = [
  { bay: 1, kind: "box", th: "กระบะตู้ทึบ" },
  { bay: 2, kind: "box", th: "กระบะตู้ทึบ" },
  { bay: 3, kind: "box", th: "กระบะตู้ทึบ" },
  { bay: 4, kind: "sixwheel", th: "รถ 6 ล้อ" },
];

/** ช่องนี้มีจริงไหม (รับได้ทั้งเลขและข้อความ) */
function validBay(n) {
  const v = Number(n);
  return Number.isInteger(v) && v >= 1 && v <= BAY_COUNT;
}

function truckOf(bay) {
  return BAY_TRUCKS.find((t) => t.bay === Number(bay)) || null;
}

/**
 * แถวที่อ่านจากฐาน → ตารางว่าช่องไหนใครอยู่
 * 🪤 แถวของช่องที่ไม่มีอยู่จริง (ข้อมูลเก่า/ผังเปลี่ยน) ทิ้งไป ไม่ทำให้ทั้งลานพัง
 */
function assignOf(rows) {
  const byBay = new Map();
  for (const r of rows || []) {
    if (!r || !validBay(r.bay)) continue;
    const login = String(r.login || "").trim();
    if (!login) continue;
    byBay.set(Number(r.bay), login);
  }
  return byBay;
}

/**
 * ลากคนไปวางช่องหนึ่ง — คืนสิ่งที่ต้องเขียนลงฐาน
 *
 * กติกา:
 *   • 1 ช่อง = 1 คน (วางทับคนเดิม = คนเดิมหลุดออกจากช่อง)
 *   • 1 คน = 1 ช่อง (ลากคนที่อยู่ช่องอื่นแล้ว = ย้ายช่อง ไม่ใช่โคลนตัว)
 *   • ลากกลับช่องเดิม = ไม่ต้องเขียนอะไร
 */
function dropPlan(current, bay, login) {
  if (!validBay(bay)) return { error: "ไม่มีช่องนี้ในลาน" };
  const who = String(login || "").trim();
  if (!who) return { error: "ไม่รู้ว่าใคร" };

  const b = Number(bay);
  const map = current instanceof Map ? current : assignOf(current);
  if (map.get(b) === who) return { ok: true, noop: true, bay: b, login: who, clear: [] };

  /* คนนี้เคยอยู่ช่องไหน = ต้องล้างออกก่อน ไม่งั้นโผล่ 2 ช่อง */
  const clear = [];
  for (const [k, v] of map.entries()) if (v === who && k !== b) clear.push(k);

  return { ok: true, noop: false, bay: b, login: who, clear, replaced: map.get(b) || null };
}

/** เอาคนออกจากช่อง (ลากกลับเข้าลาน) */
function clearPlan(current, login) {
  const who = String(login || "").trim();
  if (!who) return { error: "ไม่รู้ว่าใคร" };
  const map = current instanceof Map ? current : assignOf(current);
  const clear = [];
  for (const [k, v] of map.entries()) if (v === who) clear.push(k);
  return { ok: true, login: who, clear };
}

/** ข้อความบอกผล — ขึ้นบนจอหลังลากเสร็จ */
function dropText(plan, name) {
  if (!plan || plan.error) return (plan && plan.error) || "ลากไม่สำเร็จ";
  const t = truckOf(plan.bay);
  const who = String(name || plan.login);
  if (plan.noop) return who + " อยู่ช่อง " + plan.bay + " อยู่แล้ว";
  return who + " → BAY 0" + plan.bay + " (" + (t ? t.th : "รถ") + ")";
}

module.exports = { BAY_COUNT, BAY_TRUCKS, validBay, truckOf, assignOf, dropPlan, clearPlan, dropText };
