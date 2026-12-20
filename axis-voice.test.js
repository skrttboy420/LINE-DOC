/**
 * 🔊 ยามของตัวเลือกเสียง — ภูม 2026-12-20
 *    *"ปุ่มตั้งค่าเพศชายหญิง · ปรับความเร็ว · ปุ่มทดสอบเสียง"*
 */
const assert = require("node:assert/strict");
const { VOICES, RATES, TEST_LINE, voiceSettings, cleanVoicePrefs } = require("./axis-voice");

let pass = 0, fail = 0;
function it(name, fn) {
  try { fn(); pass += 1; console.log("  ✓ " + name); }
  catch (e) { fail += 1; console.error("  ✗ " + name + "\n    " + (e && e.message)); }
}

console.log("\n🔊 ตัวเลือกเสียง");

it("ชาย/หญิง ได้เสียงคนละตัว", () => {
  assert.notEqual(voiceSettings({ gender: "male" }).name, voiceSettings({ gender: "female" }).name);
  assert.match(voiceSettings({ gender: "male" }).name, /Niwat/);
  assert.match(voiceSettings({ gender: "female" }).name, /Premwadee/);
});

it("ความเร็ว 4 ระดับ ได้ค่าต่างกันจริง", () => {
  const got = RATES.map((r) => voiceSettings({ rate: r.key }).rate);
  assert.equal(new Set(got).size, RATES.length, "มีค่าซ้ำ: " + got.join(","));
});

it("ช้า < ปกติ < เร็ว (ตามลำดับจริง)", () => {
  const num = (k) => Number(voiceSettings({ rate: k }).rate.replace("%", ""));
  assert.ok(num("slow") < num("normal"), "ช้าต้องน้อยกว่าปกติ");
  assert.ok(num("normal") < num("fast"), "ปกติต้องน้อยกว่าเร็ว");
  assert.ok(num("fast") < num("faster"));
});

it("🔴 ค่าแปลกๆ = ใช้ค่าตั้งต้น ไม่พัง", () => {
  assert.match(voiceSettings({ gender: "อะไรไม่รู้" }).name, /Niwat/);
  assert.equal(voiceSettings({ rate: "เร็วสุดๆ" }).rate, "-5%");
  assert.ok(voiceSettings(null).name);
  assert.ok(voiceSettings(undefined).name);
  assert.ok(voiceSettings("ไม่ใช่ออบเจกต์").name);
});

it("ตัวพิมพ์ใหญ่เล็กไม่สำคัญ", () => {
  assert.match(voiceSettings({ gender: "FEMALE" }).name, /Premwadee/);
  assert.equal(voiceSettings({ rate: "SLOW" }).rate, "-20%");
});

it("ทุกเสียงมีครบทั้งชื่อและระดับเสียง", () => {
  for (const k of Object.keys(VOICES)) {
    assert.ok(VOICES[k].name && VOICES[k].pitch && VOICES[k].label, "ขาดข้อมูล: " + k);
  }
});

console.log("\n🧹 ล้างค่าก่อนเก็บ");

it("🔴 ค่าแปลกไม่หลุดลงฐาน", () => {
  assert.deepEqual(cleanVoicePrefs({ gender: "<script>", rate: "999%" }), { gender: "male", rate: "normal" });
  assert.deepEqual(cleanVoicePrefs(null), { gender: "male", rate: "normal" });
});

it("ค่าที่ถูกต้อง เก็บตามเดิม", () => {
  assert.deepEqual(cleanVoicePrefs({ gender: "female", rate: "fast" }), { gender: "female", rate: "fast" });
});

console.log("\n🎧 ปุ่มทดสอบ");

it("มีประโยคทดสอบตามที่ภูมขอ", () => {
  assert.equal(TEST_LINE, "สวัสดีครับ มีอะไรให้ช่วยครับ");
});

console.log("\n" + (fail ? "❌ " : "✅ ") + pass + " ผ่าน · " + fail + " ตก\n");
process.exitCode = fail ? 1 : 0;
