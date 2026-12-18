// ยามความจำ — ลบได้เฉพาะของที่ควรลบ และของกลางต้องไม่ค้างถาวร
const assert = require("node:assert/strict");

let pass = 0, fail = 0;
async function it(name, fn) {
  try { await fn(); pass += 1; console.log("  ✓ " + name); }
  catch (e) { fail += 1; console.error("  ✗ " + name + "\n    " + (e && e.message)); }
}
const { createMemory, searchMemories, cleanMemory, wantsShared } = require("./axis-memory");

console.log("🧠 ความจำ (axis-memory)");

/** ฐานจำลอง — รองรับเท่าที่ความจำใช้: select().eq().maybeSingle() กับ delete().eq() */
function fakeDb(rows) {
  const state = rows.slice();
  const api = { rows: state };
  api.from = () => {
    let mode = "", id = null;
    const q = {
      select() { mode = "select"; return q; },
      delete() { mode = "delete"; return q; },
      eq(col, v) { if (col === "id") id = Number(v); return q; },
      async maybeSingle() { return { data: state.find((r) => r.id === id) || null, error: null }; },
      /* delete().eq() ถูก await ตรงๆ ⇒ ต้องเป็น thenable */
      then(done) {
        if (mode === "delete") {
          const k = state.findIndex((r) => r.id === id);
          if (k >= 0) state.splice(k, 1);
        }
        done({ error: null });
      },
    };
    return q;
  };
  return api;
}

async function main() {
  await it("ลบเรื่องของตัวเองได้", async () => {
    const db = fakeDb([{ id: 1, owner: "U1", created_by: "ภูม" }]);
    const m = createMemory(db);
    assert.equal(await m.forget("U1", 1), true);
    assert.equal(db.rows.length, 0, "ต้องหายไปจากฐาน");
  });

  await it("🔒 ลบเรื่องของคนอื่นไม่ได้", async () => {
    const db = fakeDb([{ id: 1, owner: "U2", created_by: "คนอื่น" }]);
    const m = createMemory(db);
    await assert.rejects(() => m.forget("U1", 1), /ของคนอื่น/);
    assert.equal(db.rows.length, 1, "ต้องยังอยู่");
  });

  await it("🔴 ของกลางต้องลบได้ ไม่ค้างถาวร", async () => {
    /* คอลัมน์คนจดเก็บชื่อเล่น ไม่ใช่รหัส ⇒ ถ้าบังคับว่าต้องเป็นคนจด จะไม่มีใครลบได้เลย */
    const db = fakeDb([{ id: 7, owner: null, created_by: "ภูม" }]);
    const m = createMemory(db);
    assert.equal(await m.forget("U1", 7), true);
    assert.equal(db.rows.length, 0);
  });

  await it("เรื่องที่ไม่มีอยู่ = ตอบว่าไม่เจอ ไม่ใช่ล้ม", async () => {
    const m = createMemory(fakeDb([]));
    assert.equal(await m.forget("U1", 999), false);
  });

  await it("เลขที่ใช้ไม่ได้ = บอกตรงๆ", async () => {
    const m = createMemory(fakeDb([]));
    for (const bad of [null, undefined, "", "ขยะ", NaN]) {
      await assert.rejects(() => m.forget("U1", bad), /ไม่รู้ว่าจะลืมเรื่องไหน/);
    }
  });

  await it("ไม่รู้ว่าเป็นใคร = ไม่ลบอะไรทั้งนั้น", async () => {
    const db = fakeDb([{ id: 1, owner: null }]);
    const m = createMemory(db);
    await assert.rejects(() => m.forget("", 1), /ไม่รู้ว่าเป็นใคร/);
    assert.equal(db.rows.length, 1);
  });

  await it("ค้นเจอเรื่องที่ตรงที่สุดก่อน", () => {
    const rows = [
      { id: 1, topic: "เรทหยวนวันนี้", body: "5.25 บาท" },
      { id: 2, topic: "PR1139 โทรก่อนส่ง", body: "ลูกค้าขอไว้" },
    ];
    const hit = searchMemories(rows, "PR1139 ต้องทำอะไร", 3);
    assert.ok(hit.length);
    assert.equal(hit[0].id, 2);
  });

  await it("หัวข้อ/เนื้อว่าง = ไม่จำ", () => {
    assert.equal(cleanMemory("", ""), null);
    assert.equal(cleanMemory("หัวข้อ", "   "), null);
  });

  await it("รู้ว่าสั่งให้ทั้งทีมรู้ไหม", () => {
    assert.equal(wantsShared("จำไว้ให้ทุกคนรู้ด้วยนะ"), true);
    assert.equal(wantsShared("จำไว้นะ"), false);
  });

  console.log(`\n${fail ? "❌" : "✅"} ${pass} ผ่าน · ${fail} ตก`);
  if (fail) process.exit(1);
}
void main();
