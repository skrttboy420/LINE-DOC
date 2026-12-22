/**
 * เทส axis-cabinet — เช็คตู้ถาม AXIS ได้ (ภูม 2026-12-22)
 *
 * 🔴 กันไม่ให้ถอยกลับ:
 *    1. **ไม่คิดเลขเอง** — ยอดขาด/ยิงแล้ว/ป้ายคำ ต้องเอาจากท่อตรงๆ
 *       (คิดเองเมื่อไหร่ AXIS กับหน้าเว็บพูดเลขไม่ตรงกันทันที)
 *    2. **ติ๊กข้ามตู้ไม่ปนกัน** — ตู้ A ติ๊กแล้ว ตู้ B ต้องไม่ขึ้นว่าหาเจอ
 *    3. **สองคนช่วยกันหา กดพร้อมกันไม่พัง** — upsert ไม่ใช่ insert
 *    4. **ล้างต้องบอกตู้** — ไม่งั้นเผลอล้างทั้งตาราง
 *    5. **ท่อตัดแถวมาแล้ว ต้องบอกต่อ** — ไม่งั้นคนนึกว่าตู้ขาดแค่ที่เห็น
 *    6. **ไม่มีชั้นไปท้ายสุด** — ท่อเรียงมาแล้ว ตัวนี้ห้ามเรียงใหม่จนพัง
 */

const assert = require("node:assert/strict");
const { createCabChecks, buildCabinetList, briefCabinets, slotOf } = require("./axis-cabinet");

let n = 0, bad = 0;
const t = (name, fn) => { try { fn(); n++; console.log("  ✓ " + name); }
  catch (e) { bad++; console.log("  ✗ " + name + "\n      " + (e && e.message)); } };
const ta = async (name, fn) => { try { await fn(); n++; console.log("  ✓ " + name); }
  catch (e) { bad++; console.log("  ✗ " + name + "\n      " + (e && e.message)); } };

console.log("axis-cabinet.test.js");

/** ก้อนจำลองจากท่อ q=cabinet-check โหมดรายตู้ */
const detail = (รายการ, o = {}) => ({
  cabinetCheck: {
    ok: true,
    ตู้: o.ตู้ || "GZE261214-1",
    ทาง: "รถ", โกดังจีน: "กวางโจว",
    สถานะตู้: o.สถานะตู้ || "ขาด 13 กล่อง",
    ขาดกี่กล่อง: o.ขาดกี่กล่อง ?? 13,
    ยิงแล้ว: o.ยิงแล้ว || "87/100",
    แทรคที่ต้องตาม: รายการ.length,
    รายการ,
    เกินที่แสดง: o.เกินที่แสดง ?? 0,
  },
});

const track = (แทรค, o = {}) => ({
  แทรค, ท้าย6: แทรค.slice(-6), ลูกค้า: o.ลูกค้า || "PR1156",
  สถานะ: o.สถานะ || "ขาด 3 กล่อง 0/3",
  ขาด: o.ขาด ?? 3, ยิงแล้ว: o.ยิงแล้ว || "0/3",
  ชั้น: o.ชั้น || [],
});

/* ── ① ไม่คิดเลขเอง ─────────────────────────────────────── */

t("ยอดตู้เอาจากท่อตรงๆ ไม่คำนวณใหม่", () => {
  const r = buildCabinetList(detail([track("SF001")]), new Set());
  assert.equal(r.ขาดกี่กล่อง, 13);
  assert.equal(r.ยิงแล้ว, "87/100");
  assert.equal(r.สถานะตู้, "ขาด 13 กล่อง");
});

t("ป้ายรายแทรคเอาจากท่อตรงๆ", () => {
  const r = buildCabinetList(detail([track("SF001", { สถานะ: "ยิงไม่ครบ 2/5" })]), new Set());
  assert.equal(r.รายการ[0].สถานะ, "ยิงไม่ครบ 2/5");
});

t("🪤 ท่อตัดแถวมาแล้ว ต้องบอกต่อ ไม่หายเงียบ", () => {
  const r = buildCabinetList(detail([track("SF001")], { เกินที่แสดง: 12 }), new Set());
  assert.equal(r.ท่อตัดไป, 12);
});

/* ── ② ติ๊กว่าหาเจอแล้ว ─────────────────────────────────── */

t("ติ๊กแล้วขึ้นว่าหาเจอ + นับถูก", () => {
  const r = buildCabinetList(
    detail([track("SF001"), track("SF002"), track("SF003")]),
    new Set(["SF001", "SF003"]),
  );
  assert.equal(r.ทั้งหมด, 3);
  assert.equal(r.หาเจอแล้ว, 2);
  assert.equal(r.เหลือ, 1);
  assert.equal(r.รายการ.find((x) => x.tracking === "SF002").หาเจอแล้ว, false);
});

t("ยังไม่ติ๊กอะไรเลย = หาเจอ 0", () => {
  const r = buildCabinetList(detail([track("SF001")]), new Set());
  assert.equal(r.หาเจอแล้ว, 0);
  assert.equal(r.เหลือ, 1);
});

/* ── ③ ชั้นวาง ──────────────────────────────────────────── */

t("มีชั้น → เอาช่องแรกตามตัวอักษร", () => {
  assert.equal(slotOf({ ชั้น: ["B0205", "A0101"] }), "A0101");
});

t("ไม่มีชั้น = null", () => {
  assert.equal(slotOf({ ชั้น: [] }), null);
  assert.equal(slotOf({}), null);
});

t("นับว่าอยู่บนชั้นกี่ใบ ยังไม่มีชั้นกี่ใบ", () => {
  const r = buildCabinetList(detail([
    track("SF001", { ชั้น: ["A0101"] }),
    track("SF002", { ชั้น: [] }),
    track("SF003", { ชั้น: ["B0205"] }),
  ]), new Set());
  assert.equal(r.อยู่บนชั้น, 2);
  assert.equal(r.ยังไม่มีชั้น, 1);
});

t("ลำดับที่ท่อส่งมาต้องไม่ถูกเรียงใหม่ (ท่อเรียงตามช่องวางให้แล้ว)", () => {
  const r = buildCabinetList(detail([
    track("SF-A", { ชั้น: ["A0101"] }),
    track("SF-B", { ชั้น: ["A0102"] }),
    track("SF-C", { ชั้น: [] }),
  ]), new Set());
  assert.deepEqual(r.รายการ.map((x) => x.tracking), ["SF-A", "SF-B", "SF-C"]);
});

/* ── ④ ของว่าง / ข้อมูลไม่ครบ ───────────────────────────── */

t("ท่อตอบ error → ส่งต่อ ไม่กลืน", () => {
  const r = buildCabinetList({ cabinetCheck: { error: "ไม่พบตู้ \"XXX\"" } }, new Set());
  assert.equal(r.error, "ไม่พบตู้ \"XXX\"");
});

t("ไม่มีเลขตู้ = บอกว่าไม่รู้ตู้ไหน", () => {
  assert.ok(buildCabinetList({ cabinetCheck: {} }, new Set()).error);
  assert.ok(buildCabinetList(null, new Set()).error);
});

t("ตู้ที่ไม่เหลือแทรคให้หา ไม่พัง", () => {
  const r = buildCabinetList(detail([], { ขาดกี่กล่อง: 0, สถานะตู้: "ครบ" }), new Set());
  assert.equal(r.ทั้งหมด, 0);
  assert.deepEqual(r.รายการ, []);
});

t("แทรคไม่มีเลข ถูกคัดออก (ติ๊กไม่ได้อยู่แล้ว)", () => {
  const r = buildCabinetList(detail([track(""), track("SF001")]), new Set());
  assert.equal(r.ทั้งหมด, 1);
});

/* ── ⑤ ภาพรวมตู้ ────────────────────────────────────────── */

t("ภาพรวม — มีตู้ขาด ขึ้นรายการ + ตัวเลขตู้ที่ไม่ได้แสดง", () => {
  const r = briefCabinets({ cabinetCheck: {
    ok: true, ตู้ที่ยังขาด: 3,
    รายการ: [{ ตู้: "GZE-1", ขาดกี่กล่อง: 13 }],
    เกินที่แสดง: 0, ตู้ที่ส่งครบแล้ว: 40, ตู้ที่ยังไม่เข้าโกดังไทย: 5,
  } });
  assert.equal(r.ตู้ที่ยังขาด, 3);
  assert.equal(r.ตู้ที่ส่งครบแล้ว, 40);
  assert.equal(r.ตู้ที่ยังไม่เข้าโกดังไทย, 5);
});

t("ภาพรวม — ไม่มีตู้ขาด บอกว่าครบ แต่ยังบอกตู้ที่ไม่ได้นับ", () => {
  const r = briefCabinets({ cabinetCheck: {
    ok: true, ตู้ที่ยังขาด: 0, รายการ: [],
    ตู้ที่ส่งครบแล้ว: 40, ตู้ที่ยังไม่เข้าโกดังไทย: 5,
  } });
  assert.ok(/ไม่มีตู้ที่ยังขาด/.test(r.สรุป));
  assert.equal(r.ตู้ที่ส่งครบแล้ว, 40);
});

t("ภาพรวม — ท่อ error ส่งต่อ", () => {
  assert.equal(briefCabinets({ cabinetCheck: { error: "query failed" } }).error, "query failed");
});

/* ── ⑥ ฐานติ๊ก ──────────────────────────────────────────── */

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
  await ta("ติ๊กแล้วอ่านกลับได้", async () => {
    const db = fakeDb(), C = createCabChecks(db);
    await C.toggle("SF001", "GZE261214-1", "ภูม", true);
    const s = await C.tickedOf("GZE261214-1");
    assert.equal(s.has("SF001"), true);
  });

  await ta("ถอนติ๊กได้", async () => {
    const db = fakeDb(), C = createCabChecks(db);
    await C.toggle("SF001", "GZE261214-1", "ภูม", true);
    await C.toggle("SF001", "GZE261214-1", "ภูม", false);
    assert.equal((await C.tickedOf("GZE261214-1")).size, 0);
  });

  await ta("🔴 ติ๊กข้ามตู้ไม่ปนกัน", async () => {
    const db = fakeDb(), C = createCabChecks(db);
    await C.toggle("SF001", "GZE-A", "ภูม", true);
    assert.equal((await C.tickedOf("GZE-B")).size, 0, "ตู้อื่นต้องไม่เห็นติ๊กของตู้นี้");
    assert.equal((await C.tickedOf("GZE-A")).size, 1);
  });

  await ta("เลขตู้พิมพ์เล็ก/ใหญ่ ถือเป็นตู้เดียวกัน", async () => {
    const db = fakeDb(), C = createCabChecks(db);
    await C.toggle("SF001", "gze261214-1", "ภูม", true);
    assert.equal((await C.tickedOf("GZE261214-1")).size, 1);
  });

  await ta("🪤 สองคนกดใบเดียวกันพร้อมกัน ไม่เกิดแถวซ้ำ", async () => {
    const db = fakeDb(), C = createCabChecks(db);
    await Promise.all([
      C.toggle("SF001", "GZE-A", "ภูม", true),
      C.toggle("SF001", "GZE-A", "เบ็น", true),
    ]);
    assert.equal(db.rows.length, 1);
  });

  await ta("ไม่บอกเลขแทรค = ไม่ติ๊ก", async () => {
    const db = fakeDb(), C = createCabChecks(db);
    assert.ok((await C.toggle("", "GZE-A", "ภูม", true)).error);
    assert.equal(db.rows.length, 0);
  });

  await ta("ล้างทั้งตู้ได้", async () => {
    const db = fakeDb(), C = createCabChecks(db);
    await C.toggle("SF001", "GZE-A", "ภูม", true);
    await C.toggle("SF002", "GZE-A", "ภูม", true);
    await C.clear("GZE-A");
    assert.equal(db.rows.length, 0);
  });

  await ta("🔒 ล้างโดยไม่บอกตู้ = ไม่ยอมล้าง", async () => {
    const db = fakeDb(), C = createCabChecks(db);
    await C.toggle("SF001", "GZE-A", "ภูม", true);
    assert.ok((await C.clear("")).error);
    assert.equal(db.rows.length, 1, "ต้องไม่ถูกล้าง");
  });

  await ta("ล้างตู้หนึ่ง ไม่กระทบอีกตู้", async () => {
    const db = fakeDb(), C = createCabChecks(db);
    await C.toggle("SF001", "GZE-A", "ภูม", true);
    await C.toggle("SF002", "GZE-B", "ภูม", true);
    await C.clear("GZE-A");
    assert.equal(db.rows.length, 1);
    assert.equal(db.rows[0].tracking, "SF002");
  });

  console.log(bad ? `\n❌ ${n} ผ่าน · ${bad} ตก` : `\n✅ ${n} ผ่าน · 0 ตก`);
  if (bad) process.exitCode = 1;
})();
