/**
 * เทสหน้าจอบูต (แถบโหลด + แผง HUD ตอนเข้าระบบ) + ระบบเสียง
 *
 * 🪤 ของพวกนี้คนเห็นวันละหลายรอบ พังแบบที่เจ็บที่สุดคือ "ค้างไม่ไปไหน"
 *    ⇒ เทสคุมไว้ว่าต้องมีทางออกเสมอ และสั้นพอที่จะไม่รำคาญ
 */
const assert = require("assert");
const fs = require("fs");
const path = require("path");
const { clientSource: bootSrc } = require("./axis-boot");
const { clientSource: sndSrc } = require("./axis-sound");

let n = 0;
function ok(name, fn) { fn(); n++; console.log("  ✓ " + name); }

const boot = bootSrc();
const snd = sndSrc("/jarvis");

ok("โค้ดทั้งสองก้อนอ่านได้ ไม่มีที่ผิด", () => {
  new Function(boot);
  new Function(snd);
});

ok("หน้าจอบูตจบเองเสมอ — ไม่มีทางค้าง", () => {
  assert.ok(/if \(p >= 1\) \{ go\(\); return; \}/.test(boot), "ไม่มีจุดจบเมื่อแถบเต็ม");
  assert.ok(boot.includes('addEventListener("pointerdown", go)'), "แตะข้ามไม่ได้");
  assert.ok(boot.includes("prefers-reduced-motion"), "ไม่เคารพการตั้งค่าลดการเคลื่อนไหว");
});

ok("ไปปลายทางครั้งเดียว ถึงจะแตะข้ามพร้อมแถบเต็มพอดี", () => {
  /* กันเคสแตะตอนแถบใกล้เต็ม แล้วทั้งสองทางสั่งเปลี่ยนหน้าซ้อนกัน */
  assert.ok(boot.includes("if (done) return;") && boot.includes("done = true;"), "ไม่มีตัวกันสั่งซ้ำ");
});

ok("สั้นพอที่จะไม่รำคาญ — ไม่เกิน 2 วินาที", () => {
  const m = boot.match(/var FULL = (\d+), SHORT = (\d+)/);
  assert.ok(m, "ไม่เจอค่าเวลา");
  const full = Number(m[1]), short = Number(m[2]);
  assert.ok(full <= 2000, "หน้าจอบูตยาวเกิน 2 วินาที (" + full + " ms)");
  assert.ok(short < full, "ปิดเสียงแล้วต้องสั้นกว่า");
});

ok("แถบโหลดมีครบตามที่ภูมขอ (ภูม 2026-12-26)", () => {
  assert.ok(boot.includes("SYNCHRONIZING"), "ไม่มีคำว่า SYNCHRONIZING");
  assert.ok(boot.includes("READY"), "ไม่มีคำว่า READY");
  assert.ok(boot.includes('id="axpc"'), "ไม่มีตัวเลขเปอร์เซ็นต์");
});

ok("แผง HUD มีครบ — กรอบมุม · รายการขั้น · วงโลก · คลื่นเสียง", () => {
  assert.ok(boot.includes(".hud:before") && boot.includes(".hud:after"), "ไม่มีกรอบมุม");
  assert.ok(boot.includes("AUTH_7741"), "ไม่มีรายการขั้นตอน");
  assert.ok(boot.includes(".globe"), "ไม่มีวงโลก");
  assert.ok(boot.includes(".wave"), "ไม่มีคลื่นเสียง");
});

ok("เสียงเข้าระบบใช้ไฟล์ของภูม ไม่ใช่เสียงสังเคราะห์แล้ว", () => {
  assert.ok(snd.includes("/jarvis/snd/boot.mp3"), "ไม่ได้ใช้ไฟล์เสียง");
  assert.ok(!snd.includes("createOscillator"), "ยังมีเสียงสังเคราะห์ค้างอยู่");
});

ok("ไฟล์เสียงมีอยู่จริงทั้ง 2 ตัว", () => {
  for (const f of ["tap.mp3", "boot.mp3"]) {
    const p = path.join(__dirname, "app-sounds", f);
    assert.ok(fs.existsSync(p), "ไม่มีไฟล์ " + f);
    assert.ok(fs.statSync(p).size > 1000, f + " เล็กผิดปกติ");
  }
});

ok("ปิดเสียงแล้วต้องเงียบจริงทั้งสองเสียง", () => {
  const tap = snd.slice(snd.indexOf("function tap()"), snd.indexOf("function preload()"));
  const bt = snd.slice(snd.indexOf("function boot()"), snd.indexOf("/* เตรียมเสียงไว้"));
  assert.ok(tap.includes("if (!on()) return;"), "เสียงจิ้มไม่เช็คสวิตช์");
  assert.ok(bt.includes("if (!on()) return;"), "เสียงเข้าระบบไม่เช็คสวิตช์");
});

console.log(`\n✅ axis-boot: ${n} ข้อผ่าน`);
