/**
 * 📅 ยามของการถามปฏิทิน — ภูม 2026-12-20 *"ถามปฏิทินแพลนงานได้"*
 */
const assert = require("node:assert/strict");
const { briefPlans, rangeOf, todayTh, addDays, isDone, endOfMonth } = require("./axis-plan-brief");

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

/* ⚠️ เปลี่ยนความหมาย 2026-12-21 ตามที่ภูมสั่ง — *"เดือนนี้มีตารางนัดอะไร**อีก**มั้ย"*
      "month" = ที่**เหลือ** (เริ่มวันนี้) · อยากได้ตั้งแต่วันที่ 1 ใช้ "monthall" */
it("เดือนนี้ = เริ่มวันนี้ · ทั้งเดือน = เริ่มวันที่ 1", () => {
  assert.equal(rangeOf("month", NOW).from, todayTh(NOW));
  assert.match(rangeOf("monthall", NOW).from, /-01$/);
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


/* ══ ช่วงเวลาใหม่ — ภูม 2026-12-21 *"เดือนนี้มีตารางนัดอะไรอีกมั้ย"* ══ */
const DEC21 = new Date("2026-12-21T05:00:00Z").getTime();   /* 21 ธ.ค. เวลาไทยเที่ยง */
const FEB10 = new Date("2026-02-10T05:00:00Z").getTime();   /* ก.พ. 28 วัน */

it('🔑 "เดือนนี้" = ที่เหลือ ไม่ใช่ตั้งแต่วันที่ 1', () => {
  const r = rangeOf("month", DEC21);
  assert.equal(r.from, "2026-12-21");          /* เริ่มวันนี้ ไม่ใช่ 12-01 */
  assert.equal(r.to, "2026-12-31");
});

it('อยากได้ทั้งเดือนจริงๆ ใช้ monthall', () => {
  const r = rangeOf("monthall", DEC21);
  assert.equal(r.from, "2026-12-01");
  assert.equal(r.to, "2026-12-31");
});

it("🪤 สิ้นเดือนต้องตรงเดือนจริง — ก.พ. ห้ามล้นเข้า มี.ค.", () => {
  assert.equal(endOfMonth("2026-02-10"), "2026-02-28");
  assert.equal(rangeOf("monthall", FEB10).to, "2026-02-28");
  assert.equal(endOfMonth("2026-12-21"), "2026-12-31");
});

it("เดือนหน้า = ทั้งเดือนถัดไป (ข้ามปีได้)", () => {
  const r = rangeOf("nextmonth", DEC21);
  assert.equal(r.from, "2027-01-01");
  assert.equal(r.to, "2027-01-31");
});

it("เมื่อวาน / สัปดาห์หน้า", () => {
  assert.equal(rangeOf("yesterday", DEC21).from, "2026-12-20");
  assert.equal(rangeOf("yesterday", DEC21).past, true);
  assert.equal(rangeOf("nextweek", DEC21).from, "2026-12-28");
});

it("🔴 เลยกำหนด = ย้อนหลังถึงเมื่อวาน (ไม่รวมวันนี้)", () => {
  const r = rangeOf("overdue", DEC21);
  assert.equal(r.to, "2026-12-20");
  assert.equal(r.past, true);
  assert.ok(r.from < "2026-12-20");
});

it("คำที่ไม่รู้จัก = วันนี้ (ไม่พัง)", () => {
  assert.equal(rangeOf("มั่วๆ", DEC21).from, "2026-12-21");
  assert.equal(rangeOf(null, DEC21).label, "วันนี้");
});

it('🔑 ช่วงที่ผ่านมาแล้ว ต้องเรียกว่า "เลยกำหนด" ไม่ใช่ "ยังไม่เสร็จ"', () => {
  const rows = [{ day: "2026-12-10", pr: "PR1", state: "open" }];
  const late = briefPlans(rows, { label: "ที่เลยกำหนดแล้ว", past: true });
  assert.equal(late["เลยกำหนดแล้วยังไม่ปิด"], 1);
  assert.equal(late["ยังไม่เสร็จ"], undefined);
  assert.ok(late["วิธีตอบ"].includes("เลยกำหนด"));

  const soon = briefPlans(rows, { label: "วันนี้" });
  assert.equal(soon["ยังไม่เสร็จ"], 1);
});


console.log("\n🗓 ช่วงวันละเอียด (ภูม 2026-12-21)");

/* 🔑 DEC21 = จันทร์ 21 ธ.ค. 2026 — ยืนยันกับปฏิทินจริงแล้ว
      2 ข้อแรกคือบั๊กที่เคยตอบ **ผิดวัน** ซึ่งร้ายกว่าไม่ตอบ */

it("🔴 มะรืน = +2 วัน · เมื่อวานซืน = −2 วัน (เคยผิดไปวันเดียว)", () => {
  assert.equal(rangeOf("day2", DEC21).from, "2026-12-23");
  assert.equal(rangeOf("day2", DEC21).to, "2026-12-23");
  assert.equal(rangeOf("back2", DEC21).from, "2026-12-19");
  assert.equal(rangeOf("back2", DEC21).past, true);   /* ผ่านมาแล้ว = เรียก "เลยกำหนด" */
});

it("วันในสัปดาห์ = วันที่กำลังจะถึง", () => {
  assert.equal(rangeOf("dow:5", DEC21).from, "2026-12-25");   /* ศุกร์นี้ */
  assert.equal(rangeOf("dow:3", DEC21).from, "2026-12-23");   /* พุธนี้ */
  assert.equal(rangeOf("dow:0", DEC21).from, "2026-12-27");   /* อาทิตย์นี้ */
});

it("🪤 ถามวันที่ตรงกับวันนี้ = วันนี้ ไม่ใช่อีก 7 วัน", () => {
  assert.equal(rangeOf("dow:1", DEC21).from, "2026-12-21");
});

it("วันที่ N — ยังไม่ถึง = เดือนนี้ · เลยแล้ว = เดือนหน้า", () => {
  assert.equal(rangeOf("date:25", DEC21).from, "2026-12-25");
  assert.equal(rangeOf("date:21", DEC21).from, "2026-12-21");   /* วันนี้พอดี */
  assert.equal(rangeOf("date:5", DEC21).from, "2027-01-05");    /* เลยแล้ว → ม.ค. */
});

it("🪤 วันที่ไม่มีในเดือน = เลื่อนเป็นวันสุดท้าย", () => {
  assert.equal(rangeOf("date:31", FEB10).from, "2026-02-28");   /* ก.พ. 2026 = 28 วัน */
});

it("ช่วงนับวัน in:N", () => {
  assert.equal(rangeOf("in:3", DEC21).from, "2026-12-21");
  assert.equal(rangeOf("in:3", DEC21).to, "2026-12-24");
  assert.equal(rangeOf("in:0", DEC21).to, "2026-12-22");                    /* ต่ำสุด 1 วัน */
  assert.equal(rangeOf("in:999", DEC21).to, addDays("2026-12-21", 60));     /* เพดาน 60 วัน */
});

it("ป้ายช่วงมีวันที่ไทยกำกับ — คนฟังไม่ต้องนับนิ้วเอง", () => {
  assert.ok(rangeOf("day2", DEC21).label.includes("23 ธ.ค."));
  assert.ok(rangeOf("dow:5", DEC21).label.includes("ศุกร์"));
  assert.ok(rangeOf("date:25", DEC21).label.includes("25 ธ.ค."));
});

console.log("\n" + (fail ? "❌ " : "✅ ") + pass + " ผ่าน · " + fail + " ตก\n");
process.exitCode = fail ? 1 : 0;
