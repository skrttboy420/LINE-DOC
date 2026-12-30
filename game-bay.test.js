/**
 * เทสจับคู่คนขับกับรถ
 * 🪤 ประเด็นหลัก: คนเดียวต้องไม่โผล่ 2 ช่อง และลากแล้วต้องไม่แตะระบบงานจริง
 */
"use strict";
const assert = require("assert");
const B = require("./game-bay");

let n = 0;
const ok = (name, fn) => { fn(); n++; console.log("  ✓ " + name); };

ok("ลานมี 4 ช่อง ตรงกับรถจริงของบริษัท", () => {
  assert.equal(B.BAY_COUNT, 4);
  assert.equal(B.BAY_TRUCKS.filter((t) => t.kind === "box").length, 3, "กระบะตู้ทึบ 3 คัน");
  assert.equal(B.BAY_TRUCKS.filter((t) => t.kind === "sixwheel").length, 1, "รถ 6 ล้อ 1 คัน");
  assert.equal(B.truckOf(4).th, "รถ 6 ล้อ");
  assert.equal(B.truckOf(9), null);
});

ok("รับเฉพาะช่องที่มีจริง", () => {
  assert.ok(B.validBay(1) && B.validBay(4));
  assert.ok(!B.validBay(0) && !B.validBay(5) && !B.validBay("x") && !B.validBay(null));
  assert.ok(B.validBay("3"), "เลขที่มาเป็นข้อความก็ต้องใช้ได้");
});

ok("อ่านของในฐานเป็นตารางช่อง", () => {
  const m = B.assignOf([{ bay: 1, login: "kee" }, { bay: 4, login: "bom" }]);
  assert.equal(m.get(1), "kee");
  assert.equal(m.get(4), "bom");
  assert.equal(m.size, 2);
});

/* 🪤 ข้อมูลเก่าที่ชี้ช่องที่ไม่มีแล้ว ต้องไม่ทำให้ทั้งลานพัง */
ok("แถวเสียถูกทิ้ง ไม่ลามทั้งลาน", () => {
  const m = B.assignOf([{ bay: 9, login: "x" }, { bay: 1, login: "kee" }, { bay: 2, login: "" }, null]);
  assert.equal(m.size, 1);
  assert.equal(m.get(1), "kee");
  assert.equal(B.assignOf(null).size, 0);
});

/* 🪤 ข้อสำคัญที่สุด — คนเดียวโผล่ 2 ช่อง = ดูไม่ออกว่าใครขับคันไหน */
ok("ลากคนที่อยู่ช่องอื่นแล้ว = ย้ายช่อง ไม่ใช่โคลนตัว", () => {
  const cur = B.assignOf([{ bay: 2, login: "bom" }]);
  const p = B.dropPlan(cur, 3, "bom");
  assert.equal(p.ok, true);
  assert.equal(p.bay, 3);
  assert.deepEqual(p.clear, [2], "ต้องล้างช่องเดิมด้วย");
});

ok("วางทับคนเดิม = คนเดิมหลุดออกจากช่อง", () => {
  const cur = B.assignOf([{ bay: 1, login: "kee" }]);
  const p = B.dropPlan(cur, 1, "ben");
  assert.equal(p.replaced, "kee");
  assert.deepEqual(p.clear, []);
});

ok("ลากกลับช่องเดิม = ไม่ต้องเขียนอะไร", () => {
  const cur = B.assignOf([{ bay: 2, login: "bom" }]);
  const p = B.dropPlan(cur, 2, "bom");
  assert.equal(p.noop, true);
  assert.deepEqual(p.clear, []);
});

ok("ลากไปช่องที่ไม่มี / ไม่รู้ว่าใคร = บอกตรงๆ", () => {
  assert.ok(B.dropPlan(new Map(), 9, "kee").error);
  assert.ok(B.dropPlan(new Map(), 1, "").error);
  assert.ok(B.dropPlan(new Map(), 1, null).error);
});

ok("เอาคนออกจากช่องได้", () => {
  const cur = B.assignOf([{ bay: 1, login: "kee" }, { bay: 3, login: "kee" }]);
  const p = B.clearPlan(cur, "kee");
  assert.deepEqual(p.clear.sort(), [1, 3], "ล้างทุกช่องที่ชื่อเขาอยู่");
  assert.ok(B.clearPlan(cur, "").error);
});

ok("ข้อความบอกผลอ่านรู้เรื่อง", () => {
  const cur = new Map();
  assert.equal(B.dropText(B.dropPlan(cur, 4, "ben"), "เบน"), "เบน → BAY 04 (รถ 6 ล้อ)");
  assert.equal(B.dropText(B.dropPlan(cur, 1, "k"), "กีตาร์"), "กีตาร์ → BAY 01 (กระบะตู้ทึบ)");
  assert.ok(B.dropText(B.dropPlan(cur, 9, "k"), "x").indexOf("ไม่มีช่อง") >= 0);
  assert.ok(B.dropText(null, "x"));
});

console.log("จับคู่คนกับรถ ✓ " + n + " ข้อ");
