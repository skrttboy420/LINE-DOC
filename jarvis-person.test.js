// 🔴 ยามข้อมูลคนที่เปิดหน้า — ด่านคืนก้อนห่อ ไม่ใช่ตัวคน
//
// ภูม 2026-12-18: *"ลองเทสถามชื่อภูมิ มันยังตอบไม่รู้อยู่เลยอะ หรือมันบั๊กอยู่"*
// ต้นเหตุ: โค้ดอ่าน staff.nickname ตรงๆ จากก้อน {kind,staff,reason}
//          = undefined เงียบๆ ไม่มี error ⇒ หัวจอขึ้น "PACRED" และเรียกชื่อใครไม่ได้เลย
const assert = require("node:assert/strict");

let pass = 0, fail = 0;
function it(name, fn) {
  try { fn(); pass += 1; console.log("  ✓ " + name); }
  catch (e) { fail += 1; console.error("  ✗ " + name + "\n    " + (e && e.message)); }
}
const { personOf } = require("./jarvis-page");
const fs = require("node:fs");

console.log("👤 ข้อมูลคนที่เปิดหน้า JARVIS");

it("ดึงตัวคนออกจากก้อนห่อของด่านได้", () => {
  const person = { line_user_id: "U123", name: "ปสิทธิ์", nickname: "ภูม", code: "AD008" };
  assert.deepEqual(personOf({ kind: "staff", staff: person, reason: null }), person);
  assert.equal(personOf({ kind: "staff", staff: person }).nickname, "ภูม");
});

it("เจ้าของบอทที่เปิดด้วยคีย์ = ไม่มีตัวคน (null ไม่ใช่ undefined/ล้ม)", () => {
  assert.equal(personOf({ kind: "owner", staff: null, reason: null }), null);
  assert.equal(personOf({ kind: "none", staff: null, reason: "expired" }), null);
  for (const junk of [null, undefined, {}, "x", 0]) assert.equal(personOf(junk), null, String(junk));
});

it("🔴 ห้ามอ่าน staff.nickname/name/code/line_user_id ตรงๆ อีก (ต้นเหตุเดิม)", () => {
  const src = fs.readFileSync(require.resolve("./jarvis-page.js"), "utf8");
  const bad = src.split("\n")
    .map((l, i) => ({ l, n: i + 1 }))
    .filter((x) => /\bstaff\.(nickname|name|code|line_user_id)\b/.test(x.l));
  assert.equal(bad.length, 0,
    "อ่านผิดชั้นที่บรรทัด " + bad.map((x) => x.n).join(", ") + " — ต้องใช้ personOf() ก่อน");
});

it("ทุกด่านต้องดึงตัวคนออกมาให้ครบ (ด่านเท่ากับจำนวนที่ดึง)", () => {
  const src = fs.readFileSync(require.resolve("./jarvis-page.js"), "utf8");
  const guards = (src.match(/if \(!staff\) return;/g) || []).length;
  const picks = (src.match(/const me = personOf\(staff\);/g) || []).length;
  assert.ok(guards > 0, "ไม่เจอด่านเลย — เทสนี้คงล้าสมัยแล้ว");
  assert.equal(picks, guards, "มีด่าน " + guards + " จุด แต่ดึงตัวคนแค่ " + picks + " จุด");
});

console.log(`\n${fail ? "❌" : "✅"} ${pass} ผ่าน · ${fail} ตก`);
if (fail) process.exit(1);
