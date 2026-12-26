/**
 * เทสหน้าแรกของแอป (PACRED OS) + ตัวเด้งจาก /jarvis ไปหน้าเลือกระบบ
 *
 * 🪤 ทำไมต้องมีเทสตัวเด้ง — ตรรกะนี้ผิดนิดเดียวแล้วพังหนัก 2 แบบ:
 *    ① ไม่เด้ง = ภูมกดไอคอนแอปแล้วเข้า AXIS ตรง (อาการที่เพิ่งแก้ไป)
 *    ② เด้งเกิน = กดปุ่มเข้า AXIS แล้ววนกลับมาหน้าเลือกระบบไม่รู้จบ
 *    ทั้งสองแบบเห็นได้เฉพาะบนมือถือที่ติดตั้งแอปแล้วเท่านั้น ลองบนคอมไม่เจอ
 */
const assert = require("assert");
const fs = require("fs");
const path = require("path");
const { page, shortcuts, PACRED_HR_URL } = require("./axis-start");

let n = 0;
function ok(name, fn) { fn(); n++; console.log("  ✓ " + name); }

/* ── ตัวเด้ง: ดึงโค้ดจริงจาก jarvis.html มารันกับสถานการณ์จำลอง ── */
function redirectCode() {
  const html = fs.readFileSync(path.join(__dirname, "jarvis.html"), "utf8");
  const s = html.indexOf("<script>", html.indexOf("<title>"));
  const e = html.indexOf("</scr" + "ipt>", s);
  assert.ok(s > 0 && e > s, "ไม่เจอตัวเด้งในหัวไฟล์ jarvis.html");
  return html.slice(s + 8, e);
}

function visit({ standalone, search, entered }) {
  let gone = null;
  const store = entered ? { "axis.enter": "1" } : {};
  new Function("matchMedia", "navigator", "location", "sessionStorage", redirectCode())(
    () => ({ matches: standalone }),
    { standalone: false },
    { search, replace: (u) => { gone = u; } },
    { getItem: (k) => (k in store ? store[k] : null), setItem: (k, v) => { store[k] = v; } },
  );
  return gone;
}

ok("เปิดจากไอคอนแอปครั้งแรก = แวะหน้าเลือกระบบก่อน", () => {
  assert.equal(visit({ standalone: true, search: "", entered: false }), "/jarvis/start");
});

ok("กดปุ่มจากหน้าเลือกระบบ (go=1) = เข้า AXIS ไม่วนกลับ", () => {
  assert.equal(visit({ standalone: true, search: "?go=1", entered: false }), null);
});

ok("กดถอยกลับมาในรอบเดิม = ไม่เด้งซ้ำ", () => {
  assert.equal(visit({ standalone: true, search: "", entered: true }), null);
});

ok("เปิดในเบราว์เซอร์ปกติ = เข้า AXIS ตรงเหมือนเดิม", () => {
  assert.equal(visit({ standalone: false, search: "", entered: false }), null);
});

/* ── หน้าเลือกระบบ ── */
ok("ปุ่มเข้า AXIS ต้องมี go=1 ติดไปด้วย (ไม่งั้นวนกลับไม่รู้จบ)", () => {
  const h = page({ base: "/jarvis" });
  assert.ok(h.includes('href="/jarvis?go=1"'), "ปุ่มใหญ่ไม่มี go=1");
});

ok("ใช้โลโก้แอปตัวจริง ไม่ใช่ตัวอักษรที่วาดเอง", () => {
  const h = page({ base: "/jarvis" });
  assert.ok(h.includes("/jarvis/app-icon-512.png"), "ไม่ได้ใช้ไฟล์โลโก้แอป");
});

ok("ไอคอนทางลัดเป็นเส้นวาด ไม่ใช่อิโมจิ (ภูม 2026-12-26)", () => {
  for (const s of shortcuts()) {
    assert.ok(s.svg && s.svg.startsWith("<svg"), "ทางลัด " + s.label + " ไม่ใช่ SVG");
    assert.ok(!s.icon, "ยังมีอิโมจิค้างอยู่");
  }
});

ok("ทางลัดชี้ปลายทางจริงครบ 3 ทาง", () => {
  const hrefs = shortcuts().map((s) => s.href);
  assert.deepEqual(hrefs, [PACRED_HR_URL, "/manager", "/delivery"]);
});

ok("ต่อระบบเสียงไว้ + มีปุ่มปิดเสียง", () => {
  const h = page({ base: "/jarvis" });
  assert.ok(h.includes("/jarvis/snd.js"), "ไม่ได้โหลดตัวจัดการเสียง");
  assert.ok(h.includes('id="mute"'), "ไม่มีปุ่มปิดเสียง");
});

console.log(`\n✅ axis-start: ${n} ข้อผ่าน`);
