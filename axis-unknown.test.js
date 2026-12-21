/* เทสสมุดจดคำที่ฟังไม่ออก — ภูม 2026-12-21 *"ให้มันจดคำที่ฟังไม่ออกไว้ด้วย"* */
const assert = require("node:assert/strict");
const { cleanAsk, askKey, isChitchat, hasKnownCode, judgeAsk, topUnknown } = require("./axis-unknown.js");

let pass = 0;
const t = (name, fn) => { fn(); pass++; console.log("  ✓ " + name); };
/* ย่อ: ถามตอนต่อระบบ ไม่ได้เรียกเครื่องมือ */
const ask = (q, tools) => judgeAsk(q, { pacredOn: true, usedTools: tools || [] });

console.log("📓 axis-unknown");

/* ── ล้างคำถาม ───────────────────────────────── */
t("กลบเบอร์โทรก่อนจด", () => {
  assert.equal(cleanAsk("โทรหา 0812345678 ยัง"), "โทรหา [เบอร์] ยัง");
  assert.equal(cleanAsk("เบอร์ 081-234-5678"), "เบอร์ 081-234-5678");  /* มีขีด = ไม่ใช่รูปที่กลบ */
});

t("ยุบช่องว่าง + ตัดยาว", () => {
  assert.equal(cleanAsk("  ตู้   นี้    มากี่คิว "), "ตู้ นี้ มากี่คิว");
  assert.ok(cleanAsk("ก".repeat(400)).length <= 200);
  assert.equal(cleanAsk(null), "");
});

/* ── คีย์ยุบเรื่องเดียวกัน ─────────────────────── */
t("คำถามเดียวกันคนละตู้ = คีย์เดียวกัน", () => {
  assert.equal(askKey("ตู้ 261214-1 มากี่คิว"), askKey("ตู้ 261202-9 มากี่คิว"));
});

t("คนละคำถาม = คนละคีย์", () => {
  assert.notEqual(askKey("ตู้นี้มากี่คิว"), askKey("ตู้นี้หนักเท่าไหร่"));
});

t("คีย์ไม่พังกับคำว่าง", () => {
  assert.equal(askKey(""), "");
  assert.equal(askKey("12345"), "");
});

t("ถอดคำเติม — ประโยคเดียวกันแต่พูดต่างสำนวน = คีย์เดียวกัน", () => {
  assert.equal(askKey("ของมันเข้าแร็คยัง"), askKey("ของพวกนี้เข้าแร็คยัง"));
  assert.equal(askKey("ตู้นี้มากี่คิวครับ"), askKey("ตู้มากี่คิว"));
  assert.equal(askKey("วางผิดโซนนะ"), askKey("วางผิดโซน"));
});

t("🔴 ห้ามตัดคำบอกสถานะ — ยัง ≠ แล้ว (คนละคำถาม)", () => {
  assert.notEqual(askKey("ตู้มาถึงยัง"), askKey("ตู้มาถึงแล้ว"));
  assert.notEqual(askKey("ยิงครบไหม"), askKey("ยิงครบแล้ว"));
});

t("🪤 ตัดคำเติมแล้วต้องไม่กินคำอื่น", () => {
  assert.equal(askKey("ส่งไปขอนแก่น"), "ส่งไปขอนแก่น");   /* "ขอ" ห้ามกิน "ขอนแก่น" */
  assert.equal(askKey("ยิงทีละใบ"), "ยิงทีละใบ");          /* "ที" ห้ามกิน "ทีละ" */
  assert.equal(askKey("ดูคะแนนพนักงาน"), "ดูคะแนนพนักงาน");  /* "คะ" ห้ามกิน "คะแนน" */
  assert.equal(askKey("มีกี่ใบคะ"), "มีกี่ใบ");                /* แต่ท้ายประโยคยังตัดได้ */
});

t("คำเติมล้วน = คีย์ว่าง (ไม่จด)", () => {
  assert.equal(askKey("ครับ"), "");
  assert.equal(askKey("นี้นะครับ"), "");
});

/* ── คุยเล่น ─────────────────────────────────── */
t("คำทักทาย/คุยเล่น = ไม่นับ", () => {
  for (const q of ["สวัสดีครับ", "ขอบคุณมาก", "เก่งมากเลย", "โอเคครับ",
                   "เป็นไงบ้าง", "แกคือใคร", "ทดสอบหน่อย", "hello"])
    assert.ok(isChitchat(q), q);
});

t("คำถามงานจริง ≠ คุยเล่น", () => {
  for (const q of ["ตู้นี้มากี่คิว", "ของพี่สมชายมายัง"])
    assert.ok(!isChitchat(q), q);
});

/* ── มีเลขให้จับไหม ──────────────────────────── */
t("รหัสลูกค้า / เลขตู้ / เลขแทรค = มีที่จับ", () => {
  for (const q of ["PR1156 อยู่ไหน", "ตู้ GZE261214-1", "แทรค 1796953112"])
    assert.ok(hasKnownCode(q), q);
});

t("ไม่มีเลขอะไรเลย", () => {
  assert.ok(!hasKnownCode("ของล็อตนี้มากี่คิว"));
  assert.ok(!hasKnownCode("ตู้ที่ 3"));   /* เลขหลักเดียว ไม่ใช่รหัส */
});

/* ── ตัวตัดสินหลัก ───────────────────────────── */
t("🎯 ศัพท์ที่ไม่มีในคลัง + ไม่มีเลข + ไม่เรียกเครื่องมือ = จด", () => {
  const r = ask("ล็อตนี้วางผิดโซน");
  assert.equal(r.unknown, true);
});

t("ติดคลังศัพท์แล้ว = ไม่จด", () => {
  assert.equal(ask("ตู้นี้ยิงรับครบยัง").unknown, false);
  assert.equal(ask("ตู้รถมาถึงยัง").unknown, false);
});

t("มีเลขให้จับ = ไม่จด", () => {
  assert.equal(ask("PR1156 อยู่ไหน").unknown, false);
});

t("🪤 เรียกเครื่องมือได้ = เข้าใจแล้ว ไม่จด", () => {
  assert.equal(ask("ล็อตนี้วางผิดโซน", ["container_find"]).unknown, false);
});

t("ไม่ได้ต่อระบบ = ไม่จด (ถามความรู้ทั่วไป)", () => {
  assert.equal(judgeAsk("วันนี้อากาศเป็นไง", { pacredOn: false }).unknown, false);
});

t("สั้นเกิน / ว่าง = ไม่จด", () => {
  assert.equal(ask("อืม").unknown, false);
  assert.equal(ask("").unknown, false);
  assert.equal(ask(null).unknown, false);
});

t("บอกเหตุผลเสมอ (ไว้ดูย้อนหลัง)", () => {
  assert.ok(ask("ตู้นี้ยิงรับครบยัง").why.length > 0);
  assert.ok(ask("ล็อตนี้วางผิดโซน").why.length > 0);
});

/* ── สรุปรายการ ─────────────────────────────── */
t("เรียงเจอบ่อยสุดก่อน + จำกัดจำนวน", () => {
  const rows = [
    { ask: "น้อย", hits: 1 }, { ask: "เยอะ", hits: 9 }, { ask: "กลาง", hits: 5 },
  ];
  const out = topUnknown(rows, 2);
  assert.equal(out.length, 2);
  assert.equal(out[0]["ตัวอย่างที่คนถาม"], "เยอะ");
  assert.equal(out[0]["เจอกี่ครั้ง"], 9);
  assert.equal(out[1]["ตัวอย่างที่คนถาม"], "กลาง");
});

t("ไม่มีข้อมูล = คืนลิสต์ว่าง ไม่พัง", () => {
  assert.deepEqual(topUnknown(null), []);
  assert.deepEqual(topUnknown([]), []);
});

t("🔴 ไม่แก้ของเดิม — ส่ง rows มาแล้วต้นฉบับไม่ถูกเรียงใหม่", () => {
  const rows = [{ ask: "a", hits: 1 }, { ask: "b", hits: 9 }];
  topUnknown(rows);
  assert.equal(rows[0].ask, "a");
});

console.log("\n✅ ผ่าน " + pass + " ข้อ");
