// ยามกระดานงาน — 6 ท่อต้องยิงถูกตัว · เรื่องมั่วต้องไม่ยิงฐาน
const assert = require("node:assert/strict");

let pass = 0, fail = 0;
async function it(name, fn) {
  try { await fn(); pass += 1; console.log("  ✓ " + name); }
  catch (e) { fail += 1; console.error("  ✗ " + name + "\n    " + (e && e.message)); }
}
const { createJarvis } = require("./jarvis-brain");

console.log("📋 กระดานงาน (work_board)");

function spy() {
  const calls = [];
  const j = createJarvis(async (q, args) => { calls.push({ q, args: args || {} }); return { ok: true }; }, {});
  return { j, calls };
}
const me = { line_user_id: "U1", login: "admin_poom", nickname: "ภูม", code: "AD008" };

async function main() {
  await it("แต่ละเรื่องยิงท่อของตัวเอง ไม่สลับกัน", async () => {
    const want = {
      lots: "lots-missing", risky: "risky-tracks", hs: "hs-pending",
      drivers: "driver-runs", myday: "my-day", pending: "pending",
    };
    for (const [what, q] of Object.entries(want)) {
      const { j, calls } = spy();
      await j.runTool("work_board", { what }, me);
      assert.equal(calls.length, 1, what + ": ควรยิงท่อครั้งเดียว");
      assert.equal(calls[0].q, q, what);
    }
  });

  await it("เรื่องที่ไม่รู้จัก = ไม่ยิงฐานเลย + บอกว่าเลือกอะไรได้", async () => {
    for (const what of ["มั่วๆ", "", null, "DROP TABLE"]) {
      const { j, calls } = spy();
      const r = await j.runTool("work_board", { what }, me);
      assert.equal(calls.length, 0, "ห้ามยิงท่อ: " + what);
      assert.ok(r.error, "ต้องบอกว่าไม่รู้จัก");
      assert.ok(Array.isArray(r.เลือกได้) && r.เลือกได้.length === 6);
    }
  });

  await it("ตัวพิมพ์ใหญ่/ช่องว่าง ต้องยังใช้ได้", async () => {
    const { j, calls } = spy();
    await j.runTool("work_board", { what: "  LOTS  " }, me);
    assert.equal(calls[0].q, "lots-missing");
  });

  await it("🔴 สรุปงานรายคน ต้องส่งว่าเป็นใคร ไม่งั้นได้งานคนอื่น", async () => {
    const { j, calls } = spy();
    await j.runTool("work_board", { what: "myday" }, me);
    assert.equal(calls[0].args.login, "admin_poom");
  });

  await it("ไม่รู้ว่าเป็นใคร = ไม่ยิงท่อสรุปรายคน (กันหยิบงานคนอื่นมาตอบ)", async () => {
    for (const who of [null, {}, { nickname: "ใครไม่รู้" }]) {
      const { j, calls } = spy();
      const r = await j.runTool("work_board", { what: "myday" }, who);
      assert.equal(calls.length, 0, JSON.stringify(who));
      assert.ok(r.error);
    }
  });

  await it("ท่อรอตอบพิกัดส่งเพดานจำนวนไปด้วย (ไม่ดึงทั้งตาราง)", async () => {
    const { j, calls } = spy();
    await j.runTool("work_board", { what: "hs" }, me);
    assert.ok(Number(calls[0].args.limit) > 0);
  });

  console.log(`\n${fail ? "❌" : "✅"} ${pass} ผ่าน · ${fail} ตก`);
  if (fail) process.exit(1);
}
void main();
