/**
 * เทส axis-inbound — ของเข้าโกดัง ถามได้ทุกช่วง + กราฟ (ภูม 2026-12-21)
 *
 * 🔴 กันไม่ให้ถอยกลับ:
 *    1. **ของเข้าไม่มีอนาคต** — "เดือนนี้" ต้องตัดที่วันนี้ ไม่งั้นกราฟมีแท่งว่างยื่นไปข้างหน้า
 *       และต้องบอกคนด้วยว่าให้แค่ถึงวันนี้ (ไม่งั้นเขานึกว่าทั้งเดือนแล้วงงว่าทำไมน้อย)
 *    2. **เทียบ 2 ช่วงต้องเทียบเฉลี่ยต่อวัน** — เดือนนี้ผ่าน 21 วัน vs เดือนที่แล้วเต็ม 31
 *       เทียบยอดรวมตรงๆ จะสรุปผิดว่า "ของตก" ทั้งที่เข้าเยอะกว่าเดิม
 *    3. **แท่งเยอะเกินไปต้องยุบ** — 92 วัน = แท่งเบียดจนอ่านไม่ออก
 */

const assert = require("node:assert/strict");
const { askInbound, compareInbound, inboundRange, squash, peakOf, MAX_BARS } = require("./axis-inbound");

let n = 0, bad = 0;
const t = (name, fn) => {
  try { fn(); n++; console.log("  ✓ " + name); }
  catch (e) { bad++; console.log("  ✗ " + name + "\n      " + (e && e.message)); }
};
const ta = async (name, fn) => {
  try { await fn(); n++; console.log("  ✓ " + name); }
  catch (e) { bad++; console.log("  ✗ " + name + "\n      " + (e && e.message)); }
};

console.log("axis-inbound.test.js");

/* 🕐 ตรึงเวลา: 21 ธ.ค. 2026 12:00 ไทย (= วันจันทร์) */
const NOW = Date.UTC(2026, 11, 21, 5, 0, 0);

/* ── ① ของเข้าไม่มีอนาคต ─────────────────────────────────── */

t('🔴 "เดือนนี้" ตัดที่วันนี้ ไม่ยื่นไปสิ้นเดือน', () => {
  const r = inboundRange("month", NOW);
  assert.equal(r.from, "2026-12-01");
  assert.equal(r.to, "2026-12-21", "ต้องจบที่วันนี้ ไม่ใช่ 31");
  assert.ok(r.label.includes("ถึงวันนี้"), "ต้องบอกว่าให้แค่ถึงวันนี้ ได้: " + r.label);
});

t('🔴 "พรุ่งนี้" ให้ของวันนี้แทน + บอกเหตุผล', () => {
  const r = inboundRange("tomorrow", NOW);
  assert.equal(r.from, "2026-12-21");
  assert.equal(r.to, "2026-12-21");
  assert.equal(r.future, true);
});

t('"เมื่อวาน" ได้วันเดียว ไม่โดนตัด', () => {
  const r = inboundRange("yesterday", NOW);
  assert.equal(r.from, "2026-12-20");
  assert.equal(r.to, "2026-12-20");
  assert.ok(!r.label.includes("ถึงวันนี้"));
});

t('"เดือนที่แล้ว" ได้ทั้งเดือน ไม่โดนตัด (อยู่ในอดีตหมดแล้ว)', () => {
  const r = inboundRange("lastmonth", NOW);
  assert.equal(r.from, "2026-11-01");
  assert.equal(r.to, "2026-11-30");
  assert.ok(!r.label.includes("ถึงวันนี้"));
});

t('"7 วัน" ย้อนหลังถึงวันนี้', () => {
  const r = inboundRange("week", NOW);
  assert.equal(r.to, "2026-12-21");
  assert.ok(r.from <= "2026-12-21");
});

t("ไม่บอกช่วง = ไม่เดา", () => {
  assert.equal(inboundRange("", NOW), null);
  assert.equal(inboundRange("มั่วๆ", NOW), null);
});

t(String.raw`🔴 "วันศุกร์" = ศุกร์ที่ผ่านมา ไม่ใช่ศุกร์ที่จะถึง (กลับทิศจากปฏิทิน)`, () => {
  /* 21 ธ.ค. = จันทร์ ⇒ ศุกร์ที่ผ่านมา = 18 ธ.ค. (ปฏิทินจะตอบ 25 ธ.ค.) */
  const r = inboundRange("dow:5", NOW);
  assert.equal(r.from, "2026-12-18");
  assert.ok(r.label.includes("ที่ผ่านมา"), r.label);
});

t("วันเดียวกับวันนี้ = วันนี้ ไม่ถอยไปสัปดาห์ก่อน", () => {
  /* 21 ธ.ค. เป็นวันจันทร์ ⇒ ถามวันจันทร์ = วันนี้ */
  assert.equal(inboundRange("dow:1", NOW).from, "2026-12-21");
});

t(String.raw`🔴 "วันที่ 25" = 25 เดือนก่อน (เดือนนี้ยังไม่ถึง)`, () => {
  const r = inboundRange("date:25", NOW);
  assert.equal(r.from, "2026-11-25", "ได้ " + r.from);
});

t("วันที่ 15 = 15 เดือนนี้ (ผ่านมาแล้ว)", () => {
  assert.equal(inboundRange("date:15", NOW).from, "2026-12-15");
});

t("วันที่ 31 ตอนเดือนก่อนมี 30 วัน = ถอยไปวันสุดท้าย", () => {
  assert.equal(inboundRange("date:31", NOW).from, "2026-11-30");
});

t("อีก N วัน = N วันล่าสุด", () => {
  const r = inboundRange("in:3", NOW);
  assert.equal(r.from, "2026-12-19");
  assert.equal(r.to, "2026-12-21");
});
/* ── ② ยุบแท่ง + หาวันเยอะสุด ────────────────────────────── */

const mkDaily = (count, cbm = 1) =>
  Array.from({ length: count }, (_, i) => ({
    day: "2026-10-" + String(i + 1).padStart(2, "0"),
    chinaCbm: cbm, thaiCbm: cbm / 2, chinaTracks: 10, thaiTracks: 5,
  }));

t("แท่งน้อยกว่าเพดาน ไม่ยุบ", () => {
  const { bars, per } = squash(mkDaily(21));
  assert.equal(bars.length, 21);
  assert.equal(per, "วัน");
});

t("🔴 แท่งเยอะเกินเพดาน ยุบลงไม่เกินเพดาน และยอดรวมไม่หาย", () => {
  const daily = mkDaily(92, 2);
  const { bars, per } = squash(daily);
  assert.ok(bars.length <= MAX_BARS, "ได้ " + bars.length + " แท่ง");
  assert.notEqual(per, "วัน");
  const before = daily.reduce((a, d) => a + d.chinaCbm, 0);
  const after = bars.reduce((a, b) => a + b.chinaCbm, 0);
  assert.ok(Math.abs(before - after) < 0.0001, "ยอดรวมหายไป " + (before - after));
});

t("หาวันที่เข้าเยอะสุดได้", () => {
  const daily = mkDaily(5);
  daily[2].chinaCbm = 99;
  assert.equal(peakOf(daily, "china").day, "2026-10-03");
  assert.equal(peakOf(daily, "china").cbm, 99);
});

t("ไม่มีของเลย = ไม่มีวันเยอะสุด (ไม่โชว์ 0 คิวให้งง)", () => {
  assert.equal(peakOf(mkDaily(5, 0), "china"), null);
});

/* ── ③ ถามจริง (ฐานจำลอง) ────────────────────────────────── */

const fakeGet = (data) => async (q, extra) => {
  assert.equal(q, "inbound-range");
  return { inboundRange: Object.assign({
    ok: true, from: extra.from, to: extra.to, days: 21,
    china: { where: "โกดังจีน", tracks: 6311, boxes: 7111, weightKg: 169129, cbm: 920.0544 },
    thai: { where: "โกดังไทย", tracks: 3987, boxes: 4200, weightKg: 90000, cbm: 522.6037 },
    daily: mkDaily(21, 40),
  }, data || {}) };
};

(async () => {
  await ta("ตอบของเข้าครบทั้ง 2 โกดัง + กราฟ", async () => {
    const r = await askInbound(fakeGet(), { when: "month" }, NOW);
    assert.ok(r.เข้าโกดังจีน.includes("920.05"), r.เข้าโกดังจีน);
    assert.ok(r.เข้าโกดังไทย.includes("522.60"), r.เข้าโกดังไทย);
    assert.ok(r.เฉลี่ยต่อวัน, "ต้องมีเฉลี่ยต่อวัน");
    assert.ok(r.กราฟ && r.กราฟ.แท่ง.length === 21, "ต้องมีกราฟ 21 แท่ง");
    assert.equal(r.กราฟ.แท่ง[0].จีน, 40);
  });

  await ta("ถามฝั่งเดียว ตอบฝั่งเดียว", async () => {
    const r = await askInbound(fakeGet(), { when: "month", side: "china" }, NOW);
    assert.ok(r.เข้าโกดังจีน);
    assert.equal(r.เข้าโกดังไทย, undefined, "ไม่ควรตอบฝั่งไทย");
  });

  await ta("วันเดียว ไม่ต้องมีเฉลี่ย/กราฟ", async () => {
    const r = await askInbound(fakeGet({ days: 1, daily: mkDaily(1, 40) }), { when: "yesterday" }, NOW);
    assert.equal(r.เฉลี่ยต่อวัน, undefined);
    assert.equal(r.กราฟ, undefined);
  });

  await ta("ถามอนาคต = บอกว่าให้ของวันนี้แทน", async () => {
    const r = await askInbound(fakeGet({ days: 1, daily: mkDaily(1) }), { when: "tomorrow" }, NOW);
    assert.ok(r.หมายเหตุ && r.หมายเหตุ.includes("ย้อนหลัง"), r.หมายเหตุ);
  });

  await ta("ไม่บอกช่วง = ถามกลับ ไม่เดา", async () => {
    const r = await askInbound(fakeGet(), {}, NOW);
    assert.ok(r.error);
  });

  /* ── ④ เทียบ 2 ช่วง ───────────────────────────────────── */

  const twoRanges = (a, b) => async (q, extra) => {
    const which = extra.from.startsWith("2026-12") ? a : b;
    return { inboundRange: Object.assign({ ok: true, from: extra.from, to: extra.to, daily: [] }, which) };
  };

  await ta("🔴 ช่วงยาวต่างกัน ต้องเทียบเฉลี่ยต่อวัน ไม่ใช่ยอดรวม", async () => {
    /* เดือนนี้ 21 วัน 920 คิว (43.8/วัน) · เดือนที่แล้ว 30 วัน 1,000 คิว (33.3/วัน)
       ยอดรวมดูเหมือน "ตก" แต่จริงๆ เข้าเยอะขึ้น 31% ต่อวัน */
    const get = twoRanges(
      { days: 21, china: { cbm: 920 }, thai: { cbm: 500 } },
      { days: 30, china: { cbm: 1000 }, thai: { cbm: 600 } },
    );
    const r = await compareInbound(get, { when: "month", vs: "lastmonth" }, NOW);
    assert.ok(r.ผล.includes("📈"), "ต้องบอกว่ามากขึ้น ได้: " + r.ผล);
    assert.ok(r.ผล.includes("31."), "ควรราว 31% ได้: " + r.ผล);
    assert.ok(r.หมายเหตุ && r.หมายเหตุ.includes("ไม่เท่ากัน"), "ต้องบอกว่าช่วงยาวต่างกัน");
  });

  await ta("ช่วงยาวเท่ากัน ไม่ต้องมีหมายเหตุ", async () => {
    const get = twoRanges(
      { days: 30, china: { cbm: 900 }, thai: { cbm: 500 } },
      { days: 30, china: { cbm: 1000 }, thai: { cbm: 600 } },
    );
    const r = await compareInbound(get, { when: "month", vs: "lastmonth" }, NOW);
    assert.equal(r.หมายเหตุ, undefined);
    assert.ok(r.ผล.includes("📉"), r.ผล);
  });

  await ta("เทียบฝั่งไทยได้", async () => {
    const get = twoRanges(
      { days: 10, china: { cbm: 100 }, thai: { cbm: 50 } },
      { days: 10, china: { cbm: 100 }, thai: { cbm: 25 } },
    );
    const r = await compareInbound(get, { when: "month", vs: "lastmonth", side: "thai" }, NOW);
    assert.equal(r.เทียบ, "โกดังไทย");
    assert.ok(r.ผล.includes("100.0%"), r.ผล);
  });

  console.log(bad ? `\n❌ ${n} ผ่าน · ${bad} ตก` : `\n✅ ${n} ผ่าน · 0 ตก`);
  if (bad) process.exitCode = 1;
})();
