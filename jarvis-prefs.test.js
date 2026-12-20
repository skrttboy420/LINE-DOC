// ยามตั้งค่า JARVIS + รายชื่อเครื่องรับแจ้งเตือน — ค่าตั้งต้นต้องปลอดภัย · คีย์แปลกปลอมต้องตก
const assert = require("node:assert/strict");

let pass = 0, fail = 0;
function it(name, fn) {
  try { fn(); pass += 1; console.log("  ✓ " + name); }
  catch (e) { fail += 1; console.error("  ✗ " + name + "\n    " + (e && e.message)); }
}
const P = require("./jarvis-prefs");
const PU = require("./jarvis-push");

console.log("⚙️  ตั้งค่า JARVIS (jarvis-prefs · jarvis-push)");

it("ไม่เคยตั้งอะไรเลย = ทัก/เสียงเปิด · ไลน์/มือถือปิด (ของส่วนตัวต้องขอก่อน)", () => {
  const d = P.normalizePrefs(null);
  assert.deepEqual(d, { greet: true, voice: true, line: false, push: false });
  for (const junk of [undefined, 0, "", [], "abc", 42]) {
    assert.deepEqual(P.normalizePrefs(junk), d, JSON.stringify(junk));
  }
});

it('"false" ที่เป็นข้อความต้องเป็นเท็จ (ไม่ใช่จริงเพราะเป็นสตริง)', () => {
  assert.equal(P.asBool("false", true), false);
  assert.equal(P.asBool("0", true), false);
  assert.equal(P.asBool("off", true), false);
  assert.equal(P.asBool("", true), false);
  assert.equal(P.asBool("true", false), true);
  assert.equal(P.asBool("ไม่รู้จัก", true), true, "ค่าที่อ่านไม่ออก = ใช้ค่าเดิม");
});

it("กดเปลี่ยนตัวเดียว ตัวอื่นต้องไม่ถูกรีเซ็ต", () => {
  const cur = { greet: false, voice: false, line: true, push: true };
  assert.deepEqual(P.applyPrefs(cur, { voice: true }),
    { greet: false, voice: true, line: true, push: true });
});

it("คีย์แปลกปลอมต้องตกทั้งหมด (หน้าเว็บส่งอะไรมาก็ไม่เชื่อ)", () => {
  const out = P.applyPrefs(null, { hack: true, __proto__: { x: 1 }, admin: "yes", greet: false });
  assert.deepEqual(Object.keys(out).sort(), P.KEYS.slice().sort());
  assert.equal(out.greet, false);
  assert.equal(out.hack, undefined);
});

it("ไม่เปลี่ยนจริง = ไม่ต้องเขียนฐาน", () => {
  assert.equal(P.prefsChanged({ greet: true }, { greet: true }), false);
  assert.equal(P.prefsChanged(null, P.DEFAULTS), false);
  assert.equal(P.prefsChanged({ greet: true }, { greet: false }), true);
});

console.log("\n📱 เครื่องรับแจ้งเตือน (jarvis-push)");

const sub = (n) => ({ endpoint: "https://fcm.googleapis.com/dev" + n, keys: { p256dh: "p" + n, auth: "a" + n } });

it("subscription ที่ขาดช่องสำคัญ ต้องไม่ถูกเก็บ", () => {
  assert.equal(PU.validSub(sub(1)), true);
  for (const bad of [null, {}, { endpoint: "x" }, { endpoint: "https://a", keys: {} },
                     { endpoint: "ไม่ใช่ลิงก์", keys: { p256dh: "a", auth: "b" } },
                     { endpoint: "https://a", keys: { p256dh: "", auth: "b" } }]) {
    assert.equal(PU.validSub(bad), false, JSON.stringify(bad));
  }
  assert.equal(PU.addSub([], { endpoint: "เสีย" }).length, 0, "ของเสียต้องไม่เพิ่ม");
});

it("เครื่องเดิมสมัครซ้ำ = ทับของเก่า ไม่กองซ้ำ", () => {
  let l = PU.addSub([], sub(1), "Android");
  l = PU.addSub(l, sub(1), "Android ใหม่");
  assert.equal(l.length, 1);
  assert.equal(l[0].ua, "Android ใหม่");
});

it("คนเดียวมีหลายเครื่องได้ แต่ไม่เกิน 8 (กันรายชื่อบวมไม่รู้จบ)", () => {
  let l = [];
  for (let i = 1; i <= 12; i++) l = PU.addSub(l, sub(i));
  assert.equal(l.length, 8);
  assert.equal(l[l.length - 1].endpoint, sub(12).endpoint, "ตัวใหม่สุดต้องอยู่");
  assert.ok(!l.some((x) => x.endpoint === sub(1).endpoint), "ตัวเก่าสุดต้องหลุดไป");
});

it("ถอนเครื่องออกได้ทั้งตัวเดียวและหลายตัว", () => {
  let l = PU.addSub(PU.addSub([], sub(1)), sub(2));
  assert.equal(PU.removeSubs(l, sub(1).endpoint).length, 1);
  assert.equal(PU.removeSubs(l, [sub(1).endpoint, sub(2).endpoint]).length, 0);
  assert.equal(PU.removeSubs(l, "ไม่มีอยู่จริง").length, 2, "ลบตัวที่ไม่มี ต้องไม่กระทบของเดิม");
});

it("เก็บเฉพาะช่องที่ต้องใช้ ไม่เก็บอะไรเกินจากที่เบราว์เซอร์ส่งมา", () => {
  const raw = { ...sub(1), secret: "ห้ามเก็บ", expirationTime: 123 };
  const l = PU.addSub([], raw, "UA");
  assert.deepEqual(Object.keys(l[0]).sort(), ["added_at", "endpoint", "keys", "ua"]);
  assert.equal(l[0].secret, undefined);
});

it("404/410 = เครื่องตาย ต้องลบ · error อื่นไม่ลบ (เน็ตสะดุดชั่วคราว)", () => {
  assert.equal(PU.isDeadPushError({ statusCode: 404 }), true);
  assert.equal(PU.isDeadPushError({ statusCode: 410 }), true);
  for (const c of [0, 429, 500, 502, undefined]) {
    assert.equal(PU.isDeadPushError({ statusCode: c }), false, String(c));
  }
});

it("ยังไม่ตั้งกุญแจที่เซิร์ฟเวอร์ = ปิดตัวเองเงียบๆ ไม่ล้ม", async () => {
  assert.equal(PU.pushReady(), false, "เครื่องทดสอบไม่มีกุญแจ");
  const r = await PU.sendToSubs([sub(1)], { title: "x" });
  assert.deepEqual(r, { sent: 0, dead: [], failed: 0, off: true });
});

console.log("\n🔊 ค่าเสียงที่เลือก (ภูม 2026-12-20)");

it("เก็บค่าเสียงได้", () => {
  const out = P.applyPrefs({}, { voicePick: { gender: "female", rate: "fast" } });
  assert.deepEqual(out.voicePick, { gender: "female", rate: "fast" });
});

it("🔴 ค่าแปลกไม่หลุดลงฐาน", () => {
  const out = P.applyPrefs({}, { voicePick: { gender: "<script>", rate: "999" } });
  assert.deepEqual(out.voicePick, { gender: "male", rate: "normal" });
});

it("ไม่ส่งมา = ค่าเดิมไม่หาย", () => {
  const before = { greet: true, voicePick: { gender: "female", rate: "slow" } };
  const out = P.applyPrefs(before, { greet: false });
  assert.deepEqual(out.voicePick, { gender: "female", rate: "slow" });
});

it("เปลี่ยนค่าเสียง = นับว่าเปลี่ยน (ต้องเขียนฐาน)", () => {
  assert.equal(P.prefsChanged(
    { voicePick: { gender: "male", rate: "normal" } },
    { voicePick: { gender: "female", rate: "normal" } },
  ), true);
});

console.log(`\n${fail ? "❌" : "✅"} ${pass} ผ่าน · ${fail} ตก`);
if (fail) process.exit(1);
