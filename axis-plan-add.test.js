/**
 * เทส axis-plan-add — จดนัดด้วยการพูด (ภูม 2026-12-21)
 *
 * 🔴 กันไม่ให้ถอยกลับ:
 *    1. **ไม่ยืนยัน = ห้ามเขียนฐาน** — นี่คือเครื่องมือตัวแรกของ AXIS ที่เขียนข้อมูลจริง
 *       AI ฟังผิดแล้วจดเลย = ขยะในปฏิทินที่คนต้องมาตามลบ
 *    2. **ขาดอะไรต้องถาม ไม่เดา** — เดารหัสลูกค้าผิด = นัดไปอยู่กับคนอื่น
 *    3. **เวลาแบบไทยต้องแปลงถูก** — "บ่าย 2" = 14:00 ไม่ใช่ 02:00
 */

const assert = require("node:assert/strict");
const { addPlan, timeOf, dayOf, prOf, sayDay } = require("./axis-plan-add");

let n = 0, bad = 0;
const t = (name, fn) => { try { fn(); n++; console.log("  ✓ " + name); }
  catch (e) { bad++; console.log("  ✗ " + name + "\n      " + (e && e.message)); } };
const ta = async (name, fn) => { try { await fn(); n++; console.log("  ✓ " + name); }
  catch (e) { bad++; console.log("  ✗ " + name + "\n      " + (e && e.message)); } };

console.log("axis-plan-add.test.js");

/* 🕐 21 ธ.ค. 2026 12:00 ไทย = วันจันทร์ */
const NOW = Date.UTC(2026, 11, 21, 5, 0, 0);

/* ── ① เวลาแบบไทย ────────────────────────────────────────── */

t("เวลาเต็มรูปผ่านตรงๆ", () => {
  assert.equal(timeOf("09:00"), "09:00");
  assert.equal(timeOf("14:30"), "14:30");
});

t("พูดแค่ตัวเลข = โมงนั้น", () => {
  assert.equal(timeOf("9"), "09:00");
  assert.equal(timeOf("9 โมง"), "09:00");
});

t("🔴 บ่าย 2 = 14:00 ไม่ใช่ 02:00", () => {
  assert.equal(timeOf("บ่าย 2"), "14:00");
  assert.equal(timeOf("บ่ายสาม"), null, "ตัวหนังสือไทยล้วนยังไม่รองรับ ต้องไม่เดา");
  assert.equal(timeOf("บ่าย 3 โมง"), "15:00");
});

t("ทุ่ม = หลัง 6 โมงเย็น", () => {
  assert.equal(timeOf("2 ทุ่ม"), "20:00");
  assert.equal(timeOf("1 ทุ่ม"), "19:00");
});

t("เย็น 5 โมง = 17:00", () => {
  assert.equal(timeOf("เย็น 5 โมง"), "17:00");
});

t("9.30 / 9:30 ได้นาทีด้วย", () => {
  assert.equal(timeOf("9.30"), "09:30");
  assert.equal(timeOf("9:30"), "09:30");
});

t("ไม่บอกเวลา = ว่าง ไม่เดา", () => {
  assert.equal(timeOf(""), null);
  assert.equal(timeOf("เดี๋ยว"), null);
});

t("เวลาเกินจริงไม่รับ", () => {
  assert.equal(timeOf("99"), null);
});

/* ── ② วันนัด (มองไปข้างหน้า) ────────────────────────────── */

t("พรุ่งนี้", () => assert.equal(dayOf({ when: "tomorrow" }, NOW), "2026-12-22"));

t("🔑 วันศุกร์ = ศุกร์ที่จะถึง (ต่างจากของเข้าโกดังที่มองย้อนหลัง)", () => {
  assert.equal(dayOf({ when: "dow:5" }, NOW), "2026-12-25");
});

t("วันที่ 25 = 25 ที่จะถึง", () => {
  assert.equal(dayOf({ when: "date:25" }, NOW), "2026-12-25");
});

t("เขียนวันที่ตรงๆ ก็ได้", () => {
  assert.equal(dayOf({ day: "2027-01-05" }, NOW), "2027-01-05");
});

t("🪤 คำที่เป็นช่วง (เดือนนี้ · 7 วัน) ตั้งนัดไม่ได้ ต้องเป็นวันเดียว", () => {
  assert.equal(dayOf({ when: "month" }, NOW), null);
  assert.equal(dayOf({ when: "week" }, NOW), null);
});

t("ไม่บอกวัน = ไม่เดา", () => assert.equal(dayOf({}, NOW), null));

/* ── ③ รหัสลูกค้า ───────────────────────────────────────── */

t("หารหัสจากช่องไหนก็ได้", () => {
  assert.equal(prOf("PR1156"), "PR1156");
  assert.equal(prOf(null, "ลูกค้า pr847 มารับเอง"), "PR847");
  assert.equal(prOf(null, null, "นัดส่ง PW123"), "PW123");
});

t("ไม่มีรหัส = null", () => assert.equal(prOf("ลูกค้ามารับเอง"), null));

/* ── ④ ลูปจดนัด ─────────────────────────────────────────── */

const fakePlans = () => {
  const saved = [];
  return { saved, add: async (row, who) => { saved.push({ row, who }); return 100 + saved.length; } };
};

(async () => {
  await ta("🔴 ไม่ยืนยัน = ทวนอย่างเดียว ห้ามเขียนฐาน", async () => {
    const p = fakePlans();
    const r = await addPlan(p, { when: "dow:5", time: "9 โมง", pr: "PR1156" }, "ภูม", NOW);
    assert.equal(p.saved.length, 0, "ยังไม่ควรบันทึก");
    assert.ok(r.ยังไม่ได้จด, "ต้องบอกว่ายังไม่จด");
    assert.ok(r.วันนัด.includes("25 ธ.ค."), r.วันนัด);
    assert.ok(r.วันนัด.includes("09:00"), r.วันนัด);
  });

  await ta("ยืนยันแล้วถึงบันทึก + คืนเลขนัด", async () => {
    const p = fakePlans();
    const r = await addPlan(p, { when: "dow:5", time: "9 โมง", pr: "PR1156",
      customer: "บจก. ทดสอบ", confirm: true }, "ภูม", NOW);
    assert.equal(p.saved.length, 1);
    assert.equal(p.saved[0].row.day, "2026-12-25");
    assert.equal(p.saved[0].row.at_time, "09:00");
    assert.equal(p.saved[0].row.pr, "PR1156");
    assert.equal(p.saved[0].who, "ภูม");
    assert.equal(r.เลขนัด, 101);
  });

  await ta("🔴 ไม่มีรหัสลูกค้า = ถามกลับ ไม่เดา ไม่บันทึก", async () => {
    const p = fakePlans();
    const r = await addPlan(p, { when: "tomorrow", confirm: true }, "ภูม", NOW);
    assert.equal(p.saved.length, 0);
    assert.ok(r.ต้องบอกเพิ่ม.includes("รหัสลูกค้า"), r.ต้องบอกเพิ่ม);
  });

  await ta("ไม่มีวันนัด = ถามกลับ", async () => {
    const p = fakePlans();
    const r = await addPlan(p, { pr: "PR1156", confirm: true }, "ภูม", NOW);
    assert.equal(p.saved.length, 0);
    assert.ok(r.ต้องบอกเพิ่ม.includes("วันนัด"));
  });

  await ta("ไม่บอกเวลาก็จดได้ (ลูกค้าบอกแค่วัน)", async () => {
    const p = fakePlans();
    const r = await addPlan(p, { when: "tomorrow", pr: "PR1156", confirm: true }, "ภูม", NOW);
    assert.equal(p.saved[0].row.at_time, null);
    assert.ok(r.จดแล้ว);
  });

  await ta("🪤 นัดวันที่ผ่านมาแล้ว = เตือนก่อน", async () => {
    const p = fakePlans();
    const r = await addPlan(p, { day: "2026-12-01", pr: "PR1156" }, "ภูม", NOW);
    assert.ok(r.เตือน && r.เตือน.includes("ผ่านมาแล้ว"), JSON.stringify(r));
    assert.equal(p.saved.length, 0);
  });

  await ta("ไม่มีปฏิทิน = บอกตรงๆ", async () => {
    const r = await addPlan(null, { when: "tomorrow", pr: "PR1156" }, "ภูม", NOW);
    assert.ok(r.error);
  });

  t("พูดวันให้คนฟังรู้เรื่อง", () => {
    assert.equal(sayDay("2026-12-25"), "วันศุกร์ 25 ธ.ค.");
  });

  console.log(bad ? `\n❌ ${n} ผ่าน · ${bad} ตก` : `\n✅ ${n} ผ่าน · 0 ตก`);
  if (bad) process.exitCode = 1;
})();
