/**
 * เทสสีรถ
 * 🪤 กับดักหลัก: "ซื้อแล้วต้องเปลี่ยนกลับไปกลับมาได้ฟรี"
 *    ถ้าเก็บเงินทุกครั้งที่เปลี่ยน คนจะไม่กล้าเปลี่ยน แล้วสีที่ซื้อไปก็ไร้ความหมาย
 */
"use strict";
const assert = require("assert");
const P = require("./game-paint");

let n = 0;
const ok = (name, fn) => { fn(); n++; console.log("  ✓ " + name); };
const find = (list, k) => list.find((x) => x.key === k);

ok("มีสีครบ · คีย์ไม่ซ้ำ · มีตัวอย่างสีให้ดู", () => {
  assert.ok(P.PAINTS.length >= 6);
  assert.equal(new Set(P.PAINTS.map((p) => p.key)).size, P.PAINTS.length);
  for (const p of P.PAINTS) {
    assert.ok(p.name && p.swatch, p.key + " ข้อมูลไม่ครบ");
    assert.ok(p.hue >= 0 && p.hue < 360, p.key + " องศาเพี้ยน");
    assert.ok(p.price >= 0);
  }
});

ok("สีแรกฟรีเสมอ — คนเพิ่งเริ่มต้องมีสีใช้", () => {
  assert.equal(P.PAINTS[0].price, 0);
  assert.equal(P.FREE, P.PAINTS[0].key);
  assert.equal(P.canUse(P.FREE, [], 0, []).ok, true, "สีฟรีต้องใช้ได้แม้ไม่มีเหรียญ");
});

ok("องศาหมุนสี — สีเดิมไม่หมุน · ไม่รู้จักถือเป็นสีเดิม", () => {
  assert.equal(P.hueOf("red"), 0);
  assert.equal(P.hueOf("blue"), 215);
  assert.equal(P.hueOf("ไม่มีสีนี้"), 0);
  assert.equal(P.hueOf(null), 0);
  assert.equal(P.hueOf(undefined), 0);
});

ok("ชื่อสีไว้โชว์ — ไม่รู้จักตกเป็นสีเดิม ไม่ใช่ค่าว่าง", () => {
  assert.equal(P.nameOf("green"), "เขียวซิ่ง");
  assert.equal(P.nameOf("xxx"), P.PAINTS[0].name);
  assert.equal(P.nameOf(null), P.PAINTS[0].name);
});

ok("🔴 ซื้อแล้วเปลี่ยนกลับไปกลับมาได้ฟรี", () => {
  const r = P.canUse("blue", ["blue"], 0, []);
  assert.equal(r.ok, true, "ซื้อแล้วแต่เปลี่ยนไม่ได้");
  assert.equal(r.pay, 0, "เก็บเงินซ้ำตอนเปลี่ยนกลับ");
  assert.equal(r.buy, false);
});

ok("ยังไม่มี = หักเหรียญครั้งเดียว", () => {
  const r = P.canUse("blue", [], 500, []);
  assert.equal(r.ok, true);
  assert.equal(r.pay, 350);
  assert.equal(r.buy, true);
});

ok("เหรียญไม่พอ = ซื้อไม่ได้ + บอกว่าขาดอีกเท่าไหร่", () => {
  const r = P.canUse("blue", [], 300, []);
  assert.equal(r.ok, false);
  assert.ok(r.error.includes("50"), r.error);
});

ok("🔴 สีที่ต้องมีป้าย — ไม่มีป้ายซื้อไม่ได้แม้เงินถึง", () => {
  const r = P.canUse("purple", [], 999999, []);
  assert.equal(r.ok, false);
  assert.ok(r.error.includes("นักซิ่ง"), r.error);
});

ok("มีป้ายแล้ว + เงินถึง = ซื้อได้", () => {
  const r = P.canUse("purple", [], 500, ["sub12"]);
  assert.equal(r.ok, true);
  assert.equal(r.pay, 400);
});

ok("ชั้นวาง — บอกครบว่าใช้อยู่ มีแล้ว ติดล็อก หรือเงินไม่พอ", () => {
  const s = P.shelfOf("green", ["green", "orange"], 200, ["tier4"]);
  assert.equal(find(s, "green").using, true);
  assert.equal(find(s, "green").can, false, "สีที่ใช้อยู่ไม่ต้องกดซ้ำ");
  assert.equal(find(s, "orange").mine, true);
  assert.equal(find(s, "orange").can, true, "สีที่มีแล้วต้องเปลี่ยนกลับได้");
  assert.equal(find(s, "orange").pay, 0);
  assert.equal(find(s, "blue").can, false, "เงิน 200 ซื้อ 350 ไม่ได้");
  assert.equal(find(s, "purple").locked, true, "ไม่มีป้าย sub12");
  assert.equal(find(s, "pink").locked, false, "มีป้าย tier4 แล้วต้องไม่ล็อก");
});

ok("สีฟรีถือว่ามีเสมอ แม้ไม่เคยซื้อ", () => {
  const s = P.shelfOf("blue", ["blue"], 0, []);
  assert.equal(find(s, P.FREE).mine, true);
  assert.equal(find(s, P.FREE).can, true, "กลับไปใช้สีฟรีไม่ได้");
  assert.equal(find(s, P.FREE).pay, 0);
});

ok("🪤 แถวหักเหรียญต้องติดลบ ไม่งั้นซื้อสีแล้วได้เหรียญเพิ่ม", () => {
  const row = P.buyRow("admin_poom", P.BY_KEY.get("blue"), "2026-12-28");
  assert.ok(row.amount < 0, "แถวซื้อสีไม่ติดลบ");
  assert.equal(row.amount, -350);
  assert.equal(row.login, "admin_poom");
  assert.equal(row.ref, "paint:blue");
});

ok("ค่าว่าง/เพี้ยน = ไม่พัง", () => {
  assert.equal(P.canUse(null, [], 0, []).ok, false);
  assert.equal(P.canUse("", null, null, null).ok, false);
  const s = P.shelfOf(null, null, null, null);
  assert.equal(s.length, P.PAINTS.length);
  assert.equal(find(s, P.FREE).mine, true);
});

ok("ชื่อป้ายในข้อความอ่านจากทะเบียนป้ายจริง ไม่พิมพ์ซ้ำ", () => {
  const B = require("./game-badge");
  for (const p of P.PAINTS.filter((x) => x.need))
    assert.ok(B.BY_KEY.has(p.need), "สี " + p.key + " อ้างป้าย " + p.need + " ที่ไม่มีจริง");
  assert.equal(P.badgeName("tier4"), B.BY_KEY.get("tier4").name);
});

console.log(`\n✅ game-paint: ${n} ข้อผ่าน`);
