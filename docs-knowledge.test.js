// ยามเอกสารความรู้ — เลขในเอกสารต้องตรงกับโค้ดจริงเสมอ
// ภูม 2026-12-12: เอาไปให้ AI อีกตัวช่วยวางแผน/สรุปงาน ⇒ เลขผิด = AI แนะนำผิด
//
// 🪤 ยามรุ่นแรกเขียนข้อความที่ต้องเจอไว้ตายตัว ("12 กม.") ⇒ เปลี่ยนค่าในโค้ดแล้ว
//    ยามยังหาข้อความเดิมเจอ = เขียว ทั้งที่เอกสารเก่าไปแล้ว
//    ⇒ ต้อง **สร้างข้อความจากค่าจริง** ทุกตัว (พิสูจน์แล้วว่าแก้โค้ดเป็น 15 แล้วยามล้มจริง)
const assert = require("node:assert/strict");
const fs = require("node:fs");
const t = require("./trip-plan");

let pass = 0, fail = 0;
function it(name, fn) {
  try { fn(); pass += 1; console.log("  ✓ " + name); }
  catch (e) { fail += 1; console.error("  ✗ " + name + "\n    " + (e && e.message)); }
}

const DOC = "docs/ความรู้ระบบวางแผนจัดส่ง.md";
const doc = fs.readFileSync(DOC, "utf8");
/** เลขคั่นหลักพันแบบที่เขียนในเอกสาร (1800 → "1,800") */
const comma = (n) => String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ",");

console.log("📘 เอกสารความรู้ระบบวางแผนจัดส่ง");

it("เอกสารมีอยู่จริงและไม่ว่าง", () => {
  assert.ok(doc.length > 2000, "เอกสารสั้นผิดปกติ");
});

it("🔴 ตัวเลขกติกาในเอกสาร = ค่าจริงในโค้ด (ข้อความสร้างจากค่าจริง ไม่ hardcode)", () => {
  const d = t.PLAN_DEFAULTS;
  const must = [
    [`${t.NEAR_KM} กม.`,          "ระยะเขตติดกัน"],
    [`${d.maxStops} จุด`,          "จุดต่อเที่ยว"],
    [`${d.maxHours} ชั่วโมง`,      "เพดานชั่วโมง"],
    [`${d.kmh} กม./ชม.`,           "ความเร็วเฉลี่ย"],
    [`${d.minPerStop} นาที`,       "เวลาต่อจุด"],
    [`${t.ROAD_FACTOR}`,           "ตัวคูณถนนจริง"],
    [`${t.DISTRICT_MIN_JOBS} ใบ`,  "ขั้นต่ำงานในเขต"],
    [`${Math.round(t.DISTRICT_OWNER_MIN_SHARE * 100)}%`, "เกณฑ์ถือเกินครึ่ง"],
  ];
  for (const [text, what] of must) {
    assert.ok(doc.includes(text), `${what}: เอกสารไม่มี "${text}" — ค่าในโค้ดเปลี่ยนแล้ว ต้องแก้เอกสารตาม`);
  }
});

it("🔴 สูตรคิดเวลาในเอกสาร ให้ผลเท่าโค้ดจริง", () => {
  const d = t.PLAN_DEFAULTS;
  /* สูตรที่เอกสารเขียน: (กม. × ตัวคูณ) ÷ ความเร็ว + (จุด × นาที ÷ 60) */
  const docFormula = (km, stops) => (km * t.ROAD_FACTOR) / d.kmh + (stops * d.minPerStop) / 60;
  for (const [km, stops] of [[30, 8], [55.7, 12], [119, 15]]) {
    assert.ok(Math.abs(docFormula(km, stops) - t.estHours(km, stops)) < 1e-9,
      `สูตรในเอกสารไม่ตรงโค้ดที่ ${km} กม. ${stops} จุด`);
  }
});

it("🔴 รหัสขนส่งที่รถเราวิ่งเอง ครบทุกตัว ไม่มีตัวเกิน", () => {
  for (const c of t.OWN_TRUCK_CARRIERS) assert.ok(doc.includes(c), `ขาดรหัส ${c} ในเอกสาร`);
  /* บรรทัดในกล่องโค้ดต้องตรงกับทะเบียนเป๊ะ — เพิ่ม/ลดรหัสในโค้ดแล้วเอกสารต้องตาม */
  assert.ok(doc.includes(t.OWN_TRUCK_CARRIERS.join(" · ")),
    `ทะเบียนรหัสในเอกสารไม่ตรง — ของจริงคือ ${t.OWN_TRUCK_CARRIERS.join(" · ")}`);
});

it("🔴 พิกัดรถทุกคัน ตรงกับโค้ด", () => {
  for (const v of t.VEHICLES) {
    assert.ok(doc.includes(v.type), `ขาดรถ "${v.type}"`);
    assert.ok(doc.includes(comma(v.kg)), `${v.type}: เอกสารไม่มีน้ำหนัก ${comma(v.kg)} กก.`);
    assert.ok(doc.includes(`${v.cbm} คิว`), `${v.type}: เอกสารไม่มีปริมาตร ${v.cbm} คิว`);
  }
});

it("🔴 ต้องเตือนเรื่องรอบค้างเลยเส้นตาย (ไม่มี cron เก็บให้แล้ว)", () => {
  assert.match(doc, /ถูกถอด|ไม่มีหุ่นยนต์/, "ต้องบอกว่าตัวกวาดอัตโนมัติถูกถอด");
  for (const h of [17, 24, 30]) {
    assert.ok(doc.includes(String(h)), `ต้องบอกตัวเลือกเส้นตาย ${h} ชม.`);
  }
});

it("🪤 ยามจับได้จริง — เปลี่ยนค่าในโค้ดแล้วต้องฟ้อง", () => {
  /* จำลอง: ถ้า NEAR_KM กลายเป็นเลขอื่น ข้อความที่ยามมองหาต้องเปลี่ยนตาม */
  const fake = t.NEAR_KM + 3;
  assert.ok(!doc.includes(`${fake} กม.`),
    `เอกสารดันมีข้อความ "${fake} กม." อยู่แล้ว ⇒ ยามข้อนี้พิสูจน์อะไรไม่ได้ ต้องเลือกเลขอื่น`);
});

console.log(fail === 0 ? `\n✅ ผ่านครบ ${pass} ข้อ` : `\n❌ ไม่ผ่าน ${fail} ข้อ (ผ่าน ${pass})`);
process.exitCode = fail === 0 ? 0 : 1;
