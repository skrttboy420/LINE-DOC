/**
 * 👋 ยามของคำทักทาย — ภูม 2026-12-20
 *    *"พูดต้อนรับแล้วต่อด้วยอะไรที่มันดูเป็นปัญญาประดิษฐ์"*
 *    *"ไม่ใช่พอเรียก แล้วมันก็จะตอบแต่ ว่าไงครับ"*
 */
const assert = require("node:assert/strict");
const { greetLine, wakeReply, pick, partOfDay, OPENERS, WAKE_REPLIES } = require("./axis-greet");

let pass = 0, fail = 0;
function it(name, fn) {
  try { fn(); pass += 1; console.log("  ✓ " + name); }
  catch (e) { fail += 1; console.error("  ✗ " + name + "\n    " + (e && e.message)); }
}
/** ตัวสุ่มที่รู้ผลล่วงหน้า */
const fixed = (v) => () => v;
/** ตัวสุ่มที่คืนคนละค่าต่อการเรียก — wakeReply เรียก rnd 2 ครั้ง
 *  ครั้งที่ 1 = ตัดสินว่าใส่ชื่อไหม (< 0.4) · ครั้งที่ 2 = เลือกคำ */
const seq = (...v) => { let i = 0; return () => v[Math.min(i++, v.length - 1)]; };

console.log("\n👋 คำทักทาย");

it("สั้น 1 บรรทัด ไม่มีขึ้นบรรทัดใหม่", () => {
  for (const h of [1, 9, 14, 19, 22]) {
    const t = greetLine({ name: "ภูม", hour: h, rnd: fixed(0.3) });
    assert.ok(!t.includes("\n"), "ต้องไม่มีขึ้นบรรทัดใหม่: " + t);
    assert.ok(t.length < 60, "ยาวไป: " + t);
  }
});

it("🔴 ไม่พูดถึงงานหรือระบบ Pacred (ภูมสั่ง 12-20)", () => {
  for (let r = 0; r < 10; r++) {
    const t = greetLine({ name: "ภูม", hour: 9, rnd: fixed(r / 10) });
    assert.ok(!/Pacred|ข้อมูลงาน|ระบบ A\.X\.I\.S\. พร้อม/.test(t), "ยังพูดถึงงาน: " + t);
  }
});

it("เปลี่ยนตามเวลา — เช้า/ดึก ไม่เหมือนกัน", () => {
  assert.match(greetLine({ hour: 7, rnd: fixed(0) }), /อรุณสวัสดิ์/);
  assert.match(greetLine({ hour: 1, rnd: fixed(0) }), /ดึก/);
});

it("ใส่ชื่อเมื่อสุ่มได้ · ไม่ใส่เมื่อสุ่มไม่ได้", () => {
  assert.match(greetLine({ name: "ภูม", hour: 14, rnd: fixed(0.1) }), /ภูม/);
  assert.ok(!greetLine({ name: "ภูม", hour: 14, rnd: fixed(0.9) }).includes("ภูม"));
});

it("ไม่มีชื่อ = ไม่พัง ไม่มีช่องว่างค้าง", () => {
  const t = greetLine({ hour: 14, rnd: fixed(0.1) });
  assert.ok(!t.includes("  "), "มีช่องว่างซ้อน: " + JSON.stringify(t));
  assert.ok(!t.includes("{ชื่อ}"));
});

it("🔴 ไม่ซ้ำเดิมทุกครั้ง", () => {
  const seen = new Set();
  for (let i = 0; i < 20; i++) seen.add(greetLine({ name: "ภูม", hour: 9 }));
  assert.ok(seen.size >= 4, "ซ้ำเกินไป ได้แค่ " + seen.size + " แบบ");
});

console.log("\n🎙 ตอบรับตอนเรียกชื่อ");

it("สั้นมาก (คนกำลังจะพูดต่อ)", () => {
  for (let r = 0; r < 10; r++) {
    const t = wakeReply({ name: "ภูม", rnd: fixed(r / 10) });
    assert.ok(t.length <= 20, "ยาวไป: " + t);
  }
});

it("🔴 ไม่ซ้ำเดิมทุกครั้ง (ภูมสั่ง — ไม่งั้นดูเป็นหุ่นยนต์)", () => {
  const seen = new Set();
  for (let i = 0; i < 30; i++) seen.add(wakeReply({ name: "ภูม" }));
  assert.ok(seen.size >= 5, "ซ้ำเกินไป ได้แค่ " + seen.size + " แบบ");
});

it("ใส่ชื่อบ้าง ไม่ใส่บ้าง", () => {
  /* 🪤 ตัวสุ่มถูกเรียก 2 ครั้ง — ครั้งแรกตัดสินว่าใส่ชื่อไหม ครั้งที่สองเลือกคำ
        ⇒ ต้องป้อนคนละค่า ไม่งั้นเงื่อนไขขัดกันเอง (ค่าที่ผ่าน 0.4 ไปเลือกได้แต่คำต้นๆ) */
  const seq = (...xs) => { let i = 0; return () => xs[Math.min(i++, xs.length - 1)]; };
  assert.match(wakeReply({ name: "ภูม", rnd: seq(0.1, 0.55) }), /ภูม/, "ผ่านเกณฑ์ใส่ชื่อ + เลือกคำที่มีชื่อ");
  assert.ok(!wakeReply({ name: "ภูม", rnd: seq(0.9, 0.55) }).includes("ภูม"), "ไม่ผ่านเกณฑ์ = ไม่ใส่ชื่อ");
});

/* 🪤 24/12 — เทสเดิมสุ่มจริง 40 ครั้งแล้วหวังว่าเจอครบทั้ง 2 แบบ
 * แต่โอกาสใส่ชื่อจริง = 0.4 × (2 ใน 10 คำที่มีช่องชื่อ) = **8%**
 * ⇒ 40 ครั้งไม่ใส่ชื่อเลย มีโอกาส 4% = ตก 1 ใน 25 รอบ โดยที่โค้ดไม่ได้พัง
 *   (เทสแดงเพราะดวง = คนเลิกเชื่อเทส แล้วบั๊กจริงจะไม่มีใครดู)
 * 🔑 แก้เป็นไล่คำทักทายทีละคำ โดยคุมตัวสุ่มทั้ง 2 จังหวะ ⇒ ผลแน่นอนทุกรอบ */
it("ไล่คำทักทายทุกแบบ — ต้องมีทั้งคำที่ใส่ชื่อได้และคำที่ไม่ใส่", () => {
  let withName = 0, without = 0;
  for (let k = 0; k < WAKE_REPLIES.length; k++)                 // 0 = ใส่ชื่อแน่ · k = เลือกคำที่ k
    (wakeReply({ name: "ภูม", rnd: seq(0, k / WAKE_REPLIES.length) }).includes("ภูม")
      ? withName++ : without++);
  assert.ok(withName > 0, "ไม่มีคำทักทายแบบไหนใส่ชื่อได้เลย");
  assert.ok(without > 0, "คำทักทายใส่ชื่อหมดทุกแบบ");
});

it("สุ่มได้ ≥ 0.4 = ไม่ใส่ชื่อ ไม่ว่าคำไหน", () => {
  for (let k = 0; k < WAKE_REPLIES.length; k++) {
    const t = wakeReply({ name: "ภูม", rnd: seq(0.9, k / WAKE_REPLIES.length) });
    assert.ok(!t.includes("ภูม"), "สุ่มเกินเกณฑ์แล้วยังใส่ชื่อ: " + t);
  }
});

it("ตัวสุ่มจริง (Math.random) ก็ให้ครบทั้ง 2 แบบ", () => {
  let withName = 0, without = 0;
  for (let i = 0; i < 600; i++)
    (wakeReply({ name: "ภูม" }).includes("ภูม") ? withName++ : without++);
  assert.ok(withName > 0, "ไม่เคยใส่ชื่อเลย ใน 600 ครั้ง");
  assert.ok(without > 0, "ใส่ชื่อทุกครั้งใน 600 ครั้ง");
});

it("ไม่มีชื่อ = ไม่มีช่องว่างค้าง", () => {
  for (let r = 0; r < 10; r++) {
    const t = wakeReply({ rnd: fixed(r / 10) });
    assert.ok(!t.includes("  ") && !t.includes("{ชื่อ}"), JSON.stringify(t));
  }
});

console.log("\n🔧 ตัวช่วย");

it("แบ่งช่วงเวลาถูก", () => {
  assert.equal(partOfDay(3), "lateNight");
  assert.equal(partOfDay(9), "morning");
  assert.equal(partOfDay(14), "afternoon");
  assert.equal(partOfDay(19), "evening");
  assert.equal(partOfDay(22), "night");
  assert.equal(partOfDay(NaN), "day");
});

it("🪤 สุ่มได้ 1.0 พอดี ต้องไม่ล้นอาเรย์", () => {
  assert.ok(OPENERS.includes(pick(OPENERS, fixed(1))));
  assert.ok(WAKE_REPLIES.includes(pick(WAKE_REPLIES, fixed(0.999999999))));
});

it("อาเรย์ว่าง = คืนค่าว่าง ไม่พัง", () => {
  assert.equal(pick([], fixed(0.5)), "");
  assert.equal(pick(null, fixed(0.5)), "");
});

console.log("\n" + (fail ? "❌ " : "✅ ") + pass + " ผ่าน · " + fail + " ตก\n");
process.exitCode = fail ? 1 : 0;
