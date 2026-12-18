// ยามทะเบียนลิงก์หน้างาน Pacred — path ต้องไม่ซ้ำ · ค้นคำที่คนพูดจริงต้องเจอ
const assert = require("node:assert/strict");

let pass = 0, fail = 0;
function it(name, fn) {
  try { fn(); pass += 1; console.log("  ✓ " + name); }
  catch (e) { fail += 1; console.error("  ✗ " + name + "\n    " + (e && e.message)); }
}
const PL = require("./pacred-links");

console.log("🔗 ทะเบียนลิงก์หน้างาน Pacred (pacred-links)");

it("ทะเบียนไม่ซ้ำ · มีชื่อ/ลิงก์/คำพ้องครบทุกหน้า", () => {
  assert.ok(PL.PAGES.length >= 15, "ควรมีอย่างน้อย 15 หน้า");
  assert.equal(new Set(PL.PAGES.map((p) => p.path)).size, PL.PAGES.length, "path ซ้ำกัน");
  assert.equal(new Set(PL.PAGES.map((p) => p.name)).size, PL.PAGES.length, "ชื่อหน้าซ้ำกัน");
  for (const p of PL.PAGES) {
    assert.ok(p.name && p.path && Array.isArray(p.words) && p.words.length > 0, p.path + ": ขาดข้อมูล");
    assert.ok(p.path.startsWith("/admin"), p.path + ": ต้องขึ้นต้น /admin");
    assert.ok(!/\s/.test(p.path), p.path + ": path ห้ามมีช่องว่าง");
  }
});

it("คำที่คนพูดจริง ต้องเจอหน้าที่ถูก", () => {
  const cases = [
    ["ขอลิงค์หน้ามอบหมายงานคนขับ", "มอบงานคนขับ"],
    ["มอบงานคนขับ", "มอบงานคนขับ"],
    ["เปิดหน้ายิงรับเข้าให้หน่อย", "ยิงรับเข้าโกดังไทย"],
    ["รายงานตู้", "รายงานตู้สินค้า"],
    ["ตู้โมโม่", "ตู้ MOMO"],
    ["ขอลิงก์เก็บเข้าชั้น", "เก็บเข้าชั้น"],
    ["พิมพ์ป้าย", "พิมพ์ป้ายล็อกโกดัง"],
    ["ฝากสั่งซื้อ", "ฝากสั่งซื้อ"],
    ["จ่ายแทนลูกค้า", "จ่ายแทนลูกค้า"],
    ["ตรวจการมอบหมาย", "ตรวจการมอบหมายคนขับ"],
  ];
  for (const [q, want] of cases) {
    const r = PL.findPages(q);
    assert.ok(r.length > 0, `"${q}" → ไม่เจออะไรเลย`);
    assert.equal(r[0].name, want, `"${q}" → ได้ "${r[0].name}" ควรเป็น "${want}"`);
  }
});

it("ถามมั่ว = ไม่เดา (คืนว่าง ให้ AI บอกว่าไม่มี)", () => {
  for (const q of ["อะไรก็ไม่รู้", "zzzz", "", null, undefined]) {
    assert.deepEqual(PL.findPages(q), [], JSON.stringify(q));
  }
});

it("ลิงก์เต็มถูกรูป · ไม่มี / ซ้อน", () => {
  const u = PL.pacredUrl("/admin/drivers");
  assert.ok(/^https?:\/\/[^/]+\/admin\/drivers$/.test(u), u);
  assert.equal(PL.pacredUrl("admin/drivers"), u, "ไม่มี / นำหน้าก็ต้องได้ลิงก์เดียวกัน");
  for (const p of PL.PAGES) {
    const full = PL.pacredUrl(p.path);
    assert.ok(!/([^:])\/\//.test(full), full + ": มี // ซ้อน");
  }
});

it("ลิงก์งานรายชิ้น — เลขถูกเท่านั้น", () => {
  assert.ok(String(PL.jobUrl(60241)).endsWith("/admin/forwarders/60241"));
  for (const bad of [0, -5, null, undefined, "abc", NaN]) {
    assert.equal(PL.jobUrl(bad), null, String(bad));
  }
});

it("คืนมากสุดตามที่ขอ · เรียงตัวที่ตรงที่สุดไว้ก่อน", () => {
  const r = PL.findPages("เก็บเข้าชั้น", 3);
  assert.ok(r.length <= 3);
  assert.equal(r[0].name, "เก็บเข้าชั้น", "ตรงเป๊ะต้องมาก่อนตัวที่แค่มีคำนั้น");
  assert.equal(PL.findPages("คนขับ", 1).length, 1, "limit 1 ต้องได้ 1");
});

it("รายชื่อหน้าทั้งหมด — ไว้ให้ AI บอกคนถามว่ามีอะไรบ้าง", () => {
  const names = PL.allPageNames();
  assert.equal(names.length, PL.PAGES.length);
  assert.ok(names.includes("มอบงานคนขับ"));
});

console.log(`\n${fail ? "❌" : "✅"} ${pass} ผ่าน · ${fail} ตก`);
if (fail) process.exit(1);
