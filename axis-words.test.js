/* เทสคลังศัพท์ไทย — ภูม 2026-12-21 *"คนไทยยิ่งคำศัพท์เยอะเลยอะ"* */
const assert = require("node:assert/strict");
const { routeFromWords, asksFromWords, whenFromWords, wordsHint, fillRoutePrefix } = require("./axis-words.js");

let pass = 0;
const t = (name, fn) => { fn(); pass++; console.log("  ✓ " + name); };
const keys = (q) => asksFromWords(q).map((x) => x.key);

/* ═══════════════════════════════════════════════════════════════
   🗓 คำบอกวันแบบละเอียด — ภูม 2026-12-21
   *"ปฏิทินนี่ทำให้ละเอียดนะ ไม่ใช่แค่เดือนนะ อาจจะถาม วันนี้ พรุ่งนี้ เมื่อวาน ไรงี้ด้วย"*

   🔴 2 ข้อแรกคือบั๊กที่เคยตอบ **ผิดวัน** — ร้ายกว่าไม่ตอบ
   ═══════════════════════════════════════════════════════════════ */

t("มะรืน ≠ พรุ่งนี้ (เคยผิด ตอบไปวันเดียว)", () => {
  assert.equal(whenFromWords("มะรืนนี้มีนัดอะไร").when, "day2");
  assert.equal(whenFromWords("มะรืนมีงานไหม").when, "day2");
  assert.equal(whenFromWords("วันมะรืนว่างไหม").when, "day2");
});

t("เมื่อวานซืน ≠ เมื่อวาน (เคยผิด ตอบไปวันเดียว)", () => {
  assert.equal(whenFromWords("เมื่อวานซืนมีนัดอะไร").when, "back2");
  assert.equal(whenFromWords("วานซืนส่งของไปกี่เจ้า").when, "back2");
  /* ของเดิมต้องไม่พัง */
  assert.equal(whenFromWords("เมื่อวานมีนัดอะไร").when, "yesterday");
});

t("วันในสัปดาห์ครบ 7 วัน", () => {
  const want = { "วันอาทิตย์": 0, "วันจันทร์": 1, "วันอังคาร": 2, "วันพุธ": 3, "วันพฤหัสบดี": 4, "วันศุกร์": 5, "วันเสาร์": 6 };
  for (const [word, n] of Object.entries(want)) {
    assert.equal(whenFromWords(word + "มีนัดไหม").when, "dow:" + n, word);
  }
});

t('"อาทิตย์นี้" ยังแปลว่าสัปดาห์ ไม่ใช่วันอาทิตย์', () => {
  /* 🪤 คำกำกวม — "อาทิตย์" เดี่ยวๆ คนไทยใช้แทน "สัปดาห์" มากกว่า */
  assert.equal(whenFromWords("อาทิตย์นี้มีนัดกี่งาน").when, "week");
  assert.equal(whenFromWords("สัปดาห์นี้มีนัดกี่งาน").when, "week");
  assert.equal(whenFromWords("อาทิตย์หน้ามีนัดอะไร").when, "nextweek");
});

t("วันที่ที่พิมพ์มาตรงๆ", () => {
  assert.equal(whenFromWords("วันที่ 25 มีนัดอะไร").when, "date:25");
  assert.equal(whenFromWords("วันที่25มีงานไหม").when, "date:25");
  assert.equal(whenFromWords("วันที่ 1 มีนัดอะไร").when, "date:1");
});

t("วันที่ ชนะ วันในสัปดาห์ เมื่อพูดมาทั้งคู่", () => {
  /* "วันที่ 25 วันศุกร์" — เลขวันที่เจาะจงกว่า */
  assert.equal(whenFromWords("วันที่ 25 วันศุกร์มีนัดอะไร").when, "date:25");
});

t("ช่วงนับวัน", () => {
  assert.equal(whenFromWords("3 วันข้างหน้ามีนัดอะไร").when, "in:3");
  assert.equal(whenFromWords("อีก 2 วันมีงานไหม").when, "in:2");
  assert.equal(whenFromWords("ภายใน 10 วันมีนัดกี่งาน").when, "in:10");
});

t('"7 วัน" ยังแปลว่าสัปดาห์ ไม่ใช่ in:7', () => {
  /* 🪤 คนพูด "7 วัน" หมายถึงสัปดาห์ — ตัวนี้ต้องถูกจับก่อน IN_DAYS_RE */
  assert.equal(whenFromWords("7 วันนี้มีนัดอะไร").when, "week");
});

t("คำที่ไม่ใช่ปฏิทิน ต้องไม่ถูกจับ", () => {
  assert.equal(whenFromWords("ของค้างในโกดังมีอะไร"), null);
  assert.equal(whenFromWords("ตู้ GZE261214-1 มีกี่ใบ"), null);
  assert.equal(whenFromWords(""), null);
});

console.log("🗣 axis-words");

/* ── ตู้ทางไหน ───────────────────────────────── */
t("ตู้รถ = GZE (หลายสำนวน)", () => {
  for (const q of ["ตู้รถ 261214", "ตู้ทางรถ 261214", "ตู้บก", "261214 มาทางรถ", "ของมารถ"])
    assert.equal(routeFromWords(q) && routeFromWords(q).prefix, "GZE", q);
});

t("ตู้เรือ = GZS (หลายสำนวน)", () => {
  for (const q of ["ตู้เรือ 261202", "ตู้ทางเรือ", "มาทางเรือ", "261202 มาเรือ"])
    assert.equal(routeFromWords(q) && routeFromWords(q).prefix, "GZS", q);
});

t("อี้อู = YWS (สะกดหลายแบบ)", () => {
  for (const q of ["ตู้อี้อู", "ตู้อี๋อู", "ตู้ yiwu"])
    assert.equal(routeFromWords(q) && routeFromWords(q).prefix, "YWS", q);
});

t("ไม่ได้พูดถึงทาง = null", () => {
  assert.equal(routeFromWords("ตู้ GZE261214-1 มีกี่ใบ"), null);
});

/* ── เติมคำนำหน้า ───────────────────────────────── */
t("🔴 \"ตู้รถ 261214-1\" → GZE261214-1", () => {
  assert.equal(fillRoutePrefix("261214-1", "ตู้รถ 261214-1 เข้าไทยยัง"), "GZE261214-1");
});

t("🔴 \"ตู้เรือ 261202-1\" → GZS261202-1", () => {
  assert.equal(fillRoutePrefix("261202-1", "ตู้เรือ 261202-1 มีกี่ใบ"), "GZS261202-1");
});

t("มีคำนำหน้าอยู่แล้ว = ไม่เติมทับ", () => {
  assert.equal(fillRoutePrefix("GZE261214-1", "ตู้เรือ GZE261214-1"), "GZE261214-1");
});

t("ไม่บอกทาง = ปล่อยไว้ ไม่เดา", () => {
  assert.equal(fillRoutePrefix("261214-1", "ตู้ 261214-1 มีกี่ใบ"), "261214-1");
});

/* ── อยากรู้เรื่องอะไร ───────────────────────────────── */
t("🔴 \"ยังไม่ยิงรับ\" — ตัวปฏิเสธต้องชนะ", () => {
  for (const q of [
    "ตู้นี้มีกี่แทรคที่ยังไม่ยิงรับเข้าไทย",
    "ตู้นี้ยังไม่ได้ยิงกี่ใบ",
    "ตู้นี้ยิงไม่ครบใช่ไหม",
    "ตู้นี้ตกยิงกี่ใบ",
    "มีใบไหนค้างยิงบ้าง",
  ]) {
    assert.ok(keys(q).includes("notScanned"), q);
    assert.ok(!keys(q).includes("scanned"), q + " — ต้องไม่ติด scanned");
  }
});

t("ยิงรับครบยัง (หลายสำนวน)", () => {
  for (const q of ["ตู้นี้ยิงรับครบยัง", "สแกนเข้าครบยัง", "รับเข้าโกดังครบยัง", "เช็คอินครบยัง"])
    assert.ok(keys(q).includes("scanned"), q);
});

t("🔴 \"เข้าไทยหรือยัง\" (หลายสำนวน)", () => {
  for (const q of ["ตู้รถ 261214-1 เข้าไทยหรือยัง", "ตู้นี้ถึงไทยยัง", "ของมาถึงยัง", "ตู้นี้ลงไทยยัง"])
    assert.ok(keys(q).includes("arrived"), q);
});

t("ยังไม่ขึ้นชั้น — ตัวปฏิเสธชนะ", () => {
  for (const q of ["ตู้นี้ยังไม่ขึ้นชั้นกี่ใบ", "ใบไหนยังไม่มีล็อก", "ค้างที่พักกี่ใบ"]) {
    assert.ok(keys(q).includes("noShelf"), q);
    assert.ok(!keys(q).includes("shelf"), q + " — ต้องไม่ติด shelf");
  }
});

t("อยู่ชั้นไหน (หลายสำนวน)", () => {
  for (const q of ["ตู้นี้อยู่ชั้นไหน", "ล็อกไหนบ้าง", "โลเคชั่นอะไร", "เก็บช่องไหน"])
    assert.ok(keys(q).includes("shelf"), q);
});

t("ลูกค้ากี่ราย", () => {
  for (const q of ["ตู้นี้ลูกค้ากี่ราย", "ของใครบ้าง", "มีรหัสอะไรบ้าง"])
    assert.ok(keys(q).includes("owners"), q);
});

t("กี่ใบ/กี่กล่อง", () => {
  for (const q of ["ตู้นี้มีกี่ใบ", "กี่กล่อง", "กี่แทรค", "มีของเท่าไหร่"])
    assert.ok(keys(q).includes("count"), q);
});

t("น้ำหนัก/คิว", () => {
  for (const q of ["ตู้นี้น้ำหนักเท่าไหร่", "กี่กิโล", "กี่คิว", "CBM เท่าไหร่"])
    assert.ok(keys(q).includes("weight"), q);
});

t("ส่งออกแล้วยัง", () => {
  for (const q of ["ตู้นี้ส่งออกไปแล้วยัง", "ส่งให้ลูกค้าแล้วยัง", "ออกจากโกดังยัง"])
    assert.ok(keys(q).includes("sent"), q);
});

t("คำถามธรรมดา = ไม่จับอะไร", () => {
  assert.deepEqual(keys("สวัสดีครับ"), []);
  assert.deepEqual(keys(""), []);
});

/* ── ข้อความบอกสมอง ───────────────────────────────── */
t("มีศัพท์ = ส่งคำแปลให้สมอง", () => {
  const h = wordsHint("ตู้รถ 261214-1 เข้าไทยหรือยัง");
  assert.ok(h.includes("GZE"));
  assert.ok(h.includes("ถึงไทย"));
});

t("ไม่มีศัพท์พิเศษ = ไม่ส่งอะไร (ประหยัดคำสั่ง)", () => {
  assert.equal(wordsHint("สวัสดี"), "");
  assert.equal(wordsHint(""), "");
});

t("🔴 เคสจริงของภูม — ถาม 2 เรื่องพร้อมกัน", () => {
  const k = keys("ตู้gze261214-1มีกี่แทรคที่ยังไม่ยิงรับเข้าไทย");
  assert.ok(k.includes("notScanned"));
  assert.ok(!k.includes("scanned"));
});


/* ── คำบอกเวลา (ปฏิทิน) — ภูม 2026-12-21 ───────── */
const w = (q) => { const r = whenFromWords(q); return r && r.when; };

t('🔑 "เดือนนี้มีตารางนัดอะไรอีกมั้ย" = ที่เหลือของเดือน', () => {
  assert.equal(w("เดือนนี้มีตารางนัดอะไรอีกมั้ย"), "month");
  assert.equal(w("สิ้นเดือนนี้มีนัดอะไร"), "month");
});

t("🪤 เดือนหน้า / ทั้งเดือน ต้องชนะ เดือนนี้ (ลำดับถูก)", () => {
  assert.equal(w("เดือนหน้ามีนัดอะไร"), "nextmonth");
  assert.equal(w("ทั้งเดือนนี้มีกี่นัด"), "monthall");
});

t("วัน / สัปดาห์ หลายสำนวน", () => {
  assert.equal(w("พรุ่งนี้ส่งใครบ้าง"), "tomorrow");
  assert.equal(w("เมื่อวานนัดใคร"), "yesterday");
  assert.equal(w("วันนี้ส่งกี่เจ้า"), "today");
  assert.equal(w("สัปดาห์นี้มีอะไร"), "week");
  assert.equal(w("อาทิตย์หน้ามีนัดมั้ย"), "nextweek");
  assert.equal(w("อาทิตหน้ามีนัดมั้ย"), "nextweek");
});

t("เลยกำหนด หลายสำนวน", () => {
  for (const q of ["มีนัดไหนเลยกำหนดบ้าง", "นัดที่ค้างอยู่มีมั้ย", "มีนัดเกินกำหนดไหม", "ตกนัดใครบ้าง"])
    assert.equal(w(q), "overdue", q);
});

t('🔴 "ของค้างในโกดัง" ไม่ใช่เรื่องปฏิทิน — ห้ามจับเป็น overdue', () => {
  assert.equal(whenFromWords("ของค้างในโกดังมีอะไร"), null);
  assert.equal(whenFromWords("ตู้ไหนยังไม่ยิงรับ"), null);
});

t("คำแปลเวลาเข้าไปอยู่ในคำใบ้ที่ส่งให้สมอง", () => {
  const h = wordsHint("เดือนนี้มีนัดอะไรอีก");
  assert.ok(h.includes("when=\"month\""), h);
});

console.log("\n✅ ผ่าน " + pass + " ข้อ");
