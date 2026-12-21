/**
 * 🧵 ยามของการจำบริบท — ภูม 2026-12-19 "เหมือนคุยกับคน"
 *
 * สิ่งที่ห้ามพลาด: ถามต่อแล้วต้องรู้ว่าพูดถึงใครอยู่ · เปลี่ยนเรื่องแล้วต้องตามทัน
 */
const assert = require("node:assert/strict");
const { topicOf, topicHint, looksFollowUp } = require("./axis-topic");

let pass = 0, fail = 0;
function it(name, fn) {
  try { fn(); pass += 1; console.log("  ✓ " + name); }
  catch (e) { fail += 1; console.error("  ✗ " + name + "\n    " + (e && e.message)); }
}
const turns = (...xs) => xs.map((c, i) => ({ role: i % 2 ? "assistant" : "user", content: c }));

console.log("\n🧵 จำว่าคุยเรื่องอะไรอยู่");

it("ถาม PR1156 แล้วถามต่อ 'กี่กล่อง' = ยังรู้ว่าถึง PR1156", () => {
  const t = topicOf(turns("PR1156 อยู่ชั้นไหน", "อยู่ชั้น C0102 ครับ"), "กี่กล่อง");
  assert.equal(t.pr, "PR1156");
});

it("🔴 เปลี่ยนเรื่องแล้วต้องตามทัน — ล่าสุดชนะ", () => {
  const t = topicOf(turns("PR1156 อยู่ชั้นไหน", "C0102 ครับ", "แล้ว PR1223 ล่ะ", "A0501 ครับ"), "กี่กล่อง");
  assert.equal(t.pr, "PR1223", "ต้องเป็นรายล่าสุด ไม่ใช่รายแรก");
});

it("คำถามล่าสุดบอกรหัสเอง = ใช้อันนั้น", () => {
  const t = topicOf(turns("PR1156 อยู่ชั้นไหน", "C0102"), "PR9999 ล่ะ");
  assert.equal(t.pr, "PR9999");
});

it("จำเลขแทรคที่คุยอยู่ด้วย", () => {
  const t = topicOf(turns("แทรค SF1580047242488 ถึงไหนแล้ว", "ถึงไทยแล้วครับ"), "กี่กล่อง");
  assert.equal(t.track, "SF1580047242488");
});

it("🔴 รหัสลูกค้าไม่ถูกจำเป็นเลขแทรค", () => {
  const t = topicOf(turns("PW1234567890 อยู่ไหน"), "");
  assert.equal(t.pr, "PW1234567890");
  assert.equal(t.track, null);
});

it("ไม่มีอะไรเลย = ว่าง ไม่เดา", () => {
  const t = topicOf(turns("สวัสดี", "สวัสดีครับ"), "วันนี้เป็นไงบ้าง");
  assert.equal(t.pr, null);
  assert.equal(t.track, null);
});

it("ประวัติว่าง/null ไม่พัง", () => {
  assert.deepEqual(topicOf(null, ""), { pr: null, track: null, cnt: null });
  assert.deepEqual(topicOf([], undefined), { pr: null, track: null, cnt: null });
});

/* 📦 เลขตู้ (ภูม 2026-12-21) */
it("จำเลขตู้ได้", () => {
  const t = topicOf([{ role: "user", content: "ตู้ GZE261214-1 มีของกี่ใบ" }]);
  assert.equal(t.cnt, "GZE261214-1");
});

it("🔴 เลขตู้ต้องไม่ถูกจำเป็นเลขแทรค", () => {
  const t = topicOf([{ role: "user", content: "ตู้ GZS261202-1 ยิงครบยัง" }]);
  assert.equal(t.cnt, "GZS261202-1");
  assert.equal(t.track, null);
});

it("ถามตู้แล้วถามต่อ — จำได้", () => {
  const t = topicOf([
    { role: "user", content: "ตู้ GZE261214-1 มีของกี่ใบ" },
    { role: "assistant", content: "197 ใบครับ" },
  ], "ยิงรับครบยัง");
  assert.equal(t.cnt, "GZE261214-1");
  assert.ok(topicHint(t, "ยิงรับครบยัง").includes("GZE261214-1"));
});

it("เลขตู้ใหม่ชนะของเก่า", () => {
  const t = topicOf([
    { role: "user", content: "ตู้ GZE261214-1 กี่ใบ" },
    { role: "user", content: "แล้วตู้ GZS261202-1 ล่ะ" },
  ]);
  assert.equal(t.cnt, "GZS261202-1");
});

console.log("\n💬 ข้อความบอกสมอง");

it("มีบริบท = บอกสมองว่าคุยถึงใคร", () => {
  const h = topicHint({ pr: "PR1156", track: null }, "กี่กล่อง");
  assert.match(h, /PR1156/);
  assert.match(h, /กรอกลงเครื่องมือ/);
});

it("🔴 คำถามบอกรหัสมาเองแล้ว = ไม่ต้องย้ำ (ประหยัดคำสั่ง)", () => {
  assert.equal(topicHint({ pr: "PR1156", track: null }, "PR1156 กี่กล่อง"), "");
});

it("ไม่มีบริบท = ไม่ส่งอะไรเลย", () => {
  assert.equal(topicHint({ pr: null, track: null }, "สวัสดี"), "");
  assert.equal(topicHint(null, "สวัสดี"), "");
});

it("มีทั้งรหัสและแทรค = บอกทั้งคู่", () => {
  const h = topicHint({ pr: "PR1156", track: "SF123456" }, "กี่กล่อง");
  assert.match(h, /PR1156/);
  assert.match(h, /SF123456/);
});

console.log("\n🔍 คำถามต่อเนื่องไหม");

it("คำขึ้นต้นแบบถามต่อ", () => {
  assert.equal(looksFollowUp("แล้วกี่กล่อง"), true);
  assert.equal(looksFollowUp("ส่วนที่เหลือล่ะ"), true);
  assert.equal(looksFollowUp("กี่กล่อง"), true, "สั้นๆ ก็นับ");
});

it("🔴 บอกรหัสมาเอง = เรื่องใหม่ ไม่ใช่ถามต่อ", () => {
  assert.equal(looksFollowUp("PR1223 อยู่ไหน"), false);
  assert.equal(looksFollowUp("แทรค 242488 ถึงยัง"), false);
});

it("ว่าง = ไม่ใช่", () => {
  assert.equal(looksFollowUp(""), false);
  assert.equal(looksFollowUp(null), false);
});

console.log("\n" + (fail ? "❌ " : "✅ ") + pass + " ผ่าน · " + fail + " ตก\n");
process.exitCode = fail ? 1 : 0;
