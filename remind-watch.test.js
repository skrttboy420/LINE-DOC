/**
 * เทส remind-watch — ส่งเตือนที่คนตั้งเอง (ภูม 2026-12-21)
 *
 * 🔴 กันไม่ให้ถอยกลับ:
 *    1. **ส่งไม่สำเร็จก็ต้องจดว่าส่งแล้ว** — ไม่งั้นวนเด้งซ้ำทุก 5 นาทีไม่จบ
 *    2. **ส่งเฉพาะคนสั่ง** — ไม่ใช่ทุกคนในทะเบียน
 */

const assert = require("node:assert/strict");
const { runRemindWatch, staffOf } = require("./remind-watch");

let n = 0, bad = 0;
const ta = async (name, fn) => { try { await fn(); n++; console.log("  ✓ " + name); }
  catch (e) { bad++; console.log("  ✗ " + name + "\n      " + (e && e.message)); } };
const t = (name, fn) => { try { fn(); n++; console.log("  ✓ " + name); }
  catch (e) { bad++; console.log("  ✗ " + name + "\n      " + (e && e.message)); } };

console.log("remind-watch.test.js");

const NOW = Date.UTC(2026, 11, 21, 5, 0, 0);
const STAFF = [
  { code: "AD008", nickname: "ภูม", line_user_id: "U008", push_subs: [{ e: 1 }] },
  { code: "AD001", nickname: "เดฟ", line_user_id: "U001", push_subs: [{ e: 2 }] },
];

t("หาคนจากรหัส / ไลน์ไอดี / ชื่อเล่น", () => {
  assert.equal(staffOf(STAFF, "AD008").nickname, "ภูม");
  assert.equal(staffOf(STAFF, "U001").nickname, "เดฟ");
  assert.equal(staffOf(STAFF, "ภูม").code, "AD008");
  assert.equal(staffOf(STAFF, "ไม่มีคนนี้"), null);
  assert.equal(staffOf(STAFF, ""), null);
});

function fake(dueRows) {
  const marked = [], pushes = [], lines = [];
  return {
    marked, pushes, lines,
    reminders: {
      due: async () => dueRows,
      markSent: async (ids) => { marked.push(...ids); },
    },
    staffReg: { listLinked: async () => STAFF },
    push: { sendToSubs: async (subs, p) => { pushes.push({ subs, p }); return { sent: 1 }; } },
    lineSend: async (to, text) => { lines.push({ to, text }); },
    nowMs: NOW,
    log: () => {},
  };
}

(async () => {
  await ta("ส่งทั้ง push และไลน์ให้คนที่สั่ง", async () => {
    const f = fake([{ id: 7, owner: "AD008", line_user_id: "U008", body: "โทรเช็ค PR847" }]);
    const r = await runRemindWatch(f);
    assert.equal(f.pushes.length, 1);
    assert.equal(f.pushes[0].subs[0].e, 1, "ต้องส่งให้ภูม ไม่ใช่เดฟ");
    assert.ok(f.pushes[0].p.body.includes("PR847"));
    assert.equal(f.lines.length, 1);
    assert.equal(f.lines[0].to, "U008");
    assert.equal(r.found, 1);
    assert.deepEqual(f.marked, [7]);
  });

  await ta("🔒 ส่งเฉพาะคนสั่ง ไม่ไปกวนคนอื่น", async () => {
    const f = fake([{ id: 8, owner: "AD001", body: "ของเดฟ" }]);
    await runRemindWatch(f);
    assert.equal(f.pushes.length, 1);
    assert.equal(f.pushes[0].subs[0].e, 2, "ต้องเป็นของเดฟ");
    assert.equal(f.lines[0].to, "U001");
  });

  await ta("🔴 push ล้ม ก็ยังจดว่าส่งแล้ว (กันวนเด้งซ้ำ)", async () => {
    const f = fake([{ id: 9, owner: "AD008", body: "x" }]);
    f.push.sendToSubs = async () => { throw new Error("เครือข่ายล่ม"); };
    await runRemindWatch(f);
    assert.deepEqual(f.marked, [9], "ต้องจดว่าส่งแล้วแม้ push ล้ม");
  });

  await ta("🔴 ไลน์ล้ม ก็ยังจดว่าส่งแล้ว", async () => {
    const f = fake([{ id: 10, owner: "AD008", line_user_id: "U008", body: "x" }]);
    f.lineSend = async () => { throw new Error("โควตาหมด"); };
    await runRemindWatch(f);
    assert.deepEqual(f.marked, [10]);
  });

  await ta("คนไม่อยู่ในทะเบียน = ไม่ล้ม แต่ยังจดว่าส่งแล้ว", async () => {
    const f = fake([{ id: 11, owner: "คนแปลกหน้า", body: "x" }]);
    const r = await runRemindWatch(f);
    assert.equal(r.sent, 0);
    assert.deepEqual(f.marked, [11]);
  });

  await ta("ไม่มีอะไรถึงเวลา = ไม่ทำอะไรเลย", async () => {
    const f = fake([]);
    const r = await runRemindWatch(f);
    assert.equal(r.found, 0);
    assert.equal(f.marked.length, 0);
  });

  await ta("อ่านทะเบียนไม่ได้ ก็ยังส่งไลน์ตามไอดีที่จดไว้ได้", async () => {
    const f = fake([{ id: 12, owner: "AD008", line_user_id: "U008", body: "x" }]);
    f.staffReg.listLinked = async () => { throw new Error("ฐานล่ม"); };
    await runRemindWatch(f);
    assert.equal(f.lines.length, 1, "ไลน์ไอดีจดไว้ตอนตั้ง ⇒ ยังส่งได้");
    assert.deepEqual(f.marked, [12]);
  });

  console.log(bad ? `\n❌ ${n} ผ่าน · ${bad} ตก` : `\n✅ ${n} ผ่าน · 0 ตก`);
  if (bad) process.exitCode = 1;
})();
