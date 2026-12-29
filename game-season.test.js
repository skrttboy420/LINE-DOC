/**
 * เทสรอบแข่งรายสัปดาห์
 * 🪤 ที่พลาดง่ายสุดคือรอยต่อปี กับเวลาเท่ากันเป๊ะ
 */
"use strict";
const assert = require("assert");
const S = require("./game-season");

let n = 0;
const ok = (name, fn) => { fn(); n++; console.log("  ✓ " + name); };

ok("รอบเริ่มวันจันทร์ จบวันอาทิตย์เสมอ", () => {
  /* 2026-12-28 เป็นวันจันทร์ */
  for (const d of ["2026-12-28", "2026-12-30", "2027-01-03"]) {
    assert.equal(S.weekStart(d), "2026-12-28", d);
    assert.equal(S.weekEnd(d), "2027-01-03", d);
  }
  assert.equal(S.weekStart("2027-01-04"), "2027-01-04", "จันทร์ถัดไปต้องเป็นรอบใหม่");
});

ok("🪤 รอบคร่อมปีใหม่ยังเป็นรอบเดียวกัน", () => {
  const a = S.seasonOf("2026-12-31"), b = S.seasonOf("2027-01-02");
  assert.equal(a.key, b.key, "สิ้นปีกับต้นปีอยู่คนละรอบทั้งที่สัปดาห์เดียวกัน");
  assert.equal(a.from, "2026-12-28");
  assert.equal(a.to, "2027-01-03");
});

ok("ชื่อรอบไม่ซ้ำกันข้ามสัปดาห์ · ซ้ำกันในสัปดาห์เดียว", () => {
  const keys = new Set();
  for (let i = 0; i < 10; i++) {
    const d = new Date(Date.UTC(2026, 11, 28) + i * 7 * 86400000).toISOString().slice(0, 10);
    keys.add(S.seasonKey(d));
  }
  assert.equal(keys.size, 10, "ชื่อรอบซ้ำ");
  assert.equal(S.seasonKey("2026-12-28"), S.seasonKey("2027-01-03"));
});

ok("นับวันที่เหลือ — อาทิตย์คือวันสุดท้าย ไม่ใช่หมดแล้ว", () => {
  assert.equal(S.seasonOf("2026-12-28").daysLeft, 7);
  assert.equal(S.seasonOf("2027-01-02").daysLeft, 2);
  assert.equal(S.seasonOf("2027-01-03").daysLeft, 1, "วันอาทิตย์ยังวิ่งได้");
  assert.ok(S.seasonText(S.seasonOf("2027-01-03")).includes("วันสุดท้าย"));
});

ok("รอบก่อนหน้า — ตัวปิดรอบใช้หาว่าต้องจ่ายของสัปดาห์ไหน", () => {
  const p = S.prevSeason("2027-01-04");
  assert.equal(p.from, "2026-12-28");
  assert.equal(p.to, "2027-01-03");
});

ok("จัดอันดับ — เอาเวลาที่ดีที่สุดของแต่ละคน ไม่ใช่รอบล่าสุด", () => {
  const r = S.rankOf([
    { login: "a", time_ms: 13000 }, { login: "a", time_ms: 11500 }, { login: "a", time_ms: 12000 },
    { login: "b", time_ms: 12400 },
  ]);
  assert.equal(r.length, 2, "คนเดียวกันขึ้นหลายแถว");
  assert.equal(r[0].login, "a");
  assert.equal(r[0].timeMs, 11500);
  assert.equal(r[0].runs, 3, "ต้องบอกว่าวิ่งไปกี่รอบ");
});

ok("🔴 เวลาเท่ากันเป๊ะ = อันดับเดียวกัน แล้วข้ามอันดับถัดไป", () => {
  const r = S.rankOf([
    { login: "a", time_ms: 12000 }, { login: "b", time_ms: 12000 }, { login: "c", time_ms: 13000 },
  ]);
  assert.equal(r[0].rank, 1);
  assert.equal(r[1].rank, 1, "เวลาเท่ากันแต่ได้คนละอันดับ");
  assert.equal(r[2].rank, 3, "ข้ามอันดับ 2 เพราะมีที่ 1 สองคน");
  assert.equal(S.prizeOf(r[0].rank), S.prizeOf(r[1].rank), "เวลาเท่ากันได้รางวัลไม่เท่ากัน");
});

ok("ค่าเพี้ยนไม่เข้าอันดับ", () => {
  const r = S.rankOf([
    { login: "", time_ms: 1 }, { login: "a" }, { login: "b", time_ms: 0 },
    { login: "c", time_ms: -5 }, { login: "d", time_ms: "ไม่ใช่เลข" }, { login: "e", time_ms: 12000 },
  ]);
  assert.deepEqual(r.map((x) => x.login), ["e"]);
  assert.deepEqual(S.rankOf(null), []);
  assert.deepEqual(S.rankOf([]), []);
});

ok("รางวัล 3 อันดับแรกเท่านั้น", () => {
  assert.equal(S.prizeOf(1), S.PRIZE[0]);
  assert.equal(S.prizeOf(3), S.PRIZE[2]);
  assert.equal(S.prizeOf(4), 0);
  assert.equal(S.prizeOf(0), 0);
  assert.equal(S.prizeOf(null), 0);
  assert.ok(S.PRIZE[0] > S.PRIZE[1] && S.PRIZE[1] > S.PRIZE[2], "รางวัลต้องลดหลั่น");
});

ok("🔴 แถวจ่ายรางวัลผูกกับชื่อรอบ ⇒ รันซ้ำไม่จ่ายซ้ำ", () => {
  const s = S.seasonOf("2026-12-30");
  const a = S.prizeRow({ rank: 1, login: "x", timeMs: 11000 }, s, "2027-01-04");
  const b = S.prizeRow({ rank: 1, login: "x", timeMs: 11000 }, s, "2027-01-04");
  assert.equal(a.ref, b.ref, "กุญแจกันซ้ำไม่เหมือนกัน");
  assert.ok(a.ref.includes(s.key));
  assert.equal(a.amount, S.PRIZE[0]);
  assert.equal(a.day, "2027-01-04");
  /* คนละรอบต้องคนละกุญแจ ไม่งั้นรอบใหม่จ่ายไม่ได้ */
  const s2 = S.seasonOf("2027-01-05");
  assert.notEqual(S.prizeRow({ rank: 1, login: "x" }, s2, "2027-01-11").ref, a.ref);
});

ok("รางวัลเป็นบวกเสมอ — ไม่ใช่แถวหักเงิน", () => {
  for (const rank of [1, 2, 3]) {
    const row = S.prizeRow({ rank, login: "x" }, S.seasonOf("2026-12-30"), "2027-01-04");
    assert.ok(row.amount > 0, "อันดับ " + rank + " ได้เหรียญติดลบ");
  }
});

ok("คนที่ได้รางวัล = 3 คนแรก (หรือน้อยกว่าถ้าคนไม่พอ)", () => {
  const many = S.rankOf([1,2,3,4,5].map((i) => ({ login: "p" + i, time_ms: 11000 + i * 100 })));
  assert.equal(S.winnersOf(many).length, 3);
  const few = S.rankOf([{ login: "a", time_ms: 12000 }]);
  assert.equal(S.winnersOf(few).length, 1, "มีคนเดียวก็ต้องได้รางวัล");
  assert.equal(S.winnersOf([]).length, 0);
});

ok("วันเพี้ยน = ไม่พัง", () => {
  for (const d of [null, undefined, "", "ไม่ใช่วัน", "2026-13-45"]) {
    assert.equal(S.weekStart(d), null, String(d));
    assert.equal(S.seasonOf(d), null);
    assert.equal(S.seasonText(S.seasonOf(d)), "");
  }
});

console.log(`\n✅ game-season: ${n} ข้อผ่าน`);
