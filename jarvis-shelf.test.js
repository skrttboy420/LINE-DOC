/**
 * 🏭 ยามของ "ของอยู่ชั้นไหน" + "ค้นจากเลขแทรค" — ภูม 2026-12-19
 *
 * 🔴 เหตุที่ต้องมี: ภูมถาม "PR1156 อยู่ชั้นไหน" แล้ว AXIS ตอบว่าไม่มีรหัสนี้บนชั้นวาง
 *    ทั้งที่หน้า Pacred แสดง loc: C0102 · C0202 อยู่
 *    ต้นเหตุ: ท่อฝั่งเว็บคืนช่องชื่อ `jobs` แต่โค้ดมองหา `rows` ⇒ ได้ว่างทุกครั้ง
 */
const assert = require("node:assert/strict");
const { briefWarehouse, briefTrack, tail6, pieceOf, cleanTrack, splitPrs , briefJobStatus } = require("./jarvis-brain");

let pass = 0, fail = 0;
function it(name, fn) {
  try { fn(); pass += 1; console.log("  ✓ " + name); }
  catch (e) { fail += 1; console.error("  ✗ " + name + "\n    " + (e && e.message)); }
}

/* ทรงข้อมูลจริงจากท่อ /api/bot?q=warehouse (ช่อง jobs · memberCode · location · arrivedAt) */
const FEED = {
  ok: true,
  jobs: [
    { tracking: "1796866672", memberCode: "PR1156", location: "C0102", boxes: 3, arrivedAt: "2026-12-18" },
    { tracking: "1796721625", memberCode: "PR1156", location: "C0202", boxes: 7, arrivedAt: "2026-12-19" },
    { tracking: "SF1583353863210", memberCode: "PR1156", location: "TEMP", boxes: 1, arrivedAt: "2026-12-18" },
    { tracking: "SF1588047242488", memberCode: "PR1156", location: "", boxes: 1, arrivedAt: null },
    { tracking: "1796463780", memberCode: "PR1156", location: "C0103", boxes: 2, arrivedAt: "2026-12-19" },
    { tracking: "9999999999", memberCode: "PR999", location: "A0101", boxes: 1, arrivedAt: "2026-12-10" },
  ],
};

console.log("\n🏭 ของอยู่ชั้นไหน");

it("🔴 อ่านช่อง jobs ที่ท่อส่งมาจริง (บั๊กเดิม: มองหา rows ⇒ ว่างตลอด)", () => {
  const r = briefWarehouse(FEED, "PR1156");
  assert.equal(r.found, undefined, "ไม่ควรตอบว่าไม่เจอ");
  assert.equal(r.ทั้งหมด, 5);
});

it("แยกใบที่มีชั้น ออกจากใบที่ยังไม่มี", () => {
  const r = briefWarehouse(FEED, "PR1156");
  assert.equal(r.อยู่บนชั้นแล้ว, 3, "C0102 · C0202 · C0103");
  assert.equal(r.ยังไม่มีชั้น, 2, "TEMP + ช่องว่าง");
});

it("🔴 TEMP = ที่พักของ ยังไม่นับว่าอยู่บนชั้น", () => {
  const r = briefWarehouse(FEED, "PR1156");
  assert.ok(!r.ของที่อยู่บนชั้น.some((x) => x.ชั้น === "TEMP"));
  assert.ok(r.แทรคที่ยังไม่มีชั้น.includes("SF1583353863210"));
});

it("เสียงพูดใช้ท้าย 6 ตัว (ภูม: อย่าพูดยาวเกิน)", () => {
  const r = briefWarehouse(FEED, "PR1156");
  for (const x of r.ของที่อยู่บนชั้น) {
    assert.equal(x.ท้าย6.length, 6, "ต้องเป็น 6 ตัวเสมอ");
    assert.equal(x.tracking, undefined, "ชุดเสียงพูดไม่ควรมีแทรคเต็ม");
  }
});

it("💬 แชทต้องแจงแทรคเต็มของใบที่ยังไม่มีชั้น (ภูมสั่ง)", () => {
  const r = briefWarehouse(FEED, "PR1156");
  assert.deepEqual(r.แทรคที่ยังไม่มีชั้น.sort(), ["SF1583353863210", "SF1588047242488"]);
});

it("ของลูกค้าคนอื่นไม่ปน", () => {
  const r = briefWarehouse(FEED, "PR1156");
  assert.ok(!r.ของที่อยู่บนชั้น.some((x) => x.ชั้น === "A0101"));
});

it("รหัสที่ไม่มีของ = บอกตรงๆ พร้อมรหัส", () => {
  const r = briefWarehouse(FEED, "PR0001");
  assert.equal(r.found, 0);
  assert.match(r.note, /PR0001/);
});

it("ของเก่าที่ส่งช่อง rows มาก็ยังอ่านได้ (ไม่พังของเดิม)", () => {
  const r = briefWarehouse({ rows: [{ tracking: "T1", memberCode: "PR1", location: "A0101", boxes: 1 }] }, "PR1");
  assert.equal(r.อยู่บนชั้นแล้ว, 1);
});

console.log("\n🔎 ค้นจากเลขแทรค");

it("ท้าย 6 ตัวหาเจอ (ทรงที่ภูมจะพูด)", () => {
  const r = briefTrack(FEED, "242488");
  assert.equal(r.เจอ, "1 ใบ");
  assert.deepEqual(r.แทรคเต็ม, ["SF1588047242488"]);
});

it("🔑 ตอบครบ 4 อย่างที่ภูมขอ", () => {
  const r = briefTrack(FEED, "242488");
  assert.ok(r.แทรคเต็ม.length, "① แทรคเต็ม");
  assert.equal(r.รหัสลูกค้า, "PR1156", "② ของใคร");
  assert.equal(r.กล่องรวม, 1, "③ กี่กล่อง");
  assert.equal(r.ครบไหม, "ยังไม่ครบ", "④ ยิงรับครบไหม");
});

it("ใส่เลขเต็มก็หาเจอ", () => {
  const r = briefTrack(FEED, "1796866672");
  assert.deepEqual(r.แทรคเต็ม, ["1796866672"]);
  assert.equal(r.ครบไหม, "ครบแล้ว");
});

it("🪤 กล่องแตก -1/5 ถามเลขฐาน = ได้ทั้งชุด ไม่ใช่ใบเดียว", () => {
  const feed = { jobs: [
    { tracking: "SF123-1/2", memberCode: "PR5", location: "A0101", boxes: 1, arrivedAt: "2026-12-01" },
    { tracking: "SF123-2/2", memberCode: "PR5", location: "", boxes: 1, arrivedAt: null },
  ] };
  const r = briefTrack(feed, "SF123");
  assert.equal(r.เจอ, "2 ใบ");
  assert.equal(r.กล่องรวม, 2);
  assert.equal(r.ยิงรับเข้าแล้ว, "1 จาก 2 ใบ");
  assert.deepEqual(r.ใบที่ยังไม่ได้ยิงรับ, ["SF123-2/2"]);
});

it("บอกช่องที่วางอยู่ด้วย", () => {
  const r = briefTrack(FEED, "1796721625");
  assert.deepEqual(r.อยู่บนชั้น, [{ ชั้น: "C0202", แทรค: "1796721625" }]);
});

it("หาไม่เจอ = บอกตรงๆ ไม่เดา", () => {
  const r = briefTrack(FEED, "000000");
  assert.equal(r.found, 0);
  assert.match(r.note, /ไม่เจอ/);
});

it("🔴 เลขสั้นเกิน 3 ตัวไม่เอา — กันจับมั่วทั้งโกดัง", () => {
  const r = briefTrack(FEED, "48");
  assert.equal(r.found, 0);
});

it("ไม่ใส่เลขมา = บอกว่าขาดอะไร", () => {
  assert.ok(briefTrack(FEED, "").error);
  assert.ok(briefTrack(FEED, null).error);
});

it("tail6 — เลขสั้นกว่า 6 คืนทั้งตัว", () => {
  assert.equal(tail6("SF1588047242488"), "242488");
  assert.equal(tail6("123"), "123");
  assert.equal(tail6(null), "");
});

console.log("\n📦 กล่องแตก (วัดจากของจริง PR1156)");

it("🔴 ท้าย 6 ตัวของกล่องแตก ต้องไม่ติด -3/3 มาด้วย (พูดแล้วงง)", () => {
  /* ของจริง: SF1580047242488-3/3 · เอา 6 ตัวท้ายดิบๆ ได้ "72-3/3" */
  assert.equal(tail6("SF1580047242488-3/3"), "242488");
  assert.equal(tail6("79153443042225-4/7"), "042225");
});

it("บอกเลขใบของชุดแยกต่างหาก", () => {
  assert.equal(pieceOf("SF1580047242488-3/3"), "3/3");
  assert.equal(pieceOf("79153443042225-4/7"), "4/7");
  assert.equal(pieceOf("1796866672"), null, "ใบเดี่ยวไม่มีเลขใบ");
});

it("ชุดเสียงพูดมีทั้งท้าย6 และเลขใบ", () => {
  const feed = { jobs: [{ tracking: "SF1580047242488-3/3", memberCode: "PR1156", location: "C0102", boxes: 1 }] };
  const r = briefWarehouse(feed, "PR1156");
  assert.deepEqual(r.ของที่อยู่บนชั้น, [{ ชั้น: "C0102", ท้าย6: "242488", ใบที่: "3/3", กล่อง: 1 }]);
});

it("🔴 กล่องแตกของชุดเดียวกันอยู่คนละชั้นได้ — ต้องบอกครบ", () => {
  /* ของจริง PR1156: ชุด …042225 กระจายอยู่ C0104 (4 ใบ) กับ C0202 (2 ใบ) */
  const feed = { jobs: [
    { tracking: "79153443042225-4/7", memberCode: "PR1156", location: "C0104", boxes: 1, arrivedAt: "2026-12-18" },
    { tracking: "79153443042225-1/7", memberCode: "PR1156", location: "C0202", boxes: 1, arrivedAt: "2026-12-18" },
  ] };
  const r = briefTrack(feed, "042225");
  assert.equal(r.เจอ, "2 ใบ");
  assert.equal(r.อยู่บนชั้น.length, 2);
  assert.deepEqual(r.อยู่บนชั้น.map((x) => x.ชั้น).sort(), ["C0104", "C0202"]);
});

console.log("\n🎙 เสียงพูดแทรกช่องว่าง (ภูมเจอจริง 12-19)");

it("🔴 พูด 552111 แต่เสียงจับได้ 552 111 = ต้องหาเจอ", () => {
  const feed = { jobs: [{ tracking: "SF1234552111", memberCode: "PR9", location: "A0101", boxes: 1, arrivedAt: "2026-12-18" }] };
  const r = briefTrack(feed, "552 111");
  assert.equal(r.เจอ, "1 ใบ");
  assert.deepEqual(r.แทรคเต็ม, ["SF1234552111"]);
});

it("เสียงแทรกช่องว่างหลายจุด", () => {
  assert.equal(cleanTrack("55 2 11 1"), "552111");
  assert.equal(cleanTrack("SF 158 004 724 2488"), "SF1580047242488");
});

it("ขีด / จุด / ลูกน้ำ ที่เสียงแทรกมา ก็ล้างออก", () => {
  assert.equal(cleanTrack("552-111"), "552111");
  assert.equal(cleanTrack("552.111"), "552111");
  assert.equal(cleanTrack("552,111"), "552111");
});

it("ตัวเลขไทยก็อ่านได้", () => {
  assert.equal(cleanTrack("๕๕๒๑๑๑"), "552111");
  assert.equal(cleanTrack("๕๕๒ ๑๑๑"), "552111");
});

it("🪤 เลขใบของกล่องแตกไม่โดนล้างทิ้ง", () => {
  assert.equal(cleanTrack("SF123-3/3"), "SF123-3/3");
  assert.equal(cleanTrack("SF 123 - 3 / 3"), "SF123-3/3", "เสียงแทรกช่องว่างรอบขีดด้วย");
  assert.equal(tail6("SF1580047242488 - 3/3"), "242488");
});

it("ตัวพิมพ์เล็กก็ได้", () => {
  assert.equal(cleanTrack("sf123"), "SF123");
});

it("ว่าง/null = ว่าง ไม่พัง", () => {
  assert.equal(cleanTrack(""), "");
  assert.equal(cleanTrack(null), "");
  assert.equal(cleanTrack(undefined), "");
});

it("🔴 เลขในฐานที่มีช่องว่างปนตอนคีย์ ก็ยังหาเจอ", () => {
  const feed = { jobs: [{ tracking: "SF 1234 552111", memberCode: "PR9", location: "A0101", boxes: 1 }] };
  const r = briefTrack(feed, "552111");
  assert.equal(r.เจอ, "1 ใบ");
});

console.log("\n🧺 ถามหลายรายพร้อมกัน");

it("แยกรหัสหลายตัว คั่นจุลภาคหรือเว้นวรรค", () => {
  assert.deepEqual(splitPrs("PR1156, PR1223"), ["PR1156", "PR1223"]);
  assert.deepEqual(splitPrs("pr1156 pr1223"), ["PR1156", "PR1223"]);
  assert.deepEqual(splitPrs("PR1156,PR1156"), ["PR1156"], "ซ้ำนับครั้งเดียว");
  assert.deepEqual(splitPrs(""), []);
});

it("ถาม 2 รายพร้อมกัน = แยกให้ทีละราย ไม่ปนกัน", () => {
  const feed = { jobs: [
    { tracking: "T1", memberCode: "PR1156", location: "C0102", boxes: 1, arrivedAt: "2026-12-18" },
    { tracking: "T2", memberCode: "PR1223", location: "A0501", boxes: 2, arrivedAt: "2026-12-18" },
    { tracking: "T3", memberCode: "PR1223", location: "", boxes: 1, arrivedAt: null },
  ] };
  const r = briefWarehouse(feed, "PR1156, PR1223");
  assert.deepEqual(r.ถามหลายราย, ["PR1156", "PR1223"]);
  assert.equal(r.รายละเอียด.length, 2);
  assert.equal(r.รายละเอียด[0].รหัส, "PR1156");
  assert.equal(r.รายละเอียด[0].อยู่บนชั้นแล้ว, 1);
  assert.equal(r.รายละเอียด[1].อยู่บนชั้นแล้ว, 1);
  assert.equal(r.รายละเอียด[1].ยังไม่มีชั้น, 1);
});

it("🔴 รายที่ไม่มีของ ต้องบอกด้วย ไม่ใช่หายไปเฉยๆ", () => {
  const feed = { jobs: [{ tracking: "T1", memberCode: "PR1156", location: "C0102", boxes: 1 }] };
  const r = briefWarehouse(feed, "PR1156, PR9999");
  assert.equal(r.รายละเอียด.length, 2);
  assert.equal(r.รายละเอียด[1].รหัส, "PR9999");
  assert.ok(r.รายละเอียด[1].ไม่มีของบนชั้น);
});

it("ถามรายเดียวยังได้ทรงเดิม (ไม่พังของเก่า)", () => {
  const feed = { jobs: [{ tracking: "T1", memberCode: "PR1156", location: "C0102", boxes: 1 }] };
  const r = briefWarehouse(feed, "PR1156");
  assert.equal(r.ทั้งหมด, 1);
  assert.equal(r.ถามหลายราย, undefined);
});

it("ค้นแทรคหลายเลขพร้อมกัน", () => {
  const feed = { jobs: [
    { tracking: "SF111222", memberCode: "PR1", location: "A0101", boxes: 1, arrivedAt: "2026-12-01" },
    { tracking: "SF333444", memberCode: "PR2", location: "", boxes: 1, arrivedAt: null },
  ] };
  const r = briefTrack(feed, "111222, 333444");
  assert.equal(r.ถามหลายเลข, 2);
  assert.equal(r.รายละเอียด[0].รหัสลูกค้า, "PR1");
  assert.equal(r.รายละเอียด[1].ครบไหม, "ยังไม่ครบ");
});

it("🔴 เลขเดียวที่เสียงแทรกช่องว่าง ต้องไม่ถูกหั่นเป็นหลายเลข", () => {
  const feed = { jobs: [{ tracking: "SF1234552111", memberCode: "PR9", location: "A0101", boxes: 1 }] };
  const r = briefTrack(feed, "552 111");
  assert.equal(r.ถามหลายเลข, undefined, "ช่องว่างไม่ใช่ตัวคั่น");
  assert.equal(r.เจอ, "1 ใบ");
});

console.log("\n📋 สถานะงาน — เลขย่อต้องถูก (ภูมเจอ 12-19)");

it("🔴 ส่งเลขย่อไปให้สมอง ไม่ให้มันย่อเอง", () => {
  const r = briefJobStatus({ jobStatus: { ok:true, asked:"PR168", total:1, summary:"เข้าโกดังจีน",
    pieces:[{ tracking:"SF1586650891809-2/2", boxes:1, now:"เข้าโกดังจีน", steps:[] }] }});
  assert.equal(r.latest[0].ท้าย6, "891809", "ของจริงที่ภูมเจอ — เคยพูดผิดเป็น 1809");
  assert.equal(r.latest[0].ใบที่, "2/2");
  assert.equal(r.latest[0].tracking, "SF1586650891809-2/2", "เลขเต็มยังอยู่");
});

it("มีวิธีตอบกำกับ ห้ามย่อเอง", () => {
  const r = briefJobStatus({ jobStatus: { ok:true, total:1,
    pieces:[{ tracking:"79055599897463", boxes:1, steps:[] }] }});
  assert.match(r.วิธีตอบ, /ห้ามย่อเลขเต็มเอง/);
  assert.equal(r.latest[0].ท้าย6, "897463");
});

it("ไม่เจอในระบบ = ไม่มี latest ไม่พัง", () => {
  const r = briefJobStatus({ jobStatus: { ok:true, total:0 } });
  assert.equal(r.found, 0);
});

it("อ่านไม่ได้ = บอกตรงๆ", () => {
  assert.ok(briefJobStatus({ jobStatus: { ok:false, error:"พัง" } }).error);
  assert.ok(briefJobStatus({}).error);
});

console.log("\n" + (fail ? "❌ " : "✅ ") + pass + " ผ่าน · " + fail + " ตก\n");
process.exitCode = fail ? 1 : 0;
