/**
 * เทสการวิ่ง
 *
 * 🪤 ข้อที่เจ็บที่สุด — คนรวยชนะขาดจนคนใหม่เลิกเล่น
 *    หรือโกงจังหวะเกียร์แล้วแซงคนที่ทำงานเนี้ยบได้
 */
"use strict";
const assert = require("assert");
const R = require("./game-race");
const { statsOf } = require("./game-truck");

let n = 0;
function ok(name, fn) { fn(); n++; console.log("  ✓ " + name); }

const เริ่มต้น = { truck_tier: 1, condition: 100 };
const แต่งเต็ม = { truck_tier: 4, condition: 100 };
const ของครบ = ["wheel", "exhaust", "bumper", "shock", "turbo", "engine", "nitro"];
const เป๊ะ = [1, 1, 1, 1];
const พลาดหมด = [0, 0, 0, 0];

/* ── จังหวะเกียร์ ───────────────────────────────────────── */

ok("กดเป๊ะครบ = คะแนนเต็ม · พลาดหมด = ศูนย์", () => {
  assert.equal(R.timingOf(เป๊ะ), R.TIMING_MAX);
  assert.equal(R.timingOf(พลาดหมด), 0);
  assert.equal(R.timingOf([1, 1, 0, 0]), R.TIMING_MAX / 2);
});

ok("🔴 ส่งค่าเกินจริงมาก็ได้ไม่เกินเต็ม (กันโกงที่หน้าจอ)", () => {
  assert.equal(R.timingOf([99, 99, 99, 99]), R.TIMING_MAX);
  assert.equal(R.timingOf([1, 1, 1, 1, 1, 1, 1, 1, 1, 1]), R.TIMING_MAX, "ส่งเกิน 4 เกียร์");
  assert.equal(R.timingOf([Infinity, 1e9, 1, 1]), R.TIMING_MAX);
});

ok("ค่าติดลบ / ไม่ใช่ตัวเลข = ศูนย์ ไม่พัง", () => {
  assert.equal(R.timingOf([-5, -5, -5, -5]), 0);
  assert.equal(R.timingOf(["a", null, undefined, NaN]), 0);
  assert.equal(R.timingOf(null), 0);
  assert.equal(R.timingOf("1111"), 0);
});

/* ── สมดุลเกม ───────────────────────────────────────────── */

ok("🔑 รถเริ่มต้นกับรถแต่งเต็ม ต่างกันไม่เกิน 4 วินาที", () => {
  const ช้า = R.raceOnce(เริ่มต้น, [], 80, พลาดหมด, 0).timeMs;
  const เร็ว = R.raceOnce(แต่งเต็ม, ของครบ, 100, เป๊ะ, 5).timeMs;
  const ต่าง = (ช้า - เร็ว) / 1000;
  assert.ok(ต่าง > 1, "ต่างน้อยไป " + ต่าง.toFixed(1) + " วิ — แต่งรถแล้วไม่รู้สึกว่าคุ้ม");
  assert.ok(ต่าง < 4.5, "ต่างมากไป " + ต่าง.toFixed(1) + " วิ — คนใหม่ไล่ไม่ทันจะเลิกเล่น");
});

ok("🔑 คนทำงานเนี้ยบรถธรรมดา ชนะคนรถแรงที่ทำงานหยาบได้", () => {
  /* นี่คือหัวใจของเกม — ถ้าข้อนี้ตก เกมจะกลายเป็นใครมีเหรียญเยอะคนนั้นชนะ
     ซึ่งไม่ได้ทำให้ใครอยากทำงานให้ดีขึ้น */
  const เนี้ยบ = R.raceOnce({ truck_tier: 2, condition: 100 }, ["wheel", "exhaust"], 100, เป๊ะ, 2.5);
  const หยาบ = R.raceOnce({ truck_tier: 3, condition: 100 }, ["wheel", "exhaust", "bumper"], 55, [0.3, 0.3, 0.3, 0.3], 2.5);
  assert.ok(เนี้ยบ.timeMs < หยาบ.timeMs,
    "คนเนี้ยบ " + เนี้ยบ.timeMs + " ms แพ้คนรถแรง " + หยาบ.timeMs + " ms");
});

ok("🔑 โกงจังหวะเกียร์เต็มที่ ยังแพ้คนที่ทำงานเนี้ยบกว่ามาก", () => {
  const โกง = R.raceOnce({ truck_tier: 2, condition: 100 }, [], 50, [99, 99, 99, 99], 2.5);
  const จริง = R.raceOnce({ truck_tier: 2, condition: 100 }, [], 100, พลาดหมด, 2.5);
  assert.ok(จริง.timeMs < โกง.timeMs, "โกงเกียร์แล้วชนะคนเนี้ยบ = ไม่ควร");
});

ok("รถทรุดวิ่งช้ากว่ารถสภาพเต็ม (เป็นเหตุให้ต้องกลับมาซ่อม)", () => {
  const เต็ม = R.raceOnce({ truck_tier: 3, condition: 100 }, ["turbo"], 90, เป๊ะ, 2.5);
  const ทรุด = R.raceOnce({ truck_tier: 3, condition: 50 }, ["turbo"], 90, เป๊ะ, 2.5);
  assert.ok(เต็ม.timeMs < ทรุด.timeMs);
});

/* ── สภาพรถ ─────────────────────────────────────────────── */

ok("วิ่งแล้วสภาพรถลด", () => {
  const r = R.raceOnce({ truck_tier: 1, condition: 80 }, [], 90, เป๊ะ, 0);
  assert.equal(r.conditionAfter, 78);
});

ok("🔴 สภาพไม่ลงต่ำกว่าศูนย์", () => {
  for (const c of [1, 0, -5]) {
    const r = R.raceOnce({ truck_tier: 1, condition: c }, [], 90, เป๊ะ, 0);
    assert.ok(r.conditionAfter >= 0, "ติดลบ: " + r.conditionAfter);
  }
});

ok("🪤 สภาพที่ฐานยังไม่มี = ถือว่าเต็ม ไม่ใช่ศูนย์", () => {
  for (const c of [null, undefined, ""]) {
    const r = R.raceOnce({ truck_tier: 1, condition: c }, [], 90, เป๊ะ, 0);
    assert.equal(r.conditionAfter, 98, "คนเล่นใหม่เจอรถพังทันที (condition=" + c + ")");
  }
});

/* ── โควต้ารอบ ──────────────────────────────────────────── */

ok("ยังไม่ได้วิ่ง = ลงสนามได้ · วิ่งครบแล้ว = ไม่ได้", () => {
  assert.equal(R.canRace(0).ok, true);
  assert.equal(R.canRace(4).left, 1);
  assert.ok(R.canRace(5).error.includes("ครบแล้ว"));
  assert.ok(R.canRace(99).error);
});

/* ── สถิติ ──────────────────────────────────────────────── */

ok("🪤 ยังไม่เคยวิ่ง = เวลาแรกเป็นสถิติเสมอ", () => {
  /* ถ้าเช็คแค่ timeMs < best ค่าว่างจะกลายเป็น 0 แล้วไม่มีใครทำลายสถิติได้ */
  for (const b of [null, undefined, 0, "", NaN]) assert.equal(R.isBest(12000, b), true, String(b));
});

ok("เร็วกว่าเดิม = สถิติใหม่ · ช้ากว่า/เท่าเดิม = ไม่ใช่", () => {
  assert.equal(R.isBest(11000, 12000), true);
  assert.equal(R.isBest(13000, 12000), false);
  assert.equal(R.isBest(12000, 12000), false);
});

ok("🔴 เวลาเพี้ยน (ติดลบ/ศูนย์/ไม่ใช่ตัวเลข) ไม่ถือเป็นสถิติ", () => {
  for (const t of [0, -1, NaN, null, "เร็วมาก"]) assert.equal(R.isBest(t, 12000), false, String(t));
});

/* ── กระดานอันดับ ───────────────────────────────────────── */

ok("เรียงเร็วสุดขึ้นก่อน + ใส่เลขอันดับ", () => {
  const r = R.rankOf([
    { login: "a", best_time_ms: 12500, truck_tier: 2 },
    { login: "b", best_time_ms: 11200, truck_tier: 3 },
    { login: "c", best_time_ms: 13000, truck_tier: 1 },
  ]);
  assert.deepEqual(r.map((x) => x.login), ["b", "a", "c"]);
  assert.deepEqual(r.map((x) => x.rank), [1, 2, 3]);
});

ok("🪤 คนที่ยังไม่เคยวิ่ง ไม่ติดอันดับ 1", () => {
  const r = R.rankOf([
    { login: "ยังไม่วิ่ง", best_time_ms: null },
    { login: "ศูนย์", best_time_ms: 0 },
    { login: "วิ่งแล้ว", best_time_ms: 12000 },
  ]);
  assert.deepEqual(r.map((x) => x.login), ["วิ่งแล้ว"]);
});

ok("ไม่มีชื่อเล่น = ใช้รหัสคนแทน · แถวเพี้ยนถูกตัดทิ้ง", () => {
  const r = R.rankOf([
    { login: "admin_nin", best_time_ms: 12000 },
    { login: "admin_tuu", nickname: "พี่ตู่", best_time_ms: 11000 },
    { best_time_ms: 9000 },
    null,
  ]);
  assert.equal(r.length, 2);
  assert.equal(r[0].nickname, "พี่ตู่");
  assert.equal(r[1].nickname, "admin_nin");
});

ok("ค่าว่าง/ไม่ใช่รายการ = กระดานว่าง ไม่พัง", () => {
  for (const x of [null, undefined, "abc", 5, {}]) assert.deepEqual(R.rankOf(x), []);
});

console.log(`\n✅ game-race: ${n} ข้อผ่าน`);
