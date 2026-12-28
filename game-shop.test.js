/**
 * เทสร้านของอู่รถ — ส่วนที่แตะเหรียญ
 *
 * 🪤 ข้อที่เจ็บที่สุด — เหรียญติดลบ ซื้อซ้ำได้ฟรี หรือกดรัวแล้วได้ของหลายชิ้น
 *    พลาดเรื่องเงินในเกมที่ผูกกับงานจริง พนักงานจะเถียงกันทันที
 */
"use strict";
const assert = require("assert");
const S = require("./game-shop");
const { REPAIR_PRICE, TICKET_PRICE, PARTS, TRUCKS } = require("./game-truck");

let n = 0;
function ok(name, fn) { fn(); n++; console.log("  ✓ " + name); }

/* ── ซื้ออะไหล่ ─────────────────────────────────────────── */

ok("เหรียญพอ + ยังไม่มี = ซื้อได้", () => {
  const r = S.canBuyPart("wheel", 500, []);
  assert.equal(r.ok, true);
  assert.equal(r.part.price, 300);
});

ok("🔴 เหรียญไม่พอ = ซื้อไม่ได้ + บอกว่าขาดเท่าไหร่", () => {
  const r = S.canBuyPart("wheel", 100, []);
  assert.ok(r.error.includes("300"), "ควรบอกราคา");
  assert.ok(r.error.includes("100"), "ควรบอกที่มีอยู่");
  assert.equal(r.ok, undefined);
});

ok("🔴 เหรียญพอดีเป๊ะ = ซื้อได้ (ขอบพอดีต้องไม่โดนปัด)", () => {
  assert.equal(S.canBuyPart("wheel", 300, []).ok, true);
  assert.ok(S.canBuyPart("wheel", 299.99, []).error);
});

ok("🔴 ของที่มีแล้วซื้อซ้ำไม่ได้", () => {
  assert.ok(S.canBuyPart("wheel", 9999, ["wheel"]).error.includes("มีของชิ้นนี้อยู่แล้ว"));
});

ok("🔴 ของที่แลกด้วยความเนี้ยบซื้อด้วยเหรียญไม่ได้ แม้เหรียญเยอะ", () => {
  for (const k of ["turbo", "engine", "nitro", "gearbox"]) {
    const r = S.canBuyPart(k, 999999, []);
    assert.ok(r.error, k + " ซื้อได้ทั้งที่ไม่ควร");
  }
});

ok("ของที่ไม่มีในร้าน = ซื้อไม่ได้ ไม่พัง", () => {
  for (const k of ["", null, "ของเทพ", "../x", 123])
    assert.ok(S.canBuyPart(k, 9999, []).error);
});

ok("เหรียญเพี้ยน (null/ติดลบ/ข้อความ) = ถือว่าไม่มีเงิน", () => {
  for (const c of [null, undefined, -500, "abc", NaN])
    assert.ok(S.canBuyPart("wheel", c, []).error, "ผ่านทั้งที่เงินเป็น " + c);
});

/* ── เปลี่ยนรถ ─────────────────────────────────────────── */

ok("รถที่แพงกว่า = ต้องจ่าย", () => {
  const r = S.canBuyTruck(3, 5000, 1);
  assert.equal(r.ok, true);
  assert.equal(r.pay, 4000);
});

ok("🔴 เหรียญไม่พอซื้อรถ = ไม่ได้", () => {
  assert.ok(S.canBuyTruck(4, 100, 1).error.includes("12000"));
});

ok("รถคันที่ใช้อยู่ = เปลี่ยนไม่ได้ (บอกตรงๆ ไม่ใช่เงียบ)", () => {
  assert.ok(S.canBuyTruck(2, 9999, 2).error.includes("ใช้รถคันนี้อยู่แล้ว"));
});

ok("🔑 สลับกลับไปรถที่ถูกกว่า = ไม่ต้องจ่ายซ้ำ (เคยซื้อแล้ว)", () => {
  const r = S.canBuyTruck(1, 0, 3);
  assert.equal(r.ok, true);
  assert.equal(r.pay, 0, "กลับไปใช้คันเดิมต้องไม่เสียเงิน");
});

ok("รถที่ไม่มี = ไม่ได้", () => {
  for (const t of [0, 5, 99, null, "x"]) assert.ok(S.canBuyTruck(t, 99999, 1).error);
});

/* ── ซ่อม ──────────────────────────────────────────────── */

ok("รถทรุด + เหรียญพอ = ซ่อมได้", () => {
  const r = S.canRepair(500, 60);
  assert.equal(r.ok, true);
  assert.equal(r.pay, REPAIR_PRICE);
});

ok("🔴 รถสภาพเต็มแล้ว = ซ่อมไม่ได้ (กันจ่ายเงินทิ้ง)", () => {
  assert.ok(S.canRepair(9999, 100).error.includes("เต็มอยู่แล้ว"));
});

ok("🔴 เหรียญไม่พอ = ซ่อมไม่ได้", () => {
  assert.ok(S.canRepair(50, 40).error.includes(String(REPAIR_PRICE)));
});

/* ── บรรทัดเหรียญ ───────────────────────────────────────── */

ok("🔴 ทุกบรรทัดซื้อต้องเป็นค่าติดลบ (ห้ามเผลอเป็นบวกแล้วแจกเงิน)", () => {
  const rows = [
    S.buyPartRow("a", PARTS[0]),
    S.buyTruckRow("a", TRUCKS[2]),
    S.repairRow("a", 1),
    S.ticketRow("a", 1),
  ];
  for (const r of rows) assert.ok(r.amount < 0, r.kind + " ไม่ติดลบ: " + r.amount);
});

ok("ยอดที่หักตรงกับราคาของจริง", () => {
  assert.equal(S.buyPartRow("a", PARTS[0]).amount, -PARTS[0].price);
  assert.equal(S.buyTruckRow("a", TRUCKS[3]).amount, -12000);
  assert.equal(S.repairRow("a", 1).amount, -REPAIR_PRICE);
  assert.equal(S.ticketRow("a", 1).amount, -TICKET_PRICE);
});

ok("🔴 ซ่อมหลายครั้ง ref ต้องไม่ซ้ำ ไม่งั้นครั้งที่สองทับครั้งแรกแล้วไม่หักเงิน", () => {
  assert.notEqual(S.repairRow("a", 1000).ref, S.repairRow("a", 2000).ref);
  assert.notEqual(S.ticketRow("a", 1000).ref, S.ticketRow("a", 2000).ref);
});

ok("ซื้อของชิ้นเดิม ref เหมือนเดิม (ซื้อได้ครั้งเดียวอยู่แล้ว)", () => {
  assert.equal(S.buyPartRow("a", PARTS[0]).ref, S.buyPartRow("a", PARTS[0]).ref);
});

ok("บรรทัดบอกได้ว่าซื้ออะไร (หน้างานของฉันต้องอ่านรู้เรื่อง)", () => {
  assert.ok(S.buyPartRow("a", PARTS[1]).detail.includes(PARTS[1].name));
  assert.ok(S.repairRow("a", 1).detail.includes("ซ่อม"));
});

/* ── รายการในร้าน ───────────────────────────────────────── */

ok("ร้านบอกครบว่าอันไหนซื้อได้ อันไหนมีแล้ว อันไหนเงินไม่พอ", () => {
  const sh = S.shelfOf(400, ["wheel"], 1);
  const wheel = sh.parts.find((p) => p.key === "wheel");
  const bumper = sh.parts.find((p) => p.key === "bumper");    /* 250 — ซื้อได้ */
  const exhaust = sh.parts.find((p) => p.key === "exhaust");  /* 450 — เงินไม่พอ */
  assert.equal(wheel.own, true, "ของที่มีแล้วต้องขึ้นว่ามี");
  assert.equal(wheel.can, false, "ของที่มีแล้วต้องซื้อซ้ำไม่ได้");
  assert.equal(bumper.can, true, "250 ควรซื้อได้ด้วยเงิน 400");
  assert.equal(exhaust.can, false, "450 ไม่ควรซื้อได้ด้วยเงิน 400");
  assert.ok(exhaust.why.includes("เหรียญไม่พอ"));
});

ok("ร้านบอกว่ากำลังใช้รถคันไหน", () => {
  const sh = S.shelfOf(0, [], 2);
  assert.equal(sh.trucks.find((t) => t.tier === 2).using, true);
  assert.equal(sh.trucks.filter((t) => t.using).length, 1);
});

ok("ของพิเศษขึ้นว่าต้องทำอะไรถึงได้ ไม่มีราคา", () => {
  const sh = S.shelfOf(999999, [], 1);
  for (const e of sh.earned) {
    assert.ok(e.how && e.how.length > 3, e.key + " ไม่บอกว่าได้มายังไง");
    assert.equal(e.price, undefined, "ของพิเศษต้องไม่มีราคา");
  }
});

ok("ของพิเศษที่มีแล้วขึ้นว่ามีแล้ว", () => {
  const sh = S.shelfOf(0, ["turbo"], 1);
  assert.equal(sh.earned.find((e) => e.key === "turbo").own, true);
});

console.log(`\n✅ game-shop: ${n} ข้อผ่าน`);
