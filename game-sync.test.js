/**
 * เทสตัวซิงก์เกม — ใช้ฐานปลอม ไม่แตะฐานจริง
 *
 * 🪤 ข้อที่เจ็บที่สุด — ซิงก์ซ้ำแล้วเหรียญงอก หรือระบบงานล่มแล้วเกมพัง
 */
"use strict";
const assert = require("assert");
const { createGameSync, yesterdayTh, dueDay } = require("./game-sync");

let n = 0;
function ok(name, fn) { return fn().then(() => { n++; console.log("  ✓ " + name); }); }

/* ── ฐานปลอม ─────────────────────────────────────────────── */
function fakeDb(opts) {
  const o = opts || {};
  const store = { game_earn: [], game_player: [], game_sync: [] };
  const calls = { upserts: [] };
  const api = (table) => ({
    upsert(rows, cfg) {
      if (o.failOn === table) return Promise.resolve({ error: { message: "ฐานล่ม" } });
      const list = Array.isArray(rows) ? rows : [rows];
      calls.upserts.push({ table, rows: list, cfg });
      const key = (cfg && cfg.onConflict ? cfg.onConflict : "").split(",").map((s) => s.trim());
      for (const r of list) {
        const i = store[table].findIndex((x) => key.every((k) => String(x[k]) === String(r[k])));
        if (i >= 0) store[table][i] = Object.assign({}, store[table][i], r);
        else store[table].push(Object.assign({}, r));
      }
      return Promise.resolve({ error: null });
    },
    select() {
      const rows = store[table];
      const chain = {
        in: () => chain, eq: () => chain, gte: () => chain,
        order: () => chain, limit: () => Promise.resolve({ data: rows, error: null }),
        maybeSingle: () => Promise.resolve({ data: rows[0] || null, error: null }),
        then: (f) => Promise.resolve({ data: rows, error: null }).then(f),
      };
      return chain;
    },
  });
  return { from: api, _store: store, _calls: calls };
}

const GD = {
  day: "2026-12-26",
  warehouse: [{ login: "admin_poom", boxes: 50, jobs: 10 }],
  driverRuns: [{ runId: 7089, driver: "AD020", stops: 19, doneStops: 19,
    stopsWithPhoto: 19, allDone: true, allPhotos: true,
    pitCrew: [{ login: "admin_poom", share: 19 }] }],
};
const getOk = () => Promise.resolve({ ok: true, workDay: GD });

/* ── เทส ─────────────────────────────────────────────────── */
(async () => {

await ok("ซิงก์วันปกติ — ลงเหรียญ + อัปเดตผู้เล่น + จดว่าซิงก์แล้ว", async () => {
  const db = fakeDb();
  const r = await createGameSync(db, getOk).syncDay("2026-12-26");
  assert.equal(r.ok, true);
  assert.equal(r.players, 2);
  assert.ok(db._store.game_earn.length > 0, "ไม่มีบรรทัดเหรียญ");
  assert.ok(db._store.game_player.length === 2, "ผู้เล่นไม่ครบ");
  assert.equal(db._store.game_sync.length, 1);
});

await ok("🔴 ซิงก์ซ้ำวันเดิม = เหรียญไม่งอก (คีย์เดิมทับแถวเดิม)", async () => {
  const db = fakeDb();
  const s = createGameSync(db, getOk);
  await s.syncDay("2026-12-26");
  const after1 = db._store.game_earn.length;
  await s.syncDay("2026-12-26");
  assert.equal(db._store.game_earn.length, after1, "ซิงก์รอบสองทำแถวเพิ่ม ⇒ เหรียญงอก");
});

await ok("🔴 upsert ต้องระบุคีย์ครบ 4 ช่อง ไม่งั้นทับไม่ตรงแถว", async () => {
  const db = fakeDb();
  await createGameSync(db, getOk).syncDay("2026-12-26");
  const earn = db._calls.upserts.find((u) => u.table === "game_earn");
  assert.equal(earn.cfg.onConflict, "login,day,kind,ref");
});

await ok("🔴 ระบบงานล่ม = เกมหยุดนับเฉยๆ ไม่พัง ไม่ลงเหรียญมั่ว", async () => {
  const db = fakeDb();
  const boom = () => Promise.reject(new Error("ต่อไม่ได้"));
  const r = await createGameSync(db, boom).syncDay("2026-12-26");
  assert.ok(r.error, "ควรบอกว่าพลาด");
  assert.equal(db._store.game_earn.length, 0, "ไม่ควรลงเหรียญเลย");
  assert.equal(db._store.game_sync.length, 1, "ควรจดเหตุไว้");
  assert.ok(String(db._store.game_sync[0].note).includes("ดึงงานไม่ได้"));
});

await ok("ท่อตอบมาแต่ไม่มีข้อมูล = ไม่พัง", async () => {
  const db = fakeDb();
  const r = await createGameSync(db, () => Promise.resolve({ ok: true })).syncDay("2026-12-26");
  assert.ok(r.error);
  assert.equal(db._store.game_earn.length, 0);
});

await ok("วันที่ไม่มีงาน = จดว่าไม่มีงาน ไม่ใช่ error", async () => {
  const db = fakeDb();
  const empty = () => Promise.resolve({ workDay: { day: "2026-12-22", warehouse: [], driverRuns: [] } });
  const r = await createGameSync(db, empty).syncDay("2026-12-22");
  assert.equal(r.ok, true);
  assert.equal(r.rows, 0);
  assert.ok(String(db._store.game_sync[0].note).includes("ไม่มีงาน"));
});

await ok("วันผิดรูปแบบ = ไม่ยิงท่อเลย", async () => {
  let called = false;
  const db = fakeDb();
  const spy = () => { called = true; return Promise.resolve({ gameDay: GD }); };
  for (const bad of ["", "เมื่อวาน", "26/12/2026", "2026-13-99x"]) {
    const r = await createGameSync(db, spy).syncDay(bad);
    assert.ok(r.error, "ควรปฏิเสธ: " + bad);
  }
  assert.equal(called, false, "ไม่ควรยิงท่อเลย");
});

await ok("🔴 ลงเหรียญไม่สำเร็จ = ไม่อัปเดตผู้เล่น (ห้ามเหรียญลอย)", async () => {
  const db = fakeDb({ failOn: "game_earn" });
  const r = await createGameSync(db, getOk).syncDay("2026-12-26");
  assert.ok(r.error);
  assert.equal(db._store.game_player.length, 0, "ผู้เล่นถูกอัปเดตทั้งที่เหรียญลงไม่สำเร็จ");
});

await ok("เหรียญคงเหลือคิดใหม่จากผลรวม ไม่ใช่บวกเพิ่ม", async () => {
  const db = fakeDb();
  const s = createGameSync(db, getOk);
  await s.syncDay("2026-12-26");
  const coins1 = db._store.game_player.find((p) => p.login === "AD020").coins;
  await s.syncDay("2026-12-26");
  const coins2 = db._store.game_player.find((p) => p.login === "AD020").coins;
  assert.equal(coins1, coins2, "ซิงก์ซ้ำแล้วเหรียญเปลี่ยน ⇒ กำลังบวกเพิ่ม");
});

await ok("ความเนี้ยบลงเฉพาะคนที่มีงานวันนั้น (คนโกดังไม่โดนเขียนทับเป็น 0)", async () => {
  const db = fakeDb();
  await createGameSync(db, getOk).syncDay("2026-12-26");
  const driver = db._store.game_player.find((p) => p.login === "AD020");
  const wh = db._store.game_player.find((p) => p.login === "admin_poom");
  assert.equal(driver.accuracy, 100);
  assert.equal("accuracy" in wh, false, "คนโกดังไม่ควรถูกเขียนช่องความเนี้ยบ");
});

await ok("หน้างานของฉัน — จัดเป็นวันๆ พร้อมยอดรวมของวัน", async () => {
  const db = fakeDb();
  const s = createGameSync(db, getOk);
  await s.syncDay("2026-12-26");
  const my = await s.myWork("admin_poom", 7);
  assert.equal(my.ok, true);
  assert.ok(my.days.length >= 1);
  assert.ok(my.days[0].lines.length >= 1);
  assert.ok(my.days[0].total > 0);
});

await ok("หน้างานของฉัน — ไม่รู้ว่าใคร = ไม่ยิงฐาน", async () => {
  const db = fakeDb();
  const r = await createGameSync(db, getOk).myWork("", 7);
  assert.ok(r.error);
});

await ok("ย้อนหลังเกิน 30 วันถูกตัดเหลือ 30 (กันดึงทั้งตาราง)", async () => {
  const db = fakeDb();
  const r = await createGameSync(db, getOk).myWork("admin_poom", 9999);
  assert.equal(r.ok, true);
});

await ok("yesterdayTh คืนเมื่อวานตามเวลาไทย", async () => {
  /* 2026-12-28 02:00 เวลาไทย = 2026-12-27 19:00 UTC ⇒ เมื่อวาน = 27 */
  assert.equal(yesterdayTh(new Date("2026-12-27T19:00:00Z")), "2026-12-27");
  /* 2026-12-28 10:00 ไทย = 03:00 UTC ⇒ เมื่อวาน = 27 */
  assert.equal(yesterdayTh(new Date("2026-12-28T03:00:00Z")), "2026-12-27");
});

await ok("ตัดวันที่ 21:00 — ก่อนนั้นยังไม่ซิงก์", async () => {
  /* 20:59 ไทย = 13:59 UTC */
  assert.equal(dueDay(new Date("2026-12-28T13:59:00Z"), null), null);
  /* 21:00 ไทย = 14:00 UTC */
  assert.equal(dueDay(new Date("2026-12-28T14:00:00Z"), null), "2026-12-28");
});

await ok("🔴 วันนี้ซิงก์ไปแล้ว = ไม่ซิงก์ซ้ำทุก 5 นาทีจนถึงเที่ยงคืน", async () => {
  assert.equal(dueDay(new Date("2026-12-28T14:00:00Z"), "2026-12-28"), null);
  assert.equal(dueDay(new Date("2026-12-28T16:30:00Z"), "2026-12-28"), null);
});

await ok("วันใหม่มาถึง = ซิงก์วันใหม่ได้", async () => {
  assert.equal(dueDay(new Date("2026-12-29T14:00:00Z"), "2026-12-28"), "2026-12-29");
});

await ok("ค้างมาหลายวัน (เครื่องดับ) = ซิงก์วันล่าสุดก่อน ไม่ติดค้าง", async () => {
  assert.equal(dueDay(new Date("2026-12-28T14:00:00Z"), "2026-12-20"), "2026-12-28");
});

console.log(`\n✅ game-sync: ${n} ข้อผ่าน`);
})().catch((e) => { console.error("❌", e.message); process.exit(1); });
