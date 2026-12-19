// 📅 ยามปฏิทินแพลนงาน — รหัสลูกค้าต้องถูก · สีต้องตรงกับของจริง · เรียงตามเวลานัด
const assert = require("node:assert/strict");

let pass = 0, fail = 0;
function it(name, fn) {
  try { fn(); pass += 1; console.log("  ✓ " + name); }
  catch (e) { fail += 1; console.error("  ✗ " + name + "\n    " + (e && e.message)); }
}
async function ok(name, fn) {
  try { await fn(); pass += 1; console.log("  ✓ " + name); }
  catch (e) { fail += 1; console.error("  ✗ " + name + "\n    " + (e && e.message)); }
}

const P = require("./plan-calendar");

console.log("\n📅 ปฏิทินแพลนงาน (plan-calendar)");

/* ── ① อ่านรหัสลูกค้าจากประโยคที่ CS พิมพ์มา ─────────────────── */

it("ตัดรหัสลูกค้าออกจากประโยคได้", () => {
  assert.equal(P.pickPr("PR847 ลูกค้าขอรับอาทิตย์หน้า 8 โมง"), "PR847");
  assert.equal(P.pickPr("ลูกค้า pr1139 จะมารับเอง"), "PR1139");
  assert.equal(P.pickPr("PR 622 ส่งเช้า"), "PR622");       /* มีช่องว่างคั่น */
  assert.equal(P.pickPr("ไม่มีรหัสในนี้"), null);
});

it("นัดที่ไม่มีรหัสลูกค้า = ไม่รับ", () => {
  const r = P.cleanPlan({ day: "2026-12-22", note: "ลูกค้าขอรับเช้า" });
  assert.equal(r.ok, false);
  assert.match(r.error, /รหัสลูกค้า/);
});

it("ไม่บอกวัน = ไม่รับ", () => {
  assert.equal(P.cleanPlan({ pr: "PR847" }).ok, false);
  assert.equal(P.cleanPlan({ pr: "PR847", day: "22/12/2026" }).ok, false);
});

it("🪤 เวลาไม่บังคับ — ลูกค้าบางรายบอกแค่วัน", () => {
  const r = P.cleanPlan({ day: "2026-12-22", pr: "PR847" });
  assert.equal(r.ok, true);
  assert.equal(r.row.at_time, null);
});

it("เวลาผิดแบบ = ไม่รับ (กันกรอก 8 โมง แล้วเรียงเพี้ยน)", () => {
  assert.equal(P.cleanPlan({ day: "2026-12-22", pr: "PR847", at_time: "8 โมง" }).ok, false);
  assert.equal(P.cleanPlan({ day: "2026-12-22", pr: "PR847", at_time: "25:00" }).ok, false);
  assert.equal(P.cleanPlan({ day: "2026-12-22", pr: "PR847", at_time: "08:00" }).ok, true);
});

it("รหัสลูกค้าเก็บเป็นตัวใหญ่เสมอ (เทียบกับระบบ Pacred ได้)", () => {
  assert.equal(P.cleanPlan({ day: "2026-12-22", pr: "pr847" }).row.pr, "PR847");
});

/* ── ② สีบนปฏิทิน ─────────────────────────────────────────── */

it("ส่งครบแล้ว = เขียว", () => {
  assert.equal(P.planState({ day: "2026-12-22" }, { allDone: true }, "2026-12-19"), "done");
});

it("เลยวันนัดแล้วยังไม่ครบ = แดง", () => {
  assert.equal(P.planState({ day: "2026-12-17" }, { allDone: false }, "2026-12-19"), "late");
});

it("ยังไม่ถึงวัน = เหลือง", () => {
  assert.equal(P.planState({ day: "2026-12-22" }, { allDone: false }, "2026-12-19"), "wait");
  assert.equal(P.planState({ day: "2026-12-19" }, null, "2026-12-19"), "wait");  /* วันนี้ยังไม่ถือว่าเลย */
});

it("🔴 ไม่มีของในระบบ ≠ ส่งครบแล้ว", () => {
  /* ระบบ Pacred ตอบว่าไม่เจอของเลย ⇒ ห้ามขึ้นเขียว ไม่งั้นงานที่ยังไม่เข้าระบบดูเหมือนจบ */
  assert.equal(P.planState({ day: "2026-12-22" }, { pieces: 0, delivered: 0, allDone: false }, "2026-12-19"), "wait");
});

it("ปิดด้วยมือ = เขียว แม้ระบบยังไม่มีของ (ลูกค้ามารับเอง)", () => {
  assert.equal(P.planState({ day: "2026-12-17", closed_at: "2026-12-17T10:00:00Z" }, null, "2026-12-19"), "done");
});

it("ถามสถานะไม่ได้ = ยังเห็นนัด ไม่ล้ม", () => {
  assert.equal(P.planState({ day: "2026-12-22" }, undefined, "2026-12-19"), "wait");
});

/* ── ③ ลำดับในวันเดียวกัน ─────────────────────────────────── */

it("เรียงตามเวลานัด · ไม่มีเวลาไปท้าย", () => {
  const out = P.sortPlans([
    { id: 3, at_time: null }, { id: 1, at_time: "13:00" }, { id: 2, at_time: "08:00" },
  ]).map((r) => r.id);
  assert.deepEqual(out, [2, 1, 3]);
});

/* ── ④ วันถัดไป ──────────────────────────────────────────── */

it("บวกวันไม่เพี้ยนตอนข้ามเดือน/ปี", () => {
  assert.equal(P.shiftDay("2026-12-31", 1), "2027-01-01");
  assert.equal(P.shiftDay("2026-01-01", -1), "2025-12-31");
  assert.equal(P.shiftDay("ไม่ใช่วัน", 1), null);
});

/* ── ⑤ ตัวจัดการ (ฐานจำลอง) ──────────────────────────────── */

function fakeDb(rows) {
  const state = rows.slice();
  return {
    rows: state,
    from() {
      let mode = "", id = null, flt = [];
      const q = {
        /* 🪤 insert().select().maybeSingle() — select ต่อท้าย insert ไม่ใช่การอ่าน */
        select() { if (mode !== "insert") mode = "select"; return q; },
        insert(r) { mode = "insert"; q._new = r; return q; },
        update(r) { mode = "update"; q._patch = r; return q; },
        delete() { mode = "delete"; return q; },
        eq(c, v) { if (c === "id") id = Number(v); else flt.push([c, v]); return q; },
        gte(c, v) { flt.push([c + ">=", v]); return q; },
        lte(c, v) { flt.push([c + "<=", v]); return q; },
        is() { return q; },
        order() { return q; },
        limit() { return q; },
        async maybeSingle() {
          if (mode === "insert") { const row = { id: state.length + 1, ...q._new }; state.push(row); return { data: row, error: null }; }
          return { data: state.find((r) => r.id === id) || null, error: null };
        },
        then(done) {
          if (mode === "delete") { const k = state.findIndex((r) => r.id === id); if (k >= 0) state.splice(k, 1); }
          if (mode === "update") { const r = state.find((x) => x.id === id); if (r) Object.assign(r, q._patch); }
          if (mode === "select") {
            let out = state.slice();
            for (const [c, v] of flt) {
              if (c.endsWith(">=")) out = out.filter((r) => String(r[c.slice(0, -2)]) >= v);
              else if (c.endsWith("<=")) out = out.filter((r) => String(r[c.slice(0, -2)]) <= v);
            }
            done({ data: out, error: null });
            return;
          }
          done({ data: null, error: null });
        },
      };
      return q;
    },
  };
}

(async () => {
  await ok("เพิ่มนัดแล้วอ่านกลับมาได้ พร้อมสีที่ถูก", async () => {
    const db = fakeDb([]);
    const asked = [];
    const plans = P.createPlans(db, async (q, extra) => {
      asked.push(extra.prs);
      return { status: { PR847: { pieces: 2, delivered: 2, allDone: true }, PR1139: { pieces: 1, delivered: 0, allDone: false } } };
    });
    await plans.add({ day: "2026-12-22", at_time: "08:00", pr: "PR847", customer: "บจก. ไทยเมทัล" }, "ภูมิ");
    await plans.add({ day: "2026-12-22", at_time: "13:30", pr: "PR1139" }, "ภูมิ");

    const out = await plans.range("2026-12-01", "2026-12-31");
    assert.equal(out.length, 2);
    assert.equal(out.find((r) => r.pr === "PR847").state, "done");
    assert.notEqual(out.find((r) => r.pr === "PR1139").state, "done");
    /* 🪤 ต้องถามระบบ Pacred ครั้งเดียวทั้งเดือน ไม่ใช่ทีละนัด */
    assert.equal(asked.length, 1, "ถามสถานะเกิน 1 ครั้ง");
    assert.equal(asked[0], "PR847,PR1139");
  });

  await ok("🔴 ระบบ Pacred ล่ม = ยังเห็นนัดอยู่ ไม่ล้มทั้งหน้า", async () => {
    const db = fakeDb([]);
    const plans = P.createPlans(db, async () => { throw new Error("เน็ตหลุด"); });
    await plans.add({ day: "2026-12-22", pr: "PR847" }, "ภูมิ");
    const out = await plans.range("2026-12-01", "2026-12-31");
    assert.equal(out.length, 1);
    assert.equal(out[0].live, null);
  });

  await ok("แก้แล้วไม่ทับชื่อคนที่สร้างไว้", async () => {
    const db = fakeDb([{ id: 1, day: "2026-12-22", pr: "PR847", created_by: "ภูมิ" }]);
    const plans = P.createPlans(db, null);
    await plans.edit(1, { day: "2026-12-23", pr: "PR847", at_time: "09:00" }, "คนอื่น");
    assert.equal(db.rows[0].day, "2026-12-23");
    assert.equal(db.rows[0].created_by, "ภูมิ", "ชื่อคนสร้างถูกทับ");
  });

  await ok("ลบนัดได้ · เลขที่ใช้ไม่ได้ = บอกตรงๆ", async () => {
    const db = fakeDb([{ id: 1, day: "2026-12-22", pr: "PR847" }]);
    const plans = P.createPlans(db, null);
    await plans.remove(1);
    assert.equal(db.rows.length, 0);
    await assert.rejects(() => plans.remove(""), /ไม่รู้ว่าจะลบนัดไหน/);
    await assert.rejects(() => plans.remove(0), /ไม่รู้ว่าจะลบนัดไหน/);
  });

  await ok("นัดพรุ่งนี้ที่ส่งครบแล้ว ไม่ต้องเตือน", async () => {
    const day = P.shiftDay(P.todayTh(), 1);
    const db = fakeDb([
      { id: 1, day, pr: "PR847", closed_at: null },
      { id: 2, day, pr: "PR1139", closed_at: null },
    ]);
    const plans = P.createPlans(db, async () => ({ status: { PR847: { allDone: true } } }));
    const due = await plans.dueTomorrow();
    assert.deepEqual(due.map((r) => r.pr), ["PR1139"]);
  });

  console.log("\n" + (fail ? "❌ " : "✅ ") + pass + " ผ่าน · " + fail + " ตก\n");
  process.exitCode = fail ? 1 : 0;
})();
