/**
 * เทสตัวคิดค่ารถ
 *
 * 🪤 ข้อที่เจ็บที่สุด — เพดานของแต่งรั่ว แล้วคนเล่นนานทิ้งห่างจนคนใหม่เลิกเล่น
 *    กับสูตรเวลาที่เผลอเอาความเร็วจริงบนถนนมาคิด ซึ่งอันตรายถึงชีวิต
 */
"use strict";
const assert = require("assert");
const T = require("./game-truck");

let n = 0;
function ok(name, fn) { fn(); n++; console.log("  ✓ " + name); }

const P = (o) => Object.assign({ truck_tier: 1, condition: 100, accuracy: 100 }, o);

ok("รถเริ่มต้นฟรี · รถแรงสุดแพงสุด", () => {
  assert.equal(T.TRUCKS[0].price, 0);
  assert.equal(T.TRUCKS[3].price, 12000);
  for (let i = 1; i < T.TRUCKS.length; i++) {
    assert.ok(T.TRUCKS[i].hp > T.TRUCKS[i-1].hp, "รถแพงกว่าต้องแรงกว่า");
    assert.ok(T.TRUCKS[i].price > T.TRUCKS[i-1].price);
  }
});

ok("ไม่มีของเลย = ได้แรงม้าฐานของรถ", () => {
  assert.equal(T.statsOf(P(), []).hp, 110);
  assert.equal(T.statsOf(P({ truck_tier: 4 }), []).hp, 280);
});

ok("ใส่ของแล้วแรงขึ้น เกาะถนนขึ้น", () => {
  const s = T.statsOf(P(), ["exhaust", "wheel"]);
  assert.equal(s.hp, 110 + 15);
  assert.equal(s.grip, 40 + 8);
});

ok("🔴 ของที่ซื้อเพิ่มแรงม้าได้ไม่เกิน +90 (เพดานกันคนเล่นนานทิ้งห่าง)", () => {
  /* ใส่ของซื้อครบทุกชิ้นหลายรอบ — แรงม้าต้องไม่ทะลุเพดาน */
  const all = T.PARTS.map((p) => p.key);
  const s = T.statsOf(P(), all.concat(all).concat(all));
  assert.ok(s.hp - 110 <= T.PART_CAP, "ทะลุเพดาน: " + (s.hp - 110));
});

ok("🔴 ของจากความเนี้ยบไม่ติดเพดาน (คนทำงานเนี้ยบต้องแซงได้)", () => {
  const bought = T.statsOf(P(), T.PARTS.map((p) => p.key));
  const withEarned = T.statsOf(P(), T.PARTS.map((p) => p.key).concat(["turbo", "engine", "nitro"]));
  assert.equal(withEarned.hp - bought.hp, 40 + 60 + 80, "ของจากความเนี้ยบต้องบวกเต็ม");
});

ok("บอกว่าซื้อของเพิ่มได้อีกเท่าไหร่ก่อนตัน", () => {
  assert.equal(T.statsOf(P(), []).capLeft, 90);
  assert.equal(T.statsOf(P(), ["exhaust"]).capLeft, 75);
  assert.equal(T.statsOf(P(), ["exhaust"]).capped, false);
});

ok("ของที่ไม่รู้จักไม่ทำให้พัง", () => {
  const s = T.statsOf(P(), ["อะไรไม่รู้", "", null, "wheel"]);
  assert.equal(s.hp, 110);
  assert.equal(s.grip, 48);
});

/* ── สภาพรถ ────────────────────────────────────────────── */

ok("สภาพเต็ม = ไม่เสียแรงม้า", () => {
  const s = T.statsOf(P({ condition: 100 }), []);
  assert.equal(s.hpReal, s.hp);
  assert.equal(s.hpLost, 0);
  assert.equal(s.needRepair, false);
});

ok("สภาพ 70% พอดี = ยังไม่เสียแรงม้า (ขอบพอดีต้องไม่โดน)", () => {
  const s = T.statsOf(P({ condition: 70 }), []);
  assert.equal(s.hpReal, s.hp);
  assert.equal(s.needRepair, false);
});

ok("🔧 ต่ำกว่า 70% เริ่มเสียแรงม้า + ขึ้นธงให้ซ่อม", () => {
  const s = T.statsOf(P({ condition: 50 }), []);
  assert.equal(s.hpReal, 55);
  assert.equal(s.hpLost, 55);
  assert.equal(s.needRepair, true);
});

ok("สภาพเพี้ยน (ติดลบ/เกิน 100/ว่าง) = ตัดเข้ากรอบ ไม่พัง", () => {
  assert.equal(T.statsOf(P({ condition: -40 }), []).condition, 0);
  assert.equal(T.statsOf(P({ condition: 999 }), []).condition, 100);
  assert.equal(T.statsOf(P({ condition: null }), []).condition, 100);
});

/* ── เวลาวิ่ง ──────────────────────────────────────────── */

ok("รถเริ่มต้นวิ่งราว 13-14 วิ ตามที่สเปกตั้งเป้า", () => {
  const t = T.runTime(T.statsOf(P(), []), 100, 5, 2.5);
  assert.ok(t >= 12.5 && t <= 14.5, "ได้ " + t + " วิ");
});

ok("รถแต่งเต็มวิ่งราว 10-11 วิ ตามที่สเปกตั้งเป้า", () => {
  const items = T.PARTS.map((p) => p.key).concat(["turbo", "engine"]);
  const t = T.runTime(T.statsOf(P({ truck_tier: 4 }), items), 100, 5, 2.5);
  assert.ok(t >= 9.5 && t <= 11.5, "ได้ " + t + " วิ");
});

ok("รถแรงกว่าต้องเร็วกว่าเสมอ (ตัวแปรอื่นเท่ากัน)", () => {
  const a = T.runTime(T.statsOf(P({ truck_tier: 1 }), []), 90, 5, 2);
  const b = T.runTime(T.statsOf(P({ truck_tier: 4 }), []), 90, 5, 2);
  assert.ok(b < a, "รถแพงกว่าควรเร็วกว่า");
});

ok("⭐ ความเนี้ยบสูงกว่า = เร็วกว่า (รถเท่ากัน)", () => {
  const s = T.statsOf(P(), []);
  assert.ok(T.runTime(s, 100, 5, 2) < T.runTime(s, 50, 5, 2));
});

ok("🔧 รถทรุดวิ่งช้าลง — เป็นเหตุให้ต้องเอาเหรียญมาซ่อม", () => {
  assert.ok(T.runTime(T.statsOf(P({ condition: 50 }), []), 90, 5, 2)
          > T.runTime(T.statsOf(P({ condition: 100 }), []), 90, 5, 2));
});

ok("🔴 เวลาไม่มีทางติดลบหรือเร็วเกินจริง แม้ตัวเลขเพี้ยนสุดขั้ว", () => {
  const crazy = { hpReal: 999999 };
  assert.ok(T.runTime(crazy, 100, 10, 5) >= 6, "ต้องไม่ต่ำกว่า 6 วิ");
});

ok("ค่าที่ส่งมาเกินกรอบถูกตัด (จังหวะเกียร์ 999 ไม่ทำให้ชนะฟรี)", () => {
  const s = T.statsOf(P(), []);
  assert.equal(T.runTime(s, 100, 999, 0), T.runTime(s, 100, 10, 0));
  assert.equal(T.runTime(s, 999, 5, 0), T.runTime(s, 100, 5, 0));
});

ok("ไม่ส่งดวงมา = สุ่มให้ แต่ยังอยู่ในกรอบที่คาดได้", () => {
  const s = T.statsOf(P(), []);
  for (let i = 0; i < 30; i++) {
    const t = T.runTime(s, 100, 5);
    assert.ok(t >= 12 && t <= 15, "สุ่มแล้วหลุดกรอบ: " + t);
  }
});

/* ── โควตาวิ่ง ─────────────────────────────────────────── */

ok("วิ่งฟรีวันละ 5 รอบ · ใช้หมดแล้วเหลือ 0 ไม่ติดลบ", () => {
  assert.equal(T.runsLeft(0), 5);
  assert.equal(T.runsLeft(3), 2);
  assert.equal(T.runsLeft(5), 0);
  assert.equal(T.runsLeft(99), 0);
});

console.log(`\n✅ game-truck: ${n} ข้อผ่าน`);
