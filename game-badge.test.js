/**
 * เทสป้ายสะสม
 * 🪤 ที่พลาดง่ายสุด: ป้าย "ทำเวลาต่ำกว่า X" — ยิ่งน้อยยิ่งดี ความคืบหน้ากลับข้าง
 *    คนยังไม่เคยวิ่ง (best = 0) ต้องไม่ได้ป้ายทันที
 */
"use strict";
const assert = require("assert");
const B = require("./game-badge");

let n = 0;
const ok = (name, fn) => { fn(); n++; console.log("  ✓ " + name); };
const find = (list, key) => list.find((b) => b.key === key);

ok("มีป้ายครบทุกหมวด · ชื่อกับวิธีได้ไม่ซ้ำกัน", () => {
  assert.ok(B.BADGES.length >= 10);
  const keys = new Set(B.BADGES.map((b) => b.key));
  assert.equal(keys.size, B.BADGES.length, "คีย์ซ้ำ");
  for (const b of B.BADGES) {
    assert.ok(b.name && b.how && b.icon, "ป้าย " + b.key + " ข้อมูลไม่ครบ");
    assert.ok(b.need > 0);
  }
});

ok("ยิงกล่องสะสม — นับจำนวนกล่องจริง ไม่ใช่จำนวนครั้ง", () => {
  const r = B.badgesOf({ earns: [
    { kind: "scan", amount: 40, detail: { boxes: 40 } },
    { kind: "scan", amount: 70, detail: { boxes: 70 } },
  ] });
  const b = find(r, "box100");
  assert.equal(b.now, 110);
  assert.equal(b.done, true, "110 กล่องต้องได้ป้ายครบ 100");
});

ok("เก็บเข้าชั้น — นับเป็นรอบ ไม่ใช่จำนวน", () => {
  const earns = Array.from({ length: 50 }, () => ({ kind: "shelf", amount: 10 }));
  assert.equal(find(B.badgesOf({ earns }), "shelf50").done, true);
});

ok("🔴 บรรทัดติดลบ (ซื้อของ) ไม่นับเป็นผลงาน", () => {
  const r = B.badgesOf({ earns: [
    { kind: "scan", amount: 100, detail: { boxes: 100 } },
    { kind: "buy", amount: -200 },
    { kind: "scan", amount: -50, detail: { boxes: 50 } },
  ] });
  assert.equal(find(r, "box100").now, 100, "เอาบรรทัดติดลบมานับด้วย");
});

ok("🔴 ยังไม่เคยวิ่ง = ไม่ได้ป้ายเวลา (best 0 ไม่ใช่ 'เร็วกว่า 12 วิ')", () => {
  const r = B.badgesOf({ earns: [], best: 0 });
  assert.equal(find(r, "sub12").done, false, "ยังไม่เคยวิ่งแต่ได้ป้ายเวลา");
  assert.equal(find(r, "sub10").done, false);
});

ok("ทำเวลาได้ตามเกณฑ์ = ได้ป้าย · ช้ากว่า = ยังไม่ได้", () => {
  assert.equal(find(B.badgesOf({ best: 11500 }), "sub12").done, true);
  assert.equal(find(B.badgesOf({ best: 11500 }), "sub10").done, false);
  assert.equal(find(B.badgesOf({ best: 9800 }), "sub10").done, true);
  assert.equal(find(B.badgesOf({ best: 12000 }), "sub12").done, true, "เท่าเกณฑ์พอดีต้องได้");
  assert.equal(find(B.badgesOf({ best: 12001 }), "sub12").done, false);
});

ok("ป้ายรถ — ระดับ 4 กับแต่งเต็มเพดาน", () => {
  assert.equal(find(B.badgesOf({ tier: 4 }), "tier4").done, true);
  assert.equal(find(B.badgesOf({ tier: 3 }), "tier4").done, false);
  assert.equal(find(B.badgesOf({ capped: true }), "full").done, true);
  assert.equal(find(B.badgesOf({ capped: false }), "full").done, false);
});

ok("บอกว่าเหลืออีกเท่าไหร่ถึงจะได้", () => {
  const b = find(B.badgesOf({ earns: [{ kind: "scan", amount: 1, detail: { boxes: 30 } }] }), "box100");
  assert.equal(b.left, 70);
  assert.equal(b.percent, 30);
  assert.equal(find(B.badgesOf({ tier: 4 }), "tier4").left, 0, "ได้แล้วต้องเหลือ 0");
});

ok("🪤 ความคืบหน้าไม่เกิน 100% แม้ทำเกินเป้าไปมาก", () => {
  const b = find(B.badgesOf({ earns: [{ kind: "scan", amount: 1, detail: { boxes: 99999 } }] }), "box100");
  assert.equal(b.percent, 100);
  assert.ok(b.done);
});

ok("นับคะแนนป้าย", () => {
  const r = B.badgesOf({ tier: 4, capped: true, best: 9000, races: 30 });
  const s = B.badgeScore(r);
  assert.equal(s.all, B.BADGES.length);
  assert.ok(s.got >= 5, "ได้แค่ " + s.got + " ป้าย");
});

ok("ป้ายที่เพิ่งได้ใหม่ — เอาไว้เด้งบอก", () => {
  const before = B.badgesOf({ tier: 1, best: 0 });
  const after = B.badgesOf({ tier: 4, best: 11000 });
  const fresh = B.newlyGot(before, after).map((b) => b.key);
  assert.ok(fresh.includes("tier4"));
  assert.ok(fresh.includes("sub12"));
  assert.deepEqual(B.newlyGot(after, after), [], "ไม่มีอะไรใหม่ต้องว่าง");
});

ok("ค่าว่าง/เพี้ยน = ไม่พัง · ยังได้รายการป้ายครบ", () => {
  for (const c of [undefined, null, {}, { earns: null }, { earns: [null, {}, { kind: "" }] }]) {
    const r = B.badgesOf(c);
    assert.equal(r.length, B.BADGES.length);
    assert.equal(B.badgeScore(r).got, 0);
  }
});

ok("รายละเอียดไม่บอกจำนวน = นับเป็น 1", () => {
  assert.equal(B.amountIn(null), 1);
  assert.equal(B.amountIn({}), 1);
  assert.equal(B.amountIn({ boxes: 26 }), 26);
  assert.equal(B.amountIn({ stops: 14 }), 14);
  assert.equal(B.amountIn({ boxes: 0 }), 1, "0 กล่อง = งานที่ไม่มีจำนวน นับเป็นครั้ง");
});

console.log(`\n✅ game-badge: ${n} ข้อผ่าน`);
