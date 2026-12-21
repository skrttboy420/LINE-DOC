/**
 * เทส plan-risk — นัดไหนน่าห่วง (ภูม 2026-12-21)
 * 🔑 ตัวนี้ตัดสินว่าจะ "ปลุกคน" หรือเปล่า ⇒ ปลุกผิดบ่อย = คนปิดแจ้งเตือนทิ้ง
 */
const assert = require("node:assert/strict");
const { riskOf, risksIn, riskAlert, riskIcon, closed, LATE_HOUR } = require("./plan-risk");

let pass = 0, fail = 0;
function it(name, fn) {
  try { fn(); pass += 1; console.log("  ✓ " + name); }
  catch (e) { fail += 1; console.log("  ✗ " + name + "\n      " + ((e && e.message) || e)); }
}

const TODAY = "2026-12-21";
const CTX = { today: TODAY, hour: 9 };
const plan = (p) => ({ day: TODAY, at_time: "09:00", pr: "PR1156", customer: "ลูกค้า A", ...p });
const st = (p) => ({ pieces: 5, delivered: 5, allDone: true, lastAt: null, customer: "ลูกค้า A", ...p });

console.log("\n🚨 นัดที่น่าห่วง");

it("ปิดงานแล้ว = ไม่เตือน (ทุกทาง)", () => {
  assert.equal(riskOf(plan({ closed_at: "2026-12-21T03:00:00Z" }), null, CTX), null);
  assert.equal(riskOf(plan({ closed_by: "ภูม" }), null, CTX), null);
  assert.equal(riskOf(plan({ state: "done" }), null, CTX), null);
  assert.equal(riskOf(plan(), st(), CTX), null);            /* ระบบบอกส่งครบ */
});

it("🔴 เลยวันแล้วยังไม่ปิด", () => {
  const r = riskOf(plan({ day: "2026-12-18" }), st({ delivered: 0, allDone: false }), CTX);
  assert.equal(r.level, "red");
  assert.ok(r.why.includes("เลยวันแล้ว"));
  assert.ok(r.why.includes("18 ธ.ค."), "วันต้องอ่านเป็นไทย ไม่ใช่ 2026-12-18");
});

it("🔴 นัดพรุ่งนี้ แต่ยังไม่มีของในระบบเลย", () => {
  const r = riskOf(plan({ day: "2026-12-22" }), st({ pieces: 0, delivered: 0, allDone: false }), CTX);
  assert.equal(r.level, "red");
  assert.ok(r.why.includes("ยังไม่มีของในระบบ"));
  assert.ok(r.why.includes("พรุ่งนี้"));
});

it("🟠 ของครบแล้วแต่ยังไม่ออกรถสักกล่อง", () => {
  const r = riskOf(plan(), st({ delivered: 0, allDone: false }), CTX);
  assert.equal(r.level, "orange");
  assert.ok(r.why.includes("ยังไม่ได้ส่งสักกล่อง"));
});

it("🟡 ส่งไปบ้างแล้ว เหลือเศษ — เบากว่า", () => {
  const r = riskOf(plan(), st({ delivered: 3, allDone: false }), CTX);
  assert.equal(r.level, "yellow");
  assert.ok(r.why.includes("3/5"));
});

it("🟡 นัดวันนี้ บ่ายแล้วยังไม่ปิด (ของพร้อมแต่ไม่มีใครกด)", () => {
  /* ของครบ ส่งครบ แต่ allDone ยังไม่ขึ้น = รอคนปิด */
  const s = { pieces: 5, delivered: 5, allDone: false, customer: "ลูกค้า A" };
  assert.equal(riskOf(plan(), s, { today: TODAY, hour: 9 }), null);              /* เช้า ยังไม่เตือน */
  const r = riskOf(plan(), s, { today: TODAY, hour: LATE_HOUR });
  assert.equal(r.level, "yellow");
});

it("🪤 ถามระบบไม่ได้ (status = null) ต้องเงียบ ไม่ใช่เตือนว่าไม่มีของ", () => {
  /* ท่อล่ม ≠ ไม่มีของ — ปลุกผิดทำให้คนเลิกเชื่อการเตือน */
  assert.equal(riskOf(plan({ day: "2026-12-22" }), null, CTX), null);
});

it("นัดไกลๆ ยังไม่ต้องห่วง", () => {
  assert.equal(riskOf(plan({ day: "2026-12-28" }), st({ pieces: 0, allDone: false }), CTX), null);
});

it("ข้อมูลพัง = ไม่ล้ม", () => {
  assert.equal(riskOf(null, null, CTX), null);
  assert.equal(riskOf(plan(), null, {}), null);
  assert.equal(riskOf({ pr: "PR1" }, null, CTX), null);     /* ไม่มีวัน */
});

console.log("\n📋 ทั้งกอง");

it("เรียงแรงก่อน แล้วค่อยวันใกล้", () => {
  const rows = [
    plan({ day: "2026-12-22", pr: "PR2", customer: "B" }),                 /* 🟠 ของครบไม่ส่ง */
    plan({ day: "2026-12-18", pr: "PR1", customer: "A" }),                 /* 🔴 เลยวัน */
    plan({ day: "2026-12-21", pr: "PR3", customer: "C" }),                 /* 🟡 ส่งบางส่วน */
  ];
  const map = {
    PR1: st({ delivered: 0, allDone: false }),
    PR2: st({ delivered: 0, allDone: false }),
    PR3: st({ delivered: 4, allDone: false }),
  };
  const out = risksIn(rows, map, CTX);
  assert.equal(out.length, 3);
  assert.equal(out[0].level, "red");
  assert.equal(out[1].level, "orange");
  assert.equal(out[2].level, "yellow");
});

it("ไม่มีอะไรน่าห่วง = กองว่าง", () => {
  assert.deepEqual(risksIn([plan()], { PR1156: st() }, CTX), []);
  assert.deepEqual(risksIn([], {}, CTX), []);
  assert.deepEqual(risksIn(null, null, CTX), []);
});

it("ข้อความเตือน = เรื่องแรงสุด + อีกกี่เรื่อง", () => {
  const one = [{ level: "red", why: "A นัดพรุ่งนี้ แต่ยังไม่มีของ", day: "x", pr: "PR1" }];
  assert.equal(riskAlert(one), "A นัดพรุ่งนี้ แต่ยังไม่มีของ");
  const two = [...one, { level: "yellow", why: "B", day: "y", pr: "PR2" }];
  assert.ok(riskAlert(two).includes("อีก 1 นัด"));
  assert.equal(riskAlert([]), "");
  assert.equal(riskAlert(null), "");
});

it("ไอคอนตรงระดับ", () => {
  assert.equal(riskIcon("red"), "🔴");
  assert.equal(riskIcon("orange"), "🟠");
  assert.equal(riskIcon("yellow"), "🟡");
});

console.log("\n" + (fail ? "❌ " : "✅ ") + pass + " ผ่าน · " + fail + " ตก\n");
process.exitCode = fail ? 1 : 0;
