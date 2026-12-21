/* เทสคำศัพท์ที่ทีมสอนเอง — ภูม 2026-12-21 *"ตอบผิดแล้วสอนได้ทันที"* */
const assert = require("node:assert/strict");
const { cleanTeach, matchTaught, teachHint, createTeach } = require("./axis-teach.js");

/* 🪤 เทสบางข้อเป็น async — runner เดิม (fn() เฉยๆ) ปล่อยข้อที่ตกหลุดไปเป็น
      unhandled rejection แล้วรายงานว่า "ผ่าน" ⇒ เทสเขียวหลอก
      ⇒ เก็บไว้ก่อน แล้ว await ทีละข้อ (ภูม 2026-12-21) */
const tests = [];
const t = (name, fn) => tests.push([name, fn]);

console.log("📖 axis-teach");

/* ── ตัดขยะ ──────────────────────────────────── */
t("รับคำปกติ", () => {
  assert.deepEqual(cleanTeach(" เฌอ ", " ชั้นวางของในโกดัง "),
    { word: "เฌอ", means: "ชั้นวางของในโกดัง" });
});

t("🪤 คำสั้นเกิน 1 ตัว = ไม่รับ (จะไปโผล่ทุกคำถาม)", () => {
  assert.equal(cleanTeach("ก", "อะไรสักอย่าง"), null);
  assert.equal(cleanTeach("", "x"), null);
});

t("ไม่มีความหมาย = ไม่รับ", () => {
  assert.equal(cleanTeach("เฌอ", ""), null);
  assert.equal(cleanTeach("เฌอ", null), null);
});

t("ตัดความยาว", () => {
  assert.ok(cleanTeach("ก".repeat(90), "x").word.length <= 40);
  assert.ok(cleanTeach("เฌอ", "ย".repeat(400)).means.length <= 200);
});

/* ── จับคำในคำถาม ───────────────────────────── */
const TAUGHT = [
  { word: "เฌอ", means: "ชั้นวางของในโกดัง" },
  { word: "แร็ค", means: "ชั้นเหล็กฝั่งโซน B" },
  { word: "ลงเฌอ", means: "เอาของขึ้นชั้น" },
];

t("เจอคำที่สอนไว้ในคำถาม", () => {
  const hit = matchTaught(TAUGHT, "ของล็อตนี้ขึ้นเฌอยัง");
  assert.equal(hit.length, 1);
  assert.equal(hit[0].word, "เฌอ");
});

t("🔑 คำยาวมาก่อนคำสั้น (เจาะจงกว่า)", () => {
  const hit = matchTaught(TAUGHT, "ลงเฌอหรือยัง");
  assert.equal(hit[0].word, "ลงเฌอ");
});

t("ไม่มีคำไหนเกี่ยว = ลิสต์ว่าง", () => {
  assert.deepEqual(matchTaught(TAUGHT, "ตู้มาถึงยัง"), []);
  assert.deepEqual(matchTaught(null, "อะไรก็ตาม"), []);
  assert.deepEqual(matchTaught(TAUGHT, ""), []);
});

/* ── คำใบ้ ──────────────────────────────────── */
t("คำใบ้มีคำกับความหมาย", () => {
  const h = teachHint(TAUGHT, "ขึ้นเฌอยัง");
  assert.ok(h.includes("เฌอ"));
  assert.ok(h.includes("ชั้นวางของในโกดัง"));
});

t("ไม่เกี่ยว = ไม่ส่งอะไร (ประหยัดคำสั่ง)", () => {
  assert.equal(teachHint(TAUGHT, "ตู้มาถึงยัง"), "");
  assert.equal(teachHint([], "ขึ้นเฌอยัง"), "");
});

/* ── ตัวเก็บลงฐาน (ฐานจำลอง) ─────────────────── */
function fakeDb() {
  const rows = [];
  let seq = 1;
  function table() {
    const q = { f: null, op: null, val: null };
    const run = () => {
      const hit = q.f ? rows.filter((r) => r[q.f.k] === q.f.v) : rows.slice();
      if (q.op === "update") hit.forEach((r) => Object.assign(r, q.val));
      if (q.op === "delete") for (const r of hit) rows.splice(rows.indexOf(r), 1);
      return { data: hit };
    };
    const api = {
      select() { q.op = "select"; return api; },
      insert(o) { rows.push({ id: seq++, made_at: new Date().toISOString(), ...o }); return Promise.resolve({}); },
      update(o) { q.op = "update"; q.val = o; return api; },
      delete() { q.op = "delete"; return api; },
      eq(k, v) { q.f = { k, v }; return (q.op === "update" || q.op === "delete") ? Promise.resolve(run()) : api; },
      order() { return api; },
      limit() { return Promise.resolve(run()); },
    };
    return api;
  }
  return { from: () => table(), _rows: rows };
}

t("สอนคำใหม่ แล้วคำใบ้ติดทันที (ไม่ต้องรอแคช)", async () => {
  const db = fakeDb();
  const teach = createTeach(db);
  await teach.teach("เฌอ", "ชั้นวางของในโกดัง", "ภูม");
  const h = await teach.hintFor("ของขึ้นเฌอยัง");
  assert.ok(h.includes("ชั้นวางของในโกดัง"), h);
});

t("สอนซ้ำคำเดิม = ทับของเก่า ไม่เพิ่มแถว", async () => {
  const db = fakeDb();
  const teach = createTeach(db);
  await teach.teach("เฌอ", "ชั้นวาง", "ภูม");
  const r = await teach.teach("เฌอ", "ชั้นเหล็กโซน B", "ภูม");
  assert.equal(r["แก้ของเดิม"], true);
  assert.equal(db._rows.length, 1);
  assert.equal(db._rows[0].means, "ชั้นเหล็กโซน B");
});

t("🔑 สอนแล้วลบคำนั้นออกจากสมุดที่ฟังไม่ออก", async () => {
  const db = fakeDb();
  let forgot = null;
  const teach = createTeach(db, { forget: async (w) => { forgot = w; return 1; } });
  await teach.teach("เฌอ", "ชั้นวาง", "ภูม");
  assert.equal(forgot, "เฌอ");
});

t("สอนคำที่ใช้ไม่ได้ = โยนข้อผิดบอกเหตุ", async () => {
  const teach = createTeach(fakeDb());
  await assert.rejects(() => teach.teach("ก", "x"), /อย่างน้อย 2 ตัวอักษร/);
});

t("ลบคำที่สอนผิดได้", async () => {
  const db = fakeDb();
  const teach = createTeach(db);
  await teach.teach("เฌอ", "ชั้นวาง", "ภูม");
  await teach.unteach("เฌอ");
  assert.equal(db._rows.length, 0);
});

(async () => {
  let pass = 0, fail = 0;
  for (const [name, fn] of tests) {
    try { await fn(); pass++; console.log("  ✓ " + name); }
    catch (e) { fail++; console.error("  ✗ " + name + "\n    " + ((e && e.message) || e)); }
  }
  console.log("\n" + (fail ? "❌ " : "✅ ") + "ผ่าน " + pass + " ข้อ" + (fail ? " · ตก " + fail : ""));
  process.exitCode = fail ? 1 : 0;
})();
