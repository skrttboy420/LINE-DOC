/**
 * ⚡ ยามของแคชท่อข้อมูล — ภูม 2026-12-19 *"ตอนนี้มันยังช้าไปนิด"*
 *
 * สิ่งที่ห้ามพลาด: แคชต้องไม่ทำให้ AXIS ตอบข้อมูลเก่า และต้องไม่แคชตอนท่อล้ม
 */
const assert = require("node:assert/strict");
const { withCache } = require("./pacred-cache");

let pass = 0, fail = 0;
async function it(name, fn) {
  try { await fn(); pass += 1; console.log("  ✓ " + name); }
  catch (e) { fail += 1; console.error("  ✗ " + name + "\n    " + (e && e.message)); }
}

/** ตัวยิงจำลอง — นับว่าถูกเรียกกี่ครั้ง */
function spy(result) {
  let n = 0;
  const f = async (q, extra) => { n += 1; return typeof result === "function" ? result(q, extra, n) : result; };
  f.calls = () => n;
  return f;
}

(async () => {
  console.log("\n⚡ แคชท่อข้อมูล Pacred");

  await it("ถามซ้ำในช่วงสั้นๆ = ยิงท่อครั้งเดียว", async () => {
    const g = spy({ ok: true, jobs: [] });
    const c = withCache(g);
    await c("warehouse"); await c("warehouse"); await c("warehouse");
    assert.equal(g.calls(), 1);
  });

  await it("หมดอายุแล้วยิงใหม่ — ไม่ค้างข้อมูลเก่า", async () => {
    let t = 1000;
    const g = spy({ ok: true });
    const c = withCache(g, { ttlMs: 20000, now: () => t });
    await c("warehouse");
    t += 19000; await c("warehouse");
    assert.equal(g.calls(), 1, "ยังไม่หมดอายุ");
    t += 2000; await c("warehouse");
    assert.equal(g.calls(), 2, "หมดอายุแล้วต้องยิงใหม่");
  });

  await it("🔴 ท่อที่ไม่ได้ขึ้นทะเบียน = ไม่แคชเลย (ของสดเสมอ)", async () => {
    const g = spy({ ok: true });
    const c = withCache(g);
    await c("my-day", { login: "a" }); await c("my-day", { login: "a" });
    assert.equal(g.calls(), 2);
  });

  await it("พารามิเตอร์ต่างกัน = คนละชุด", async () => {
    const g = spy((q, e, n) => ({ ok: true, n }));
    const c = withCache(g);
    const a = await c("inbound", { days: 1 });
    const b = await c("inbound", { days: 7 });
    assert.equal(g.calls(), 2);
    assert.notEqual(a.n, b.n);
  });

  await it("ลำดับพารามิเตอร์สลับกัน = ชุดเดียวกัน", async () => {
    const g = spy({ ok: true });
    const c = withCache(g);
    await c("inbound", { days: 1, x: 2 });
    await c("inbound", { x: 2, days: 1 });
    assert.equal(g.calls(), 1);
  });

  await it("🔴 ท่อตอบ error = ไม่แคช (ไม่งั้นค้างพัง 20 วิ)", async () => {
    const g = spy({ error: "query failed" });
    const c = withCache(g);
    await c("warehouse"); await c("warehouse");
    assert.equal(g.calls(), 2, "ต้องลองใหม่ทุกครั้ง");
  });

  await it("🔴 ท่อโยน error = ไม่กลืน ไม่แคช", async () => {
    let n = 0;
    const c = withCache(async () => { n += 1; throw new Error("ท่อล่ม"); });
    await assert.rejects(() => c("warehouse"), /ท่อล่ม/);
    await assert.rejects(() => c("warehouse"), /ท่อล่ม/);
    assert.equal(n, 2);
  });

  await it("⚡ 2 คนถามพร้อมกัน = ยิงท่อครั้งเดียว", async () => {
    let n = 0;
    const c = withCache(async () => { n += 1; await new Promise((r) => setTimeout(r, 20)); return { ok: true }; });
    await Promise.all([c("warehouse"), c("warehouse"), c("warehouse")]);
    assert.equal(n, 1);
  });

  await it("ล้างแคชเฉพาะท่อที่ระบุ", async () => {
    const g = spy({ ok: true });
    const c = withCache(g);
    await c("warehouse"); await c("inbound", { days: 1 });
    c.clear("warehouse");
    await c("warehouse"); await c("inbound", { days: 1 });
    assert.equal(g.calls(), 3, "warehouse ยิงใหม่ · inbound ยังแคชอยู่");
  });

  await it("ล้างทั้งหมดได้", async () => {
    const g = spy({ ok: true });
    const c = withCache(g);
    await c("warehouse");
    c.clear();
    await c("warehouse");
    assert.equal(g.calls(), 2);
  });

  await it("ไม่บวม — คีย์เยอะเกินแล้วล้างทิ้ง", async () => {
    const g = spy((q, e, n) => ({ ok: true, n }));
    const c = withCache(g);
    for (let i = 0; i < 70; i++) await c("inbound", { days: i });
    assert.ok(c.size() <= 60, "ขนาดต้องไม่เกินเพดาน · ได้ " + c.size());
  });

  console.log("\n" + (fail ? "❌ " : "✅ ") + pass + " ผ่าน · " + fail + " ตก\n");
  process.exitCode = fail ? 1 : 0;
})();
