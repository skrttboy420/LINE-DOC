// เทสสมุดเขต "ติดกันไหม" — ภูม 2026-12-11
const assert = require("assert");
const DN = require("./district-near");
const BOOK = require("./district-near.json");

let pass = 0, fail = 0;
function ok(name, fn) {
  try { fn(); pass++; console.log("  ✓ " + name); }
  catch (e) { fail++; console.log("  ✗ " + name + "\n      " + (e && e.message)); }
}

const idx = DN.openBook(BOOK);
/** จุดสมมุติที่ "อยู่กลางเขตนั้น" — ใช้หมุดกลางเขตจากสมุดจริง */
function at(name, prov) {
  const row = idx.find(name, prov);
  if (!row) throw new Error("ไม่มีเขต " + name + " ในสมุด");
  return { lat: row.lat, lng: row.lng, district: name, province: prov || row.prov };
}
const near = (a, b, o) => DN.sameZone(a, b, idx, o);

console.log("\n🗺 สมุดเขต (ติดกันไหม)");

/* ── ล้างชื่อ ── */
ok("ตัดคำนำหน้าเขต/อำเภอ/แขวงออก", () => {
  assert.equal(DN.normName("เขตมีนบุรี"), "มีนบุรี");
  assert.equal(DN.normName("อำเภอบางกรวย"), "บางกรวย");
  assert.equal(DN.normName("อ.ปากเกร็ด"), "ปากเกร็ด");
  assert.equal(DN.normName("  ลาดกระบัง  "), "ลาดกระบัง");
  assert.equal(DN.normName("-"), "");
  assert.equal(DN.normName(null), "");
});
ok("กรุงเทพทุกแบบ = กรุงเทพมหานคร", () => {
  assert.equal(DN.normProv("กรุงเทพ"), "กรุงเทพมหานคร");
  assert.equal(DN.normProv("กรุงเทพฯ"), "กรุงเทพมหานคร");
  assert.equal(DN.normProv("จังหวัดกรุงเทพมหานคร"), "กรุงเทพมหานคร");
  assert.equal(DN.normProv("กทม."), "กรุงเทพมหานคร");
  assert.equal(DN.normProv("Bangkok"), "กรุงเทพมหานคร");
  assert.equal(DN.normProv("จ.นนทบุรี"), "นนทบุรี");
});

/* ── สมุดจริง ── */
ok("สมุดมีครบ กทม. 50 เขต", () => {
  const bkk = idx.all().filter((id) => id.endsWith("|กรุงเทพมหานคร"));
  assert.equal(bkk.length, 50);
});
ok("หาเขตเจอทั้งที่มีและไม่มีคำนำหน้า", () => {
  assert.ok(idx.find("เขตมีนบุรี", "กรุงเทพ"));
  assert.ok(idx.find("มีนบุรี", "กรุงเทพมหานคร"));
  assert.equal(idx.find("ไม่มีเขตนี้จริงๆ", "กรุงเทพ"), null);
});
ok("🪤 ชื่อซ้ำข้ามจังหวัด แยกด้วยจังหวัด", () => {
  const a = idx.find("เมืองนนทบุรี", "นนทบุรี");
  const b = idx.find("เมืองสมุทรปราการ", "สมุทรปราการ");
  assert.ok(a && b && a.id !== b.id);
});
ok("🪤 ชื่อซ้ำ + ไม่รู้จังหวัด → เลือกอันที่ใกล้จุดนั้นสุด", () => {
  const sp = idx.find("เมืองสมุทรปราการ", "สมุทรปราการ");
  const got = idx.find("เมืองสมุทรปราการ", "", { lat: sp.lat, lng: sp.lng });
  assert.equal(got.id, sp.id);
});

/* ── นับ "ต่อ" ── */
ok("เขตเดียวกัน = 0 ต่อ · ขอบชนกัน = 1 ต่อ", () => {
  const m = idx.find("มีนบุรี", "กรุงเทพ").id;
  assert.equal(idx.hops(m, m), 0);
  assert.equal(idx.hops(m, idx.find("ลาดกระบัง", "กรุงเทพ").id), 1);
});
ok("คนละฟากเมือง = เกิน 2 ต่อ", () => {
  const a = idx.find("บางขุนเทียน", "กรุงเทพ").id;
  const b = idx.find("ตลิ่งชัน", "กรุงเทพ").id;
  assert.ok(idx.hops(a, b, 2) < 0, "บางขุนเทียน↔ตลิ่งชัน ไม่ควรถึงกันใน 2 ต่อ");
});

/* ── 🔑 กติกาของภูม — คู่ที่ "ควรไปด้วยกัน" ── */
ok("ตลิ่งชัน ↔ บางกรวย ไปด้วยกัน (ภูมทักเองว่าควรอยู่ช่วงเดียวกัน)", () => {
  const r = near(at("ตลิ่งชัน", "กรุงเทพมหานคร"), at("บางกรวย", "นนทบุรี"));
  assert.ok(r.same, r.why);
});
ok("มีนบุรี ↔ ลาดกระบัง ไปด้วยกัน (ภูมทักเองว่าอยู่ใกล้กัน)", () => {
  assert.ok(near(at("มีนบุรี", "กรุงเทพมหานคร"), at("ลาดกระบัง", "กรุงเทพมหานคร")).same);
});
ok("คลองสามวา ↔ มีนบุรี · บางแค ↔ ภาษีเจริญ ไปด้วยกัน", () => {
  assert.ok(near(at("คลองสามวา", "กรุงเทพมหานคร"), at("มีนบุรี", "กรุงเทพมหานคร")).same);
  assert.ok(near(at("บางแค", "กรุงเทพมหานคร"), at("ภาษีเจริญ", "กรุงเทพมหานคร")).same);
});
ok("🔑 กทม.ชั้นนอก พ่วงจังหวัดรอบๆ ได้ — ทุ่งครุ↔พระประแดง · ประเวศ↔บางพลี · บางนา↔เมืองสมุทรปราการ", () => {
  assert.ok(near(at("ทุ่งครุ", "กรุงเทพมหานคร"), at("พระประแดง", "สมุทรปราการ")).same);
  assert.ok(near(at("ประเวศ", "กรุงเทพมหานคร"), at("บางพลี", "สมุทรปราการ")).same);
  assert.ok(near(at("บางนา", "กรุงเทพมหานคร"), at("เมืองสมุทรปราการ", "สมุทรปราการ")).same);
});
ok("🔑 ขอบติดกันแต่ไกลกว่า 12 กม. ก็ยังไปด้วยกัน — หนองจอก↔ลาดกระบัง 13.9 · บางขุนเทียน↔เมืองสมุทรสาคร 20.1", () => {
  const a = near(at("หนองจอก", "กรุงเทพมหานคร"), at("ลาดกระบัง", "กรุงเทพมหานคร"));
  const b = near(at("บางขุนเทียน", "กรุงเทพมหานคร"), at("เมืองสมุทรสาคร", "สมุทรสาคร"));
  assert.ok(a.same && a.km > 12, "หนองจอก↔ลาดกระบัง: " + a.why);
  assert.ok(b.same && b.km > 12, "บางขุนเทียน↔สมุทรสาคร: " + b.why);
});
ok("ห่าง 2 เขตแต่ยังไม่ไกล = พ่วงได้ (บางเขน↔ปากเกร็ด · ธัญบุรี↔คลองสามวา)", () => {
  const a = near(at("บางเขน", "กรุงเทพมหานคร"), at("ปากเกร็ด", "นนทบุรี"));
  const b = near(at("ธัญบุรี", "ปทุมธานี"), at("คลองสามวา", "กรุงเทพมหานคร"));
  assert.equal(a.hops, 2, a.why); assert.ok(a.same, a.why);
  assert.equal(b.hops, 2, b.why); assert.ok(b.same, b.why);
});

/* ── 🔑 กติกาของภูม — คู่ที่ "ไม่ควรไปด้วยกัน" ── */
ok("🔑 บางขุนเทียน ↔ ตลิ่งชัน แยกเที่ยว (ภูม: *'มันคนละฟากกันเลย'*)", () => {
  const r = near(at("บางขุนเทียน", "กรุงเทพมหานคร"), at("ตลิ่งชัน", "กรุงเทพมหานคร"));
  assert.ok(!r.same, r.why);
});
ok("บางขุนเทียน ↔ บางพลี · คลองสามวา ↔ ปากเกร็ด แยกเที่ยว (3 ต่อ · 26-33 กม.)", () => {
  assert.ok(!near(at("บางขุนเทียน", "กรุงเทพมหานคร"), at("บางพลี", "สมุทรปราการ")).same);
  assert.ok(!near(at("คลองสามวา", "กรุงเทพมหานคร"), at("ปากเกร็ด", "นนทบุรี")).same);
});
ok("ห่าง 2 เขตแต่ไกลเกิน = แยก (ธัญบุรี↔ปากเกร็ด 30.9 กม.)", () => {
  const r = near(at("ธัญบุรี", "ปทุมธานี"), at("ปากเกร็ด", "นนทบุรี"));
  assert.equal(r.hops, 2, r.why);
  assert.ok(!r.same, r.why);
});

/* ── ไม่รู้เขต → กลับไปใช้ระยะ ── */
ok("ไม่มีชื่อเขต → ตัดสินด้วยระยะอย่างเดียว", () => {
  const a = { lat: 13.75, lng: 100.50 };
  const b = { lat: 13.78, lng: 100.52 };               // ~3.9 กม.
  const c = { lat: 14.10, lng: 100.90 };               // ~55 กม.
  assert.ok(near(a, b).same);
  assert.ok(!near(a, c).same);
  assert.ok(near(a, b).why.indexOf("ไม่รู้เขต") >= 0);
});
ok("เขตที่ไม่มีในสมุด (ต่างจังหวัดไกล) → ใช้ระยะ ไม่พัง", () => {
  const a = { lat: 18.78, lng: 98.98, district: "เมืองเชียงใหม่", province: "เชียงใหม่" };
  const b = { lat: 18.80, lng: 99.00, district: "สันทราย", province: "เชียงใหม่" };
  const r = near(a, b);
  assert.ok(r.same, r.why);
});
ok("🪤 คนละเขตไกลกัน แต่จุดจริงอยู่ติดรั้วกัน → ยังไปด้วยกัน", () => {
  const A = idx.find("บางขุนเทียน", "กรุงเทพ"), B = idx.find("ตลิ่งชัน", "กรุงเทพ");
  /* จับ 2 จุดมาไว้ชิดกัน (ห่าง ~1 กม.) แต่ติดป้ายคนละเขตที่ห่างกัน 3 ต่อ */
  const a = { lat: 13.700, lng: 100.400, district: "บางขุนเทียน", province: "กรุงเทพมหานคร" };
  const b = { lat: 13.706, lng: 100.405, district: "ตลิ่งชัน", province: "กรุงเทพมหานคร" };
  assert.ok(A && B);
  assert.ok(near(a, b).same, near(a, b).why);
});

/* ── ปรับตัวเลขได้ ── */
ok("บีบ hop1Km ลง → คู่ที่ขอบติดกันแต่ไกล ถูกแยก", () => {
  const a = at("บางขุนเทียน", "กรุงเทพมหานคร"), b = at("เมืองสมุทรสาคร", "สมุทรสาคร");
  assert.ok(near(a, b).same);
  assert.ok(!near(a, b, { hop1Km: 10 }).same);
});
ok("ขยาย hopKm → คู่ 2 ต่อที่เคยตก ผ่านได้", () => {
  const a = at("ธัญบุรี", "ปทุมธานี"), b = at("ปากเกร็ด", "นนทบุรี");
  assert.ok(!near(a, b).same);
  assert.ok(near(a, b, { hopKm: 40 }).same);
});

/* ── ทนทาน ── */
ok("สมุดว่าง/พัง → ไม่ล้ม ใช้ระยะแทน", () => {
  const empty = DN.openBook(null);
  assert.equal(empty.size, 0);
  const r = DN.sameZone(
    { lat: 13.75, lng: 100.5, district: "มีนบุรี", province: "กรุงเทพมหานคร" },
    { lat: 13.76, lng: 100.5, district: "ลาดกระบัง", province: "กรุงเทพมหานคร" },
    empty, null);
  assert.ok(r.same, r.why);
});
ok("ทุกคำตอบมีคำอธิบายให้คนอ่าน", () => {
  const r1 = near(at("มีนบุรี", "กรุงเทพมหานคร"), at("ลาดกระบัง", "กรุงเทพมหานคร"));
  const r2 = near(at("บางขุนเทียน", "กรุงเทพมหานคร"), at("ตลิ่งชัน", "กรุงเทพมหานคร"));
  assert.ok(r1.why && r1.why.length > 5);
  assert.ok(r2.why && r2.why.length > 5);
});
ok("ทุกเขตในสมุดมีหมุดกลางที่อยู่ในไทย", () => {
  for (const id of idx.all()) {
    const r = idx.get(id);
    assert.ok(r.lat > 5.5 && r.lat < 20.6, id + " lat=" + r.lat);
    assert.ok(r.lng > 97.3 && r.lng < 105.7, id + " lng=" + r.lng);
  }
});
ok("ตาราง 'ติดกับ' สมมาตร — ก ติด ข แล้ว ข ต้องติด ก", () => {
  for (const id of idx.all()) {
    for (const other of idx.get(id).near) {
      const o = idx.get(other);
      assert.ok(o, id + " ชี้ไป " + other + " ที่ไม่มีในสมุด");
      assert.ok(o.near.indexOf(id) >= 0, other + " ไม่ได้ชี้กลับมา " + id);
    }
  }
});
ok("ไม่มีเขตไหนในสมุดเป็นเกาะโดดๆ ใน กทม./ปริมณฑล", () => {
  const core = ["กรุงเทพมหานคร", "นนทบุรี", "ปทุมธานี", "สมุทรปราการ", "สมุทรสาคร", "นครปฐม"];
  const lonely = idx.all().filter((id) => core.indexOf(idx.get(id).prov) >= 0 && !idx.get(id).near.length);
  assert.equal(lonely.length, 0, "เขตที่ไม่ติดใครเลย: " + lonely.join(", "));
});

console.log(`\n${fail ? "❌" : "✅"} district-near: ${pass} pass, ${fail} fail`);
if (fail) process.exit(1);
