/**
 * 🏷 ยามของการอ่านป้ายกล่อง — ภูม 2026-12-19 *"ถ่ายรูปป้ายแล้วถามได้"*
 *
 * สิ่งที่ห้ามพลาด: จับเลขแทรคให้ได้จากข้อความที่ AI อ่านมา โดยไม่ไปจับเลขน้ำหนัก/วันที่มาด้วย
 */
const assert = require("node:assert/strict");
const { pickFromLabel, askFromLabel } = require("./axis-label");

let pass = 0, fail = 0;
function it(name, fn) {
  try { fn(); pass += 1; console.log("  ✓ " + name); }
  catch (e) { fail += 1; console.error("  ✗ " + name + "\n    " + (e && e.message)); }
}

console.log("\n🏷 อ่านป้ายกล่อง");

it("ทรงที่ตัวอ่านรูปตอบมาตามคำสั่ง", () => {
  const r = pickFromLabel("TRACK: SF1580047242488\nCODE: PR1156");
  assert.deepEqual(r.tracks, ["SF1580047242488"]);
  assert.deepEqual(r.codes, ["PR1156"]);
});

it("AI ตอบแบบบรรยาย ก็ยังจับได้", () => {
  const r = pickFromLabel("ในรูปเห็นเลขแทรคกิ้ง 79153443042225 และรหัสลูกค้า PR1156 ครับ");
  assert.deepEqual(r.tracks, ["79153443042225"]);
  assert.deepEqual(r.codes, ["PR1156"]);
});

it("หลายเลขในป้ายเดียว", () => {
  const r = pickFromLabel("TRACK: SF1580047242488\nTRACK: SF0203882431344\nCODE: PR1156");
  assert.equal(r.tracks.length, 2);
});

it("🔴 ไม่ไปจับเลขน้ำหนัก/ขนาด/วันที่ มาเป็นแทรค", () => {
  const r = pickFromLabel("น้ำหนัก 12.5 kg ขนาด 40x39x21 cm วันที่ 19/12/2569 TRACK: SF1580047242488");
  assert.deepEqual(r.tracks, ["SF1580047242488"], "ต้องได้แค่เลขแทรคจริง");
});

it("🔴 รหัสลูกค้าไม่ถูกนับเป็นเลขแทรค", () => {
  const r = pickFromLabel("CODE: PW1234567890");
  assert.deepEqual(r.codes, ["PW1234567890"]);
  assert.deepEqual(r.tracks, [], "รหัสลูกค้าต้องไม่ไปอยู่ในช่องแทรค");
});

it("รหัสทีม PW ก็อ่านได้", () => {
  const r = pickFromLabel("CODE: PWKDPCS538");
  assert.deepEqual(r.codes, ["PWKDPCS538"]);
});

it("อ่านไม่ออก = ไม่ได้อะไร ไม่เดา", () => {
  const r = pickFromLabel("ไม่พบ");
  assert.deepEqual(r.tracks, []);
  assert.deepEqual(r.codes, []);
});

it("ว่าง/null ไม่พัง", () => {
  assert.deepEqual(pickFromLabel("").tracks, []);
  assert.deepEqual(pickFromLabel(null).codes, []);
});

it("เลขซ้ำนับครั้งเดียว", () => {
  const r = pickFromLabel("SF1580047242488 SF1580047242488");
  assert.equal(r.tracks.length, 1);
});

console.log("\n💬 ประกอบคำถามส่งต่อ");

it("มีเลขแทรค = ถามเรื่องกล่องนั้น", () => {
  const q = askFromLabel({ tracks: ["SF1580047242488"], codes: ["PR1156"] });
  assert.match(q, /SF1580047242488/);
  assert.match(q, /ชั้นไหน/);
  assert.match(q, /ยิงรับ/);
});

it("มีแต่รหัสลูกค้า = ถามของทั้งราย", () => {
  const q = askFromLabel({ tracks: [], codes: ["PR1156"] });
  assert.match(q, /PR1156/);
  assert.match(q, /ชั้นไหน/);
});

it("หลายเลข = ถามทีเดียว (ใช้ความสามารถถามเป็นชุด)", () => {
  const q = askFromLabel({ tracks: ["A1234567", "B7654321"], codes: [] });
  assert.match(q, /A1234567, B7654321/);
});

it("🔴 อ่านอะไรไม่ได้เลย = null (ห้ามถามลอยๆ)", () => {
  assert.equal(askFromLabel({ tracks: [], codes: [] }), null);
  assert.equal(askFromLabel(null), null);
});

console.log("\n" + (fail ? "❌ " : "✅ ") + pass + " ผ่าน · " + fail + " ตก\n");
process.exitCode = fail ? 1 : 0;
