// ยามแอปคนขับ — นำทางต้องไม่พาไปกลางตำบล · ปักหมุดต้องยิงเข้า Pacred · ด่านต้องอยู่ทุกเส้น
const assert = require("node:assert/strict");
const fs = require("node:fs");

let pass = 0, fail = 0;
function it(name, fn) {
  try { fn(); pass += 1; console.log("  ✓ " + name); }
  catch (e) { fail += 1; console.error("  ✗ " + name + "\n    " + (e && e.message)); }
}
const page = fs.readFileSync(__dirname + "/driver-app.html", "utf8");
const srv  = fs.readFileSync(__dirname + "/driver-app.js", "utf8");

console.log("🚚 แอปคนขับ (driver-app)");

it("🔴 นำทางใช้หมุดเฉพาะที่คนขับปักเอง — ห้ามพาไปกลางตำบล/อำเภอ", () => {
  /* ระบบมีหมุด 4 ระดับ: driver (เป๊ะหน้าบ้าน) · tambon · amphoe · changwat (จุดกลางเขต)
     วัดฐานจริง 8–14 ธ.ค.: 1,194 ชิ้น มีหมุด driver **0 ชิ้น**
     ⇒ ถ้าเผลอใช้หมุดทุกระดับ = คนขับถูกพาไปกลางตำบลทุกจุด */
  assert.ok(/function hasRealPin\(s\) \{ return !!\(s\.lat && s\.lng && s\.geo === "driver"\); \}/.test(page),
    "ต้องมี hasRealPin ที่เช็ค geo === driver");
  assert.ok(/if \(hasRealPin\(s\)\) return "https:\/\/www\.google\.com\/maps\/dir/.test(page),
    "โหมดนำทาง (dir) ต้องใช้เฉพาะตอนมีหมุดคนขับ");
  assert.ok(/if \(s\.address\) return "https:\/\/www\.google\.com\/maps\/search/.test(page),
    "ไม่มีหมุดคนขับ = ให้ Google ค้นจากที่อยู่");
  /* ห้ามมีทางลัดที่ใช้ lat/lng ตรงๆ โดยไม่ผ่าน hasRealPin */
  assert.ok(!/maps\/dir\/\?api=1&destination=" \+ it\.lat/.test(page), "ห้ามนำทางด้วยหมุดดิบ");
});

it("🪤 แผ่นยืนยันปักหมุด: ลบจอ (removeSheet) ต้องแยกจากล้างค่า (closeSheet)", () => {
  /* บั๊กที่เจอจริง 2026-12-14: showSheet เรียก closeSheet เพื่อลบจอเก่า
     แต่ closeSheet ล้าง pinStop ทิ้งด้วย ⇒ อ่าน pinStop.pr ต่อไม่ได้ แผ่นไม่ขึ้นเลย */
  assert.ok(/function removeSheet\(\) \{[^}]*remove\(\);[^}]*\}/.test(page), "ต้องมี removeSheet ที่ลบจออย่างเดียว");
  assert.ok(/function closeSheet\(\) \{ removeSheet\(\); pinStop = null; pinFix = null; \}/.test(page),
    "closeSheet = ลบจอ + ล้างค่า");
  assert.ok(/function showSheet\(\) \{\s*removeSheet\(\);/.test(page),
    "🔴 showSheet ต้องเรียก removeSheet ไม่ใช่ closeSheet (ไม่งั้นล้างค่าที่กำลังจะใช้)");
});

it("📍 ปักหมุดยิงเข้า Pacred — ไม่เก็บหมุดไว้ที่บอทเอง", () => {
  assert.ok(/warehouse\.pinInPacred\(/.test(srv), "ต้องยิงผ่าน pinInPacred (ตัวเขียนเดิมของ Pacred)");
  assert.ok(!/from\("(wh_|dp_|bot_)[a-z_]*pin/.test(srv), "ห้ามเขียนหมุดลงตารางของบอทเอง");
  assert.ok(/via: "แอปคนขับ · "/.test(srv), "ต้องบอก Pacred ว่าหมุดมาจากไหน/ใคร");
});

it("🚪 ทุกเส้นข้อมูลผ่านด่าน who() — ห้ามมีเส้นเปิดโล่ง", () => {
  /* นับ app.get/app.post ของ /delivery/api/me/* แล้วเทียบกับจำนวนที่เรียก who() */
  const routes = srv.match(/app\.(get|post)\("\/delivery\/api\/me\/[^"]+"/g) || [];
  const guards = srv.match(/const staff = await who\(req, res\);/g) || [];
  /* เส้น /base ไม่มีข้อมูลงาน (แค่โดเมนของ Pacred) ⇒ ไม่นับ */
  const needGuard = routes.filter((r) => !r.includes("/me/base")).length;
  assert.equal(guards.length, needGuard,
    `เส้นที่ต้องมีด่าน ${needGuard} เส้น แต่เรียก who() ${guards.length} ครั้ง`);
  assert.ok(needGuard >= 2, "ต้องมีอย่างน้อยเส้นงาน + เส้นปักหมุด");
});

it("🔒 หน้าแอปเปิดไม่ได้ถ้าไม่มีลิงก์ส่วนตัว · โทเคนสั้นผิดปกติไม่ถามฐาน", () => {
  assert.ok(/if \(!token\) return res\.status\(200\)\.type\("html"\)\.send\(needLinkPage\("none"\)\)/.test(srv),
    "ไม่มีคุกกี้ = หน้าบอกทาง");
  assert.ok(/if \(!staff\) return res\.status\(401\)/.test(srv), "โทเคนใช้ไม่ได้ = 401");
});

it("🎯 งานที่โชว์ต้องเป็นของคนที่เปิดเท่านั้น (กรองด้วยรหัสพนักงาน)", () => {
  assert.ok(/String\(r\.driverCode \|\| ""\)\.toUpperCase\(\) === code/.test(srv),
    "ต้องกรองรอบด้วย driverCode = รหัสของคนที่เปิด");
});

console.log(`\n${fail === 0 ? "✅" : "❌"} ${pass} ผ่าน · ${fail} ตก`);
process.exit(fail === 0 ? 0 : 1);
