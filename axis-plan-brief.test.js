/**
 * 📅 ยามของการถามปฏิทิน — ภูม 2026-12-20 *"ถามปฏิทินแพลนงานได้"*
 */
const assert = require("node:assert/strict");
const { briefPlans, rangeOf, todayTh, addDays, isDone } = require("./axis-plan-brief");

let pass = 0, fail = 0;
function it(name, fn) {
  try { fn(); pass += 1; console.log("  ✓ " + name); }
  catch (e) { fail += 1; console.error("  ✗ " + name + "\n    " + (e && e.message)); }
}

/* 19 ธ.ค. 2026 10:00 เวลาไทย */
const NOW = Date.parse("2026-12-19T10:00:00+07:00");
const TODAY = todayTh(NOW);

console.log("\n📅 ช่วงวันที่ถาม");

it("วันนี้ / พรุ่งนี้ / สัปดาห์", () => {
  assert.deepEqual(rangeOf("today", NOW), { from: TODAY, to: TODAY, label: "วันนี้" });
  const t = addDays(TODAY, 1);
  assert.deepEqual(rangeOf("tomorrow", NOW), { from: t, to: t, label: "พรุ่งนี้" });
  assert.equal(rangeOf("week", NOW).to, addDays(TODAY, 7));
});

it("ไม่บอกช่วง = วันนี้", () => {
  assert.equal(rangeOf(undefined, NOW).label, "วันนี้");
  assert.equal(rangeOf("", NOW).label, "วันนี้");
  assert.equal(rangeOf("อะไรไม่รู้", NOW).label, "วันนี้");
});

it("เดือนนี้เริ่มวันที่ 1", () => {
  assert.match(rangeOf("month", NOW).from, /-01$/);
});

it("🪤 บวกวันข้ามเดือนถูก", () => {
  assert.equal(addDays("2026-12-31", 1), "2027-01-01");
  assert.equal(addDays("2026-02-28", 1), "2026-03-01");
});

console.log("\n📋 สรุปนัด");

const plan = (p) => ({ day: TODAY, at_time: "08:00", pr: "PR1156", customer: "ลูกค้า A",
  note: "ลูกค้าขอรับ", asked_by: "CS", state: "open", ...p });

it("มีนัด = บอกจำนวนและรายการ", () => {
  const r = briefPlans([plan({}), plan({ pr: "PR1223" })], { label: "วันนี้" });
  assert.equal(r.พบ, "2 นัด");
  assert.equal(r.ยังไม่เสร็จ, 2);
  assert.equal(r.รายการ.length, 2);
  assert.equal(r.รายการ[0].รหัสลูกค้า, "PR1156");
});

it("🔴 นัดที่ปิดงานแล้ว ไม่เอามาไล่ซ้ำ แต่ยังนับ", () => {
  const r = briefPlans([plan({}), plan({ state: "done" }), plan({ closed_by: "ภูม" })], { label: "วันนี้" });
  assert.equal(r.พบ, "3 นัด");
  assert.equal(r.เสร็จแล้ว, 2);
  assert.equal(r.รายการ.length, 1, "ไล่เฉพาะที่ยังไม่เสร็จ");
});

it("กรองตามรหัสลูกค้าได้", () => {
  const r = briefPlans([plan({}), plan({ pr: "PR1223" })], { label: "วันนี้", pr: "PR1223" });
  assert.equal(r.พบ, "1 นัด");
  assert.equal(r.รายการ[0].รหัสลูกค้า, "PR1223");
});

it("🪤 รหัสมีช่องว่าง/ขีดปน ก็ยังตรง", () => {
  const r = briefPlans([plan({ pr: "PR 1156" })], { label: "วันนี้", pr: "pr1156" });
  assert.equal(r.พบ, "1 นัด");
});

it("ไม่มีนัด = บอกตรงๆ ไม่เดา", () => {
  const r = briefPlans([], { label: "พรุ่งนี้" });
  assert.equal(r.พบ, 0);
  assert.match(r.note, /ไม่มีนัด/);
});

it("ไม่มีนัดของรายนั้น = บอกชื่อรายนั้นด้วย", () => {
  const r = briefPlans([plan({})], { label: "วันนี้", pr: "PR9999" });
  assert.match(r.note, /PR9999/);
});

it("นัดเยอะ = ตัดที่ 20 (ตอบไม่ยาวเกิน)", () => {
  const many = Array.from({ length: 40 }, (_, i) => plan({ pr: "PR" + i }));
  assert.equal(briefPlans(many, { label: "เดือนนี้" }).รายการ.length, 20);
});

it("ข้อมูลพัง/ว่าง = ไม่ล้ม", () => {
  assert.equal(briefPlans(null, { label: "วันนี้" }).พบ, 0);
  assert.equal(briefPlans(undefined, {}).พบ, 0);
  assert.ok(briefPlans([plan({ pr: null, customer: null, note: null })], {}).รายการ.length === 1);
});

it("มีวิธีตอบกำกับ", () => {
  assert.match(briefPlans([plan({})], { label: "วันนี้" }).วิธีตอบ, /พูด:/);
});

console.log("\n🔍 ตัวช่วย");

it("ปิดงานแล้วไหม", () => {
  assert.equal(isDone({ state: "done" }), true);
  assert.equal(isDone({ closed_by: "ภูม" }), true);
  assert.equal(isDone({ state: "open" }), false);
  assert.equal(isDone(null), false);
});

console.log("\n" + (fail ? "❌ " : "✅ ") + pass + " ผ่าน · " + fail + " ตก\n");
process.exitCode = fail ? 1 : 0;
