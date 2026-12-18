// ยามคำอ่าน — สิ่งที่หูได้ยินต้องถูก โดยไม่ไปแตะสิ่งที่ตาเห็น
const assert = require("node:assert/strict");

let pass = 0, fail = 0;
function it(name, fn) {
  try { fn(); pass += 1; console.log("  ✓ " + name); }
  catch (e) { fail += 1; console.error("  ✗ " + name + "\n    " + (e && e.message)); }
}
const { sayable, hasLink, extraSayAs } = require("./axis-speech");

console.log("🗣 คำอ่านของ A.X.I.S. (axis-speech)");

it("🔴 ลิงก์ต้องไม่ถูกสะกดทีละตัวอักษร", () => {
  const t = sayable("เปิดได้ที่ https://pacred.co.th/admin/drivers ครับ");
  assert.ok(!/https|pacred\.co\.th|\//.test(t), "ห้ามเหลือที่อยู่เว็บไว้ให้สะกด: " + t);
  assert.ok(t.includes("ลิงก์"), "ต้องบอกว่ามีลิงก์: " + t);
  assert.ok(t.includes("เปิดได้ที่") && t.includes("ครับ"), "ประโยคเดิมต้องไม่ขาด: " + t);
});

it("ข้อความที่มีแต่ลิงก์ = พูดเป็นประโยคเต็ม", () => {
  assert.equal(sayable("https://pacred.co.th/a"), "ส่งลิงก์ให้เรียบร้อยครับ");
  assert.equal(sayable("  www.pacred.co.th/a  "), "ส่งลิงก์ให้เรียบร้อยครับ");
});

it("ลิงก์แบบมีชื่อกำกับ = อ่านชื่อ ไม่อ่านที่อยู่", () => {
  const t = sayable("ดูที่ [หน้ามอบงาน](https://pacred.co.th/a) ครับ");
  assert.ok(t.includes("หน้ามอบงาน"));
  assert.ok(!t.includes("http") && !t.includes("pacred.co.th"));
});

it("🔴 ชื่อย่อต้องอ่านเป็นคำ ไม่ใช่ทีละอักษร", () => {
  for (const s of ["A.X.I.S.", "A.X.I.S", "AXIS", "axis"]) {
    assert.ok(sayable("ระบบ " + s + " พร้อม").includes("แอ๊กซิส"), s);
  }
});

it("🔴 ชื่อบริษัทต้องออกเสียงถูก", () => {
  for (const s of ["Pacred", "PACRED", "pacred"]) {
    assert.ok(sayable("ระบบ " + s).includes("แพ็คเรด"), s);
  }
});

it("🔴 ชื่อคนต้องไม่ถูกแตกเป็นสองคำ", () => {
  assert.ok(sayable("ยินดีต้อนรับครับ คุณภูม").includes("คุณพูม"));
  assert.ok(sayable("ภูม ช่วยดูหน่อย").includes("พูม"));
});

it("🔒 คำที่หน้าตาคล้ายชื่อ ต้องไม่โดนแทน", () => {
  for (const s of ["ภูมิภาคนี้", "ภูมิใจมาก", "ภูมิลำเนา", "ภูมิอากาศ"]) {
    const t = sayable(s + " ครับ");
    assert.ok(!t.includes("พูม"), s + " → " + t);
  }
});

it("สัญลักษณ์จัดหน้าและไอคอน ต้องไม่ถูกอ่านออกมา", () => {
  const t = sayable("🔴 **ของขาด** 3 รายการ • ดูด่วน");
  assert.ok(!/[*•🔴]/.test(t), t);
  assert.ok(t.includes("ของขาด") && t.includes("3 รายการ"));
});

it("ข้อความว่าง = ไม่ต้องพูด", () => {
  for (const s of ["", "   ", null, undefined, "***", "🔴"]) {
    assert.equal(sayable(s), "", JSON.stringify(s));
  }
});

it("เติมคำอ่านเองได้จากค่าตั้ง", () => {
  const t = sayable("MOMO ส่งมาแล้ว", "MOMO=โมโม่");
  assert.ok(t.includes("โมโม่"), t);
  assert.deepEqual(extraSayAs("").length, 0);
  assert.deepEqual(extraSayAs("ไม่มีเท่ากับ").length, 0, "รูปแบบผิดต้องข้าม ไม่ล้ม");
});

it("ค่าตั้งที่มีอักขระพิเศษ ต้องไม่ทำให้ระเบิด", () => {
  assert.doesNotThrow(() => sayable("ทดสอบ (ก) ครับ", "(ก)=กอ"));
  assert.ok(sayable("ทดสอบ (ก) ครับ", "(ก)=กอ").includes("กอ"));
});

it("รู้ว่ามีลิงก์อยู่ไหม (ไว้ให้ที่อื่นใช้ตัดสิน)", () => {
  assert.equal(hasLink("ดูที่ https://a.com"), true);
  assert.equal(hasLink("ไม่มีลิงก์เลย"), false);
  assert.equal(hasLink("www.pacred.co.th"), true);
});

console.log(`\n${fail ? "❌" : "✅"} ${pass} ผ่าน · ${fail} ตก`);
if (fail) process.exit(1);
