/**
 * เทสตัวคิดเหรียญของเกมอู่รถ
 *
 * 🪤 ข้อที่เจ็บที่สุดถ้าพลาด — แจกเหรียญผิดแล้วพนักงานเถียงกัน
 *    เกมที่คนไม่เชื่อตัวเลข จบตั้งแต่สัปดาห์แรก
 */
"use strict";
const assert = require("assert");
const { coinsOfDay, accuracyOfDriver, accuracyOfWarehouse, RATE } = require("./game-coins");

let n = 0;
function ok(name, fn) { fn(); n++; console.log("  ✓ " + name); }

const DAY = "2026-12-26";
const of = (rows, login, kind) => rows.filter((r) => r.login === login && r.kind === kind);
const sumOf = (rows, login) => rows.filter((r) => r.login === login).reduce((s, r) => s + r.amount, 0);

ok("วันว่าง = ไม่มีใครได้อะไร (ไม่พัง)", () => {
  const r = coinsOfDay({ day: DAY, warehouse: [], driverRuns: [] });
  assert.deepEqual(r.rows, []);
  assert.deepEqual(r.totals, []);
  assert.equal(r.day, DAY);
});

ok("ข้อมูลเพี้ยน/ว่างเปล่า = ไม่พัง", () => {
  assert.deepEqual(coinsOfDay(null).rows, []);
  assert.deepEqual(coinsOfDay({}).rows, []);
  assert.deepEqual(coinsOfDay({ day: DAY, warehouse: null, driverRuns: "x" }).rows, []);
});

ok("ยิงรับเข้า 100 กล่อง = 100 เหรียญ (กล่องละ 1 ตามสเปก)", () => {
  const r = coinsOfDay({ day: DAY, warehouse: [{ login: "admin_poom", boxes: 100, jobs: 20 }], driverRuns: [] });
  assert.equal(of(r.rows, "admin_poom", "scan")[0].amount, 100);
  assert.equal(of(r.rows, "admin_poom", "scan")[0].detail, "ยิงรับเข้า 100 กล่อง");
});

ok("ยิง 0 กล่อง = ไม่ลงบรรทัด (ไม่มีบรรทัด 0 เหรียญรกหน้าจอ)", () => {
  const r = coinsOfDay({ day: DAY, warehouse: [{ login: "admin_nin", boxes: 0, jobs: 0 }], driverRuns: [] });
  assert.deepEqual(r.rows, []);
});

/* ── คนขับ ───────────────────────────────────────────────── */

const run = (o) => Object.assign({
  runId: 7089, driver: "AD020", stops: 19, doneStops: 19,
  stopsWithPhoto: 19, allDone: true, allPhotos: true, pitCrew: [],
}, o);

ok("รอบ 19 จุด ปิดครบ รูปครบ = 19 + 5 + 10 = 34", () => {
  const r = coinsOfDay({ day: DAY, warehouse: [], driverRuns: [run({})] });
  assert.equal(sumOf(r.rows, "AD020"), 34);
});

ok("ปิดไม่ครบ = ไม่ได้ 10 ของปิดครบ", () => {
  const r = coinsOfDay({ day: DAY, warehouse: [], driverRuns: [run({ allDone: false })] });
  assert.equal(of(r.rows, "AD020", "run_done").length, 0);
  assert.equal(sumOf(r.rows, "AD020"), 24);
});

ok("รูปไม่ครบ = ไม่ได้ 5 ของรูปครบ", () => {
  const r = coinsOfDay({ day: DAY, warehouse: [], driverRuns: [run({ allPhotos: false })] });
  assert.equal(of(r.rows, "AD020", "photo").length, 0);
  assert.equal(sumOf(r.rows, "AD020"), 29);
});

ok("รอบไม่มีคนขับ = ไม่แจกให้ใคร", () => {
  const r = coinsOfDay({ day: DAY, warehouse: [], driverRuns: [run({ driver: "" })] });
  assert.deepEqual(r.rows, []);
});

/* ── Pit Bonus ───────────────────────────────────────────── */

ok("🔧 Pit Bonus — รอบ 7096 ภูม 9 ใบ พี่กีตาร์ 4 ใบ จาก 13 (ตัวเลขจริง 28/12)", () => {
  const r = coinsOfDay({ day: DAY, warehouse: [], driverRuns: [run({
    runId: 7096, stops: 13, doneStops: 13, stopsWithPhoto: 13,
    pitCrew: [{ login: "admin_poom", share: 9 }, { login: "admin_keet", share: 4 }],
  })] });
  assert.equal(of(r.rows, "admin_poom", "pit")[0].amount, 6.92);
  assert.equal(of(r.rows, "admin_keet", "pit")[0].amount, 3.08);
});

ok("🔴 Pit Bonus รวมกันต้องเท่ากองกลางเป๊ะทุกรอบ (ห้ามเกิน ห้ามหาย)", () => {
  const crews = [
    [{ login: "a", share: 1 }],
    [{ login: "a", share: 1 }, { login: "b", share: 1 }, { login: "c", share: 1 }],
    [{ login: "a", share: 7 }, { login: "b", share: 3 }],
    [{ login: "a", share: 1 }, { login: "b", share: 1 }, { login: "c", share: 1 }, { login: "d", share: 1 }, { login: "e", share: 1 }, { login: "f", share: 1 }],
  ];
  for (const pitCrew of crews) {
    const r = coinsOfDay({ day: DAY, warehouse: [], driverRuns: [run({ driver: "", pitCrew })] });
    const total = r.rows.reduce((s, x) => s + x.amount, 0);
    assert.equal(Math.round(total * 100) / 100, RATE.pitPool,
      `แบ่ง ${pitCrew.length} คน ได้ ${total} ไม่เท่า 5 — เศษปัดทำเหรียญหาย/งอก`);
  }
});

ok("ไม่รู้ว่าใครจัดของ = ไม่แจก Pit (ไม่เดา)", () => {
  const r = coinsOfDay({ day: DAY, warehouse: [], driverRuns: [run({ driver: "", pitCrew: [] })] });
  assert.deepEqual(r.rows, []);
});

ok("คนจัดของได้ Pit หลายรอบในวันเดียว ลงคนละบรรทัด ไล่ย้อนได้", () => {
  const r = coinsOfDay({ day: DAY, warehouse: [], driverRuns: [
    run({ runId: 7089, driver: "", pitCrew: [{ login: "admin_poom", share: 1 }] }),
    run({ runId: 7090, driver: "", pitCrew: [{ login: "admin_poom", share: 1 }] }),
  ] });
  const pits = of(r.rows, "admin_poom", "pit");
  assert.equal(pits.length, 2);
  assert.deepEqual(pits.map((p) => p.ref).sort(), ["run:7089", "run:7090"]);
});

ok("🔴 ทุกบรรทัดต้องมี ref ไม่ซ้ำกันต่อ (คน·วัน·ชนิด) — ไม่งั้นซิงก์ซ้ำแจกซ้ำ", () => {
  const r = coinsOfDay({ day: DAY,
    warehouse: [{ login: "admin_poom", boxes: 10, jobs: 2 }],
    driverRuns: [
      run({ runId: 1, pitCrew: [{ login: "admin_poom", share: 1 }] }),
      run({ runId: 2, pitCrew: [{ login: "admin_poom", share: 1 }] }),
    ] });
  const keys = r.rows.map((x) => [x.login, x.day, x.kind, x.ref].join("|"));
  assert.equal(new Set(keys).size, keys.length, "มีคีย์ซ้ำ ⇒ ลงฐานแล้วทับกัน");
  for (const x of r.rows) assert.ok(x.ref, "บรรทัดไม่มี ref: " + JSON.stringify(x));
});

ok("สรุปรายคนเรียงจากมากไปน้อย", () => {
  const r = coinsOfDay({ day: DAY, warehouse: [
    { login: "admin_nin", boxes: 10, jobs: 1 },
    { login: "admin_poom", boxes: 90, jobs: 9 },
  ], driverRuns: [] });
  assert.deepEqual(r.totals, [{ login: "admin_poom", coins: 90 }, { login: "admin_nin", coins: 10 }]);
});

/* ── ความเนี้ยบ ──────────────────────────────────────────── */

ok("ความเนี้ยบคนขับ — ปิดพร้อมรูปครบ = 100%", () => {
  assert.equal(accuracyOfDriver([run({})], "AD020"), 100);
});

ok("ความเนี้ยบ — 19 จุด แนบรูป 15 = 79%", () => {
  assert.equal(accuracyOfDriver([run({ stopsWithPhoto: 15 })], "AD020"), 79);
});

ok("🔴 ไม่มีงานเลย = null ไม่ใช่ 100 (คนไม่มางานต้องไม่ได้คะแนนเต็ม)", () => {
  assert.equal(accuracyOfDriver([], "AD020"), null);
  assert.equal(accuracyOfDriver([run({})], "AD999"), null);
  assert.equal(accuracyOfWarehouse({ boxes: 0 }), null);
});

ok("ความเนี้ยบรวมหลายรอบ คิดจากจุดทั้งหมด ไม่ใช่เฉลี่ยรอบ", () => {
  /* รอบใหญ่ 90 จุดครบ + รอบเล็ก 10 จุดไม่มีรูปเลย = 90% ไม่ใช่ 50% */
  const runs = [
    run({ runId: 1, stops: 90, stopsWithPhoto: 90 }),
    run({ runId: 2, stops: 10, stopsWithPhoto: 0 }),
  ];
  assert.equal(accuracyOfDriver(runs, "AD020"), 90);
});

ok("ความเนี้ยบคนโกดัง — ยิง 100 ผิด 5 = 95%", () => {
  assert.equal(accuracyOfWarehouse({ boxes: 100, mistakes: 5 }), 95);
  assert.equal(accuracyOfWarehouse({ boxes: 100 }), 100);
});

console.log(`\n✅ game-coins: ${n} ข้อผ่าน`);
