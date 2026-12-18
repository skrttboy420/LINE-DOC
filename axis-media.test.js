// ยามรับไฟล์ของ A.X.I.S. — ชนิดที่อ่านไม่ได้ต้องไม่หลุดเข้าไป · เพดานต้องมี
const assert = require("node:assert/strict");

let pass = 0, fail = 0;
function it(name, fn) {
  try { fn(); pass += 1; console.log("  ✓ " + name); }
  catch (e) { fail += 1; console.error("  ✗ " + name + "\n    " + (e && e.message)); }
}
const M = require("./axis-media");

console.log("🖼 รับรูป · ไฟล์ · เสียง (axis-media)");

it("รับรูป เอกสาร และข้อความ", () => {
  for (const m of ["image/png", "image/jpeg", "image/webp", "application/pdf", "text/csv", "text/plain"]) {
    assert.equal(M.canRead(m), true, m);
  }
  assert.equal(M.canRead("application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"), true, "xlsx");
});

it("🔴 ไฟล์ที่รันได้ต้องไม่ผ่าน (ไม่ใช่แค่อ่านไม่ออก แต่ไม่ควรแตะ)", () => {
  for (const m of ["application/x-msdownload", "application/x-sh", "application/zip",
                   "application/octet-stream", "", null, undefined]) {
    assert.equal(M.canRead(m), false, String(m));
  }
});

it("ชนิดไฟล์ที่มีหางต่อท้าย ต้องอ่านออก (เบราว์เซอร์ชอบส่ง charset มาด้วย)", () => {
  assert.equal(M.canRead("text/csv; charset=utf-8"), true);
  assert.equal(M.canRead("  IMAGE/PNG  "), true, "ตัวพิมพ์ใหญ่/ช่องว่างต้องไม่ทำให้ตก");
});

it("มีเพดานขนาดไฟล์ทั้งเสียงและเอกสาร", () => {
  assert.ok(M.MAX_AUDIO > 0 && M.MAX_AUDIO <= 32 * 1024 * 1024, "เสียงไม่ควรเกิน 32 MB");
  assert.ok(M.MAX_FILE > 0 && M.MAX_FILE < M.MAX_AUDIO, "ไฟล์เอกสารควรเล็กกว่าเสียง");
});

it("มีรุ่นสำรองไล่ลงมา (ผู้ให้บริการปลดรุ่นทิ้งเงียบๆ ได้ทุกเมื่อ)", () => {
  assert.ok(Array.isArray(M.VISION) && M.VISION.length >= 2, "ต้องมีอย่างน้อย 2 รุ่น");
  assert.ok(!M.VISION.includes("gemini-2.5-flash"), "รุ่นนี้ถูกปลดจากผู้ใช้ใหม่แล้ว ห้ามใส่กลับ");
  assert.ok(M.WHISPER, "ต้องตั้งรุ่นถอดเสียงไว้");
});

it("ไม่มีไฟล์ = บอกตรงๆ ไม่ใช่เงียบ", async () => {
  await assert.rejects(() => M.readFiles([], "อะไร"), /ไม่มีไฟล์|กุญแจ/);
  await assert.rejects(() => M.transcribe(null, "audio/webm"), /ไม่มีไฟล์เสียง|กุญแจ/);
});

console.log(`\n${fail ? "❌" : "✅"} ${pass} ผ่าน · ${fail} ตก`);
if (fail) process.exit(1);
