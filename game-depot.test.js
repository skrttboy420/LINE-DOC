/**
 * เทสตัวคิดค่าโกดัง
 *
 * 🪤 ข้อที่เจ็บที่สุด — เพดานของแต่งรั่ว แล้วคนเล่นนานทิ้งห่างจนคนใหม่เลิกเล่น
 *    กับสูตรเวลาที่เผลอเอาความเร็วจริงบนถนนมาคิด ซึ่งอันตรายถึงชีวิต
 */
"use strict";
const assert = require("assert");
const T = require("./game-depot");

let n = 0;
function ok(name, fn) { fn(); n++; console.log("  ✓ " + name); }

const P = (o) => Object.assign({ truck_tier: 1, condition: 100, accuracy: 100 }, o);

ok("โกดังเริ่มต้นฟรี · โกดังแรงสุดแพงสุด", () => {
  assert.equal(T.DEPOTS[0].price, 0);
  assert.equal(T.DEPOTS[3].price, 12000);
  for (let i = 1; i < T.DEPOTS.length; i++) {
    assert.ok(T.DEPOTS[i].space > T.DEPOTS[i-1].space, "โกดังแพงกว่าต้องแรงกว่า");
    assert.ok(T.DEPOTS[i].price > T.DEPOTS[i-1].price);
  }
});

ok("ไม่มีของเลย = ได้ความจุฐานของโกดัง", () => {
  assert.equal(T.statsOf(P(), []).space, 110);
  assert.equal(T.statsOf(P({ truck_tier: 4 }), []).space, 280);
});

ok("ใส่ของแล้วแรงขึ้น ความไวขึ้น", () => {
  const s = T.statsOf(P(), ["scanner", "cart"]);
  assert.equal(s.space, 110 + 15);
  assert.equal(s.speed, 40 + 8);
});

ok("🔴 ของที่ซื้อเพิ่มความจุได้ไม่เกิน +90 (เพดานกันคนเล่นนานทิ้งห่าง)", () => {
  /* ใส่ของซื้อครบทุกชิ้นหลายรอบ — ความจุต้องไม่ทะลุเพดาน */
  const all = T.GEAR.map((p) => p.key);
  const s = T.statsOf(P(), all.concat(all).concat(all));
  assert.ok(s.space - 110 <= T.GEAR_CAP, "ทะลุเพดาน: " + (s.space - 110));
});

ok("🔴 ของจากความเนี้ยบไม่ติดเพดาน (คนทำงานเนี้ยบต้องแซงได้)", () => {
  const bought = T.statsOf(P(), T.GEAR.map((p) => p.key));
  const withEarned = T.statsOf(P(), T.GEAR.map((p) => p.key).concat(["belt", "forklift", "wms"]));
  assert.equal(withEarned.space - bought.space, 40 + 60 + 80, "ของจากความเนี้ยบต้องบวกเต็ม");
});

ok("บอกว่าซื้อของเพิ่มได้อีกเท่าไหร่ก่อนตัน", () => {
  assert.equal(T.statsOf(P(), []).capLeft, 90);
  assert.equal(T.statsOf(P(), ["scanner"]).capLeft, 75);
  assert.equal(T.statsOf(P(), ["scanner"]).capped, false);
});

ok("ของที่ไม่รู้จักไม่ทำให้พัง", () => {
  const s = T.statsOf(P(), ["อะไรไม่รู้", "", null, "cart"]);
  assert.equal(s.space, 110);
  assert.equal(s.speed, 48);
});

/* ── สภาพโกดัง ────────────────────────────────────────────── */

ok("สภาพเต็ม = ไม่เสียความจุ", () => {
  const s = T.statsOf(P({ condition: 100 }), []);
  assert.equal(s.spaceReal, s.space);
  assert.equal(s.spaceLost, 0);
  assert.equal(s.needFix, false);
});

ok("สภาพ 70% พอดี = ยังไม่เสียความจุ (ขอบพอดีต้องไม่โดน)", () => {
  const s = T.statsOf(P({ condition: 70 }), []);
  assert.equal(s.spaceReal, s.space);
  assert.equal(s.needFix, false);
});

ok("🔧 ต่ำกว่า 70% เริ่มเสียความจุ + ขึ้นธงให้ซ่อม", () => {
  const s = T.statsOf(P({ condition: 50 }), []);
  assert.equal(s.spaceReal, 55);
  assert.equal(s.spaceLost, 55);
  assert.equal(s.needFix, true);
});

ok("สภาพเพี้ยน (ติดลบ/เกิน 100/ว่าง) = ตัดเข้ากรอบ ไม่พัง", () => {
  assert.equal(T.statsOf(P({ condition: -40 }), []).condition, 0);
  assert.equal(T.statsOf(P({ condition: 999 }), []).condition, 100);
  assert.equal(T.statsOf(P({ condition: null }), []).condition, 100);
});

/* ── เวลาเคลียร์ตู้ ──────────────────────────────────────────── */

ok("โกดังเริ่มต้นเคลียร์ตู้ราว 13-14 วิ ตามที่สเปกตั้งเป้า", () => {
  const t = T.sortTime(T.statsOf(P(), []), 100, 5, 2.5);
  assert.ok(t >= 12.5 && t <= 14.5, "ได้ " + t + " วิ");
});

ok("โกดังแต่งเต็มเคลียร์ตู้ราว 10-11 วิ ตามที่สเปกตั้งเป้า", () => {
  const items = T.GEAR.map((p) => p.key).concat(["belt", "forklift"]);
  const t = T.sortTime(T.statsOf(P({ truck_tier: 4 }), items), 100, 5, 2.5);
  assert.ok(t >= 9.5 && t <= 11.5, "ได้ " + t + " วิ");
});

ok("โกดังแรงกว่าต้องเร็วกว่าเสมอ (ตัวแปรอื่นเท่ากัน)", () => {
  const a = T.sortTime(T.statsOf(P({ truck_tier: 1 }), []), 90, 5, 2);
  const b = T.sortTime(T.statsOf(P({ truck_tier: 4 }), []), 90, 5, 2);
  assert.ok(b < a, "โกดังแพงกว่าควรเร็วกว่า");
});

ok("⭐ ความเนี้ยบสูงกว่า = เร็วกว่า (โกดังเท่ากัน)", () => {
  const s = T.statsOf(P(), []);
  assert.ok(T.sortTime(s, 100, 5, 2) < T.sortTime(s, 50, 5, 2));
});

ok("🔧 โกดังทรุดเคลียร์ตู้ช้าลง — เป็นเหตุให้ต้องเอาเหรียญมาซ่อม", () => {
  assert.ok(T.sortTime(T.statsOf(P({ condition: 50 }), []), 90, 5, 2)
          > T.sortTime(T.statsOf(P({ condition: 100 }), []), 90, 5, 2));
});

ok("🔴 เวลาไม่มีทางติดลบหรือเร็วเกินจริง แม้ตัวเลขเพี้ยนสุดขั้ว", () => {
  const crazy = { hpReal: 999999 };
  assert.ok(T.sortTime(crazy, 100, 10, 5) >= 6, "ต้องไม่ต่ำกว่า 6 วิ");
});

ok("ค่าที่ส่งมาเกินกรอบถูกตัด (จังหวะเกียร์ 999 ไม่ทำให้ชนะฟรี)", () => {
  const s = T.statsOf(P(), []);
  assert.equal(T.sortTime(s, 100, 999, 0), T.sortTime(s, 100, 10, 0));
  assert.equal(T.sortTime(s, 999, 5, 0), T.sortTime(s, 100, 5, 0));
});

ok("ไม่ส่งดวงมา = สุ่มให้ แต่ยังอยู่ในกรอบที่คาดได้", () => {
  const s = T.statsOf(P(), []);
  for (let i = 0; i < 30; i++) {
    const t = T.sortTime(s, 100, 5);
    assert.ok(t >= 12 && t <= 15, "สุ่มแล้วหลุดกรอบ: " + t);
  }
});

/* ── โควตาเคลียร์ตู้ ─────────────────────────────────────────── */

ok("เคลียร์ตู้ฟรีวันละ 5 รอบ · ใช้หมดแล้วเหลือ 0 ไม่ติดลบ", () => {
  assert.equal(T.runsLeft(0), 5);
  assert.equal(T.runsLeft(3), 2);
  assert.equal(T.runsLeft(5), 0);
  assert.equal(T.runsLeft(99), 0);
});

console.log(`\n✅ game-depot: ${n} ข้อผ่าน`);
