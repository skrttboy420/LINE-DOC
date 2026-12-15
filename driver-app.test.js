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

it("🔴 เปิดจากในแอปไลน์ = ไม่เด้งทิ้งโทเคน (ไม่งั้นก๊อปไป Chrome ไม่ได้)", () => {
  /* บั๊กที่ภูมเจอจริง 2026-12-15: *"กอปลิงค์ไปวางใน google chome มันขึ้นว่าลิงค์ส่วนตัว"*
     เพราะเราเด้งไป URL สะอาดทันที ⇒ ช่องที่อยู่ในไลน์ไม่มีโทเคนให้ก๊อปแล้ว */
  const d = require("./driver-app");
  const ua = (u) => ({ headers: { "user-agent": u } });
  assert.equal(d.inAppBrowser(ua("Mozilla/5.0 (iPhone) Line/14.5.0")), true, "ไลน์ต้องถูกจับได้");
  assert.equal(d.inAppBrowser(ua("Mozilla/5.0 FBAN/FBIOS")), true, "เฟซบุ๊กด้วย");
  assert.equal(d.inAppBrowser(ua("Mozilla/5.0 (Linux; Android 13) Chrome/120 Mobile")), false,
    "🔴 Chrome ต้องไม่ถูกจับ (ไม่งั้นคนเปิดใน Chrome เจอหน้าคั่นทุกครั้ง)");
  assert.equal(d.inAppBrowser({ headers: {} }), false, "ไม่มี UA = ถือว่าเบราว์เซอร์ปกติ");
  /* เส้นทางต้องเช็ค go=1 เพื่อให้ปุ่ม "ใช้ในไลน์เลย" ผ่านไปได้ */
  assert.ok(/inAppBrowser\(req\) && String\(req\.query\.go \|\| ""\) !== "1"/.test(srv),
    "ต้องมีทางออกด้วย go=1");
});

it("📋 หน้าต้อนรับ: โชว์ลิงก์ย่อ แต่ปุ่มคัดลอกต้องได้ตัวเต็ม", () => {
  const d = require("./driver-app");
  const url = "https://x.onrender.com/delivery/me?t=AbCdEfGhIjKlMnOpQrStUvWx";
  const html = d.welcomePage({ name: "เบน · AD036", url, ua: "Mozilla/5.0 (Linux; Android 13) Line/14",
    appLabel: "งานคนขับ", emoji: "🚚" });
  assert.ok(html.includes('data-full="' + url + '"'), "ต้องเก็บลิงก์เต็มไว้ใน data-full");
  assert.ok(html.includes("?t=…"), "ที่โชว์ต้องย่อโทเคน");
  assert.ok(!html.includes(">" + url + "<"), "ห้ามโชว์โทเคนเต็มบนจอ");
  assert.ok(/intent:\/\/x\.onrender\.com.*package=com\.android\.chrome/.test(html),
    "Android ต้องได้ปุ่ม intent:// ของ Chrome");
  const ios = d.welcomePage({ name: "เบน", url, ua: "Mozilla/5.0 (iPhone) Line/14", appLabel: "งานคนขับ" });
  assert.ok(ios.includes("googlechrome://x.onrender.com"), "iPhone ต้องได้ googlechrome://");
  /* ปุ่มเข้าใช้ในไลน์ต้องพา go=1 ไปด้วย ไม่งั้นวนกลับมาหน้านี้ */
  assert.ok(html.includes("&go=1"), "ปุ่มใช้ในไลน์ต้องมี go=1");
});

it("🔴 หน้าอื่น (โกดัง · วางแผน) ต้องใช้หน้าต้อนรับตัวเดียวกัน", () => {
  /* บั๊กซ้ำ 2026-12-15: ภูม *"โกดังยังใช้ไม่ได้ มันขึ้นให้ใส่คีย์อะ"*
     เพราะรอบก่อนแก้แค่ไฟล์นี้ ส่วนด่านกลาง (app-session) ยังเด้งทิ้งโทเคนอยู่ */
  const ses = fs.readFileSync(require("node:path").join(__dirname, "app-session.js"), "utf8");
  assert.ok(/inAppBrowser\(req\) && String\(\(req\.query && req\.query\.go\) \|\| ""\) !== "1"/.test(ses),
    "🔴 pageGuard ต้องไม่เด้งทิ้งโทเคนเมื่อเปิดจากในแอปไลน์");
  assert.ok(/welcomePage\(\{/.test(ses), "pageGuard ต้องส่งหน้าต้อนรับออกไป");
  /* 🔒 ลำดับสำคัญ: ตรวจสิทธิ์ให้จบก่อน ค่อยโชว์หน้าชวนติดตั้ง
     (เจอตอนเทส 15/12 — คนไม่มีสิทธิ์เห็นหน้าต้อนรับของศูนย์จัดการ ทั้งที่กดเข้าไม่ได้) */
  const iCan = ses.indexOf("if (!canUse(staff, appId))");
  const iLine = ses.indexOf("if (inAppBrowser(req)");
  assert.ok(iCan > 0 && iLine > 0 && iCan < iLine,
    "🔒 ต้องตรวจสิทธิ์ก่อนโชว์หน้าต้อนรับ ไม่งั้นคนไม่มีสิทธิ์โดนชวนติดตั้งแอปที่กดไม่ได้");
  /* ห้ามมีสำเนาที่สอง — ไม่งั้นแก้ที่เดียวแล้วอีกหน้าตกอีกรอบ */
  const drv = fs.readFileSync(require("node:path").join(__dirname, "driver-app.js"), "utf8");
  assert.ok(!/^function welcomePage/m.test(drv),
    "driver-app ต้องใช้ของกลาง ห้ามมีสำเนา welcomePage ของตัวเอง");
  /* ทุกแอปในทะเบียนต้องมีอีโมจิ ไม่งั้นหน้าต้อนรับขึ้นกล่องเปล่า */
  for (const a of require("./app-access").APP_LIST) {
    assert.ok(a.emoji, "แอป " + a.id + " ต้องมี emoji ในทะเบียน");
  }
});

it("📍 สวิตช์แชร์ตำแหน่ง: ต้องไม่หยุดเองตอนสัญญาณหาย + ส่งซ้ำตอนรถจอด", () => {
  /* ภูม 2026-12-15 *"ทำเป็นปุ่มสวิตเปิดโลเคชั่นค้างไว้ได้มั้ย"*
     บทเรียนเดิม (28/11 *"หมุดไม่เห็นขยับตามเลย"*) ห้ามตกซ้ำ */
  const path = require("node:path");
  const html = fs.readFileSync(path.join(__dirname, "driver-app.html"), "utf8");
  assert.ok(/id="gpsBtn"/.test(html), "ต้องมีปุ่มสวิตช์");
  assert.ok(/err && err\.code === 1/.test(html),
    "🔴 หยุดแชร์ได้เฉพาะตอนไม่อนุญาต — สัญญาณหายชั่วคราวห้ามหยุด");
  assert.ok(/Date\.now\(\) - lastPing < 25000\) return;[\s\S]{0,200}sendFix\(lastFix\)/.test(html),
    "ต้องมีหัวใจเต้นส่งซ้ำทุก 25 วิ ไม่งั้นรถจอดนานแล้วหัวหน้านึกว่าปิดแชร์");
  /* 🔴 ภูม 15/12 — บอมกดแล้วสวิตช์เขียว แต่แผนที่ว่าง เพราะรอดาวเทียมอย่างเดียว */
  assert.ok(/getCurrentPosition\([\s\S]{0,420}enableHighAccuracy: false/.test(html),
    "🔴 ต้องขอพิกัดแบบหยาบ (เสาสัญญาณ/ไวไฟ) ควบคู่ไปด้วย ไม่งั้นอยู่ในตึกจะไม่ได้พิกัดเลย");
  assert.ok(/sendFix\(null\)/.test(html),
    "ต้องบอกเซิร์ฟเวอร์ทันทีที่กดเปิด แม้ยังไม่มีพิกัด — หัวหน้าจะได้แยกออกว่าลืมกดหรือสัญญาณไม่มา");
  assert.ok(/JSON\.stringify\(fix \? \{ lat: fix\.lat, lng: fix\.lng \} : \{\}\)/.test(html),
    "ส่งสถานะเปล่าต้องไม่ยัดพิกัดปลอมไปด้วย");
  assert.ok(/localStorage\.setItem\(GKEY/.test(html) && /localStorage\.getItem\(GKEY\) === "1"/.test(html),
    "ต้องจำสถานะไว้ ปิดแอปเปิดใหม่ไม่ต้องกดซ้ำ");
  assert.ok(/wakeLock/.test(html), "ต้องขอ Wake Lock — จอดับแล้วระบบพักการอ่าน GPS");
  /* ส่งเข้าเส้นของแอปนี้เท่านั้น (เส้นเก่าเป็นของลิงก์รายเที่ยว ใช้โทเคนคนละชุด) */
  assert.ok(/fetch\("\/delivery\/api\/me\/ping"/.test(html), "ต้องยิงเข้า /delivery/api/me/ping");
  const srv2 = fs.readFileSync(path.join(__dirname, "driver-app.js"), "utf8");
  assert.ok(/me\/ping[\s\S]{0,260}const staff = await who\(req, res\)/.test(srv2),
    "🔒 เส้นรับตำแหน่งต้องผ่านด่าน who() เหมือนเส้นอื่น");
});

console.log(`\n${fail === 0 ? "✅" : "❌"} ${pass} ผ่าน · ${fail} ตก`);
process.exit(fail === 0 ? 0 : 1);
