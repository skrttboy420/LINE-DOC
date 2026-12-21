/**
 * เทส axis-pick — รายการเตรียมส่งติ๊กได้ (ภูม 2026-12-21)
 *
 * 🔴 กันไม่ให้ถอยกลับ:
 *    1. **เรียงตามช่องวาง** — ถ้าเรียงตามเลขแทรค คนหน้างานต้องวิ่งไปมาทั้งโกดัง
 *    2. **ของที่ยังไม่เข้าชั้น (TEMP) ไปท้ายสุด** — ต้องรื้อกองพัก ทำทีหลัง
 *    3. **สองคนกดพร้อมกันต้องไม่พัง** — upsert ไม่ใช่ insert
 *    4. **ติ๊กของรายอื่นไม่ปนกัน**
 */

const assert = require("node:assert/strict");
const { createPicks, buildList, slotOf, tail6, pieceOf } = require("./axis-pick");

let n = 0, bad = 0;
const t = (name, fn) => { try { fn(); n++; console.log("  ✓ " + name); }
  catch (e) { bad++; console.log("  ✗ " + name + "\n      " + (e && e.message)); } };
const ta = async (name, fn) => { try { await fn(); n++; console.log("  ✓ " + name); }
  catch (e) { bad++; console.log("  ✗ " + name + "\n      " + (e && e.message)); } };

console.log("axis-pick.test.js");

/* ── ① ตัวช่วยอ่านแถว ───────────────────────────────────── */

t("TEMP = ยังไม่เข้าชั้น (นับเป็นไม่มีชั้น)", () => {
  assert.equal(slotOf({ location: "TEMP" }), null);
  assert.equal(slotOf({ location: "temp" }), null);
  assert.equal(slotOf({ location: "A0501" }), "A0501");
  assert.equal(slotOf({ shelf: "b0102" }), "B0102");
  assert.equal(slotOf({}), null);
});

t("ท้าย 6 ตัว ตัดขีดกับทับออก", () => {
  assert.equal(tail6("800238482940-2/5"), "294025");
  assert.equal(tail6("1797136466"), "136466");
  assert.equal(tail6("12345"), "12345");
});

t("บอกว่าใบที่เท่าไหร่ของชุด", () => {
  assert.equal(pieceOf("1797065380-9/9"), "9/9");
  assert.equal(pieceOf("SF1461631635383-1/2"), "1/2");
  assert.equal(pieceOf("1797136466"), null);
});

/* ── ② จัดรายการ ───────────────────────────────────────── */

const ROWS = [
  { tracking: "AAA111", memberCode: "PR622", location: "B0201", boxes: 1, weightKg: 29 },
  { tracking: "BBB222", memberCode: "PR622", location: "TEMP", boxes: 1, weightKg: 21.5 },
  { tracking: "CCC333", memberCode: "PR622", location: "A0101", boxes: 2, weightKg: 52.5 },
  { tracking: "DDD444", memberCode: "PR999", location: "A0102", boxes: 1 },   /* คนอื่น */
  { tracking: "EEE555", memberCode: "PR622", location: "A0101", boxes: 1 },
];

t("🔴 เรียงตามช่องวาง เดินไล่ชั้นทีเดียวจบ", () => {
  const r = buildList(ROWS, "PR622", new Set());
  assert.deepEqual(r.รายการ.map((x) => x.ชั้น), ["A0101", "A0101", "B0201", null]);
});

t("🔴 ของยังไม่เข้าชั้นไปท้ายสุด", () => {
  const r = buildList(ROWS, "PR622", new Set());
  assert.equal(r.รายการ[r.รายการ.length - 1].tracking, "BBB222");
});

t("🔒 ของรายอื่นไม่ปนมา", () => {
  const r = buildList(ROWS, "PR622", new Set());
  assert.equal(r.ทั้งหมด, 4);
  assert.ok(!r.รายการ.some((x) => x.tracking === "DDD444"));
});

t("นับติ๊กแล้ว/เหลือถูก", () => {
  const r = buildList(ROWS, "PR622", new Set(["AAA111", "CCC333"]));
  assert.equal(r.ติ๊กแล้ว, 2);
  assert.equal(r.เหลือ, 2);
  assert.equal(r.รายการ.find((x) => x.tracking === "AAA111").ติ๊กแล้ว, true);
  assert.equal(r.รายการ.find((x) => x.tracking === "BBB222").ติ๊กแล้ว, false);
});

t("แยกจำนวนบนชั้น / ยังไม่เข้าชั้น", () => {
  const r = buildList(ROWS, "PR622", new Set());
  assert.equal(r.อยู่บนชั้น, 3);
  assert.equal(r.ยังไม่เข้าชั้น, 1);
});

t("ไม่มีของรายนี้ = รายการว่าง ไม่พัง", () => {
  const r = buildList(ROWS, "PR000", new Set());
  assert.equal(r.ทั้งหมด, 0);
  assert.deepEqual(r.รายการ, []);
});

t("รหัสพิมพ์เล็กก็หาเจอ", () => {
  assert.equal(buildList(ROWS, "pr622", new Set()).ทั้งหมด, 4);
});

/* ── ③ ติ๊ก / ล้าง (ฐานจำลอง) ──────────────────────────── */

function fakeDb() {
  const rows = [];
  return {
    rows,
    from() {
      const f = { eqs: [], del: false, up: null };
      const pick = () => rows.filter((r) => f.eqs.every(([k, v]) => String(r[k]) === String(v)));
      const o = {
        select() { return o; },
        delete() { f.del = true; return o; },
        upsert(row) { f.up = row; return o; },
        eq(k, v) { f.eqs.push([k, v]); return o; },
        limit() { return o; },
        then(res) {
          if (f.up) {
            const i = rows.findIndex((r) => r.tracking === f.up.tracking);
            if (i >= 0) rows[i] = f.up; else rows.push(f.up);
          }
          if (f.del) for (const r of pick()) rows.splice(rows.indexOf(r), 1);
          res({ data: pick(), error: null });
        },
      };
      return o;
    },
  };
}

(async () => {
  await ta("ติ๊กแล้วจำได้", async () => {
    const db = fakeDb(), P = createPicks(db);
    await P.toggle("AAA111", "PR622", "ภูม", true);
    const s = await P.pickedOf("PR622");
    assert.equal(s.has("AAA111"), true);
  });

  await ta("ถอนติ๊กได้", async () => {
    const db = fakeDb(), P = createPicks(db);
    await P.toggle("AAA111", "PR622", "ภูม", true);
    await P.toggle("AAA111", "PR622", "ภูม", false);
    assert.equal((await P.pickedOf("PR622")).size, 0);
  });

  await ta("🔴 สองคนกดพร้อมกัน ไม่เกิดแถวซ้ำ", async () => {
    const db = fakeDb(), P = createPicks(db);
    await P.toggle("AAA111", "PR622", "ภูม", true);
    await P.toggle("AAA111", "PR622", "เดฟ", true);
    assert.equal(db.rows.length, 1, "ต้องมีแถวเดียว");
    assert.equal(db.rows[0].picked_by, "เดฟ", "คนหลังทับได้ ไม่ error");
  });

  await ta("ล้างทั้งรายการของรายนี้ ไม่โดนรายอื่น", async () => {
    const db = fakeDb(), P = createPicks(db);
    await P.toggle("AAA111", "PR622", "ภูม", true);
    await P.toggle("ZZZ999", "PR999", "ภูม", true);
    await P.clear("PR622");
    assert.equal((await P.pickedOf("PR622")).size, 0);
    assert.equal((await P.pickedOf("PR999")).size, 1, "ของรายอื่นต้องอยู่");
  });

  await ta("ติ๊กโดยไม่บอกแทรค = ไม่ทำ", async () => {
    const db = fakeDb(), P = createPicks(db);
    assert.ok((await P.toggle("", "PR622", "ภูม", true)).error);
  });

  await ta("ล้างโดยไม่บอกราย = ไม่ทำ (กันล้างทั้งตาราง)", async () => {
    const db = fakeDb(), P = createPicks(db);
    await P.toggle("AAA111", "PR622", "ภูม", true);
    assert.ok((await P.clear("")).error);
    assert.equal(db.rows.length, 1, "ต้องไม่ถูกล้าง");
  });

  console.log(bad ? `\n❌ ${n} ผ่าน · ${bad} ตก` : `\n✅ ${n} ผ่าน · 0 ตก`);
  if (bad) process.exitCode = 1;
})();
