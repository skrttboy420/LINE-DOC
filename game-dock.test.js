/**
 * เทสด่านจัดของเข้าตู้
 * 🪤 ประเด็นหลัก: ตู้เดิมต้องได้ของเดิม · เกมต้องไม่กลายเป็นทางหาเหรียญหลัก
 */
"use strict";
const assert = require("assert");
const D = require("./game-dock");

let n = 0;
const ok = (name, fn) => { fn(); n++; console.log("  ✓ " + name); };

ok("หมวดของตรงกับชั้นวาง 4 กลุ่มในผัง", () => {
  assert.equal(D.KINDS.length, 4);
  const shelves = D.KINDS.map((k) => k.shelf).sort();
  assert.deepEqual(shelves, [1, 2, 3, 4], "ชั้นต้องไม่ซ้ำ ไม่ข้าม");
  D.KINDS.forEach((k) => assert.ok(k.th && k.art, k.key + " ขาดชื่อไทยหรือรูป"));
});

/* 🪤 ข้อสำคัญ — คนกดรีจนได้ตู้ง่ายจะทำให้กระดานอันดับไม่มีความหมาย */
ok("ตู้เลขเดิมได้ของเดิมเป๊ะ กดรีใหม่ก็ไม่เปลี่ยน", () => {
  const a = D.makeContainer(12345, 10), b = D.makeContainer(12345, 10);
  assert.deepEqual(a.items, b.items);
  const c = D.makeContainer(12346, 10);
  assert.notDeepEqual(a.items, c.items, "คนละเลขต้องได้คนละตู้");
});

ok("จำนวนชิ้นถูกตัดเข้ากรอบ ไม่พังแม้ส่งค่าเพี้ยน", () => {
  assert.equal(D.makeContainer(1, 0).size, 4, "น้อยสุด 4");
  assert.equal(D.makeContainer(1, 999).size, 30, "มากสุด 30");
  assert.equal(D.makeContainer(1, null).size, 8, "ไม่ส่งมา = 8");
  assert.equal(D.makeContainer(null, 8).items.length, 8, "ไม่มีเลขตู้ก็ยังสร้างได้");
});

ok("ของทุกชิ้นมีหมวดที่มีจริง", () => {
  D.makeContainer(777, 30).items.forEach((it) => {
    assert.ok(D.KIND_OF.has(it.kind), "หมวดไม่รู้จัก: " + it.kind);
    assert.ok(it.id > 0 && it.th && it.art);
  });
});

ok("ชั้นรับเฉพาะหมวดของตัวเอง", () => {
  assert.ok(D.fits("box", 1));
  assert.ok(!D.fits("box", 2));
  assert.ok(!D.fits("ไม่มีหมวดนี้", 1));
  assert.ok(!D.fits("box", 99));
  assert.ok(!D.fits(null, 1));
});

ok("โกดังใหญ่รับตู้ชิ้นเยอะกว่า", () => {
  assert.ok(D.sizeOf(4) > D.sizeOf(1));
  assert.equal(D.sizeOf(0), D.sizeOf(1), "ระดับเพี้ยน = ระดับ 1");
  assert.equal(D.sizeOf(99), D.sizeOf(4));
});

ok("เวลาที่ให้ยืดตามจำนวนชิ้น", () => {
  assert.ok(D.limitOf(1.4, 16) > D.limitOf(1.4, 8));
  assert.ok(D.limitOf(0.6, 8) < D.limitOf(2, 8), "โกดังไวกว่า = เวลาน้อยกว่า");
  assert.ok(D.limitOf(999, 8) <= 4 * 8 * 1000, "ค่าเพี้ยนถูกตัด");
  assert.ok(D.limitOf(null, null) > 0);
});

ok("จัดถูกได้แต้ม จัดผิดเสียแต้ม", () => {
  const good = D.scoreOf({ hit: 8, miss: 0, left: 0, ms: 5000, limitMs: 11200 });
  const bad = D.scoreOf({ hit: 4, miss: 4, left: 0, ms: 11000, limitMs: 11200 });
  assert.ok(good.score > bad.score);
  assert.equal(good.clean, true);
  assert.equal(bad.clean, false);
});

/* 🪤 จัดผิดต้องเสียน้อยกว่าจัดถูกได้ ⇒ ลองแล้วผิดยังดีกว่ายืนเฉย */
ok("ลองแล้วผิด ยังดีกว่าปล่อยค้าง", () => {
  const tried = D.scoreOf({ hit: 5, miss: 3, left: 0, ms: 11000, limitMs: 11200 });
  const froze = D.scoreOf({ hit: 5, miss: 0, left: 3, ms: 11200, limitMs: 11200 });
  assert.ok(tried.score >= froze.score, "จัดผิดต้องไม่แย่กว่าปล่อยค้าง");
  assert.ok(D.HIT > Math.abs(D.MISS), "โทษต้องเบากว่ารางวัล");
  assert.ok(Math.abs(D.MISS) <= Math.abs(D.LEFT), "โทษจัดผิดต้องไม่หนักกว่าปล่อยค้าง");
  assert.ok(D.MISS_PENALTY_MS > 0, "โทษจริงของการลงผิดคือเวลา");
});

ok("ไม่จัดอะไรเลยแล้วกดจบ ไม่ได้โบนัสเวลาฟรี", () => {
  const lazy = D.scoreOf({ hit: 0, miss: 0, left: 8, ms: 100, limitMs: 11200 });
  assert.equal(lazy.timeBonus, 0, "ยังเหลือของค้าง = ไม่มีโบนัสเวลา");
  assert.equal(lazy.score, 0, "ติดลบถูกตัดเป็น 0");
  assert.equal(lazy.coins, 0);
});

/* 🔴 เกมต้องไม่กลายเป็นทางหาเหรียญหลักแทนการทำงานจริง */
ok("เหรียญต่อตู้มีเพดาน เล่นทั้งวันก็ไม่แซงงานจริง", () => {
  const huge = D.scoreOf({ hit: 999, miss: 0, left: 0, ms: 0, limitMs: 1000 });
  assert.ok(huge.coins <= D.COIN_CAP, "ทะลุเพดาน: " + huge.coins);
  /* เล่นครบ 5 ตู้แบบเนี้ยบที่สุดของโกดังใหญ่ ต้องยังน้อยกว่ายิงรับเข้าทั้งวัน */
  const best = D.scoreOf({ hit: D.sizeOf(4), miss: 0, left: 0, ms: 0, limitMs: 25200 });
  assert.ok(best.coins * 5 < 140, "เล่นทั้งวันได้ " + best.coins * 5 + " ไม่ควรแตะยอดงานจริง");
});

ok("ค่าเพี้ยน/ค่าว่าง ไม่ทำให้คะแนนพัง", () => {
  [null, undefined, {}, { hit: -5, miss: "x", left: NaN, ms: -1, limitMs: 0 }].forEach((r) => {
    const s = D.scoreOf(r);
    assert.ok(Number.isFinite(s.score) && s.score >= 0);
    assert.ok(Number.isFinite(s.coins) && s.coins >= 0);
    assert.ok(s.rate >= 0 && s.rate <= 100);
  });
});

ok("ข้อความสรุปบอกตรงกับผลจริง", () => {
  assert.ok(D.resultText(D.scoreOf({ hit: 8, miss: 0, left: 0, ms: 1, limitMs: 9 })).indexOf("ไม่ผิดเลย") >= 0);
  assert.ok(D.resultText(D.scoreOf({ hit: 5, miss: 0, left: 3, ms: 9, limitMs: 9 })).indexOf("หมดเวลา") >= 0);
  assert.ok(D.resultText(D.scoreOf({ hit: 5, miss: 3, left: 0, ms: 9, limitMs: 9 })).indexOf("ผิด 3") >= 0);
  assert.equal(D.resultText(null), "");
});


/* ─── ตัวคุมรอบเล่น ─── */

/* 🔴 ผลที่หน้าจอส่งมาปลอมได้ — ตัวคิดต้องบีบเข้ากรอบก่อนจ่ายเหรียญ */
ok("ส่งผลเว่อร์มาก็ได้ไม่เกินของที่มีในตู้จริง", () => {
  const P = { truck_tier: 1, condition: 100 };
  const fake = D.dockRun(P, [], 100, { hit: 9999, miss: 9999, ms: -500 }, 1);
  assert.equal(fake.hit + fake.miss + fake.left, fake.size, "ยอดต้องเท่าของในตู้");
  assert.ok(fake.hit <= fake.size);
  assert.ok(fake.coins <= D.COIN_CAP);
  const neg = D.dockRun(P, [], 100, { hit: -5, miss: -5, ms: 999999 }, 1);
  assert.ok(neg.hit >= 0 && neg.ms <= neg.limitMs, "ค่าติดลบ/เกินเวลาถูกตัด");
});

ok("โกดังไวกว่าได้เวลาต่อชิ้นน้อยลง", () => {
  assert.ok(D.perItemOf({ speed: 100 }) < D.perItemOf({ speed: 40 }));
  assert.ok(D.perItemOf(null) > 0, "ไม่มีค่าก็ยังคิดได้");
  assert.ok(D.perItemOf({ speed: 9999 }) > 0);
});

ok("เคลียร์ตู้แล้วโกดังทรุดลง เป็นเหตุให้ต้องซ่อม", () => {
  const r = D.dockRun({ truck_tier: 1, condition: 100 }, [], 100, { hit: 8, miss: 0, ms: 5000 }, 1);
  assert.ok(r.conditionAfter < 100);
  const low = D.dockRun({ truck_tier: 1, condition: 60 }, [], 100, { hit: 8, miss: 0, ms: 5000 }, 1);
  assert.equal(low.needFix, true);
  const bad = D.dockRun({ truck_tier: 1, condition: "เพี้ยน" }, [], 100, { hit: 1 }, 1);
  assert.ok(bad.conditionAfter >= 0 && bad.conditionAfter <= 100);
});

ok("รับตู้ได้วันละ 5 · ครบแล้วบอกตรงๆ", () => {
  assert.equal(D.canDock(0).left, 5);
  assert.ok(D.canDock(5).error);
  assert.ok(D.canDock(99).error);
});

ok("สถิติใหม่ — ยังไม่เคยเล่นถือว่าดีกว่าเสมอ", () => {
  assert.equal(D.isBest(100, null), true);
  assert.equal(D.isBest(100, 0), true);
  assert.equal(D.isBest(100, "เพี้ยน"), true);
  assert.equal(D.isBest(100, 200), false);
  assert.equal(D.isBest(0, 50), false, "คะแนน 0 ไม่นับว่าทำลายสถิติ");
});

ok("กระดานอันดับเอาคะแนนสูงสุดของแต่ละคน", () => {
  const r = D.rankOf([{ login: "a", score: 120 }, { login: "b", score: 200 },
                      { login: "a", score: 90 }, null, { login: "", score: 999 }]);
  assert.deepEqual(r.map((x) => x.login), ["b", "a"]);
  assert.equal(r[0].rank, 1);
  assert.equal(r[1].score, 120, "ต้องเอาคะแนนดีที่สุดของคนนั้น");
  assert.deepEqual(D.rankOf(null), []);
  /* 🪤 คนที่ยังไม่เคยเล่นต้องไม่ติดบนกระดาน (Number(null) = 0 ผ่าน isFinite) */
  assert.deepEqual(D.rankOf([{ login: "x", score: null }, { login: "y", score: 0 }]), []);
});

console.log("ด่านจัดของ ✓ " + n + " ข้อ");
