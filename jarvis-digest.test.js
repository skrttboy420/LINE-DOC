// ยามสรุปงานวันนี้/เมื่อวาน — เมื่อวาน = (2 วัน) − (วันนี้) · ห้ามติดลบ
const assert = require("node:assert/strict");

let pass = 0, fail = 0;
function it(name, fn) {
  try { fn(); pass += 1; console.log("  ✓ " + name); }
  catch (e) { fail += 1; console.error("  ✗ " + name + "\n    " + (e && e.message)); }
}
const D = require("./jarvis-digest");

console.log("📊 สรุปงานวันนี้/เมื่อวาน (jarvis-digest)");

const side = (t, b, w, c) => ({ tracks: t, boxes: b, weightKg: w, cbm: c });

it("ข้อมูลหาย/เพี้ยน = เลข 0 ครบทุกช่อง (ไม่ใช่ undefined ไปโผล่บนจอ)", () => {
  for (const junk of [null, undefined, "x", 42, []]) {
    assert.deepEqual(D.sideOf(junk), { tracks: 0, boxes: 0, weightKg: 0, cbm: 0 }, JSON.stringify(junk));
  }
  assert.deepEqual(D.sideOf({ boxes: "12" }), { tracks: 0, boxes: 12, weightKg: 0, cbm: 0 });
});

it("เมื่อวาน = 2 วัน − วันนี้", () => {
  const g = D.digestOf(
    { day: "2026-12-18", china: side(5, 12, 300, 1.5), thai: side(8, 30, 900, 4.2) },
    { china: side(9, 20, 500, 2.4), thai: side(15, 52, 1600, 7.1) },
  );
  assert.deepEqual(g.yesterday.china, side(4, 8, 200, 0.9));
  assert.deepEqual(g.yesterday.thai, side(7, 22, 700, 2.9));
  assert.equal(g.day, "2026-12-18");
});

it("🔴 ข้อมูลขยับระหว่างยิง 2 ครั้ง = ตัดเป็น 0 ห้ามติดลบบนจอ", () => {
  /* ของเพิ่งถึงไทยระหว่างคำขอที่ 1 กับ 2 ⇒ ยอดวันนี้มากกว่ายอด 2 วัน */
  const g = D.digestOf(
    { china: side(9, 40, 900, 5), thai: side(9, 40, 900, 5) },
    { china: side(5, 20, 400, 2), thai: side(5, 20, 400, 2) },
  );
  for (const f of D.FIELDS) {
    assert.equal(g.yesterday.china[f], 0, "china." + f);
    assert.equal(g.yesterday.thai[f], 0, "thai." + f);
  }
});

it("ลบทศนิยมแล้วต้องไม่ได้ 0.30000000000000004", () => {
  const g = D.digestOf({ china: side(0, 0, 0, 0.1), thai: side(0, 0, 0, 0) },
                       { china: side(0, 0, 0, 0.4), thai: side(0, 0, 0, 0) });
  assert.equal(g.yesterday.china.cbm, 0.3);
});

it("ไม่ส่งข้อมูล 2 วันมา = ไม่เดาเมื่อวาน (คืน null)", () => {
  const g = D.digestOf({ china: side(1, 1, 1, 1), thai: side(1, 1, 1, 1) });
  assert.equal(g.yesterday, null);
  assert.equal(D.digestText(null, "เมื่อวาน"), "ยังดูยอดเมื่อวานไม่ได้ครับ");
});

it("ไม่มีของเข้า = บอกตรงๆ ไม่ใช่โชว์ 0 กล่อง 0 คิว", () => {
  assert.equal(D.digestText({ china: {}, thai: {} }, "วันนี้"), "วันนี้ยังไม่มีของเข้าครับ");
  assert.equal(D.sideText("โกดังไทยเข้า", { boxes: 0, tracks: 0 }), "");
});

it("ประโยคสรุป: โกดังไทยมาก่อน · ช่องที่เป็น 0 ไม่ต้องพูด", () => {
  const t = D.digestText({ china: side(0, 0, 0, 0), thai: side(3, 10, 0, 1.25) }, "วันนี้");
  assert.ok(t.startsWith("วันนี้โกดังไทยเข้า"), t);
  assert.ok(t.includes("10 กล่อง") && t.includes("3 แทรค") && t.includes("1.25 คิว"), t);
  assert.ok(!t.includes("กิโล"), "น้ำหนัก 0 ไม่ต้องพูด: " + t);
  assert.ok(!t.includes("จีน"), "จีนไม่มีของ ไม่ต้องพูดถึง: " + t);
});

it("คนถามถึงวันไหน", () => {
  for (const q of ["สรุปงานเมื่อวาน", "เมื่อวานเข้าเท่าไหร่", "yesterday", "เมื่อวานนี้"]) {
    assert.equal(D.whenOf(q), "yesterday", q);
  }
  for (const q of ["สรุปงานวันนี้", "วันนี้เป็นไง", "", null, "อะไรก็ไม่รู้"]) {
    assert.equal(D.whenOf(q), "today", String(q));
  }
});

console.log(`\n${fail ? "❌" : "✅"} ${pass} ผ่าน · ${fail} ตก`);
if (fail) process.exit(1);
