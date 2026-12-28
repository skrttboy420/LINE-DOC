/**
 * เทสแข่งทีม
 * 🪤 ประเด็นหลักคือ "ความยุติธรรม" — ทีมคนเยอะต้องไม่ชนะเพราะคนเยอะ
 */
"use strict";
const assert = require("assert");
const T = require("./game-team");

let n = 0;
const ok = (name, fn) => { fn(); n++; console.log("  ✓ " + name); };
const of = (m, k) => m.teams.find((t) => t.key === k);

ok("งานแต่ละชนิดรู้ว่าเป็นของทีมไหน", () => {
  assert.equal(T.teamOfKind("scan"), "warehouse");
  assert.equal(T.teamOfKind("shelf"), "warehouse");
  assert.equal(T.teamOfKind("pit"), "warehouse");
  assert.equal(T.teamOfKind("run_done"), "driver");
  assert.equal(T.teamOfKind("stop"), "driver");
  assert.equal(T.teamOfKind("photo"), "driver");
  assert.equal(T.teamOfKind("ซื้อของ"), null);
  assert.equal(T.teamOfKind(null), null);
});

ok("🔴 ทีมคนเยอะไม่ได้ชนะเพราะคนเยอะ — วัดด้วยเฉลี่ยต่อคน", () => {
  /* โกดัง 10 คน คนละ 50 (รวม 500) · ขนส่ง 2 คน คนละ 90 (รวม 180) */
  const e = [];
  for (let i = 0; i < 10; i++) e.push({ login: "w" + i, kind: "scan", amount: 50 });
  for (let i = 0; i < 2; i++) e.push({ login: "d" + i, kind: "run_done", amount: 90 });
  const m = T.matchOf(e);
  assert.equal(of(m, "warehouse").total, 500, "ยอดรวมโกดังมากกว่า");
  assert.equal(m.winner, "driver", "ทีมคนเยอะชนะทั้งที่เฉลี่ยต่อคนน้อยกว่า");
  assert.equal(of(m, "driver").avg, 90);
  assert.equal(of(m, "warehouse").avg, 50);
});

ok("🔴 คนขับไปช่วยยิงของ — เหรียญก้อนนั้นเข้าทีมโกดัง", () => {
  const m = T.matchOf([
    { login: "d1", kind: "run_done", amount: 60 },
    { login: "d1", kind: "scan", amount: 40 },   /* ไปช่วยโกดัง */
  ]);
  assert.equal(of(m, "driver").total, 60);
  assert.equal(of(m, "warehouse").total, 40, "เหรียญงานโกดังไปอยู่ทีมขนส่ง");
  assert.equal(of(m, "warehouse").people, 1, "คนเดียวกันนับได้ทั้งสองทีมตามงานที่ทำ");
});

ok("ต่างกันไม่ถึง 1 เหรียญ = เสมอ ไม่ตัดสินด้วยเศษสตางค์", () => {
  const m = T.matchOf([
    { login: "a", kind: "scan", amount: 50.4 },
    { login: "b", kind: "run_done", amount: 50.0 },
  ]);
  assert.equal(m.tie, true);
  assert.equal(m.winner, null);
  assert.ok(T.matchText(m).includes("สูสี"));
});

ok("ห่างเกิน 1 เหรียญ = มีผู้นำ", () => {
  const m = T.matchOf([
    { login: "a", kind: "scan", amount: 80 },
    { login: "b", kind: "run_done", amount: 50 },
  ]);
  assert.equal(m.tie, false);
  assert.equal(m.winner, "warehouse");
  assert.ok(T.matchText(m).includes("30"), T.matchText(m));
});

ok("บอก 3 คนทำดีที่สุดของแต่ละทีม", () => {
  const m = T.matchOf([
    { login: "a", kind: "scan", amount: 10 }, { login: "b", kind: "scan", amount: 90 },
    { login: "c", kind: "scan", amount: 50 }, { login: "d", kind: "scan", amount: 70 },
  ]);
  const top = of(m, "warehouse").top;
  assert.equal(top.length, 3, "ต้องเอา 3 คนแรก");
  assert.deepEqual(top.map((p) => p.login), ["b", "d", "c"]);
});

ok("คนเดียวทำหลายรอบ — รวมเป็นคนเดียว ไม่นับซ้ำ", () => {
  const m = T.matchOf([
    { login: "a", kind: "scan", amount: 30 },
    { login: "a", kind: "scan", amount: 20 },
    { login: "a", kind: "shelf", amount: 10 },
  ]);
  assert.equal(of(m, "warehouse").people, 1);
  assert.equal(of(m, "warehouse").total, 60);
  assert.equal(of(m, "warehouse").avg, 60);
});

ok("🔴 บรรทัดติดลบ (ซื้อของ) ไม่ทำให้คะแนนทีมลด", () => {
  const m = T.matchOf([
    { login: "a", kind: "scan", amount: 100 },
    { login: "a", kind: "buy", amount: -500 },
  ]);
  assert.equal(of(m, "warehouse").total, 100, "เอาบรรทัดซื้อของมาหักคะแนนทีม");
});

ok("ยังไม่มีใครลงงาน = ไม่มีผู้ชนะ + บอกตรงๆ", () => {
  for (const e of [[], null, undefined, [{ amount: 10 }], [{ login: "", kind: "scan", amount: 5 }]]) {
    const m = T.matchOf(e);
    assert.equal(m.winner, null);
    assert.ok(T.matchText(m).includes("ยังไม่มีใคร"), JSON.stringify(e));
  }
});

ok("ทีมเดียวลงงาน อีกทีมยังไม่มีใคร = ทีมที่ลงงานนำ", () => {
  const m = T.matchOf([{ login: "a", kind: "scan", amount: 50 }]);
  assert.equal(m.winner, "warehouse");
  assert.equal(of(m, "driver").people, 0);
  assert.equal(of(m, "driver").avg, 0, "ทีมที่ไม่มีใครต้องเป็น 0 ไม่ใช่หารศูนย์");
});

ok("จัดคนเข้าทีมตามงานที่ทำมากกว่า", () => {
  assert.equal(T.teamOfPerson([{ kind: "scan", amount: 90 }, { kind: "stop", amount: 10 }]), "warehouse");
  assert.equal(T.teamOfPerson([{ kind: "scan", amount: 10 }, { kind: "stop", amount: 90 }]), "driver");
  assert.equal(T.teamOfPerson([{ kind: "scan", amount: 50 }, { kind: "stop", amount: 50 }]), "warehouse",
    "เสมอกันต้องตกเป็นโกดัง");
  assert.equal(T.teamOfPerson([]), null);
  assert.equal(T.teamOfPerson([{ kind: "ไม่รู้จัก", amount: 99 }]), null);
});

ok("ทีมเรียงจากเฉลี่ยมากไปน้อย", () => {
  const m = T.matchOf([{ login: "a", kind: "run_done", amount: 99 }, { login: "b", kind: "scan", amount: 1 }]);
  assert.equal(m.teams[0].key, "driver");
});

console.log(`\n✅ game-team: ${n} ข้อผ่าน`);
