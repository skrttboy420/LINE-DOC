// เทสสมุดสาขาขนส่ง — ภูม 2026-12-11
const assert = require("assert");
const CB = require("./carrier-branch");

let pass = 0, fail = 0;
function ok(name, fn) {
  try { fn(); pass++; console.log("  ✓ " + name); }
  catch (e) { fail++; console.log("  ✗ " + name + "\n      " + (e && e.message)); }
}

/* โกดัง Pacred ของจริง (สมุทรสาคร) */
const WH = { lat: 13.7109246, lng: 100.3241082 };
/* 3 หมุดจริงไว้ทดสอบ: ใกล้โกดัง · กลางเมือง · ไกล */
const NEAR = { name: "สาขาพระราม 2", lat: 13.6800, lng: 100.3600 };   // ~5 กม.
const MID = { name: "สาขาบางนา", lat: 13.6680, lng: 100.6050 };       // ~31 กม.
const FAR = { name: "สาขาเชียงใหม่", lat: 18.7883, lng: 98.9853 };     // ~570 กม.

console.log("\n📦 สมุดสาขาขนส่ง");

/* ── คีย์ของเจ้าขนส่ง ── */
ok("ชื่อเจ้าที่ช่องว่าง/ตัวพิมพ์ต่างกัน = เจ้าเดียวกัน", () => {
  assert.equal(CB.carrierKey("ธนามัย"), CB.carrierKey("  ธนามัย  "));
  assert.equal(CB.carrierKey("NIM EXPRESS"), CB.carrierKey("nim express"));
  assert.equal(CB.carrierKey("ธนามัย  ขนส่ง"), CB.carrierKey("ธนามัย ขนส่ง"));
});
ok("ชื่อว่าง = ไม่มีคีย์", () => {
  assert.equal(CB.carrierKey(""), "");
  assert.equal(CB.carrierKey(null), "");
  assert.equal(CB.carrierKey("   "), "");
});
ok("🪤 ไม่ตัดคำว่า 'ขนส่ง' ทิ้ง — 'ขนส่ง เอส.พี.สุภาภัณฑ์' เป็นชื่อจริงของเจ้า", () => {
  assert.notEqual(CB.carrierKey("ขนส่ง เอส.พี.สุภาภัณฑ์"), CB.carrierKey("เอส.พี.สุภาภัณฑ์"));
});

/* ── ด่านหมุด ── */
ok("หมุดนอกประเทศไทยไม่รับ", () => {
  assert.equal(CB.cleanBranch({ name: "ปักกิ่ง", lat: 39.9, lng: 116.4 }), null);
  assert.equal(CB.cleanBranch({ name: "กลางทะเล", lat: 0, lng: 0 }), null);
});
ok("หมุดในไทยรับ + ตัดทศนิยมเหลือ 7 ตำแหน่ง", () => {
  const b = CB.cleanBranch({ name: "x", lat: 13.123456789, lng: 100.987654321 });
  assert.equal(b.lat, 13.1234568);
  assert.equal(b.lng, 100.9876543);
});
ok("ไม่มีชื่อสาขา = ใส่ว่า 'สาขา' ให้ ไม่ทิ้งหมุด", () => {
  assert.equal(CB.cleanBranch({ lat: 13.7, lng: 100.5 }).name, "สาขา");
});
ok("ของเน่าไม่ล้ม", () => {
  assert.equal(CB.cleanBranch(null), null);
  assert.equal(CB.cleanBranch("ธนามัย"), null);
  assert.equal(CB.cleanBranch({ name: "x", lat: "abc", lng: "def" }), null);
});

/* ── ล้างสมุดทั้งเล่ม ── */
ok("เล่มที่อ่านมาจากฐานถูกล้างก่อนใช้เสมอ", () => {
  const book = CB.cleanBook({
    "ธนามัย": { label: "ธนามัย", branches: [NEAR, { name: "เน่า", lat: 99, lng: 99 }] },
    "เจ้าที่หมุดพังหมด": { label: "x", branches: [{ lat: 0, lng: 0 }] },
    "ไม่มี branches": { label: "y" },
  });
  assert.deepEqual(Object.keys(book), ["ธนามัย"]);
  assert.equal(book["ธนามัย"].branches.length, 1);
});
ok("ของเน่าทั้งเล่ม = เล่มเปล่า ไม่โยน error", () => {
  assert.deepEqual(CB.cleanBook(null), {});
  assert.deepEqual(CB.cleanBook("อะไรก็ไม่รู้"), {});
  assert.deepEqual(CB.cleanBook([]), {});
});

/* ── 🔑 กฎของภูม: สาขาไหนใกล้โกดังสุด ── */
ok("🔑 หลายสาขา = เลือกสาขาที่ใกล้โกดังสุด (กฎภูม 11/12)", () => {
  const b = CB.nearestBranch([FAR, MID, NEAR], WH);
  assert.equal(b.name, "สาขาพระราม 2");
  assert.ok(b.km < 10, "ควรบอกระยะด้วย ได้ " + b.km);
});
ok("สลับลำดับในเล่มแล้วยังได้สาขาเดิม", () => {
  assert.equal(CB.nearestBranch([NEAR, FAR, MID], WH).name, "สาขาพระราม 2");
  assert.equal(CB.nearestBranch([MID, NEAR, FAR], WH).name, "สาขาพระราม 2");
});
ok("ไม่มีสาขา = null", () => {
  assert.equal(CB.nearestBranch([], WH), null);
  assert.equal(CB.nearestBranch(null, WH), null);
});
ok("🪤 โกดังยังไม่ปักหมุด = เอาสาขาแรกไปก่อน (ดีกว่าไม่มีหมุดเลย) แต่บอกว่าวัดระยะไม่ได้", () => {
  const b = CB.nearestBranch([MID, NEAR], null);
  assert.equal(b.name, "สาขาบางนา");
  assert.equal(b.km, null);
});

/* ── หาสาขาของเจ้าหนึ่ง ── */
ok("เจ้าที่ยังไม่ปักหมุด = null (ไม่ใช่ error)", () => {
  assert.equal(CB.branchFor({}, "ธนามัย", WH), null);
  assert.equal(CB.branchFor(null, "ธนามัย", WH), null);
  assert.equal(CB.branchFor({}, "", WH), null);
});
ok("เจ้าที่ปักแล้ว = ได้สาขาใกล้สุด แม้ชื่อที่ส่งมาจะมีช่องว่างเกิน", () => {
  const book = CB.putBranch({}, "ธนามัย", NEAR);
  assert.equal(CB.branchFor(book, "  ธนามัย ", WH).name, "สาขาพระราม 2");
});

/* ── เพิ่ม / แก้ / ลบ ── */
ok("ปักสาขาใหม่แล้วอยู่ในเล่ม พร้อมชื่อเจ้าตามที่พิมพ์", () => {
  const book = CB.putBranch({}, "ธนามัย", NEAR);
  assert.equal(book[CB.carrierKey("ธนามัย")].label, "ธนามัย");
  assert.equal(book[CB.carrierKey("ธนามัย")].branches.length, 1);
});
ok("🪤 ปักชื่อสาขาเดิมซ้ำ = แก้หมุดเดิม ไม่ใช่แถวงอก", () => {
  let book = CB.putBranch({}, "ธนามัย", NEAR);
  book = CB.putBranch(book, "ธนามัย", { name: "สาขาพระราม 2", lat: 13.70, lng: 100.40 });
  const br = book[CB.carrierKey("ธนามัย")].branches;
  assert.equal(br.length, 1);
  assert.equal(br[0].lat, 13.7);
});
ok("1 เจ้าหลายสาขาได้", () => {
  let book = CB.putBranch({}, "ธนามัย", NEAR);
  book = CB.putBranch(book, "ธนามัย", MID);
  assert.equal(book[CB.carrierKey("ธนามัย")].branches.length, 2);
});
ok("ปักของเน่า = โยน error บอกเหตุ ไม่เขียนลงเล่ม", () => {
  assert.throws(() => CB.putBranch({}, "ธนามัย", { name: "x", lat: 99, lng: 99 }), /ไม่ถูกต้อง/);
  assert.throws(() => CB.putBranch({}, "", NEAR), /เจ้าไหน/);
});
ok("ปักแล้วเล่มเดิมไม่ถูกแก้ (คืนเล่มใหม่)", () => {
  const a = {};
  const b = CB.putBranch(a, "ธนามัย", NEAR);
  assert.deepEqual(a, {});
  assert.ok(Object.keys(b).length === 1);
});
ok("ลบสาขาสุดท้าย = เจ้านั้นหลุดจากเล่ม (กลับเป็นยังไม่ปักหมุด)", () => {
  let book = CB.putBranch({}, "ธนามัย", NEAR);
  book = CB.removeBranch(book, "ธนามัย", "สาขาพระราม 2");
  assert.deepEqual(book, {});
});
ok("ลบสาขาที่ไม่มี = เล่มเหมือนเดิม ไม่ล้ม", () => {
  const book = CB.putBranch({}, "ธนามัย", NEAR);
  assert.equal(Object.keys(CB.removeBranch(book, "ธนามัย", "ไม่มีสาขานี้")).length, 1);
  assert.deepEqual(CB.removeBranch({}, "ไม่มีเจ้านี้", "x"), {});
});

/* ── รายการบนจอ ── */
ok("🔑 เรียง: ยังไม่ปักขึ้นก่อน แล้วงานเยอะก่อน", () => {
  const book = CB.putBranch({}, "ปักแล้ว", NEAR);
  const rows = CB.carrierDesk(book, { "ปักแล้ว": 99, "ยังไม่ปัก ก": 5, "ยังไม่ปัก ข": 40 }, WH);
  assert.deepEqual(rows.map((r) => r.label), ["ยังไม่ปัก ข", "ยังไม่ปัก ก", "ปักแล้ว"]);
  assert.equal(rows[0].pinned, false);
  assert.equal(rows[2].pinned, true);
});
ok("เจ้าที่ปักไว้แล้วแต่วันนี้ไม่มีงาน ยังขึ้นให้เห็น (จะได้แก้หมุดได้)", () => {
  const book = CB.putBranch({}, "ธนามัย", NEAR);
  const rows = CB.carrierDesk(book, {}, WH);
  assert.equal(rows.length, 1);
  assert.equal(rows[0].jobs, 0);
  assert.equal(rows[0].nearest.name, "สาขาพระราม 2");
});
ok("ชื่อเจ้าสะกดต่างกันเล็กน้อย = รวมเป็นแถวเดียว งานบวกกัน", () => {
  const rows = CB.carrierDesk({}, { "ธนามัย": 10, " ธนามัย ": 7 }, WH);
  assert.equal(rows.length, 1);
  assert.equal(rows[0].jobs, 17);
});
ok("สมุดเปล่า + ไม่มีงาน = ไม่มีแถว ไม่ล้ม", () => {
  assert.deepEqual(CB.carrierDesk({}, {}, WH), []);
  assert.deepEqual(CB.carrierDesk(null, null, null), []);
});
ok("แถวที่ปักแล้วบอกสาขาใกล้สุด + ระยะจากโกดัง", () => {
  let book = CB.putBranch({}, "ธนามัย", FAR);
  book = CB.putBranch(book, "ธนามัย", NEAR);
  const rows = CB.carrierDesk(book, { "ธนามัย": 3 }, WH);
  assert.equal(rows[0].nearest.name, "สาขาพระราม 2");
  assert.equal(rows[0].branches.length, 2);
  assert.ok(rows[0].nearest.km < 10);
});

console.log(`\n${fail ? "❌" : "✅"} carrier-branch: ${pass} pass, ${fail} fail`);
if (fail) process.exit(1);
