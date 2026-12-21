/**
 * เทส axis-chat — ประวัติแชท (ภูม 2026-12-21)
 * 🔒 แชทมีข้อมูลลูกค้า ⇒ เทสต้องคุมว่าคนอื่นแตะไม่ได้จริง
 */
const assert = require("node:assert/strict");
const { createChats, titleOf, cleanMsgs, sayWhen, MAX_MSGS, MAX_BODY } = require("./axis-chat");

let pass = 0, fail = 0;
const tests = [];
const it = (name, fn) => tests.push([name, fn]);

console.log("\n💬 ตั้งหัวข้อห้อง");

it("หัวข้อมาจากคำถามแรก", () => {
  assert.equal(titleOf("ตู้ GZE261214-1 มีของกี่ใบ"), "ตู้ GZE261214-1 มีของกี่ใบ");
});

it("ตัดคำลงท้ายทิ้ง ไม่ให้หัวข้อยาวเกินจำเป็น", () => {
  assert.equal(titleOf("ตู้นี้มีกี่ใบครับ"), "ตู้นี้มีกี่ใบ");
  assert.equal(titleOf("ขอดูหน่อยนะ"), "ขอดู");
});

it("🔒 เบอร์โทรห้ามขึ้นเป็นหัวข้อ (ชื่อห้องเห็นกันทั้งแผง)", () => {
  assert.ok(!titleOf("โทรหา 0812345678 ยัง").includes("0812345678"));
});

it("คำถามยาว = ตัดแล้วใส่จุดไข่ปลา", () => {
  const t = titleOf("ก".repeat(200));
  assert.ok(t.length <= 80);
  assert.ok(t.endsWith("…"));
});

it("ไม่มีคำถาม = แชทใหม่", () => {
  assert.equal(titleOf(""), "แชทใหม่");
  assert.equal(titleOf(null), "แชทใหม่");
  assert.equal(titleOf("   "), "แชทใหม่");
});

console.log("\n🧹 ล้างข้อความก่อนเก็บ");

it("รับเฉพาะ user / assistant", () => {
  const out = cleanMsgs([
    { role: "user", content: "ก" },
    { role: "assistant", content: "ข" },
    { role: "system", content: "แอบสั่ง" },      /* 🔴 ห้ามเก็บ — ส่งกลับเข้าสมองได้ */
    { role: "tool", content: "ค" },
  ]);
  assert.equal(out.length, 2);
  assert.ok(!JSON.stringify(out).includes("แอบสั่ง"));
});

it("ข้อความว่าง = ทิ้ง", () => {
  assert.equal(cleanMsgs([{ role: "user", content: "   " }, { role: "user", content: "" }]).length, 0);
});

it("ข้อความยาวเกิน = ตัด", () => {
  const out = cleanMsgs([{ role: "user", content: "ก".repeat(MAX_BODY + 500) }]);
  assert.equal(out[0].content.length, MAX_BODY);
});

it("ข้อความเยอะเกิน = เก็บท้าย (ของล่าสุดสำคัญกว่า)", () => {
  const many = Array.from({ length: MAX_MSGS + 20 }, (_, i) => ({ role: "user", content: "ข้อ " + i }));
  const out = cleanMsgs(many);
  assert.equal(out.length, MAX_MSGS);
  assert.ok(out[out.length - 1].content.includes(String(MAX_MSGS + 19)));
});

it("ข้อมูลพัง = ไม่ล้ม", () => {
  assert.deepEqual(cleanMsgs(null), []);
  assert.deepEqual(cleanMsgs([null, undefined, 5, "x"]), []);
});

console.log("\n🕒 เวลาอ่านง่าย");

it("บอกเวลาเป็นภาษาคน", () => {
  const now = Date.parse("2026-12-21T10:00:00Z");
  const ago = (min) => new Date(now - min * 60000).toISOString();
  assert.equal(sayWhen(ago(0.5), now), "เมื่อครู่");
  assert.equal(sayWhen(ago(30), now), "30 นาทีที่แล้ว");
  assert.equal(sayWhen(ago(180), now), "3 ชม.ที่แล้ว");
  assert.equal(sayWhen(ago(60 * 25), now), "เมื่อวาน");
  assert.equal(sayWhen(ago(60 * 24 * 3), now), "3 วันก่อน");
  assert.equal(sayWhen("พัง", now), "");
});

console.log("\n🔒 เจ้าของห้อง");

/* ฐานจำลอง — ทำงานตอนจบ chain เหมือน Supabase จริง */
function fakeDb(rows) {
  const db = { rows: rows || [], nextId: 100 };
  db.from = () => {
    const f = { eqs: {}, ins: null, upd: null, del: false };
    const api = {
      select: () => api,
      eq: (c, v) => { f.eqs[c] = v; return api; },
      in: () => api,
      order: () => api,
      limit: () => ({ data: pick(), error: null }),
      range: () => ({ data: [], error: null }),
      insert: (o) => { f.ins = o; return api; },
      update: (o) => { f.upd = o; return api; },
      delete: () => { f.del = true; return api; },
      maybeSingle: () => {
        if (f.ins) { const r = { id: db.nextId += 1, ...f.ins }; db.rows.push(r); return { data: r, error: null }; }
        const hit = pick()[0] || null;
        if (f.upd && hit) Object.assign(hit, f.upd);
        return { data: hit, error: null };
      },
      then: (fn) => {                        /* delete ไม่มี maybeSingle ⇒ await ตรงๆ */
        if (f.del) { const kill = new Set(pick().map((r) => r.id)); db.rows = db.rows.filter((r) => !kill.has(r.id)); }
        return Promise.resolve(fn({ data: null, error: null }));
      },
    };
    function pick() {
      return db.rows.filter((r) => Object.entries(f.eqs).every(([k, v]) => String(r[k]) === String(v)));
    }
    return api;
  };
  return db;
}

const MSGS = [{ role: "user", content: "ตู้นี้มีกี่ใบ" }, { role: "assistant", content: "155 ใบครับ" }];

it("สร้างห้องใหม่ได้ + ตั้งหัวข้อเอง", async () => {
  const c = createChats(fakeDb([]));
  const r = await c.save(null, "AD008", MSGS);
  assert.ok(r.id);
  assert.equal(r.title, "ตู้นี้มีกี่ใบ");
});

it("🔒 คนอื่นเปิดห้องเราไม่ได้", async () => {
  const db = fakeDb([]);
  const c = createChats(db);
  const r = await c.save(null, "AD008", MSGS);
  assert.ok(await c.open(r.id, "AD008"));
  assert.equal(await c.open(r.id, "AD999"), null);
});

it("🔒 คนอื่นเขียนทับห้องเราไม่ได้ (ได้ห้องใหม่ของตัวเองแทน)", async () => {
  const db = fakeDb([]);
  const c = createChats(db);
  const mine = await c.save(null, "AD008", MSGS);
  const theirs = await c.save(mine.id, "AD999", [{ role: "user", content: "แอบเขียน" }]);
  assert.notEqual(theirs.id, mine.id);
  const still = await c.open(mine.id, "AD008");
  assert.ok(!JSON.stringify(still.msgs).includes("แอบเขียน"));
});

it("🔒 คนอื่นลบห้องเราไม่ได้", async () => {
  const db = fakeDb([]);
  const c = createChats(db);
  const r = await c.save(null, "AD008", MSGS);
  await c.remove(r.id, "AD999");
  assert.ok(await c.open(r.id, "AD008"), "ห้องต้องยังอยู่");
  await c.remove(r.id, "AD008");
  assert.equal(await c.open(r.id, "AD008"), null);
});

it("🔒 รายการเห็นเฉพาะของตัวเอง", async () => {
  const db = fakeDb([]);
  const c = createChats(db);
  await c.save(null, "AD008", MSGS);
  await c.save(null, "AD999", [{ role: "user", content: "ของคนอื่น" }]);
  const mine = await c.list("AD008");
  assert.equal(mine.length, 1);
  assert.equal(mine[0].title, "ตู้นี้มีกี่ใบ");
});

it("ไม่รู้ว่าใคร = ทำอะไรไม่ได้", async () => {
  const c = createChats(fakeDb([]));
  assert.deepEqual(await c.list(""), []);
  assert.equal(await c.open(1, ""), null);
  await assert.rejects(() => c.save(null, "", MSGS));
});

it("ไม่มีข้อความ = ไม่สร้างห้องเปล่า", async () => {
  const c = createChats(fakeDb([]));
  await assert.rejects(() => c.save(null, "AD008", []));
});

it("บันทึกซ้ำที่ห้องเดิม = ไม่สร้างห้องใหม่", async () => {
  const db = fakeDb([]);
  const c = createChats(db);
  const a = await c.save(null, "AD008", MSGS);
  const b = await c.save(a.id, "AD008", [...MSGS, { role: "user", content: "อีกคำถาม" }]);
  assert.equal(a.id, b.id);
  assert.equal((await c.open(a.id, "AD008")).msgs.length, 3);
});

(async () => {
  for (const [name, fn] of tests) {
    try { await fn(); pass += 1; console.log("  ✓ " + name); }
    catch (e) { fail += 1; console.log("  ✗ " + name + "\n      " + ((e && e.message) || e)); }
  }
  console.log("\n" + (fail ? "❌ " : "✅ ") + pass + " ผ่าน · " + fail + " ตก\n");
  process.exitCode = fail ? 1 : 0;
})();
