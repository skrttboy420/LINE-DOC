/**
 * เทส axis-file — ขอผลเป็นไฟล์ (ภูม 2026-12-21)
 * 🔒 ไฟล์มีข้อมูลลูกค้า ⇒ เทสต้องคุมเรื่องสิทธิ์/หมดอายุ ไม่ใช่แค่ว่า CSV สวย
 */
const assert = require("node:assert/strict");
const { createFiles, toCsv, cell, fileName, SHEETS, TTL_MS } = require("./axis-file");

let pass = 0, fail = 0;
function it(name, fn) {
  try { fn(); pass += 1; console.log("  ✓ " + name); }
  catch (e) { fail += 1; console.log("  ✗ " + name + "\n      " + ((e && e.message) || e)); }
}

console.log("\n📄 แปลงเป็น CSV");

it("🪤 ต้องมี BOM ไม่งั้น Excel อ่านไทยเป็นขยะ", () => {
  const r = toCsv("shelf", [{ memberCode: "PR1" }]);
  assert.ok(r.csv.startsWith("\uFEFF"));
});

it("🔴 กันสูตรฝังในไฟล์ (= + - @ ขึ้นต้น)", () => {
  assert.equal(cell("=SUM(A1)"), "'=SUM(A1)");
  assert.equal(cell("+1234"), "'+1234");
  assert.equal(cell("-ลบ"), "'-ลบ");
  assert.equal(cell("@cmd"), "'@cmd");
  /* ของปกติต้องไม่โดนเติม */
  assert.equal(cell("PR1156"), "PR1156");
});

it("ช่องที่มีลูกน้ำ/อัญประกาศ ต้องไม่ทำคอลัมน์เลื่อน", () => {
  assert.equal(cell('บ้าน, เลขที่ 5'), '"บ้าน, เลขที่ 5"');
  assert.equal(cell('ร้าน "เอ"'), '"ร้าน ""เอ"""');
});

it("ขึ้นบรรทัดในข้อมูล ต้องไม่ทำให้แถวแตก", () => {
  assert.equal(cell("บรรทัด1\nบรรทัด2"), "บรรทัด1 บรรทัด2");
});

it("ช่องพัง = ว่าง ไม่ใช่ไฟล์ล้มทั้งใบ", () => {
  const r = toCsv("shelf", [{ get memberCode() { throw new Error("พัง"); } }]);
  assert.ok(r && r.count === 1);
});

it("ชนิดที่ไม่รู้จัก = null", () => {
  assert.equal(toCsv("มั่ว", [{}]), null);
  assert.equal(toCsv("", [{}]), null);
});

it("ครบทุกชนิดที่ประกาศไว้ ใช้ได้จริง", () => {
  for (const k of Object.keys(SHEETS)) {
    const r = toCsv(k, [{}]);
    assert.ok(r && r.title, k);
    assert.ok(r.csv.split("\r\n")[0].length > 0, k + " ต้องมีหัวตาราง");
  }
});

it("ข้อมูลเยอะเกิน = ตัดที่เพดาน ไม่ทำเครื่องอืด", () => {
  const many = Array.from({ length: 6000 }, (_, i) => ({ memberCode: "PR" + i }));
  assert.equal(toCsv("shelf", many).count, 5000);
});

it("🪤 ปฏิทิน: สถานะเป็นภาษาคน", () => {
  const r = toCsv("plan", [
    { day: "2026-12-22", pr: "PR1", state: "done" },
    { day: "2026-12-18", pr: "PR2", state: "late" },
    { day: "2026-12-23", pr: "PR3", state: "wait", live: { delivered: 2, pieces: 5 } },
  ]);
  assert.ok(r.csv.includes("ปิดงานแล้ว"));
  assert.ok(r.csv.includes("เลยกำหนด"));
  assert.ok(r.csv.includes("2/5"));
});

it("🔒 ไม่มีคอลัมน์เบอร์โทรในไฟล์ใดเลย", () => {
  /* ของที่ไม่จำเป็นต่องานไม่ควรไหลออกเป็นไฟล์ที่ส่งต่อกันง่าย */
  for (const [k, s] of Object.entries(SHEETS)) {
    for (const c of s.cols) assert.ok(!/เบอร์|โทร|tel/i.test(c[0]), k + " มีคอลัมน์ " + c[0]);
  }
  const r = toCsv("shelf", [{ tel: "0812345678", memberCode: "PR1" }]);
  assert.ok(!r.csv.includes("0812345678"));
});

it("ชื่อไฟล์มีวันเวลา และไม่มีอักขระต้องห้ามของ Windows", () => {
  const n = fileName("ของในโกดัง", Date.parse("2026-12-21T09:30:00Z"));
  assert.ok(n.endsWith(".csv"));
  assert.ok(/2026-12-21/.test(n));
  assert.ok(!/[\\/:*?"<>|]/.test(n));
});

console.log("\n🔒 ตู้เก็บไฟล์");

const NOW = Date.parse("2026-12-21T09:00:00Z");
const rows = [{ memberCode: "PR1156", tracking: "123" }];

it("ทำแล้วได้ลิงก์ + จำนวนแถว", () => {
  const f = createFiles();
  const r = f.make("shelf", rows, "ภูม", NOW);
  assert.equal(r.ok, true);
  assert.equal(r.count, 1);
  assert.ok(r.url.startsWith("/jarvis/api/file/"));
});

it("ไม่มีข้อมูล = ไม่ทำไฟล์เปล่า", () => {
  const f = createFiles();
  assert.equal(f.make("shelf", [], "ภูม", NOW).ok, false);
  assert.equal(f.make("shelf", null, "ภูม", NOW).ok, false);
});

it("🔒 คนอื่นโหลดไม่ได้ (ตอบเหมือนไม่มีไฟล์)", () => {
  const f = createFiles();
  const r = f.make("shelf", rows, "ภูม", NOW);
  assert.ok(f.take(r.id, "ภูม", NOW));
  assert.equal(f.take(r.id, "คนอื่น", NOW), null);
});

it("🔒 หมดอายุแล้วโหลดไม่ได้", () => {
  const f = createFiles();
  const r = f.make("shelf", rows, "ภูม", NOW);
  assert.ok(f.take(r.id, "ภูม", NOW + TTL_MS - 1000));
  assert.equal(f.take(r.id, "ภูม", NOW + TTL_MS + 1000), null);
});

it("ของหมดอายุถูกทิ้ง ไม่กองในหน่วยความจำ", () => {
  const f = createFiles();
  f.make("shelf", rows, "ภูม", NOW);
  assert.equal(f.size(), 1);
  f.sweep(NOW + TTL_MS + 1);
  assert.equal(f.size(), 0);
});

it("ทำเยอะเกินเพดาน = ของเก่าสุดหลุดไป", () => {
  const f = createFiles();
  for (let i = 0; i < 25; i += 1) f.make("shelf", rows, "ภูม", NOW + i);
  assert.ok(f.size() <= 20);
});

it("id ไม่ซ้ำแม้ทำในมิลลิวินาทีเดียวกัน", () => {
  const f = createFiles();
  const a = f.make("shelf", rows, "ภูม", NOW);
  const b = f.make("shelf", rows, "ภูม", NOW);
  assert.notEqual(a.id, b.id);
});

it("id มั่ว = ไม่ล้ม", () => {
  const f = createFiles();
  assert.equal(f.take("ไม่มีจริง", "ภูม", NOW), null);
  assert.equal(f.take(null, "ภูม", NOW), null);
});

console.log("\n" + (fail ? "❌ " : "✅ ") + pass + " ผ่าน · " + fail + " ตก\n");
process.exitCode = fail ? 1 : 0;
