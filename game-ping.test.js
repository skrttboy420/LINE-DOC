/**
 * เทสการเด้งบอกเหรียญ
 *
 * 🪤 ข้อที่เจ็บที่สุดไม่ใช่ "ไม่เด้ง" แต่คือ "เด้งถี่เกิน"
 *    คนปิดแจ้งเตือนทิ้งครั้งเดียว แล้วไม่กลับมาเปิดอีกเลย — จบทั้งฟีเจอร์
 */
"use strict";
const assert = require("assert");
const P = require("./game-ping");

let n = 0;
function ok(name, fn) { fn(); n++; console.log("  ✓ " + name); }

/** เวลาไทยวันนี้ ชั่วโมง h */
const at = (h, m) => Date.UTC(2026, 11, 28, h - 7, m || 0);

ok("เวลาทำงานเด้งได้ · นอกเวลาไม่เด้ง", () => {
  assert.equal(P.inWindow(at(8)), true);
  assert.equal(P.inWindow(at(14)), true);
  assert.equal(P.inWindow(at(19, 59)), true);
  assert.equal(P.inWindow(at(20)), false, "2 ทุ่มต้องหยุด");
  assert.equal(P.inWindow(at(7, 59)), false);
  assert.equal(P.inWindow(at(3)), false, "ตี 3 ห้ามเด้งเด็ดขาด");
});

ok("ได้เหรียญเพิ่มถึงเกณฑ์ = เด้ง · บอกยอดที่ได้และยอดรวมวันนี้", () => {
  const r = P.whoToPing({ a: 20 }, { a: 50 }, {}, at(10));
  assert.equal(r.length, 1);
  assert.equal(r[0].gain, 30);
  assert.equal(r[0].total, 50);
});

ok("🔴 ได้เพิ่มนิดเดียว = ไม่เด้ง (รอสะสมก่อน)", () => {
  assert.deepEqual(P.whoToPing({ a: 20 }, { a: 23 }, {}, at(10)), []);
  assert.deepEqual(P.whoToPing({ a: 20 }, { a: 20 }, {}, at(10)), []);
});

ok("🔴 เพิ่งเด้งไป = ยังไม่เด้งซ้ำ", () => {
  const now = at(10);
  const r = P.whoToPing({ a: 0 }, { a: 100 }, { a: now - 60000 }, now);
  assert.deepEqual(r, [], "เด้งซ้ำหลังผ่านไปแค่นาทีเดียว");
});

ok("เว้นช่วงครบแล้ว = เด้งได้อีก", () => {
  const now = at(14);
  const r = P.whoToPing({ a: 0 }, { a: 100 }, { a: now - P.QUIET_MS - 1000 }, now);
  assert.equal(r.length, 1);
});

ok("🔴 นอกเวลา ต่อให้ได้เหรียญเยอะก็ไม่เด้ง", () => {
  assert.deepEqual(P.whoToPing({ a: 0 }, { a: 999 }, {}, at(2)), []);
  assert.deepEqual(P.whoToPing({ a: 0 }, { a: 999 }, {}, at(23)), []);
});

ok("หลายคนพร้อมกัน — ได้เยอะสุดขึ้นก่อน", () => {
  const r = P.whoToPing({}, { a: 15, b: 90, c: 40 }, {}, at(11));
  assert.deepEqual(r.map((x) => x.login), ["b", "c", "a"]);
});

ok("คนที่ไม่ได้ทำงานวันนี้ ไม่อยู่ในรายการ", () => {
  const r = P.whoToPing({ a: 50, b: 0 }, { a: 50, b: 0 }, {}, at(11));
  assert.deepEqual(r, []);
});

ok("🪤 ยอดลดลง (แก้ข้อมูลย้อนหลัง) = ไม่เด้ง ไม่ส่งเลขติดลบ", () => {
  const r = P.whoToPing({ a: 100 }, { a: 60 }, {}, at(11));
  assert.deepEqual(r, [], "เด้งทั้งที่เหรียญลดลง");
});

ok("ค่าว่าง/เพี้ยน = ไม่พัง", () => {
  for (const [b, a2, l] of [[null, null, null], [undefined, {}, undefined], [{}, { x: "abc" }, {}]])
    assert.deepEqual(P.whoToPing(b, a2, l, at(10)), []);
});

ok("ข้อความสั้น อ่านจบในแวบเดียว + พาไปหน้าอู่", () => {
  const t = P.pingText({ gain: 26, total: 134 });
  assert.ok(t.title.includes("26"));
  assert.ok(t.body.includes("134"));
  assert.equal(t.url, "/garage");
  assert.ok(t.title.length <= 30, "หัวข้อยาวไป: " + t.title);
  assert.ok(t.body.length <= 70, "เนื้อยาวไป: " + t.body);
});

ok("🪤 แจ้งเตือนทับอันเก่า ไม่กองซ้อนบนจอล็อก", () => {
  assert.equal(P.pingText({ gain: 10, total: 10 }).tag, P.pingText({ gain: 20, total: 30 }).tag);
});

ok("เลขมีเศษสตางค์ขึ้นสองตำแหน่ง · เลขเต็มไม่มี .00", () => {
  assert.ok(P.pingText({ gain: 8.5, total: 20.25 }).title.includes("8.50"));
  assert.ok(P.pingText({ gain: 10, total: 20 }).title.includes("+10 "));
});

console.log(`\n✅ game-ping: ${n} ข้อผ่าน`);
