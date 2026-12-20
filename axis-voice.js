/**
 * 🔊 ตัวเลือกเสียงของ A.X.I.S. — ภูม 2026-12-20
 *
 * ภูม: *"ทำเป็นปุ่มตั้งค่าเพศชายหญิงเลยก็ได้นะ ให้ปรับความเร็วพูดได้
 *        แล้วทำปุ่มทดสอบเสียงมาด้วย ว่าพูดเร็วหรือช้าแค่ไหน"*
 *
 * 🔑 เสียงไทยของ Edge TTS มี 2 ตัว (ฟรี ไม่ต้องใช้กุญแจ):
 *      th-TH-NiwatNeural  = ชาย
 *      th-TH-PremwadeeNeural = หญิง
 *    ⇒ ให้เลือกได้ + ปรับความเร็ว แล้วเก็บเป็นค่าของแต่ละคน
 */

const VOICES = {
  male: { name: "th-TH-NiwatNeural", pitch: "-10Hz", label: "ชาย" },
  female: { name: "th-TH-PremwadeeNeural", pitch: "0Hz", label: "หญิง" },
};

/** ความเร็วที่ให้เลือก — ค่า Edge TTS เป็นเปอร์เซ็นต์เทียบความเร็วปกติ */
const RATES = [
  { key: "slow", rate: "-20%", label: "ช้า" },
  { key: "normal", rate: "-5%", label: "ปกติ" },
  { key: "fast", rate: "+15%", label: "เร็ว" },
  { key: "faster", rate: "+30%", label: "เร็วมาก" },
];

/** ประโยคที่ใช้ตอนกดปุ่มทดสอบ — ภูมเลือกเอง */
const TEST_LINE = "สวัสดีครับ มีอะไรให้ช่วยครับ";

const DEFAULT_GENDER = "male";
const DEFAULT_RATE = "normal";

/**
 * แปลงค่าที่ผู้ใช้เลือก → ค่าที่ส่งให้ Edge TTS
 * ค่าที่ไม่รู้จัก = ใช้ค่าตั้งต้น (ไม่พัง ไม่โยน error)
 */
function voiceSettings(prefs) {
  const p = prefs && typeof prefs === "object" ? prefs : {};
  const g = VOICES[String(p.gender ?? "").toLowerCase()] || VOICES[DEFAULT_GENDER];
  const r = RATES.find((x) => x.key === String(p.rate ?? "").toLowerCase())
    || RATES.find((x) => x.key === DEFAULT_RATE);
  return { name: g.name, pitch: g.pitch, rate: r.rate };
}

/** ค่าที่เก็บได้จริง — กันค่าแปลกๆ หลุดลงฐาน */
function cleanVoicePrefs(prefs) {
  const p = prefs && typeof prefs === "object" ? prefs : {};
  const gender = VOICES[String(p.gender ?? "").toLowerCase()] ? String(p.gender).toLowerCase() : DEFAULT_GENDER;
  const rate = RATES.some((x) => x.key === String(p.rate ?? "").toLowerCase())
    ? String(p.rate).toLowerCase() : DEFAULT_RATE;
  return { gender, rate };
}

module.exports = { VOICES, RATES, TEST_LINE, DEFAULT_GENDER, DEFAULT_RATE, voiceSettings, cleanVoicePrefs };
