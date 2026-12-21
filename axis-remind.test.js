/**
 * เทส axis-remind — ตั้งเตือนตัวเอง (ภูม 2026-12-21)
 *
 * 🔴 กันไม่ให้ถอยกลับ:
 *    1. **เวลาไทย ≠ UTC** — "พรุ่งนี้บ่าย 2" ต้องเด้งบ่าย 2 ไทย ไม่ใช่ 3 ทุ่ม
 *    2. **เลยเวลานานแล้วห้ามเด้งย้อน** — เครื่องดับไป 2 วันแล้วกลับมา ไม่ควรเด้งรัวทีเดียว 20 เรื่อง
 *    3. **ส่งไม่สำเร็จก็ต้องจดว่าส่งแล้ว** — ไม่งั้นวนเด้งซ้ำทุก 5 นาทีไม่จบ
 *    4. **ลบของคนอื่นไม่ได้** แม้รู้เลข
 */

const assert = require("node:assert/strict");
const { createReminders, whenToIso, thaiToIso, sayAt, MAX_OPEN } = require("./axis-remind");

let n = 0, bad = 0;
const t = (name, fn) => { try { fn(); n++; console.log("  ✓ " + name); }
  catch (e) { bad++; console.log("  ✗ " + name + "\n      " + (e && e.message)); } };
const ta = async (name, fn) => { try { await fn(); n++; console.log("  ✓ " + name); }
  catch (e) { bad++; console.log("  ✗ " + name + "\n      " + (e && e.message)); } };

console.log("axis-remind.test.js");

/* 🕐 21 ธ.ค. 2026 12:00 ไทย (= 05:00 UTC) · จันทร์ */
const NOW = Date.UTC(2026, 11, 21, 5, 0, 0);

/* ── ① เวลาไทย ──────────────────────────────────────────── */

t("🔴 บ่าย 2 ไทย = 07:00 UTC (ไม่ใช่ 14:00 UTC)", () => {
  assert.equal(thaiToIso("2026-12-22", "14:00"), "2026-12-22T07:00:00.000Z");
});

t("🔴 ตี 1 ไทย = 18:00 UTC ของเมื่อวาน", () => {
  assert.equal(thaiToIso("2026-12-22", "01:00"), "2026-12-21T18:00:00.000Z");
});

t("ไม่บอกเวลา = 9 โมงเช้า", () => {
  assert.equal(thaiToIso("2026-12-22", null), "2026-12-22T02:00:00.000Z");
});

t("พูดกลับเป็นเวลาไทยถูก", () => {
  assert.equal(sayAt("2026-12-22T07:00:00.000Z"), "วันอังคาร 22 ธ.ค. 14:00 น.");
});

/* ── ② แปลงคำพูด ───────────────────────────────────────── */

t("พรุ่งนี้บ่าย 2", () => {
  const r = whenToIso({ when: "tomorrow", time: "บ่าย 2" }, NOW);
  assert.equal(r.iso, "2026-12-22T07:00:00.000Z");
  assert.ok(r.say.includes("14:00"), r.say);
});

t("วันศุกร์ 9 โมง = 25 ธ.ค.", () => {
  const r = whenToIso({ when: "dow:5", time: "9 โมง" }, NOW);
  assert.ok(r.iso.startsWith("2026-12-25"), r.iso);
});

t("ไม่บอกเวลา = 9 โมง + บอกว่าไม่ได้ระบุ", () => {
  const r = whenToIso({ when: "tomorrow" }, NOW);
  assert.equal(r.noTime, true);
  assert.ok(r.say.includes("09:00"));
});

t("🪤 เวลาวันนี้ที่ผ่านไปแล้ว = ถามว่าหมายถึงพรุ่งนี้ไหม", () => {
  const r = whenToIso({ when: "today", time: "09:00" }, NOW);   /* ตอนนี้เที่ยงแล้ว */
  assert.ok(r.error && r.error.includes("พรุ่งนี้"), JSON.stringify(r));
});

t("ตั้งย้อนหลังไม่ได้", () => {
  assert.ok(whenToIso({ day: "2026-12-01", time: "09:00" }, NOW).error);
});

t("ไม่บอกว่าเมื่อไหร่ = ถามกลับ", () => {
  assert.ok(whenToIso({}, NOW).error);
});

t("🪤 คำที่เป็นช่วง (เดือนนี้) ตั้งเตือนไม่ได้", () => {
  assert.ok(whenToIso({ when: "month" }, NOW).error);
});

/* ── ③ ฐานจำลอง ─────────────────────────────────────────── */

function fakeDb() {
  const rows = [];
  let seq = 0;
  const api = (table) => {
    assert.equal(table, "axis_remind");
    const f = { eqs: [], isNull: [], lte: null, gte: null, upd: null, del: false, head: false };
    const pick = () => rows.filter((r) =>
      f.eqs.every(([k, v]) => String(r[k]) === String(v)) &&
      f.isNull.every((k) => r[k] == null) &&
      (!f.lte || r.at <= f.lte) && (!f.gte || r.at >= f.gte) &&
      (!f.inIds || f.inIds.includes(r.id)));
    const o = {
      insert(row) { seq++; rows.push({ id: seq, sent_at: null, ...row }); f.ins = seq; return o; },
      select(_c, opt) { f.head = Boolean(opt && opt.head); return o; },
      update(u) { f.upd = u; return o; },
      delete() { f.del = true; return o; },
      eq(k, v) { f.eqs.push([k, v]); return o; },
      is(k) { f.isNull.push(k); return o; },
      in(k, v) { f.inIds = v; return o; },
      lte(_k, v) { f.lte = v; return o; },
      gte(_k, v) { f.gte = v; return o; },
      order() { return o; },
      limit() { return o; },
      maybeSingle: async () => ({ data: f.ins ? { id: f.ins } : null, error: null }),
      then(res) {
        if (f.upd) for (const r of pick()) Object.assign(r, f.upd);
        if (f.del) for (const r of pick()) rows.splice(rows.indexOf(r), 1);
        res({ data: f.head ? null : pick(), count: pick().length, error: null });
      },
    };
    return o;
  };
  return { from: api, rows };
}

(async () => {
  await ta("ตั้งเตือนแล้วอยู่ในรายการของตัวเอง", async () => {
    const db = fakeDb(), R = createReminders(db);
    const r = await R.add("AD008", "U123", "2026-12-22T07:00:00.000Z", "โทรเช็ค PR847");
    assert.equal(r.ok, true);
    const mine = await R.list("AD008");
    assert.equal(mine.length, 1);
    assert.ok(mine[0].เมื่อ.includes("14:00"), mine[0].เมื่อ);
  });

  await ta("🔒 คนอื่นไม่เห็นของเรา", async () => {
    const db = fakeDb(), R = createReminders(db);
    await R.add("AD008", null, "2026-12-22T07:00:00.000Z", "ของภูม");
    assert.equal((await R.list("AD999")).length, 0);
  });

  await ta("ไม่รู้ว่าใครสั่ง = ไม่ตั้ง", async () => {
    const db = fakeDb(), R = createReminders(db);
    assert.ok((await R.add("", null, "2026-12-22T07:00:00.000Z", "x")).error);
  });

  await ta("ไม่บอกว่าเตือนอะไร = ไม่ตั้ง", async () => {
    const db = fakeDb(), R = createReminders(db);
    assert.ok((await R.add("AD008", null, "2026-12-22T07:00:00.000Z", "  ")).error);
  });

  await ta("🪤 ตั้งค้างเกินเพดาน = เตือนให้เคลียร์ก่อน", async () => {
    const db = fakeDb(), R = createReminders(db);
    for (let i = 0; i < MAX_OPEN; i++) await R.add("AD008", null, "2026-12-22T07:00:00.000Z", "x" + i);
    const r = await R.add("AD008", null, "2026-12-22T07:00:00.000Z", "เกิน");
    assert.ok(r.error && r.error.includes("ค้าง"), JSON.stringify(r));
  });

  await ta("ถึงเวลาแล้วขึ้นคิวส่ง · ยังไม่ถึงไม่ขึ้น", async () => {
    const db = fakeDb(), R = createReminders(db);
    await R.add("AD008", null, new Date(NOW - 60000).toISOString(), "ถึงแล้ว");
    await R.add("AD008", null, new Date(NOW + 3600_000).toISOString(), "ยังไม่ถึง");
    const d = await R.due(NOW);
    assert.equal(d.length, 1);
    assert.equal(d[0].body, "ถึงแล้ว");
  });

  await ta("🔴 เลยเวลานานเกิน 6 ชม. ไม่เด้งย้อน (เครื่องดับไปนาน)", async () => {
    const db = fakeDb(), R = createReminders(db);
    await R.add("AD008", null, new Date(NOW - 2 * 86400_000).toISOString(), "เก่ามาก");
    assert.equal((await R.due(NOW)).length, 0);
  });

  await ta("🔴 จดว่าส่งแล้ว = รอบหน้าไม่เด้งซ้ำ", async () => {
    const db = fakeDb(), R = createReminders(db);
    await R.add("AD008", null, new Date(NOW - 60000).toISOString(), "ถึงแล้ว");
    const d = await R.due(NOW);
    await R.markSent(d.map((x) => x.id), NOW);
    assert.equal((await R.due(NOW)).length, 0, "ส่งแล้วต้องไม่ขึ้นคิวอีก");
    assert.equal((await R.list("AD008")).length, 0, "ส่งแล้วต้องไม่ค้างในรายการ");
  });

  await ta("ลบของตัวเองได้", async () => {
    const db = fakeDb(), R = createReminders(db);
    await R.add("AD008", null, "2026-12-22T07:00:00.000Z", "ลบฉัน");
    const id = (await R.list("AD008"))[0].id;
    assert.equal((await R.remove(id, "AD008")).ok, true);
    assert.equal((await R.list("AD008")).length, 0);
  });

  await ta("🔒 ลบของคนอื่นไม่ได้ แม้รู้เลข", async () => {
    const db = fakeDb(), R = createReminders(db);
    await R.add("AD008", null, "2026-12-22T07:00:00.000Z", "ของภูม");
    const id = (await R.list("AD008"))[0].id;
    await R.remove(id, "AD999");
    assert.equal((await R.list("AD008")).length, 1, "ต้องยังอยู่");
  });

  console.log(bad ? `\n❌ ${n} ผ่าน · ${bad} ตก` : `\n✅ ${n} ผ่าน · 0 ตก`);
  if (bad) process.exitCode = 1;
})();
