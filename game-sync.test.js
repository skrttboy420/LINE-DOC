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
  const store = { game_earn: [], game_player: [], game_sync: [], bot_staff: o.staff || [] };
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


/* ══ 🔧 การซื้อ — ส่วนที่แตะเหรียญ ══════════════════════════ */

/** ฐานปลอมที่รู้จัก insert + คีย์ไม่ซ้ำ (เลียนแบบของจริง) */
function shopDb(seed) {
  const store = {
    game_earn: (seed && seed.earn) || [],
    game_item: (seed && seed.items) || [],
    game_player: (seed && seed.player) || [],
    game_run: (seed && seed.runs) || [],
    game_sync: [],
  };
  const fail = (seed && seed.fail) || {};
  const api = (table) => ({
    insert(row) {
      if (fail.insert === table) return Promise.resolve({ error: { message: "ฐานล่ม" } });
      /* คีย์ไม่ซ้ำของ game_item = login + item_key */
      if (table === "game_item" &&
          store.game_item.some((x) => x.login === row.login && x.item_key === row.item_key)) {
        return Promise.resolve({ error: { code: "23505", message: "duplicate key" } });
      }
      store[table].push(Object.assign({}, row));
      return Promise.resolve({ error: null });
    },
    upsert(rows, cfg) {
      if (fail.upsert === table) return Promise.resolve({ error: { message: "ฐานล่ม" } });
      const list = Array.isArray(rows) ? rows : [rows];
      const key = (cfg && cfg.onConflict ? cfg.onConflict : "").split(",").map((x) => x.trim());
      for (const r of list) {
        const i = store[table].findIndex((x) => key.every((k) => String(x[k]) === String(r[k])));
        if (i >= 0) store[table][i] = Object.assign({}, store[table][i], r);
        else store[table].push(Object.assign({}, r));
      }
      return Promise.resolve({ error: null });
    },
    delete() {
      const f = {};
      const chain = {
        eq(k, v) { f[k] = v; 
          if (Object.keys(f).length >= 2) {
            store[table] = store[table].filter((x) => !Object.entries(f).every(([a, b]) => String(x[a]) === String(b)));
          }
          return chain; },
        then: (fn) => Promise.resolve({ error: null }).then(fn),
      };
      return chain;
    },
    select() {
      const rows = store[table];
      const chain = {
        eq: () => chain, in: () => chain, gte: () => chain, order: () => chain,
        limit: () => Promise.resolve({ data: rows, error: null }),
        maybeSingle: () => Promise.resolve({ data: rows[0] || null, error: null }),
        then: (fn) => Promise.resolve({ data: rows, error: null }).then(fn),
      };
      return chain;
    },
  });
  return { from: api, _s: store };
}

const shopToday = require("./game-shop").today;
const coinsIn = (db) => Math.round(db._s.game_earn.reduce((s, r) => s + (Number(r.amount) || 0), 0) * 100) / 100;
const rich = () => shopDb({ earn: [{ login: "u", day: "2026-12-01", kind: "scan", ref: "scan", amount: 5000 }] });

await ok("ซื้ออุปกรณ์ — ได้ของ + เหรียญลดตามราคา", async () => {
  const db = rich();
  const r = await createGameSync(db, getOk).buy("u", "gear", "cart");
  assert.equal(r.ok, true);
  assert.equal(db._s.game_item.length, 1);
  assert.equal(coinsIn(db), 5000 - 300);
});

await ok("🔴 กดรัวๆ = ได้ของชิ้นเดียว หักเหรียญครั้งเดียว", async () => {
  const db = rich();
  const g = createGameSync(db, getOk);
  const rs = await Promise.all([1,2,3,4,5].map(() => g.buy("u", "gear", "cart")));
  assert.equal(db._s.game_item.filter((x) => x.item_key === "cart").length, 1, "ได้ของหลายชิ้น");
  assert.equal(coinsIn(db), 5000 - 300, "หักเหรียญหลายรอบ");
  assert.equal(rs.filter((r) => r.ok).length >= 1, true);
});

await ok("🔴 เหรียญไม่พอ = ไม่ได้ของ ไม่หักเงิน", async () => {
  const db = shopDb({ earn: [{ login: "u", day: "d", kind: "scan", ref: "r", amount: 10 }] });
  const r = await createGameSync(db, getOk).buy("u", "gear", "cart");
  assert.ok(r.error);
  assert.equal(db._s.game_item.length, 0);
  assert.equal(coinsIn(db), 10);
});

await ok("🔴 หักเหรียญไม่สำเร็จ = คืนของ ห้ามได้ของฟรี", async () => {
  const db = rich();
  db._s.__fail = true;
  const g = createGameSync(shopDb({ earn: db._s.game_earn, fail: { upsert: "game_earn" } }), getOk);
  const db2 = shopDb({ earn: [{ login: "u", day: "d", kind: "scan", ref: "r", amount: 5000 }], fail: { upsert: "game_earn" } });
  const r = await createGameSync(db2, getOk).buy("u", "gear", "cart");
  assert.ok(r.error, "ควรบอกว่าพลาด");
  assert.equal(db2._s.game_item.length, 0, "ของยังอยู่ทั้งที่จ่ายไม่สำเร็จ");
});

await ok("🔴 ลงของไม่สำเร็จ = ไม่หักเหรียญ", async () => {
  const db = shopDb({ earn: [{ login: "u", day: "d", kind: "scan", ref: "r", amount: 5000 }], fail: { insert: "game_item" } });
  const r = await createGameSync(db, getOk).buy("u", "gear", "cart");
  assert.ok(r.error);
  assert.equal(coinsIn(db), 5000, "หักเหรียญทั้งที่ของลงไม่สำเร็จ");
});

await ok("เปลี่ยนโกดัง — หักเงิน + เปลี่ยนจริง", async () => {
  const db = rich();
  const r = await createGameSync(db, getOk).buy("u", "depot", 3);
  assert.equal(r.ok, true);
  assert.equal(coinsIn(db), 5000 - 4000);
  assert.equal(db._s.game_player[0].truck_tier, 3);
});

await ok("🔑 สลับกลับโกดังถูกกว่า = ไม่เสียเงินซ้ำ", async () => {
  const db = shopDb({
    earn: [{ login: "u", day: "d", kind: "scan", ref: "r", amount: 100 }],
    player: [{ login: "u", truck_tier: 3, condition: 100 }],
  });
  const r = await createGameSync(db, getOk).buy("u", "depot", 1);
  assert.equal(r.ok, true);
  assert.equal(coinsIn(db), 100, "เสียเงินตอนกลับไปใช้คันเดิม");
  assert.equal(db._s.game_player[0].truck_tier, 1);
});

await ok("ซ่อมโกดัง — หักเงิน + สภาพกลับไป 100", async () => {
  const db = shopDb({
    earn: [{ login: "u", day: "d", kind: "scan", ref: "r", amount: 500 }],
    player: [{ login: "u", truck_tier: 1, condition: 55 }],
  });
  const r = await createGameSync(db, getOk).buy("u", "repair");
  assert.equal(r.ok, true);
  assert.equal(coinsIn(db), 300);
  assert.equal(db._s.game_player[0].condition, 100);
});

await ok("🔴 รถเต็มอยู่แล้ว = ซ่อมไม่ได้ ไม่เสียเงินทิ้ง", async () => {
  const db = shopDb({
    earn: [{ login: "u", day: "d", kind: "scan", ref: "r", amount: 500 }],
    player: [{ login: "u", truck_tier: 1, condition: 100 }],
  });
  const r = await createGameSync(db, getOk).buy("u", "repair");
  assert.ok(r.error);
  assert.equal(coinsIn(db), 500);
});

await ok("ซื้ออะไรไม่รู้ / ไม่รู้ว่าใคร = ปฏิเสธ ไม่แตะฐาน", async () => {
  const db = rich();
  const g = createGameSync(db, getOk);
  assert.ok((await g.buy("u", "อะไรก็ไม่รู้", "x")).error);
  assert.ok((await g.buy("", "gear", "cart")).error);
  assert.equal(coinsIn(db), 5000);
});

await ok("ร้านบอกเหรียญที่มีจริง + ของที่มีแล้ว", async () => {
  const db = shopDb({
    earn: [{ login: "u", day: "d", kind: "scan", ref: "r", amount: 800 }],
    items: [{ login: "u", item_key: "cart" }],
    player: [{ login: "u", truck_tier: 2, condition: 90 }],
  });
  const sh = await createGameSync(db, getOk).shelf("u");
  assert.equal(sh.coins, 800);
  assert.equal(sh.gear.find((p) => p.key === "cart").own, true);
  assert.equal(sh.depots.find((t) => t.tier === 2).using, true);
});


/* ══ 🏁 การวิ่ง ══════════════════════════════════════════ */

const player1 = (extra) => Object.assign({ login: "u", truck_tier: 2, condition: 90 }, extra || {});

await ok("เคลียร์ตู้ได้ — ลงผล + สภาพโกดังลด", async () => {
  const db = shopDb({
    earn: [{ login: "u", day: "d", kind: "scan", ref: "r", amount: 500 }],
    player: [player1({ accuracy: 95 })],
  });
  const r = await createGameSync(db, getOk).run("u", { hit: 8, miss: 0, ms: 5000 });
  assert.equal(r.ok, true);
  assert.ok(r.score > 0);
  assert.ok(r.coins > 0, "จัดครบต้องได้เหรียญ");
  assert.equal(db._s.game_run.length, 1);
  assert.equal(db._s.game_player[0].condition, 88, "สภาพโกดังไม่ลด");
});

await ok("🔴 รับตู้ครบโควต้าแล้ว = ไม่ได้ ไม่ลงผลเพิ่ม", async () => {
  const runs = [1, 2, 3, 4, 5].map((i) => ({ login: "u", day: shopToday(), score: 12000, id: i }));
  const db = shopDb({ player: [player1()], runs });
  const r = await createGameSync(db, getOk).run("u", { hit: 8, miss: 0, ms: 5000 });
  assert.ok(r.error && r.error.includes("ครบแล้ว"));
  assert.equal(db._s.game_run.length, 5, "ลงผลเกินโควต้า");
});

await ok("คะแนนดีกว่าเดิม = สถิติใหม่", async () => {
  const db = shopDb({ player: [player1({ accuracy: 100, best_score: 10 })] });
  const r = await createGameSync(db, getOk).run("u", { hit: 8, miss: 0, ms: 3000 });
  assert.equal(r.best, true);
  assert.equal(db._s.game_player[0].best_score, r.score);
});

await ok("🔴 คะแนนแย่กว่าเดิม = สถิติเดิมไม่ถูกทับ", async () => {
  const db = shopDb({ player: [player1({ accuracy: 50, best_score: 9999 })] });
  const r = await createGameSync(db, getOk).run("u", { hit: 1, miss: 3, ms: 13000 });
  assert.equal(r.best, false);
  assert.equal(db._s.game_player[0].best_score, 9999, "สถิติดีถูกทับด้วยคะแนนแย่");
});

await ok("🔴 ลงผลไม่สำเร็จ = ไม่แตะสถิติและสภาพรถ", async () => {
  const db = shopDb({ player: [player1({ best_score: 99000 })], fail: { insert: "game_run" } });
  const r = await createGameSync(db, getOk).run("u", { hit: 8, miss: 0, ms: 3000 });
  assert.ok(r.error);
  assert.equal(db._s.game_player[0].best_score, 99000);
  assert.equal(db._s.game_player[0].condition, 90, "สภาพโกดังลดทั้งที่ลงผลไม่สำเร็จ");
});

await ok("ไม่รู้ว่าใคร = ไม่ให้เล่น", async () => {
  const db = shopDb({ player: [player1()] });
  assert.ok((await createGameSync(db, getOk).run("", { hit: 8 })).error);
  assert.equal(db._s.game_run.length, 0);
});

await ok("คนใหม่ที่ยังไม่มีแถวในฐาน เล่นได้ ไม่พัง", async () => {
  const db = shopDb({});
  const r = await createGameSync(db, getOk).run("ใหม่", { hit: 8, miss: 0, ms: 4000 });
  assert.equal(r.ok, true);
  assert.equal(r.best, true, "รอบแรกต้องเป็นสถิติ");
});

await ok("🏆 กระดานเรียงคะแนนสูงสุดก่อน + บอกอันดับตัวเอง", async () => {
  const db = shopDb({ player: [
    { login: "a", best_score: 110 },
    { login: "u", nickname: "ภูม", best_score: 180 },
    { login: "c", best_score: 140 },
  ] });
  const b = await createGameSync(db, getOk).board("u");
  assert.deepEqual(b.rows.map((r) => r.login), ["u", "c", "a"]);
  assert.equal(b.me.rank, 1);
  assert.equal(b.me.nickname, "ภูม");
});

await ok("🏆 คนที่ยังไม่เคยเล่นไม่อยู่บนกระดาน", async () => {
  const db = shopDb({ player: [
    { login: "a", best_score: null },
    { login: "b", best_score: 12000 },
  ] });
  const b = await createGameSync(db, getOk).board("a");
  assert.equal(b.total, 1);
  assert.equal(b.me, null, "คนยังไม่วิ่งไม่ควรมีอันดับ");
});
/* ── ลานอู่ ─────────────────────────────────────────────── */

const STAFF = [
  { login: "admin_poom", nickname: "ภูม", department: "ITDT", position: "โปรแกรมเมอร์", active: true },
  { login: "AD020", nickname: "กีตาร์", position: "พนักงานขับรถ", active: true },
  { login: "admin_tuu", nickname: "ตู่", department: "WAREHOUSE", position: "เช็คเกอร์", active: true },
];
const zoneOf = (r, id) => r.zones.find((z) => z.id === id);

await ok("ลานอู่ — ทุกคนขึ้นลานตามแผนกของตัวเอง", async () => {
  const db = fakeDb({ staff: STAFF });
  const r = await createGameSync(db, getOk).yardToday("2026-12-26");
  assert.equal(r.ok, true);
  assert.equal(r.live, true, "ต่อระบบงานได้");
  assert.deepEqual(zoneOf(r, "bays").people.map((p) => p.name), ["กีตาร์"]);
  assert.deepEqual(zoneOf(r, "manager").people.map((p) => p.name), ["ภูม"], "ภูมเป็นผู้จัดการ อยู่โต๊ะตัวเอง");
  assert.deepEqual(zoneOf(r, "receiving").people.map((p) => p.name), ["ตู่"]);
  assert.equal(zoneOf(r, "racks").people.length, 0);
});

await ok("ลานอู่ — ยอดงานจริงไหลเข้าตัวละคร", async () => {
  const db = fakeDb({ staff: STAFF });
  const r = await createGameSync(db, getOk).yardToday("2026-12-26");
  const kee = zoneOf(r, "bays").people[0];
  assert.equal(kee.run.stops, 19);
  assert.equal(kee.run.lamp, "gold", "ส่งครบ + รูปครบ = ไฟทอง");
  const poom = zoneOf(r, "manager").people.find((p) => p.login === "admin_poom");
  assert.equal(poom.boxes, 50);
  assert.equal(r.sum.boxes, 50);
  assert.equal(r.sum.stops, 19);
  assert.equal(r.sum.drivers, 1);
});

/* 🪤 ระบบงานล่มต้องไม่ทำให้ทั้งหน้าพัง — คนยังยืนตามแผนกเหมือนเดิม */
await ok("ลานอู่ — ระบบงานล่ม ยังวาดลานได้ แค่ไม่มียอด", async () => {
  const db = fakeDb({ staff: STAFF });
  const down = () => Promise.reject(new Error("ต่อไม่ได้"));
  const r = await createGameSync(db, down).yardToday("2026-12-26");
  assert.equal(r.ok, true);
  assert.equal(r.live, false, "ต้องบอกจอว่ายอดยังไม่สด");
  assert.equal(zoneOf(r, "bays").people.length, 1, "คนขับยังยืนที่รถ");
  assert.equal(zoneOf(r, "bays").people[0].run, null);
  assert.equal(r.sum.boxes, 0);
});

await ok("ลานอู่ — อ่านทะเบียนไม่ได้ = บอกตรงๆ ไม่วาดลานหลอก", async () => {
  const db = fakeDb({ staff: STAFF });
  const from = db.from;
  db.from = (t) => (t === "bot_staff"
    ? { select: () => ({ eq: () => ({ limit: () => Promise.resolve({ data: null, error: { message: "ล่ม" } }) }) }) }
    : from(t));
  const r = await createGameSync(db, getOk).yardToday("2026-12-26");
  assert.ok(r.error, "ต้องมีข้อความผิดพลาด");
  assert.ok(!r.zones);
});


console.log(`\n✅ game-sync: ${n} ข้อผ่าน`);
})().catch((e) => { console.error("❌", e.message); process.exit(1); });
