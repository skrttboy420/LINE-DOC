/**
 * เทสภารกิจ
 *
 * 🪤 ข้อที่เจ็บที่สุด — รับรางวัลซ้ำได้ หรือเลขความคืบหน้าไม่ตรงกับงานจริง
 *    (คนทำงานมาทั้งสัปดาห์แล้วตัวเลขไม่ขึ้น = เลิกเชื่อระบบทันที)
 */
"use strict";
const assert = require("assert");
const Q = require("./game-quest");

let n = 0;
function ok(name, fn) { fn(); n++; console.log("  ✓ " + name); }

const scan = (amount, boxes) => ({ kind: "scan", amount, detail: "ยิงรับเข้า " + boxes + " กล่อง" });
const line = (kind) => ({ kind, amount: 5, detail: "x" });

ok("ยังไม่ทำอะไรเลย = ศูนย์ทุกข้อ + บอกว่าเหลืออีกเท่าไหร่", () => {
  const p = Q.progressOf([], [], []);
  assert.equal(p.length, 4);
  for (const q of p) {
    assert.equal(q.now, 0);
    assert.equal(q.left, q.goal, q.key + ": ไม่บอกว่าเหลือเท่าไหร่");
    assert.equal(q.percent, 0);
    assert.equal(q.canClaim, false);
  }
});

ok("🔑 บอกครบ 3 อย่าง — ทำได้เท่าไหร่ เป้าเท่าไหร่ เหลืออีกเท่าไหร่", () => {
  const p = Q.progressOf([scan(26, 26), scan(94, 94)], [], []);
  const boxes = p.find((q) => q.key === "boxes");
  assert.equal(boxes.now, 120);
  assert.equal(boxes.goal, 300);
  assert.equal(boxes.left, 180);
  assert.equal(boxes.percent, 40);
});

ok("ครบเป้าแล้ว = กดรับได้ · เหลือศูนย์ · เต็มร้อย", () => {
  const p = Q.progressOf([scan(300, 300)], [], []);
  const boxes = p.find((q) => q.key === "boxes");
  assert.equal(boxes.done, true);
  assert.equal(boxes.canClaim, true);
  assert.equal(boxes.left, 0);
  assert.equal(boxes.percent, 100);
});

ok("🔴 เกินเป้าแล้วไม่เกิน 100% และไม่ติดลบ", () => {
  const p = Q.progressOf([scan(999, 999)], [], []);
  const boxes = p.find((q) => q.key === "boxes");
  assert.equal(boxes.percent, 100);
  assert.equal(boxes.left, 0);
});

ok("🔴 รับรางวัลไปแล้ว = กดซ้ำไม่ได้", () => {
  const p = Q.progressOf([scan(300, 300)], ["boxes"], []);
  const boxes = p.find((q) => q.key === "boxes");
  assert.equal(boxes.taken, true);
  assert.equal(boxes.canClaim, false);
});

ok("🔴 มีของชิ้นนั้นอยู่แล้ว = ไม่แจกซ้ำ (กันรับซ้ำทางอ้อม)", () => {
  /* 🪤 ถ้าดูแค่รายการที่รับแล้ว คนที่ได้เทอร์โบมาทางอื่นจะรับซ้ำได้ */
  const p = Q.progressOf([scan(300, 300)], [], ["turbo"]);
  assert.equal(p.find((q) => q.key === "boxes").canClaim, false);
});

ok("🔴 บรรทัดติดลบ (การซื้อของ) ไม่ถูกนับเป็นผลงาน", () => {
  const p = Q.progressOf([
    scan(26, 26),
    { kind: "scan", amount: -300, detail: "ซื้อล้อแม็ก 300" },
  ], [], []);
  assert.equal(p.find((q) => q.key === "boxes").now, 26, "นับบรรทัดซื้อเป็นผลงาน");
});

ok("ภารกิจแบบนับครั้ง นับถูก", () => {
  const p = Q.progressOf([line("photo"), line("photo"), line("run_done")], [], []);
  assert.equal(p.find((q) => q.key === "photos").now, 2);
  assert.equal(p.find((q) => q.key === "runs").now, 1);
  assert.equal(p.find((q) => q.key === "pit").now, 0);
});

ok("🪤 บรรทัดชนิดอื่นไม่ปนกัน", () => {
  const p = Q.progressOf([line("photo"), line("pit"), line("stop"), line("repair")], [], []);
  assert.equal(p.find((q) => q.key === "photos").now, 1);
  assert.equal(p.find((q) => q.key === "pit").now, 1);
  assert.equal(p.find((q) => q.key === "runs").now, 0);
});

ok("อ่านจำนวนกล่องจากข้อความได้ แม้มีคอมมา", () => {
  assert.equal(Q.amountIn("ยิงรับเข้า 1,250 กล่อง"), 1250);
  assert.equal(Q.amountIn("ยิงรับเข้า 7 กล่อง"), 7);
  assert.equal(Q.amountIn("ไม่มีตัวเลข"), 0);
  assert.equal(Q.amountIn(null), 0);
});

ok("แถวเพี้ยน = ไม่พัง", () => {
  const p = Q.progressOf([null, undefined, {}, "x", 5, { kind: "scan" }], [], []);
  assert.equal(p.find((q) => q.key === "boxes").now, 0);
  assert.deepEqual(Q.progressOf(null, null, null).length, 4);
});

/* ── ปุ่มกดรับ ── */

ok("กดรับตอนครบ = ผ่าน · ยังไม่ครบ = บอกว่าเหลืออีกเท่าไหร่", () => {
  const done = Q.progressOf([scan(300, 300)], [], []);
  assert.equal(Q.canClaim("boxes", done).ok, true);

  const half = Q.progressOf([scan(100, 100)], [], []);
  const r = Q.canClaim("boxes", half);
  assert.ok(r.error.includes("200"), "ไม่บอกว่าเหลือเท่าไหร่: " + r.error);
  assert.ok(r.error.includes("กล่อง"));
});

ok("🔴 กดรับซ้ำ = ปฏิเสธ", () => {
  const taken = Q.progressOf([scan(300, 300)], ["boxes"], []);
  assert.ok(Q.canClaim("boxes", taken).error.includes("ไปแล้ว"));
});

ok("กดรับภารกิจที่ไม่มี = ปฏิเสธ ไม่พัง", () => {
  const p = Q.progressOf([], [], []);
  for (const k of ["", null, "ไม่มีจริง", 123]) assert.ok(Q.canClaim(k, p).error);
  assert.ok(Q.canClaim("boxes", null).error);
});

/* ── ช่วงสัปดาห์ ── */

ok("สัปดาห์ = 7 วันย้อนหลังรวมวันนี้ เรียงเก่าไปใหม่", () => {
  const d = Q.weekDays("2026-12-28", 7);
  assert.equal(d.length, 7);
  assert.equal(d[0], "2026-12-22");
  assert.equal(d[6], "2026-12-28");
});

ok("🪤 ข้ามเดือน/ข้ามปี ยังถูก", () => {
  assert.equal(Q.weekDays("2027-01-02", 7)[0], "2026-12-27");
  assert.equal(Q.weekDays("2026-03-01", 3)[0], "2026-02-27");
});

ok("วันเพี้ยน = รายการว่าง ไม่พัง", () => {
  for (const d of ["", null, "ไม่ใช่วัน", undefined]) assert.deepEqual(Q.weekDays(d, 7), []);
});

ok("ทุกภารกิจมีรางวัลที่ซื้อด้วยเหรียญไม่ได้", () => {
  const { EARNED } = require("./game-truck");
  const keys = new Set(EARNED.map((e) => e.key));
  for (const q of Q.QUESTS) {
    assert.ok(keys.has(q.reward), q.key + ": รางวัล " + q.reward + " ไม่ใช่ของพิเศษ");
    assert.ok(q.how && q.how.length > 5, q.key + ": ไม่บอกว่าต้องทำยังไง");
  }
  assert.equal(new Set(Q.QUESTS.map((q) => q.reward)).size, Q.QUESTS.length, "รางวัลซ้ำกัน");
});

console.log(`\n✅ game-quest: ${n} ข้อผ่าน`);
