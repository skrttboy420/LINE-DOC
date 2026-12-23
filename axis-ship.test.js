/**
 * 🧪 ยอดส่งของวัน (ภูม 2026-12-23)
 *
 * 🔴 ทำไมต้องล็อก: ตัวเลขนี้ภูมเอาไปบอกต่อ/ตัดสินใจ — ผิดแล้วไม่มีใครรู้
 *    และภูมเคยบ่นว่า AI "พูดยาวตามข้อมูล" ⇒ ต้องคุมว่าผลที่ส่งให้ AI สั้นจริง
 */
const assert = require("node:assert");
const { buildShipToday, partOf, isEmpty } = require("./axis-ship");

let pass = 0, fail = 0;
function ok(name, fn) {
  try { fn(); pass++; console.log("  ✓ " + name); }
  catch (e) { fail++; console.error("  ✗ " + name); console.error("    " + (e.message || e)); }
}

const full = {
  day: "2026-12-23",
  runs: [{ id: 1 }, { id: 2 }],
  assigned: ["A", "B", "C"],
  shipToday: {
    all:  { customers: 12, stops: 9, trackings: 31, boxes: 86, cbm: 4.25, weight: 980.5 },
    done: { customers: 7,  stops: 5, trackings: 18, boxes: 49, cbm: 2.1,  weight: 520 },
    runs: 3, drivers: 3,
  },
};

ok("ตอบครบที่ถาม — เจ้า · จุด · กล่อง · คิว", () => {
  const r = buildShipToday(full, "วันนี้");
  assert.equal(r.จัดไปทั้งหมด.ลูกค้า, 12);
  assert.equal(r.จัดไปทั้งหมด.จุดส่ง, 9);
  assert.equal(r.จัดไปทั้งหมด.กล่อง, 86);
  assert.equal(r.จัดไปทั้งหมด.คิว, 4.25);
  assert.equal(r.รอบมอบงาน, 3);
  assert.equal(r.คนขับ, 3);
});

ok("🔴 บอกทั้ง 'จัดไป' และ 'ส่งถึงแล้ว' — ถามตอนบ่ายต้องไม่เข้าใจผิดว่าส่งครบ", () => {
  const r = buildShipToday(full, "วันนี้");
  assert.equal(r.ส่งถึงแล้ว.จุดส่ง, 5);
  assert.equal(r.ยังไม่ถึง.จุดส่ง, 4);
  assert.equal(r.ยังไม่ถึง.กล่อง, 37);
  assert.equal(r.ส่งครบแล้ว, false);
});

ok("ส่งครบทุกจุดแล้ว = บอกว่าครบ · ไม่ต้องมีช่อง 'ยังไม่ถึง'", () => {
  const done = JSON.parse(JSON.stringify(full));
  done.shipToday.done = { ...done.shipToday.all };
  const r = buildShipToday(done, "วันนี้");
  assert.equal(r.ส่งครบแล้ว, true);
  assert.equal(r.ยังไม่ถึง, null);
  assert.match(r.พูดว่า, /ครบ/);
});

ok("🗣 ประโยคที่ให้ AI พูด — สั้น มีเลขครบ ไม่ต้องให้คิดสำนวนเอง", () => {
  const r = buildShipToday(full, "วันนี้");
  assert.ok(r.พูดว่า.length < 160, "ยาวเกินไป: " + r.พูดว่า.length);
  for (const n of ["12", "9", "86", "4.25"]) {
    assert.ok(r.พูดว่า.includes(n), "ขาดเลข " + n);
  }
  assert.ok(r.พูดว่า.startsWith("วันนี้"), "ต้องขึ้นต้นด้วยคำที่คนพูด");
});

ok("ถามเมื่อวาน = ตอบด้วยคำว่าเมื่อวาน", () => {
  const r = buildShipToday(full, "เมื่อวาน");
  assert.equal(r.ช่วง, "เมื่อวาน");
  assert.ok(r.พูดว่า.startsWith("เมื่อวาน"));
});

ok("ไม่มีงานเลย = บอกตรงๆ ไม่ใช่ยอด 0 เฉยๆ", () => {
  const r = buildShipToday({ day: "2026-12-25", shipToday: {
    all: { customers: 0, stops: 0, trackings: 0, boxes: 0, cbm: 0, weight: 0 },
    done: { customers: 0, stops: 0, trackings: 0, boxes: 0, cbm: 0, weight: 0 },
    runs: 0, drivers: 0,
  } }, "วันนี้");
  assert.equal(r.ยังไม่มีงานส่ง, true);
  assert.match(r.note, /ยังไม่มีรอบ/);
});

ok("🔴 เว็บยังไม่ได้ deploy ตัวสรุป = บอกตรงๆ ห้ามเดาเลข", () => {
  const r = buildShipToday({ day: "2026-12-23", runs: [{ id: 1 }] }, "วันนี้");
  assert.ok(r.error, "ต้องมี error");
  assert.match(r.error, /deploy|สรุป/);
  assert.equal(r.จัดไปทั้งหมด, undefined);
});

ok("ท่อแจ้ง error มา = ส่งต่อ ไม่กลืน", () => {
  const r = buildShipToday({ error: "อ่านฐานไม่ได้" }, "วันนี้");
  assert.equal(r.error, "อ่านฐานไม่ได้");
});

ok("ผลที่ส่งให้ AI สั้นจริง — ไม่มีรายการแทรค/หมุดติดไปด้วย", () => {
  const r = buildShipToday(full, "วันนี้");
  const txt = JSON.stringify(r);
  assert.ok(txt.length < 700, "ยาวไป " + txt.length + " ตัวอักษร");
  assert.ok(!txt.includes("assigned"), "ห้ามมีลิสต์แทรคติดไป");
  assert.ok(!("runs" in r) || typeof r.รอบมอบงาน === "number", "รอบต้องเป็นตัวเลข ไม่ใช่ลิสต์");
});

ok("ค่าเพี้ยน/ว่าง ไม่ทำให้พัง", () => {
  assert.deepEqual(partOf(null), { ลูกค้า: 0, จุดส่ง: 0, แทรค: 0, กล่อง: 0, คิว: 0, กิโล: 0 });
  assert.equal(isEmpty(null), true);
  assert.ok(buildShipToday(null, "วันนี้").error);
  assert.ok(buildShipToday("พัง", "วันนี้").error);
});

console.log((fail ? "❌" : "✅") + " axis-ship: " + pass + " ผ่าน · " + fail + " ตก");
process.exit(fail ? 1 : 0);
