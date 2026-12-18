// ยามสมอง + ความจำของ A.X.I.S. — ค้นภาษาไทยต้องเจอ · ของมั่วต้องไม่เจอ
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const os = require("node:os");

let pass = 0, fail = 0;
function it(name, fn) {
  try { fn(); pass += 1; console.log("  ✓ " + name); }
  catch (e) { fail += 1; console.error("  ✗ " + name + "\n    " + (e && e.message)); }
}
const { createBrain } = require("./axis-brain");
const M = require("./axis-memory");

console.log("🧠 สมอง A.X.I.S. (axis-brain)");

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "axis-"));
fs.writeFileSync(path.join(tmp, "a.md"), "# เคลียร์ตู้สินค้า\nขั้นตอนเคลียร์ตู้ต้องยื่นใบขนก่อน แล้วรอกรมศุลตรวจปล่อย");
fs.mkdirSync(path.join(tmp, "ลึก"));
fs.writeFileSync(path.join(tmp, "ลึก", "b.md"), "# เรทหยวน\nเรทขายวันนี้ 5.25 บาท");
fs.writeFileSync(path.join(tmp, "c.txt"), "ไฟล์นี้ไม่ใช่ .md ต้องไม่ถูกอ่าน");
fs.mkdirSync(path.join(tmp, ".ซ่อน"));
fs.writeFileSync(path.join(tmp, ".ซ่อน", "d.md"), "# ของซ่อน\nห้ามอ่าน");

it("อ่าน .md ทุกชั้น · ข้ามไฟล์อื่นและโฟลเดอร์ซ่อน", () => {
  const b = createBrain([tmp]);
  const s = b.stats();
  assert.equal(s.ไฟล์, 2, "ควรได้ 2 ไฟล์ (ไม่นับ .txt และโฟลเดอร์ซ่อน)");
});

it("โฟลเดอร์ที่ไม่มีจริง = ข้ามไป ไม่ล้ม", () => {
  const b = createBrain(["ไม่มีโฟลเดอร์นี้", tmp]);
  assert.equal(b.stats().ไฟล์, 2);
  assert.deepEqual(createBrain([]).stats().ไฟล์, 0);
});

it("ค้นเจอเอกสารที่เกี่ยวข้อง", () => {
  const b = createBrain([tmp]);
  assert.equal(b.search("เคลียร์ตู้", 1)[0].title, "เคลียร์ตู้สินค้า");
  assert.equal(b.search("ใบขน กรมศุล", 1)[0].title, "เคลียร์ตู้สินค้า");
  assert.equal(b.search("zzzzz ไม่มีจริง", 2).length, 0);
});

it("ตัดเนื้อรอบคำที่ค้น ไม่ใช่หัวไฟล์เสมอไป", () => {
  const b = createBrain([tmp]);
  const d = b.search("เคลียร์ตู้", 1)[0];
  assert.ok(b.excerpt(d, "เคลียร์ตู้", 40).length <= 45, "ต้องสั้นตามที่ขอ");
  assert.ok(b.excerpt(d, "เคลียร์ตู้").includes("ใบขน"));
});

console.log("\n💾 ความจำ (axis-memory)");

it("ซอยคำไทยเป็นชิ้น — ไทยไม่เว้นวรรค แยกคำด้วยช่องว่างไม่ได้", () => {
  const g = M.grams("เรทหยวน");
  assert.ok(g.length >= 2, "ต้องซอยได้หลายชิ้น");
  assert.ok(g.some((x) => "เรทหยวนเท่าไหร่".includes(x)), "ชิ้นต้องไปเจอในประโยคยาว");
});

it("🔴 ถามแบบไม่เว้นวรรค ต้องค้นเจอ (เคสที่เคยพลาด)", () => {
  const list = [{ id: 1, topic: "เรทหยวน", body: "วันนี้ 5.25", created_at: "x" }];
  assert.equal(M.searchMemories(list, "เรทหยวนเท่าไหร่").length, 1);
  assert.equal(M.searchMemories(list, "วันนี้เรทเท่าไหร่ครับ").length, 1);
});

it("ถามคนละเรื่อง = ต้องไม่เจอ (ห้ามหยิบมาตอบมั่ว)", () => {
  const list = [{ id: 1, topic: "เรทหยวน", body: "วันนี้ 5.25", created_at: "x" }];
  for (const q of ["ของเข้าวันนี้กี่กล่อง", "อากาศดีจัง", "zzz"]) {
    assert.equal(M.searchMemories(list, q).length, 0, q);
  }
});

it("หัวข้ออัตโนมัติไม่ตัดที่จุดทศนิยม", () => {
  assert.equal(M.cleanMemory("", "เรท 5.25 บาท").topic, "เรท 5.25 บาท");
  assert.equal(M.cleanMemory("", "จบประโยคแล้ว. ต่อไปอีกเรื่อง").topic, "จบประโยคแล้ว");
});

it("ไม่มีเนื้อ = ไม่จำ · ตัดความยาวตามเพดาน", () => {
  assert.equal(M.cleanMemory("หัวข้อ", "   "), null);
  assert.equal(M.cleanMemory("หัวข้อ", null), null);
  const long = M.cleanMemory("ก".repeat(200), "ข".repeat(3000));
  assert.equal(long.topic.length, M.MAX_TOPIC);
  assert.equal(long.body.length, M.MAX_BODY);
});

it("จำให้ทุกคน ต้องสั่งชัดเจนเท่านั้น (ของกลางคนอื่นเห็นหมด)", () => {
  assert.equal(M.wantsShared("จำไว้ให้ทุกคนนะ"), true);
  assert.equal(M.wantsShared("จำเป็นของกลาง"), true);
  assert.equal(M.wantsShared("จำไว้นะ"), false);
  assert.equal(M.wantsShared(""), false);
});

it("เรียงตัวที่ตรงที่สุดก่อน · ใหม่กว่าชนะเมื่อคะแนนเท่ากัน", () => {
  const list = [
    { id: 1, topic: "เรทหยวน", body: "เก่า", created_at: "2026-12-01" },
    { id: 2, topic: "เรทหยวน", body: "ใหม่", created_at: "2026-12-18" },
  ];
  assert.equal(M.searchMemories(list, "เรทหยวน")[0].id, 2);
});

try { fs.rmSync(tmp, { recursive: true, force: true }); } catch { /* ลบไม่ได้ก็ช่าง */ }

console.log(`\n${fail ? "❌" : "✅"} ${pass} ผ่าน · ${fail} ตก`);
if (fail) process.exit(1);
