// ============================================================
// 🧪 trip-plan.js — จัดรถอัตโนมัติ (ภูม 2026-11-23)
//
// รัน:  node trip-plan.test.js
//
// 🔑 เทสกติกาที่ "เงินกับงานจริง" พึ่งอยู่:
//    ① **ไม่มีงานหาย** — ทุกจุดที่ใส่เข้าไป ต้องโผล่ใน trips หรือ noPin อย่างละ 1 ครั้งเท่านั้น
//    ② แบ่งตามทิศจริง (กองคนละฝั่งโกดัง ต้องไม่ปนเที่ยวเดียวกัน)
//    ③ เต็มพิกัดแล้วขึ้นเที่ยวใหม่ (จำนวนจุด · กก. · คิว)
//    ④ จุดเดียวใหญ่เกินพิกัด = ขึ้นเที่ยวแล้ว **ติดธง** ไม่ใช่หายหรือวนไม่จบ
//    ⑤ จุดไม่มีหมุด ไม่เข้าการจัดกลุ่ม (จัดโซนให้ไม่ได้)
//    ⑥ สูตรแนะนำรถมีที่เดียว — ห้ามมีสำเนาใน delivery.js / delivery.html
// ============================================================

const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const EOL = String.fromCharCode(10);
const P = require("./trip-plan");

let pass = 0, fail = 0;
function ok(name, fn) {
  try { fn(); pass++; console.log("  ✓ " + name); }
  catch (e) { fail++; console.error("  ✗ " + name); console.error("    " + (e.message || e)); }
}

/* โกดัง PACRED จริง (ค่าตั้งต้นของหน้าวางแผน) */
const WH = { lat: 13.7109246, lng: 100.3241082 };

/** จุดส่ง 1 จุด — dLat/dLng = ห่างจากโกดังกี่องศา */
function stop(pr, dLat, dLng, extra) {
  return Object.assign(
    { pr: pr, lat: dLat === null ? 0 : WH.lat + dLat, lng: dLng === null ? 0 : WH.lng + dLng,
      geo: "tambon", items: [{ tracking: "TK" + pr, boxes: 1, weightKg: 10, cbm: 0.1 }] },
    extra || {},
  );
}

console.log("\n🚚 trip-plan — จัดรถอัตโนมัติ");

// ── ① ไม่มีงานหาย (ข้อที่ห้ามพลาดที่สุด) ───────────────────────────
ok("🔑 ทุกจุดที่ใส่เข้าไป โผล่ครบ 1 ครั้ง — ไม่หาย ไม่ซ้ำ", () => {
  const stops = [];
  for (let i = 0; i < 37; i++) {
    /* กระจายรอบโกดังทุกทิศ + บางจุดไม่มีหมุด */
    const a = (i / 37) * 2 * Math.PI;
    stops.push(i % 7 === 0
      ? stop("PR" + i, null, null)
      : stop("PR" + i, Math.cos(a) * 0.08, Math.sin(a) * 0.08));
  }
  const r = P.planTrips(stops, { origin: WH, maxStops: 5 });
  const seen = r.trips.reduce((a, t) => a.concat(t.stops.map((s) => s.pr)), []).concat(r.noPin.map((s) => s.pr));
  assert.equal(seen.length, 37, "จำนวนจุดที่ออกมาต้องเท่าที่ใส่เข้าไป");
  assert.equal(new Set(seen).size, 37, "ห้ามมีจุดไหนโผล่ 2 เที่ยว");
  stops.forEach((s) => assert.ok(seen.includes(s.pr), s.pr + " หายไป"));
});

ok("จุดที่ไม่มีแทรคเลย = ไม่ใช่จุดส่ง (ข้าม)", () => {
  const r = P.planTrips([stop("A", 0.01, 0.01), { pr: "ว่าง", lat: WH.lat, lng: WH.lng, items: [] }], { origin: WH });
  const seen = r.trips.reduce((a, t) => a.concat(t.stops.map((s) => s.pr)), []);
  assert.deepEqual(seen, ["A"]);
});

// ── ② แบ่งตามทิศจริง ────────────────────────────────────────────
ok("กองตะวันออก กับ กองตะวันตก ไม่ปนเที่ยวเดียวกัน", () => {
  const east = [stop("E1", 0.01, 0.1), stop("E2", 0.02, 0.11), stop("E3", -0.01, 0.1)];
  const west = [stop("W1", 0.01, -0.1), stop("W2", 0.02, -0.11), stop("W3", -0.01, -0.1)];
  /* สลับเข้าไปให้ลำดับที่กดเพิ่มไม่ช่วยอะไรเลย */
  const r = P.planTrips([east[0], west[0], east[1], west[1], east[2], west[2]], { origin: WH, maxStops: 3 });
  assert.equal(r.trips.length, 2, "ต้องได้ 2 เที่ยว");
  r.trips.forEach((t) => {
    const letters = new Set(t.stops.map((s) => s.pr[0]));
    assert.equal(letters.size, 1, "เที่ยวนี้ปนทิศ: " + t.stops.map((s) => s.pr).join(","));
  });
});

ok("🪤 กองที่คร่อมทิศเหนือ ต้องไม่ถูกผ่าเป็น 2 เที่ยว (เริ่มกวาดที่ช่องว่างกว้างสุด)", () => {
  /* มุม ~0 กับ ~2π = ทิศเดียวกัน · เริ่มกวาดที่เหนือเป๊ะแล้วกองนี้จะขาดกลาง */
  const north = [stop("N1", 0.1, 0.004), stop("N2", 0.1, -0.004), stop("N3", 0.11, 0.001)];
  const south = [stop("S1", -0.1, 0.004), stop("S2", -0.1, -0.004), stop("S3", -0.11, 0.001)];
  const r = P.planTrips(north.concat(south), { origin: WH, maxStops: 3 });
  assert.equal(r.trips.length, 2);
  r.trips.forEach((t) => assert.equal(new Set(t.stops.map((s) => s.pr[0])).size, 1,
    "เที่ยวนี้ปนเหนือ-ใต้: " + t.stops.map((s) => s.pr).join(",")));
});

// ── ③ เต็มพิกัดแล้วขึ้นเที่ยวใหม่ ──────────────────────────────────
ok("เต็มจำนวนจุด → เที่ยวใหม่", () => {
  const stops = [];
  for (let i = 0; i < 10; i++) stops.push(stop("P" + i, 0.01 * i, 0.05));
  const r = P.planTrips(stops, { origin: WH, maxStops: 4 });
  assert.deepEqual(r.trips.map((t) => t.stopCount), [4, 4, 2]);
});

ok("เต็มน้ำหนัก → เที่ยวใหม่ (ไม่ต้องรอให้ครบจำนวนจุด)", () => {
  const stops = [];
  for (let i = 0; i < 6; i++) {
    const s = stop("P" + i, 0.01 * i, 0.05);
    s.items = [{ tracking: "T" + i, boxes: 2, weightKg: 400, cbm: 0.5 }];
    stops.push(s);
  }
  const r = P.planTrips(stops, { origin: WH, maxStops: 99, maxKg: 1000, maxCbm: 999 });
  assert.deepEqual(r.trips.map((t) => t.stopCount), [2, 2, 2], "400×2 = 800 ใส่ที่ 3 ไม่ได้ (1,200)");
  r.trips.forEach((t) => assert.ok(t.kg <= 1000, "เที่ยวเกินพิกัดน้ำหนัก"));
});

ok("เต็มปริมาตร → เที่ยวใหม่", () => {
  const stops = [];
  for (let i = 0; i < 5; i++) {
    const s = stop("P" + i, 0.01 * i, 0.05);
    s.items = [{ tracking: "T" + i, boxes: 1, weightKg: 1, cbm: 4 }];
    stops.push(s);
  }
  const r = P.planTrips(stops, { origin: WH, maxStops: 99, maxKg: 99999, maxCbm: 10 });
  assert.deepEqual(r.trips.map((t) => t.stopCount), [2, 2, 1]);
});

ok("ไม่ส่งพิกัดมา = ใช้ค่าตั้งต้น (12 จุด · รถใหญ่สุด)", () => {
  const r = P.planTrips([stop("A", 0.01, 0.01)], { origin: WH });
  assert.equal(r.caps.maxStops, 12);
  assert.equal(r.caps.maxKg, 5000);
  assert.equal(r.caps.maxCbm, 30);
});

ok("พิกัด 0 / ติดลบ / ขยะ = ใช้ค่าตั้งต้น ไม่ใช่แบ่งทีละจุด", () => {
  [0, -5, "", null, "abc", NaN].forEach((bad) => {
    const r = P.planTrips([stop("A", 0.01, 0.01)], { origin: WH, maxStops: bad, maxKg: bad, maxCbm: bad });
    assert.equal(r.caps.maxStops, 12, "maxStops=" + bad);
    assert.equal(r.caps.maxKg, 5000);
  });
});

// ── ④ จุดเดียวใหญ่เกินพิกัด ────────────────────────────────────────
ok("🪤 จุดเดียวหนักเกินพิกัด = ขึ้นเที่ยวแล้วติดธง (ไม่หาย ไม่วนไม่จบ)", () => {
  const big = stop("ใหญ่", 0.01, 0.05);
  big.items = [{ tracking: "BIG", boxes: 50, weightKg: 9000, cbm: 80 }];
  const r = P.planTrips([big, stop("เล็ก", 0.02, 0.05)], { origin: WH, maxKg: 1000, maxCbm: 6 });
  const seen = r.trips.reduce((a, t) => a.concat(t.stops.map((s) => s.pr)), []);
  assert.deepEqual(seen.sort(), ["เล็ก", "ใหญ่"], "ของใหญ่ต้องยังอยู่");
  const t = r.trips.filter((x) => x.stops.some((s) => s.pr === "ใหญ่"))[0];
  assert.equal(t.stopCount, 1, "ของใหญ่ต้องได้เที่ยวของตัวเอง");
  assert.equal(t.over.kg, true, "ต้องติดธงว่าเกินพิกัดน้ำหนัก");
  assert.equal(t.over.cbm, true);
  assert.equal(t.vehicle, "มากกว่ารถที่กำหนด");
});

// ── ⑤ จุดไม่มีหมุด ────────────────────────────────────────────────
ok("จุดไม่มีหมุด (รวม 0,0) ไปกองรอจัดมือ ไม่เข้าเที่ยว", () => {
  const r = P.planTrips([stop("มี", 0.01, 0.05), stop("ไม่มี", null, null), { pr: "ว่าง2", items: [{ tracking: "X", boxes: 1 }] }], { origin: WH });
  assert.deepEqual(r.trips[0].stops.map((s) => s.pr), ["มี"]);
  assert.deepEqual(r.noPin.map((s) => s.pr).sort(), ["ว่าง2", "ไม่มี"]);
});

ok("ยังไม่ตั้งจุดโกดัง = จัดให้ไม่ได้ ทุกจุดกองรอจัดมือ (ไม่เดา)", () => {
  const stops = [stop("A", 0.01, 0.05), stop("B", 0.02, 0.05)];
  [null, undefined, { lat: 0, lng: 0 }].forEach((bad) => {
    const r = P.planTrips(stops, { origin: bad });
    assert.equal(r.trips.length, 0);
    assert.equal(r.noPin.length, 2);
  });
});

// ── ⑥ สูตรแนะนำรถ: ที่เดียวของระบบ ────────────────────────────────
ok("สูตรแนะนำรถตรงกับ pacred ทุกขอบ", () => {
  assert.equal(P.recommendVehicle(0, 0), "รถกระบะ");
  assert.equal(P.recommendVehicle(1800, 6), "รถกระบะ");
  assert.equal(P.recommendVehicle(1801, 6), "6 ล้อเล็ก");
  assert.equal(P.recommendVehicle(1800, 6.1), "6 ล้อเล็ก");
  assert.equal(P.recommendVehicle(3500, 12), "6 ล้อเล็ก");
  assert.equal(P.recommendVehicle(3501, 12), "6 ล้อใหญ่");
  assert.equal(P.recommendVehicle(5000, 30), "6 ล้อใหญ่");
  assert.equal(P.recommendVehicle(5001, 30), "มากกว่ารถที่กำหนด");
  assert.equal(P.recommendVehicle(100, 31), "มากกว่ารถที่กำหนด");
});

ok("🧪 ยาม: ห้ามมีสำเนาสูตรแนะนำรถใน delivery.js / delivery.html", () => {
  ["delivery.js", "delivery.html"].forEach((f) => {
    const src = fs.readFileSync(path.join(__dirname, f), "utf8");
    assert.ok(!/1800[\s\S]{0,80}6 ล้อเล็ก/.test(src),
      f + ": เขียนบันไดพิกัดรถซ้ำ — ต้องเรียก trip-plan.recommendVehicle ตัวเดียว");
  });
});

// ── เลขที่จอโชว์ ──────────────────────────────────────────────────
ok("บวกกล่อง/กก./คิว/แทรค ถูกทุกช่อง", () => {
  const a = stop("A", 0.01, 0.05);
  a.items = [{ tracking: "T1", boxes: 3, weightKg: 12.5, cbm: 0.25 }, { tracking: "T2", boxes: 2, weightKg: 7.5, cbm: 0.125 }];
  const b = stop("B", 0.02, 0.05);
  b.items = [{ tracking: "T3", boxes: 1, weightKg: 5, cbm: 0.5 }];
  const t = P.planTrips([a, b], { origin: WH }).trips[0];
  assert.equal(t.stopCount, 2);
  assert.equal(t.trackings, 3);
  assert.equal(t.boxes, 6);
  assert.equal(t.kg, 25);
  assert.equal(t.cbm, 0.875);
  assert.ok(t.km > 0, "ต้องคิดระยะทางได้");
  assert.equal(t.vehicle, "รถกระบะ");
});

ok("กล่องที่ไม่ได้กรอกจำนวน = นับ 1 (ไม่ใช่ 0)", () => {
  const a = stop("A", 0.01, 0.05);
  a.items = [{ tracking: "T1" }, { tracking: "T2", boxes: 0 }];
  assert.equal(P.planTrips([a], { origin: WH }).trips[0].boxes, 2);
});

ok("นับจุดที่ยังไม่มีหมุดในเที่ยว = 0 (เพราะไม่เคยถูกจัดเข้าเที่ยว)", () => {
  const r = P.planTrips([stop("A", 0.01, 0.05), stop("B", null, null)], { origin: WH });
  assert.equal(r.trips[0].noPin, 0);
});

// ── เรียงลำดับในเที่ยว ────────────────────────────────────────────
ok("ในเที่ยวเรียงใกล้สุดก่อน", () => {
  const far = stop("ไกล", 0.09, 0.0);
  const near = stop("ใกล้", 0.01, 0.0);
  const mid = stop("กลาง", 0.04, 0.0);
  assert.deepEqual(P.orderByNearest([far, mid, near], WH).map((s) => s.pr), ["ใกล้", "กลาง", "ไกล"]);
});

ok("จุดไม่มีหมุดต่อท้าย ตามลำดับที่กดเพิ่ม (วัดระยะไม่ได้ ≠ ระยะ 0)", () => {
  const out = P.orderByNearest([stop("x1", null, null), stop("ไกล", 0.09, 0), stop("x2", null, null), stop("ใกล้", 0.01, 0)], WH);
  assert.deepEqual(out.map((s) => s.pr), ["ใกล้", "ไกล", "x1", "x2"]);
});

ok("ระยะทางนับรอบวง (กลับโกดังด้วย) — ไกลกว่าไปทางเดียวเสมอ", () => {
  const one = [stop("A", 0.09, 0)];
  const km = P.routeKm(one, WH);
  assert.ok(Math.abs(km - 2 * P.haversineKm(WH, one[0])) < 1e-6, "ไป-กลับ = 2 เท่า");
});

// ── ทิศ / ชื่อโซน ─────────────────────────────────────────────────
ok("มุมจากโกดัง: เหนือ=0 · ตะวันออก=90° · ใต้=180° · ตะวันตก=270°", () => {
  const deg = (p) => Math.round((P.bearingFrom(WH, p) * 180) / Math.PI);
  assert.equal(deg({ lat: WH.lat + 0.1, lng: WH.lng }), 0);
  assert.equal(deg({ lat: WH.lat, lng: WH.lng + 0.1 }), 90);
  assert.equal(deg({ lat: WH.lat - 0.1, lng: WH.lng }), 180);
  assert.equal(deg({ lat: WH.lat, lng: WH.lng - 0.1 }), 270);
});

ok("ทิศเป็นคำไทย", () => {
  assert.equal(P.compassOf(0), "เหนือ");
  assert.equal(P.compassOf(Math.PI / 2), "ตะวันออก");
  assert.equal(P.compassOf(Math.PI), "ใต้");
  assert.equal(P.compassOf((3 * Math.PI) / 2), "ตะวันตก");
  assert.equal(P.compassOf(2 * Math.PI), "เหนือ", "ครบวงต้องกลับมาเหนือ ไม่ใช่พัง");
});

ok("ชื่อโซน: จังหวัดเดียว อำเภอเดียว = บอกทั้งคู่", () => {
  const s = [stop("A", 0.01, 0.01, { province: "นนทบุรี", district: "บางกรวย" }),
             stop("B", 0.02, 0.01, { province: "นนทบุรี", district: "บางกรวย" })];
  assert.equal(P.zoneOf(s, WH), "นนทบุรี · บางกรวย");
});

ok("🪤 จังหวัดเดียว หลายอำเภอ = บอกจำนวน ไม่ใช่หยิบอำเภอเดียวมาหลอก", () => {
  const s = [stop("A", 0.01, 0.01, { province: "นนทบุรี", district: "บางกรวย" }),
             stop("B", 0.02, 0.01, { province: "นนทบุรี", district: "บางใหญ่" }),
             stop("C", 0.03, 0.01, { province: "นนทบุรี", district: "ไทรน้อย" })];
  assert.equal(P.zoneOf(s, WH), "นนทบุรี (3 อำเภอ)");
});

ok("ชื่อโซน: 2 จังหวัด = เขียนทั้ง 2 · 3 จังหวัดขึ้นไป = บอกจำนวน", () => {
  const two = [stop("A", 0.01, 0.01, { province: "นนทบุรี" }), stop("B", 0.02, 0.01, { province: "ปทุมธานี" })];
  assert.equal(P.zoneOf(two, WH), "นนทบุรี · ปทุมธานี");
  const three = two.concat([stop("C", 0.03, 0.01, { province: "สมุทรปราการ" })]);
  assert.equal(P.zoneOf(three, WH), "นนทบุรี +2 จังหวัด");
});

ok("ไม่มีชื่อพื้นที่เลย (งานเก่า) = บอกทิศ + ระยะ ไม่ใช่ช่องว่าง", () => {
  const z = P.zoneOf([stop("A", 0.09, 0)], WH);
  assert.match(z, /^ทางเหนือ ~\d+ กม\.$/, "ได้: " + z);
});

// ── จับรถให้เที่ยว ─────────────────────────────────────────────────
const TRUCKS = [
  { id: "p1", name: "กระบะ 1", vehicle_type: "รถกระบะ" },
  { id: "s1", name: "หกล้อเล็ก 1", vehicle_type: "6 ล้อเล็ก" },
  { id: "b1", name: "หกล้อใหญ่ 1", vehicle_type: "6 ล้อใหญ่" },
];
const tripOf = (kg, cbm) => ({ kg: kg, cbm: cbm });

ok("ได้คันเล็กสุดที่รับไหว (ไม่เอาคันใหญ่มาวิ่งของเบา)", () => {
  const r = P.assignTrucks([tripOf(500, 2)], TRUCKS);
  assert.equal(r[0].truck.id, "p1");
});

ok("🔑 เที่ยวหนักได้คันใหญ่ก่อน (ไม่ใช่เที่ยวแรกคว้าไป)", () => {
  /* เที่ยวแรกเบา เที่ยวสองหนัก — ถ้าไล่ตามลำดับ เที่ยวแรกจะคว้ากระบะ แล้วเที่ยวสองได้หกล้อ ก็ยังถูก
     เคสที่พังจริงคือมีรถคันเดียว: เที่ยวเบาคว้าไป เที่ยวหนักเหลือ null ทั้งที่คันนั้นรับไหวทั้งคู่ */
  const one = [{ id: "b1", name: "หกล้อใหญ่ 1", vehicle_type: "6 ล้อใหญ่" }];
  const r = P.assignTrucks([tripOf(100, 0.5), tripOf(4800, 25)], one);
  assert.equal(r[1].truck.id, "b1", "ของหนักต้องได้รถ");
  assert.equal(r[0].truck, null, "ของเบารอรอบหน้า");
  assert.equal(r[0].truckNote, "ไม่มีรถว่างที่รับไหว");
});

ok("🪤 รถคันเดียวห้ามถูกจับ 2 เที่ยว", () => {
  const r = P.assignTrucks([tripOf(100, 1), tripOf(120, 1), tripOf(130, 1)], [TRUCKS[0]]);
  const ids = r.map((x) => x.truck && x.truck.id).filter(Boolean);
  assert.equal(ids.length, 1);
  assert.equal(new Set(ids).size, 1);
});

ok("พิกัดที่กรอกเองชนะพิกัดมาตรฐานของประเภทรถ", () => {
  assert.deepEqual(P.truckCaps({ vehicle_type: "รถกระบะ" }), { kg: 1800, cbm: 6 });
  assert.deepEqual(P.truckCaps({ vehicle_type: "รถกระบะ", cap_kg: 900, cap_cbm: 3 }), { kg: 900, cbm: 3 });
  assert.deepEqual(P.truckCaps({ vehicle_type: "อื่นๆ" }), { kg: 0, cbm: 0 }, "ประเภทอื่นๆ ไม่มีพิกัดมาตรฐาน");
});

ok("รถที่ปิดใช้งาน ไม่ถูกจับ", () => {
  const r = P.assignTrucks([tripOf(100, 1)], [{ id: "x", name: "พัก", vehicle_type: "6 ล้อใหญ่", active: false }]);
  assert.equal(r[0].truck, null);
});

ok("ยังไม่ได้ลงทะเบียนรถ = บอกตรงๆ (ไม่ใช่เงียบ)", () => {
  const r = P.assignTrucks([tripOf(100, 1)], []);
  assert.equal(r[0].truck, null);
  assert.equal(r[0].truckNote, "ยังไม่ได้ลงทะเบียนรถ");
});

ok("จับรถแล้วเลขของเที่ยวไม่เปลี่ยน + ลำดับเที่ยวไม่สลับ", () => {
  const plan = P.planTrips([stop("A", 0.01, 0.05), stop("B", 0.02, -0.05)], { origin: WH, maxStops: 1 });
  const withT = P.assignTrucks(plan.trips, TRUCKS);
  assert.deepEqual(withT.map((x) => x.seq), plan.trips.map((x) => x.seq));
  assert.deepEqual(withT.map((x) => x.stops.map((s) => s.pr)), plan.trips.map((x) => x.stops.map((s) => s.pr)));
});

ok("🧪 ยาม: จอต้องผูก “เที่ยวที่กำลังทำ” กับใบที่เพิ่งเก็บ ด้วยเลขแทรค ไม่ใช่ลำดับ", () => {
  /* ไม่ผูก = กดเก็บแล้วกดบันทึกต่อ ได้ใบงาน 2 ใบของงานชุดเดียวกัน (รถ 2 คันไปจุดเดียวกัน)
     ผูกด้วยลำดับ = กดจัดรถใหม่ทีไรลำดับเปลี่ยน แล้วไปผูกผิดเที่ยว */
  const html = fs.readFileSync(path.join(__dirname, "delivery.html"), "utf8");
  assert.ok(/function sameAsRoute\(/.test(html), "หาตัวเทียบ sameAsRoute ไม่เจอ");
  assert.ok(/if\(sameAsRoute\(t\)\)\{ curTripId=id;/.test(html), "เก็บเที่ยวแล้วต้องผูก curTripId");
  assert.ok(!/lookedIdx/.test(html), "ยังเทียบด้วยลำดับอยู่ (lookedIdx) — ลำดับเปลี่ยนทุกครั้งที่จัดใหม่");
});

// ── ⑦ งานไหน "รถเราวิ่งเอง" (ภูม 2026-11-24) ───────────────────────────
//
// ภูม: *"รถขนส่งของเราที่วิ่งมันวิ่งเฉพาะเหมาๆ … อันนี้เหมือนแกดึงมาหมดเลย ถูกไหม"*
// ของเดิมกรองออกแค่ "รับเองหน้าโกดัง" ⇒ Flash / Lalamove / J&T / ไปรษณีย์ หลุดเข้ามา
// กินน้ำหนัก/คิวในรถ + ถูกจัดเป็นจุดส่ง ทั้งที่คนขับเราไม่ได้ไปส่ง (วัด prod 24/11 = 203 งาน)

ok("เหมาๆ (PRF · PCSF) = รถเราวิ่ง", () => {
  assert.equal(P.carrierKindOf("PRF"), "own");
  assert.equal(P.carrierKindOf("PCSF"), "own");
});

ok("Pacred Express (PRE · PCSE) = รถเราวิ่ง (ภูมเคาะ 24/11 ให้เอาด้วย)", () => {
  assert.equal(P.carrierKindOf("PRE"), "own");
  assert.equal(P.carrierKindOf("PCSE"), "own");
});

ok("เจ้าอื่นไปส่ง = ไม่เอามาจัดรถ", () => {
  /* รหัสจริงจากตัวตัดสินของ Pacred — 2 Flash · 58 Lalamove · 24 J&T · 11 ไปรษณีย์ · PCS รับเอง
     13 / 7 / 21 / plpn = เจ้าที่พบจริงบน prod (นับได้ 118 แถว) */
  for (const c of ["2", "58", "24", "11", "PCS", "13", "7", "21", "plpn"]) {
    assert.equal(P.carrierKindOf(c), "other", "รหัส " + c + " ต้องไม่ใช่รถเรา");
  }
});

ok("🪤 ไม่มีรหัส = unknown ไม่ใช่ other (ห้ามตัดทิ้งเงียบ)", () => {
  /* prod 24/11 มี 32 แถวที่ช่องนี้ว่าง — ถ้าเหมาว่า "ไม่ใช่รถเรา" แล้วตัดทิ้ง
     งานที่ลูกค้าจ่ายเงินแล้วจะหายจากหน้าวางแผนโดยไม่มีใครรู้
     = รูปเดียวกับ "แทรคตกหล่น" ที่เพิ่งไล่กันเมื่อเช้า */
  for (const c of [null, undefined, "", "   "]) {
    assert.equal(P.carrierKindOf(c), "unknown", "ค่า " + JSON.stringify(c) + " ต้องเป็น unknown");
  }
});

ok("ตัวพิมพ์เล็ก / มีช่องว่างติดมา ก็ยังอ่านออก", () => {
  assert.equal(P.carrierKindOf(" prf "), "own");
  assert.equal(P.carrierKindOf("pcse"), "own");
});

ok("ยาม: readyJobs ถามตัวตัดสินตัวเดียว ไม่เขียนลิสต์รหัสเอง", () => {
  const js = fs.readFileSync(path.join(__dirname, "delivery.js"), "utf8");
  assert.ok(/carrierKindOf/.test(js), "delivery.js ต้องใช้ carrierKindOf");
  assert.ok(/const kind = carrierKindOf\(j\.carrier\)/.test(js), "ต้องถามตัวตัดสินด้วย j.carrier");
  /* ห้ามใครก๊อปลิสต์รหัสไปไว้ที่อื่น (รอยเดิมของบ้านเรา: ลิสต์ role 2 ก๊อป) */
  assert.ok(!/PCSF/.test(js), "delivery.js ห้ามเขียนรหัส PCSF เอง — ต้องอ่านจาก trip-plan.js");
});

ok("ยาม: งานที่ตัดออกต้องถูกรายงาน ไม่ใช่หายเงียบ", () => {
  const js = fs.readFileSync(path.join(__dirname, "delivery.js"), "utf8");
  assert.ok(js.indexOf("const skipped = { other: 0, unknown: [], assigned: 0, assignedUnknown:") >= 0, "ต้องนับของที่ตัดออก");
  assert.ok(js.indexOf("skipped.assigned += 1") >= 0, "งานที่มอบให้คนขับแล้ว = นับไว้");
  assert.ok(js.indexOf("assignedUnknown: runs.ok === false") >= 0, "อ่านรอบมอบไม่ได้ = ต้องบอก ไม่ใช่เงียบ");
  assert.ok(/skipped\.other \+= 1/.test(js), "เจ้าอื่นส่ง = นับไว้");
  assert.ok(/skipped\.unknown\.push/.test(js), "ไม่มีรหัส = จดเลขแทรคไว้ให้ตามต่อ");
  assert.ok(/jobs: out, at: live\.at \|\| null, skipped/.test(js), "ต้องคืน skipped ออกไปให้จอ");
  const html = fs.readFileSync(path.join(__dirname, "delivery.html"), "utf8");
  assert.ok(/jobSkip=r\.skipped/.test(html), "จอต้องรับ skipped มาเก็บ");
  assert.ok(/jobSkip\.other/.test(html), "จอต้องบอกว่าซ่อนไปกี่งาน");
  assert.ok(/ตัดสินไม่ได้/.test(html), "จอต้องเตือนงานที่ไม่มีรหัสขนส่ง");
});

// ── ⑧ เพดานเวลาต่อเที่ยว (ภูม 2026-11-24) ──────────────────────────────
//
// ภูม: *"ที่แกทำมา มันกลายเป็นรถคนขับวิ่งไกลโคตรเลยอะ เห็นไหม · ถ้าวิ่งแบบนี้
//        คิดว่าคนขับไม่วิ่งแทบทั้งวันเลยหรอ ไหนจะรถติดอีก"*
//
// วัดงานจริง 24/11 (45 จุด) ด้วยสูตรเดียวกันทั้งก่อน-หลัง:
//   ก่อน = 6 เที่ยว · ยาวสุด 10.4 ชม. · เกิน 8 ชม. 3 เที่ยว
//   หลัง = 8 เที่ยว · ยาวสุด 7.9 ชม. · เกิน 0 เที่ยว

ok("estHours: คิดบนถนนจริง (x1.35) ไม่ใช่เส้นตรง + บวกเวลาต่อจุด", () => {
  /* 100 กม.เส้นตรง → ถนน 135 กม. ÷ 25 กม./ชม. = 5.4 ชม. + 6 จุด × 10 นาที = 1 ชม. */
  const h = P.estHours(100, 6, { kmh: 25, minPerStop: 10 });
  assert.ok(Math.abs(h - 6.4) < 0.01, "ได้ " + h + " ควรได้ 6.4");
  assert.ok(P.ROAD_FACTOR > 1, "ถนนจริงต้องยาวกว่าเส้นตรง");
});

ok("estHours: รถติดลงแล้วเวลาเพิ่ม (ปรับได้ ไม่ฝังตาย)", () => {
  const ok25 = P.estHours(100, 0, { kmh: 25 });
  const jam = P.estHours(100, 0, { kmh: 18 });
  assert.ok(jam > ok25, "รถติดกว่า = ใช้เวลานานกว่า");
});

ok("🔑 เที่ยวถูกตัดเมื่อชนเพดานเวลา (ไม่ใช่รอให้เต็มคันก่อน)", () => {
  /* 6 จุดเรียงไกลขึ้นเรื่อยๆ ทางเดียวกัน · น้ำหนักเบามาก ⇒ ของเดิมจะยัดเที่ยวเดียวหมด */
  const far = [];
  for (let i = 1; i <= 6; i++) far.push(stop("P" + i, 0.08 * i, 0.01 * i));
  const loose = P.planTrips(far, { origin: WH, maxHours: 999 });
  const tight = P.planTrips(far, { origin: WH, maxHours: 3 });
  assert.equal(loose.trips.length, 1, "ไม่มีเพดาน = เที่ยวเดียว");
  assert.ok(tight.trips.length > 1, "มีเพดาน = ต้องแตกเที่ยว (ได้ " + tight.trips.length + ")");
  for (const t of tight.trips) {
    assert.ok(t.hours <= 3 + 1e-6 || t.stops.length === 1, "เที่ยวหลายจุดห้ามเกินเพดาน: " + t.hours);
  }
});

ok("🪤 จุดเดียวที่ไกลเกินเพดาน = ขึ้นเที่ยวแล้วติดธง ไม่ใช่หายไป", () => {
  /* คนขับต้องรู้ว่ามีงานนี้อยู่ ถึงจะตัดสินใจได้ว่าจะทำยังไง — หายเงียบคือสิ่งที่ห้ามที่สุด */
  const r = P.planTrips([stop("ใกล้", 0.01, 0.01), stop("ไกลมาก", 2.5, 0.5)], { origin: WH, maxHours: 2 });
  const prs = r.trips.flatMap((t) => t.stops.map((s) => s.pr)).concat(r.noPin.map((s) => s.pr));
  assert.deepEqual(prs.sort(), ["ไกลมาก", "ใกล้"].sort(), "ห้ามมีจุดไหนหาย");
  const t = r.trips.filter((x) => x.stops.some((s) => s.pr === "ไกลมาก"))[0];
  assert.ok(t, "จุดไกลต้องอยู่ในเที่ยวใดเที่ยวหนึ่ง");
  assert.equal(t.over.hours, true, "ต้องติดธงว่าเกินเวลา");
});

ok("🔑 ไม่มีงานหายแม้เพดานแคบมาก (ข้อที่ห้ามพลาดที่สุด)", () => {
  const many = [];
  for (let i = 0; i < 25; i++) many.push(stop("Q" + i, 0.02 * (i % 7) + 0.01, 0.03 * (i % 5) - 0.06));
  const r = P.planTrips(many, { origin: WH, maxHours: 1.2 });
  const seen = r.trips.flatMap((t) => t.stops.map((s) => s.pr)).concat(r.noPin.map((s) => s.pr));
  assert.equal(seen.length, 25, "จำนวนจุดต้องเท่าเดิม (ได้ " + seen.length + ")");
  assert.equal(new Set(seen).size, 25, "ห้ามมีจุดไหนโผล่ 2 เที่ยว");
});

ok("summarize คืนชั่วโมงให้จอโชว์ (ตัวเดียวกับที่ใช้ตัดสิน)", () => {
  const r = P.planTrips([stop("A", 0.05, 0.02), stop("B", 0.06, 0.03)], { origin: WH });
  const t = r.trips[0];
  assert.ok(t.hours > 0, "ต้องมีช่อง hours");
  assert.ok(Math.abs(t.hours - P.estHours(t.km, t.stopCount, P.PLAN_DEFAULTS)) < 0.02,
    "เลขบนการ์ดต้องมาจาก estHours ตัวเดียวกัน");
});

ok("ยาม: จอมีปุ่มตั้งชั่วโมง/ความเร็ว และอ่านไปใช้จริง", () => {
  const html = fs.readFileSync(path.join(__dirname, "delivery.html"), "utf8");
  assert.ok(/id="maxHours"/.test(html), "ต้องมีช่องตั้งชั่วโมงบนจอ");
  assert.ok(/id="planKmh"/.test(html), "ต้องมีช่องตั้งความเร็ว (รถติดปรับได้)");
  assert.ok(/maxHours:\(isFinite\(h\)&&h>0\)\?h:/.test(html), "planCaps ต้องอ่านค่าชั่วโมงไปใช้");
  assert.ok(/kmh:\(isFinite\(v\)&&v>0\)\?v:/.test(html), "planCaps ต้องอ่านค่าความเร็วไปใช้");
  assert.ok(/t\.hours\+' ชม\./.test(html), "การ์ดเที่ยวต้องโชว์ชั่วโมง");
  assert.ok(/t\.over&&t\.over\.hours/.test(html), "ต้องเตือนเที่ยวที่เกินเวลา");
  /* สูตรเวลาต้องมีที่เดียว — ห้ามจอคิดเอง */
  /* 🪤 เดิมห้ามเลข 1.35 ทั้งไฟล์ ⇒ ไปจับ line-height:1.35 ใน CSS ด้วย (เจอ 2026-12-12 ตอนทำหน้าตั้งค่า)
     ⇒ ดูเฉพาะที่ใช้เป็น **ตัวคูณ** จริง: มีดอกจันติดอยู่ข้างใดข้างหนึ่ง */
  assert.ok(!/[*]\s*1\.35|1\.35\s*[*]/.test(html), "delivery.html ห้ามเขียนตัวคูณระยะถนนเอง");
});

// ── ⑨ หมุดบนแผนที่ (ภูม 2026-11-25) ─────────────────────────────────────
//
// ภูม: *"ในแผนที่ตอนนี้จะขึ้นหมุดของทุกเจ้าที่เรามีเลยถูกไหม ซึ่งมันเยอะไปอะ
//        อยากให้มันขึ้นแค่หมุดของลูกค้าที่มีของต้องส่งแค่นั้นอะ"*

const JOB = (pr, dLat, dLng) => ({ pr: pr, lat: WH.lat + dLat, lng: WH.lng + dLng, geo: "tambon", address: "บ้าน " + pr });
const BOOK = [
  { pr: "PR001", lat: 13.7, lng: 100.5, address: "ก" },
  { pr: "PR002", lat: 13.8, lng: 100.6, address: "ข" },
  { pr: "PR999", lat: 13.9, lng: 100.7, address: "ค" },
];

ok("ตั้งต้น: ขึ้นเฉพาะลูกค้าที่มีของต้องส่ง ไม่ใช่สมุดหมุดทั้งเล่ม", () => {
  const r = P.pinsForMap({ pins: BOOK, jobs: [JOB("PR001", 0.02, 0.01)] });
  assert.deepEqual(r.map((p) => p.pr), ["PR001"], "สมุดมี 3 ราย แต่มีของต้องส่งรายเดียว");
});

ok("กดสวิตช์ (all) = ได้สมุดหมุดทั้งเล่มเหมือนเดิมทุกจุด", () => {
  const r = P.pinsForMap({ all: true, pins: BOOK, jobs: [] });
  assert.deepEqual(r.map((p) => p.pr), ["PR001", "PR002", "PR999"]);
  assert.notEqual(r, BOOK, "ต้องคืนสำเนา ไม่ใช่ตัวเดิม (กันใครเผลอแก้สมุด)");
});

ok("ลูกค้ารายเดียวมีหลายแทรค = หมุดเดียว ไม่ซ้อนกัน", () => {
  const r = P.pinsForMap({ pins: [], jobs: [JOB("PR050", 0.01, 0.01), JOB("PR050", 0.01, 0.01), JOB("PR060", 0.02, 0.02)] });
  assert.deepEqual(r.map((p) => p.pr), ["PR050", "PR060"]);
});

ok("งานที่อยู่ในเที่ยวแล้วไม่ปักซ้ำ (มันมีหมุดเลขจุดของตัวเอง)", () => {
  const jobs = [JOB("PR001", 0.01, 0.01), JOB("PR002", 0.02, 0.02)];
  const r = P.pinsForMap({ pins: [], jobs: jobs, routePrs: ["PR001"] });
  assert.deepEqual(r.map((p) => p.pr), ["PR002"]);
});

ok("🪤 งานที่ยังไม่มีหมุด = ไม่ปักมั่ว", () => {
  /* ปักที่ 0,0 หรือที่โกดัง = คนวางแผนเชื่อว่ารู้ที่อยู่แล้ว ทั้งที่ยังไม่รู้ */
  const noPin = { pr: "PR777", address: "ยังไม่เคยปัก" };
  const zero = { pr: "PR888", lat: 0, lng: 0 };
  const r = P.pinsForMap({ pins: BOOK, jobs: [noPin, zero, JOB("PR001", 0.01, 0.01)] });
  assert.deepEqual(r.map((p) => p.pr), ["PR001"]);
});

ok("ยังไม่ได้ดึงงาน = แผนที่ว่าง (ไม่ตกไปโชว์ทั้งเล่มเอง)", () => {
  assert.deepEqual(P.pinsForMap({ pins: BOOK, jobs: [] }), []);
  assert.deepEqual(P.pinsForMap({ pins: BOOK }), []);
  assert.deepEqual(P.pinsForMap(), []);
});

ok("ยาม: จอเรียกตัวตัดสินตัวเดียว ไม่เขียนสูตรกรองหมุดเอง", () => {
  const html = fs.readFileSync(path.join(__dirname, "delivery.html"), "utf8");
  assert.ok(/PLAN\.pinsForMap\(/.test(html), "mapPins ต้องเรียก PLAN.pinsForMap");
  assert.ok(!/if\(pinsAll\) return pins;/.test(html), "จอห้ามตัดสินเองว่าโหมดไหนใช้หมุดชุดไหน");
});

ok("ยาม: มีสวิตช์หมุดมุมขวาบน · ตั้งต้นเป็น \"เฉพาะงานที่ต้องส่ง\" · จำค่าไว้", () => {
  const html = fs.readFileSync(path.join(__dirname, "delivery.html"), "utf8");
  assert.ok(/id="pinsw"/.test(html), "ต้องมีปุ่มสวิตช์บนแผนที่");
  assert.ok(/var pinsAll=false;/.test(html), "ตั้งต้นต้องเป็นเฉพาะงานที่ต้องส่ง");
  assert.ok(/localStorage\.setItem\("dp_pins_all"/.test(html), "ต้องจำค่าที่เลือกไว้");
  assert.ok(/\.pinsw\{position:absolute;right:/.test(html), "ปุ่มต้องลอยอยู่มุมขวาของแผนที่");
});

ok("ยาม: \"เส้นทางเที่ยวนี้\" พับได้ และจำสถานะไว้", () => {
  const html = fs.readFileSync(path.join(__dirname, "delivery.html"), "utf8");
  assert.ok(/id="stopsHd"/.test(html) && /sub2 fold/.test(html), "หัวข้อต้องกดพับได้");
  assert.ok(/id="stops" class="foldbody"/.test(html), "ตัวรายการต้องพับตามหัวข้อ");
  assert.ok(/localStorage\.setItem\("dp_stops_closed"/.test(html), "ต้องจำว่าพับไว้หรือกางไว้");
});

ok("🪤 ยาม: รายการซ้ายมือห้ามผูกหมุดด้วยลำดับอีก", () => {
  /* พอแผนที่โชว์ไม่ครบทุกหมุด ลำดับใน pins กับลำดับหมุดจะไม่ตรงกัน ⇒ กดแถวแล้วเปิดป้ายผิดจุด */
  const html = fs.readFileSync(path.join(__dirname, "delivery.html"), "utf8");
  assert.ok(!/pins\.indexOf\(p\)/.test(html), "ห้ามใช้ pins.indexOf เป็นคีย์ของหมุด");
  assert.ok(/function pinKey\(p\)/.test(html), "ต้องผูกด้วยคีย์ของหมุด");
  assert.ok(/markers\[pinKey\(p\)\]=m/.test(html), "เก็บหมุดด้วยคีย์");
});

// ── ⑩ 🔴 ของที่เบราว์เซอร์ได้จริง ต้องครบทุกตัวที่จอเรียก (ภูม 2026-11-25) ──────
//
// เคสจริงที่หลุดขึ้น prod วันนี้: ภูม *"กดอะไรไม่ได้เลยอะ มันค้างหรือว่ายังไง"*
//   ไฟล์นี้รันได้ 2 ที่ — ฝั่ง server `require()` ตรงๆ · ฝั่งจอถูก **ฝังซอร์สลงหน้าเว็บ**
//   แล้วแปะเป็น `window.DP_PLAN` โดย delivery-page.js
//   เดิมตรงนั้นเป็น **ลิสต์ชื่อที่พิมพ์มือ** ⇒ เพิ่ม pinsForMap ที่นี่แต่ลืมเติมที่นั่น
//   ⇒ จอได้ undefined ⇒ โยน TypeError กลางขั้นตอนเปิดหน้า ⇒ **ทั้งหน้าตายเงียบ**
//      (เทสเดิมจับไม่ได้ เพราะมันเรียกผ่าน require ซึ่งได้ครบอยู่แล้ว)

ok("🔴 ทุก PLAN.x ที่จอเรียก ต้องมีใน window.DP_PLAN จริง", () => {
  const html = fs.readFileSync(path.join(__dirname, "delivery.html"), "utf8");
  const { planBrowserSource } = require("./delivery-page.js");
  /* รันตัวสร้างของจริง แล้วดูว่าเบราว์เซอร์ได้ชื่ออะไรบ้าง */
  const built = planBrowserSource();
  const win = {};
  new Function("window", built)(win);
  assert.ok(win.DP_PLAN, "ตัวสร้างต้องแปะ window.DP_PLAN");

  const used = [...new Set([...html.matchAll(/PLAN\.([A-Za-z_][A-Za-z0-9_]*)/g)].map((m) => m[1]))];
  assert.ok(used.length > 5, "หา PLAN.x ในจอไม่เจอ — regex เพี้ยนหรือจอเปลี่ยนรูป");
  const missing = used.filter((n) => win.DP_PLAN[n] === undefined);
  assert.deepEqual(missing, [], "จอเรียกของที่เบราว์เซอร์ไม่มี: " + missing.join(", "));
});

ok("ยาม: ห้ามกลับไปพิมพ์ลิสต์ชื่อมือ — ต้องยกจาก module.exports", () => {
  const dp = fs.readFileSync(path.join(__dirname, "delivery-page.js"), "utf8");
  assert.ok(/window\.DP_PLAN = \" \+ line\.replace/.test(dp),
    "ต้องยกวงเล็บของ module.exports มาตรงๆ ไม่ใช่พิมพ์ชื่อเอง");
  assert.ok(!/DP_PLAN = \{ VEHICLES,/.test(dp), "เจอลิสต์พิมพ์มือกลับมาอีกแล้ว");
});

ok("ของที่ require ได้ ต้องเท่ากับของที่เบราว์เซอร์ได้ (ไม่มีฝั่งไหนขาด)", () => {
  const { planBrowserSource } = require("./delivery-page.js");
  const win = {};
  new Function("window", planBrowserSource())(win);
  const a = Object.keys(P).sort(), b = Object.keys(win.DP_PLAN).sort();
  assert.deepEqual(b, a, "ฝั่ง server กับฝั่งจอต้องได้ของชุดเดียวกัน");
});

// ── ⑪ การ์ดจุดส่งในเที่ยวพับได้ (ภูม 2026-11-25) ────────────────────────
//
// ภูม: *"ไม่ใช่แค่ให้เพิ่ม dropdown ตรงนี้ แต่ให้เพิ่มตรง PR ของลูกค้า เหมือนชุดด้านบนด้วยไง"*
// ⇒ ยกทรงมาจากการ์ดงานด้านบน (.prcard) ให้เหมือนกันทั้ง 2 ชุด · ตั้งต้น "พับ" เหมือนกัน

/* 📱 ภูม 2026-11-25 (ภาพจอ Samsung A55 360px): *"พอเป็น ver. มือถือ มันทับกันเห็นไหม
   มันจะกดไม่ได้นะ แก้ไขด้วยนะ"*

   วัดบนจอจริงตอนยังไม่แก้: กางลิ้นชักแล้วแตะกลางแท็บ 3 จาก 4 แท็บไปโดนสวิตช์หมุด
   (เที่ยวส่ง → .sw · รถ → #pinswT · มอบหมายแล้ว → #pinswN) เพราะสวิตช์ z-index 1200
   ลอยทับลิ้นชัก z-index 1100. ยามนี้กันไม่ให้หลุดกลับไปอีก. */
ok("📱 มือถือ: กางลิ้นชักแล้วสวิตช์หมุดต้องไม่ทับแถบแท็บ", () => {
  const html = fs.readFileSync(path.join(__dirname, "delivery.html"), "utf8");

  // สวิตช์ยังต้องลอยอยู่เหนือแผนที่เหมือนเดิม (ไม่ได้แก้ด้วยการถอดทิ้ง)
  assert.ok(html.includes(".pinsw{position:absolute"), "สวิตช์ต้องยังลอยอยู่มุมขวาบนของแผนที่");

  // กติกาซ่อนต้องอยู่ "ใน" บล็อกมือถือเท่านั้น — จอคอมไม่มีลิ้นชัก ซ่อนทิ้งจะหาสวิตช์ไม่เจอ
  const at = html.indexOf("@media (max-width:720px){");
  assert.ok(at >= 0, "ต้องมีบล็อก @media (max-width:720px)");
  const mobileBlock = html.slice(at, html.indexOf(EOL + "  }", at));
  assert.ok(
    mobileBlock.includes(".panel.open ~ .pinsw{display:none}"),
    "กางลิ้นชักบนมือถือต้องซ่อนสวิตช์หมุด ไม่งั้นมันทับแท็บจนกดไม่ได้",
  );

  // 🪤 ลำดับใน DOM ต้องเป็น .panel มาก่อน .pinsw ไม่งั้นตัวเลือก ~ ไม่ทำงานเลย (เงียบๆ)
  assert.ok(
    html.indexOf('class="panel"') < html.indexOf('class="pinsw"'),
    "ตัวเลือก ~ ใช้ได้เฉพาะเมื่อ .pinsw อยู่หลัง .panel ใน DOM",
  );
});
ok("การ์ดจุดส่งพับได้ ทรงเดียวกับการ์ดงานด้านบน", () => {
  const html = fs.readFileSync(path.join(__dirname, "delivery.html"), "utf8");
  assert.ok(html.includes('card.className="stopcard"+(sop?" open":"")'), "การ์ดต้องมีคลาส open ตามสถานะ");
  assert.ok(html.indexOf('<div class="stophead"><svg class="i cv"') >= 0, "หัวการ์ดต้องมีลูกศรเหมือน .prhead");
  assert.ok(html.includes(".sitems{padding:2px 0;display:none}"), "พับอยู่ = ซ่อนรายการแทรค");
  assert.ok(html.includes(".stopcard.open .sitems{display:block}"), "กางแล้วต้องโชว์");
  assert.ok(html.includes(".stopcard.open .stophead .cv{transform:rotate(180deg)}"), "ลูกศรต้องหมุนตอนกาง");
  assert.ok(html.includes("var sopen={};"), "ต้องจำว่าการ์ดใบไหนกางอยู่");
});

ok("🪤 กดหัวการ์ดแล้วพับ แต่ปุ่ม ↑ ↓ ✕ ต้องยังทำงานของมัน", () => {
  /* ปุ่มเลื่อนลำดับ/ลบจุด อยู่ใน .stophead ⇒ ถ้าไม่กันไว้ กดแล้วการ์ดจะพับไปด้วย
     (แพทเทินเดียวกับ .prall ของการ์ดงานด้านบน) */
  const html = fs.readFileSync(path.join(__dirname, "delivery.html"), "utf8");
  assert.ok(html.includes('if(e.target.closest(".ctl"))return; sopen[sk]=!sop;'),
    "ต้องข้ามการพับเมื่อกดปุ่มในกลุ่ม .ctl");
});

/* ══════════════════════════════════════════════════════════════════
   🧑‍✈️ จับคนขับให้เที่ยว ตามดินแดนประจำ (ภูม 2026-12-11)
   ภูม: *"คนขับ มี 3 คนนะ มี เบน / บอม / แป๊ป"* — แล้วแต่ละวันจัดใคร ไปไหน
   ══════════════════════════════════════════════════════════════════ */
console.log("\n🧑‍✈️ assignDrivers — จับคนขับตามดินแดนประจำ");

const TERR = JSON.parse(fs.readFileSync(path.join(__dirname, "driver-territory.json"), "utf8"));
/* ทีมวันนี้ = 3 คนที่ยังอยู่ (กร AD034 ออก 30/11 ⇒ ไม่อยู่ในลิสต์) */
const CREW = [
  { code: "AD020", name: "เบน" },
  { code: "AD036", name: "บอม" },
  { code: "AD033", name: "ป๊าป" },
];
/** เที่ยวจำลอง — ระบุเขตของทุกจุด (assignDrivers ดูแค่ stops[].district + items) */
function trip(districts, extra) {
  const stops = districts.map((d, i) => ({
    pr: "PR" + d + i, district: d,
    items: [{ tracking: "TK" + i, boxes: 1, weightKg: 10, cbm: 0.1 }],
  }));
  return Object.assign({ stops: stops, kg: stops.length * 10, cbm: stops.length * 0.1 }, extra || {});
}
const nameOf = (t) => (t.driver ? t.driver.name : null);

ok("🔑 เที่ยวบางกรวย-สามพราน → เบน (บางกรวย 51% · สามพราน 62% เป็นงานเขา)", () => {
  const r = P.assignDrivers([trip(["บางกรวย", "บางกรวย", "สามพราน"])], CREW, { territory: TERR });
  assert.equal(nameOf(r[0]), "เบน");
  assert.ok(r[0].driverWhy && r[0].driverWhy.indexOf("เบน") >= 0, "ต้องบอกเหตุผลที่ตรวจได้: " + r[0].driverWhy);
});

ok("🔑 เที่ยวคลองสามวา-หนองจอก → บอม · เที่ยวพระโขนง-ลาดกระบัง → ป๊าป", () => {
  const r = P.assignDrivers(
    [trip(["คลองสามวา", "คลองสามวา", "หนองจอก"]), trip(["พระโขนง", "ลาดกระบัง", "ประเวศ"])],
    CREW, { territory: TERR });
  assert.equal(nameOf(r[0]), "บอม");
  assert.equal(nameOf(r[1]), "ป๊าป");
});

ok("🪤 ชื่อเขตสะกดต่างกันต้องได้คนเดียวกัน (ฐานจริงมีทั้ง 2 แบบ)", () => {
  const a = P.assignDrivers([trip(["คลองสามวา"])], CREW, { territory: TERR });
  const b = P.assignDrivers([trip(["เขตคลองสามวา กรุงเทพมหานคร 10510"])], CREW, { territory: TERR });
  assert.equal(nameOf(a[0]), nameOf(b[0]), "เขตเดียวกันคนละสะกด ต้องได้คนขับคนเดียวกัน");
  assert.equal(P.normDistrict("แขวงสวนหลวง"), P.normDistrict("เขตสวนหลวง"));
});

ok("🪤 ห้ามตัดคำว่า 'เมือง' — เมืองสมุทรปราการ / เมืองนนทบุรี เป็นชื่อเขตจริง", () => {
  assert.equal(P.normDistrict("เมืองสมุทรปราการ"), "เมืองสมุทรปราการ");
  assert.equal(P.normDistrict("เมืองนนทบุรี"), "เมืองนนทบุรี");
  assert.equal(P.normDistrict("อำเภอเมืองนนทบุรี"), "เมืองนนทบุรี");
});

ok("🔑 คนที่ออกไปแล้วไม่ถูกจัดงาน + เขตของเขาเกลี่ยให้คนที่เหลือเอง", () => {
  /* ธนบุรี 78% เป็นของกร (ออก 30/11) — กรไม่อยู่ใน CREW ⇒ ห้ามโผล่ */
  const r = P.assignDrivers([trip(["เมืองสมุทรปราการ", "เมืองสมุทรปราการ"])], CREW, { territory: TERR });
  assert.ok(["เบน", "บอม", "ป๊าป"].indexOf(nameOf(r[0])) >= 0, "ต้องเป็นคนที่ยังอยู่เท่านั้น");
  assert.equal(nameOf(r[0]), "ป๊าป", "หักกรออกแล้ว เมืองสมุทรปราการเหลือป๊าปถือมากสุด");
});

ok("🪤 เขตที่เหลือแต่ประวัติของคนที่ออกไป = จัดตามคิว + ติดป้ายบอก ไม่ใช่เดาเงียบๆ", () => {
  /* ธนบุรี: กร 78% · ที่เหลือแทบไม่มี ⇒ ตัดกรออกแล้วคะแนนต่ำมาก/0 */
  const r = P.assignDrivers([trip(["ธนบุรี", "ธนบุรี", "ธนบุรี"])], CREW, { territory: TERR });
  assert.ok(r[0].driver, "ต้องยังมีคนไปส่ง (ไม่ใช่ปล่อยว่าง)");
  if (!(r[0].driverScore > 0)) {
    assert.ok(r[0].driverNote && r[0].driverNote.indexOf("จัดตามคิว") >= 0,
      "คะแนน 0 ต้องติดป้ายบอกเหตุ: " + r[0].driverNote);
  }
});

ok("🔑 ไม่กองงานที่คนเดียว — 3 เที่ยวเขตเดียวกัน ต้องกระจาย 3 คน", () => {
  const r = P.assignDrivers(
    [trip(["คลองสามวา"]), trip(["คลองสามวา"]), trip(["คลองสามวา"])],
    CREW, { territory: TERR, maxTripsPerDriver: 1 });
  const got = r.map(nameOf).filter(Boolean);
  assert.equal(new Set(got).size, 3, "เพดาน 1 เที่ยว/คน ⇒ ต้องได้ 3 คนต่างกัน · ได้ " + got.join(","));
});

ok("🪤 เกินเพดานเที่ยว/คน = driver:null + บอกเหตุ ไม่ใช่ยัดคนเดิมเงียบๆ", () => {
  const r = P.assignDrivers([trip(["บางเขน"]), trip(["บางเขน"]), trip(["บางเขน"]), trip(["บางเขน"])],
    CREW, { territory: TERR, maxTripsPerDriver: 1 });
  const none = r.filter((t) => !t.driver);
  assert.equal(none.length, 1, "3 คน × 1 เที่ยว ⇒ เที่ยวที่ 4 ต้องไม่มีคนขับ");
  assert.ok(none[0].driverNote && none[0].driverNote.indexOf("คนขับไม่พอ") >= 0, none[0].driverNote);
  const used = r.map(nameOf).filter(Boolean);
  assert.equal(new Set(used).size, used.length, "ห้ามมีใครได้ 2 เที่ยวทั้งที่เพดาน 1");
});

ok("🔑 เพดานตั้งต้น = เกลี่ยให้พอดีคน (6 เที่ยว 3 คน ⇒ คนละ 2)", () => {
  const ds = ["บางกรวย", "คลองสามวา", "พระโขนง", "สามพราน", "หนองจอก", "ลาดกระบัง"];
  const r = P.assignDrivers(ds.map((d) => trip([d])), CREW, { territory: TERR });
  assert.equal(r[0].driverCap, 2, "6 เที่ยว ÷ 3 คน = เพดาน 2");
  const cnt = {};
  r.forEach((t) => { if (t.driver) cnt[t.driver.name] = (cnt[t.driver.name] || 0) + 1; });
  Object.keys(cnt).forEach((k) => assert.ok(cnt[k] <= 2, k + " ได้ " + cnt[k] + " เที่ยว เกินเพดาน"));
  assert.equal(r.filter((t) => t.driver).length, 6, "ทุกเที่ยวต้องมีคนขับ");
});

ok("🔑 เที่ยวที่ชัดว่าของใคร ได้เลือกก่อนเที่ยวกำกวม", () => {
  /* เที่ยว A = บางเขน (กองกลาง ทุกคนวิ่ง) · เที่ยว B = บางกรวย (เบน 51%)
     ถ้าไล่ตามลำดับเฉยๆ A อาจคว้าเบนไปก่อน แล้ว B ได้คนที่ไม่รู้ทาง */
  const r = P.assignDrivers([trip(["บางเขน"]), trip(["บางกรวย", "บางกรวย"])],
    CREW, { territory: TERR, maxTripsPerDriver: 1 });
  assert.equal(nameOf(r[1]), "เบน", "เที่ยวบางกรวยต้องได้เบน · ได้ " + nameOf(r[1]));
});

ok("🪤 ไม่มีตารางดินแดน = เกลี่ยตามคิว ไม่ใช่กองคนแรก", () => {
  const r = P.assignDrivers([trip(["ก"]), trip(["ข"]), trip(["ค"])], CREW, {});
  const got = r.map(nameOf).filter(Boolean);
  assert.equal(new Set(got).size, 3, "ไม่มีประวัติ ⇒ ต้องกระจาย · ได้ " + got.join(","));
  r.forEach((t) => assert.ok(t.driverNote && t.driverNote.indexOf("จัดตามคิว") >= 0, t.driverNote));
});

ok("🪤 ยังไม่ได้ลงชื่อคนขับ = บอกให้ไปใส่ ไม่ใช่เงียบ", () => {
  const r = P.assignDrivers([trip(["บางเขน"])], [], { territory: TERR });
  assert.equal(r[0].driver, null);
  assert.ok(r[0].driverNote && r[0].driverNote.indexOf("ยังไม่ได้ลงชื่อคนขับ") >= 0, r[0].driverNote);
});

ok("🔑 ไม่แก้ของเดิม — เที่ยวที่ส่งเข้าไปต้องไม่ถูกเขียนทับ", () => {
  const t = trip(["บางกรวย"]);
  P.assignDrivers([t], CREW, { territory: TERR });
  assert.equal(t.driver, undefined, "assignDrivers ต้องคืนสำเนา ไม่แปะทับของเดิม");
});

ok("🔑 ทุกเที่ยวได้ผลลัพธ์ 1 แถว เรียงเดิม — ไม่หาย ไม่สลับ", () => {
  const ds = ["บางกรวย", "คลองสามวา", "พระโขนง", "ธนบุรี", "บางเขน"];
  const r = P.assignDrivers(ds.map((d) => trip([d])), CREW, { territory: TERR });
  assert.equal(r.length, ds.length);
  r.forEach((t, i) => assert.equal(t.stops[0].district, ds[i], "ลำดับเที่ยวต้องไม่สลับ"));
});

/* ── รถ: ของเดิมต้องไม่เปลี่ยน + รู้จักดินแดนเมื่อส่งตารางมา ── */
const FLEET = [
  { id: "t1", name: "3ฒจ1189", vehicle_type: "รถกระบะ", driver_code: "AD020", driver_name: "เบน" },
  { id: "t2", name: "1ฒผ2518", vehicle_type: "รถกระบะ", driver_code: "AD036", driver_name: "บอม" },
  { id: "t3", name: "3ฒฎ3015", vehicle_type: "รถกระบะ", driver_code: "AD033", driver_name: "ป๊าป" },
];

ok("🔑 assignTrucks ไม่ส่งตาราง = พฤติกรรมเดิมเป๊ะ (คันเล็กสุดที่รับไหว)", () => {
  const big = { id: "t9", name: "6ล้อ", vehicle_type: "6 ล้อใหญ่", driver_code: "", driver_name: "" };
  const r = P.assignTrucks([Object.assign(trip(["บางกรวย"]), { kg: 100, cbm: 1 })], [big, FLEET[0]]);
  assert.equal(r[0].truck.id, "t1", "ของเบาต้องได้กระบะ ไม่ใช่ 6 ล้อใหญ่");
});

ok("🧑‍✈️ assignTrucks ส่งตารางมา = ได้คันของคนที่วิ่งเขตนั้นประจำ", () => {
  const r = P.assignTrucks([Object.assign(trip(["บางกรวย", "บางกรวย"]), { kg: 100, cbm: 1 })],
    FLEET, { territory: TERR });
  assert.equal(r[0].truck.driver_name, "เบน", "บางกรวย 51% เป็นของเบน · ได้ " + r[0].truck.driver_name);
  assert.ok(r[0].truckWhy && r[0].truckWhy.indexOf("บางกรวย") >= 0, r[0].truckWhy);
});

ok("🪤 รถไม่พอ ยังคืน null + บอกเหตุเหมือนเดิม (ตารางไม่ทำให้ด่านนี้หลุด)", () => {
  const r = P.assignTrucks([Object.assign(trip(["บางกรวย"]), { kg: 9999, cbm: 99 })], FLEET, { territory: TERR });
  assert.equal(r[0].truck, null);
  assert.ok(r[0].truckNote.indexOf("ไม่มีรถว่างที่รับไหว") >= 0, r[0].truckNote);
});

ok("🔑 ไฟล์ driver-territory.json ต้องอ่านได้ + มีคนขับที่ยังอยู่ครบ 3 คน", () => {
  assert.ok(TERR["เขต"] && Object.keys(TERR["เขต"]).length > 30, "ต้องมีเขตพอใช้งาน");
  ["AD020", "AD033", "AD036"].forEach((c) =>
    assert.ok(TERR["คนขับ"][c], "ขาดคนขับ " + c + " ในตาราง"));
  /* 🪤 ชื่อเขตในไฟล์ต้อง normalise แล้ว — ไม่งั้นอ่านยากและชวนแก้มือผิด */
  Object.keys(TERR["เขต"]).forEach((d) =>
    assert.equal(d, P.normDistrict(d), "ชื่อเขต '" + d + "' ยังไม่ผ่าน normDistrict"));
});

ok("🔑 สูตรจับคนขับมีที่เดียว — ห้ามมีสำเนาใน delivery.js / delivery.html", () => {
  const files = ["delivery.js", "delivery.html"];
  files.forEach((f) => {
    const src = fs.readFileSync(path.join(__dirname, f), "utf8");
    assert.ok(src.indexOf("function assignDrivers") < 0, f + " เขียนสูตรจับคนขับเอง — ต้องเรียกจาก trip-plan.js");
    assert.ok(src.indexOf("function territoryIndex") < 0, f + " เขียนสูตรสัดส่วนเขตเอง");
  });
});



ok("🔴 ตารางดินแดนต้องไปถึงเบราว์เซอร์จริง + อ่านกลับได้", () => {
  const { territoryBrowserSource } = require("./delivery-page.js");
  const win = {};
  new Function("window", territoryBrowserSource())(win);
  assert.ok(win.DP_TERRITORY, "ตัวสร้างต้องแปะ window.DP_TERRITORY");
  assert.ok(win.DP_TERRITORY["เขต"] && Object.keys(win.DP_TERRITORY["เขต"]).length > 30,
    "ตารางที่ไปถึงจอต้องมีเขตครบ");
  /* 🪤 ตารางที่จอได้ ต้องเป็นตัวเดียวกับที่เทสใช้ — ไม่ใช่คนละชุด */
  assert.deepEqual(win.DP_TERRITORY["เขต"], TERR["เขต"], "ตารางฝั่งจอกับฝั่งเทสต้องเหมือนกัน");
});

ok("🪤 จอต้องส่งตารางให้ตัวจับรถจริง (ไม่งั้นเงียบๆ กลับไปสุ่มคนขับ)", () => {
  const html = fs.readFileSync(path.join(__dirname, "delivery.html"), "utf8");
  assert.ok(html.indexOf("PLAN.assignTrucks(r.trips,trucks,{territory:window.DP_TERRITORY})") >= 0,
    "runPlan ต้องส่ง {territory:window.DP_TERRITORY} เข้า assignTrucks");
  assert.ok(html.indexOf("t.truckWhy") >= 0, "การ์ดเที่ยวต้องโชว์เหตุผลที่เลือกคนขับคนนี้");
});


ok("🔴 เสียงข้างน้อยไม่ใช่เจ้าของเขต — ห้ามเอา 42% มาอ้างเป็นเหตุผล", () => {
  /* บางเขน 1,000 ใบ: บอม 42% · ป๊าป 30% · เบน 28% ⇒ ไม่มีใครเกินครึ่ง = ไม่มีเจ้าประจำ */
  const r = P.assignDrivers([trip(["บางเขน", "บางเขน"])], CREW, { territory: TERR });
  assert.ok(r[0].driver, "ต้องยังมีคนไปส่ง");
  assert.equal(r[0].driverWhy, null, "ต่ำกว่าครึ่ง ห้ามขึ้นเหตุผล · ได้: " + r[0].driverWhy);
  assert.ok(r[0].driverNote.indexOf("ไม่มีเจ้าประจำ") >= 0, r[0].driverNote);
  assert.ok(r[0].driverNote.indexOf("1000 ใบ") >= 0, "ต้องบอกจำนวนใบให้คนอ่านตัดสินเอง: " + r[0].driverNote);
});

ok("🔴 เขตที่มีงานน้อยเกิน ห้ามประกาศ 100% (ธนบุรีเหลือ 6 ใบหลังกรออก)", () => {
  const r = P.assignDrivers([trip(["ธนบุรี", "ธนบุรี"])], CREW, { territory: TERR });
  assert.equal(r[0].driverWhy, null, "6 ใบ ห้ามอ้างเป็นเจ้าของเขต · ได้: " + r[0].driverWhy);
  assert.ok(r[0].driverNote.indexOf("ยังบอกไม่ได้ว่าของใคร") >= 0, r[0].driverNote);
  assert.ok(P.DISTRICT_MIN_JOBS >= 20 && P.DISTRICT_OWNER_MIN_SHARE >= 0.5, "เพดานต้องไม่ถูกลดเงียบๆ");
});

ok("🔑 ป้ายเหตุผลต้องบอกจำนวนใบเสมอ — 83% จาก 500 ใบ ≠ 100% จาก 3 ใบ", () => {
  const r = P.assignDrivers([trip(["คลองสามวา", "คลองสามวา"])], CREW, { territory: TERR });
  assert.ok(/\d+% ของ \d+ ใบ/.test(r[0].driverWhy || ""), "ป้ายต้องมีทั้ง % และจำนวนใบ: " + r[0].driverWhy);
});

ok("🪤 เขตที่ไม่เคยมีใครไป = บอกตรงๆ ไม่ใช่ปนกับเขตที่ข้อมูลน้อย", () => {
  const r = P.assignDrivers([trip(["ดาวอังคาร"])], CREW, { territory: TERR });
  assert.ok(r[0].driverNote.indexOf("ยังไม่เคยมีใครวิ่ง") >= 0, r[0].driverNote);
});


ok("🔴 ทุก <script> ในจอต้องไวยากรณ์ผ่าน (กันหน้าตายเงียบแบบ 25/11)", () => {
  const { planBrowserSource, territoryBrowserSource } = require("./delivery-page.js");
  const html = fs.readFileSync(path.join(__dirname, "delivery.html"), "utf8");
  const blocks = [...html.matchAll(/<script(?![^>]*\bsrc=)[^>]*>([\s\S]*?)<\/script>/g)].map((m) => m[1]);
  assert.ok(blocks.length >= 2, "หา <script> ในจอไม่เจอ — จอเปลี่ยนรูปหรือ regex เพี้ยน");
  blocks.forEach((b, i) => {
    const code = b.replace(/\/\*__PLAN_MODULE__\*\/[\s\S]*?\/\*__PLAN_MODULE_END__\*\//,
      planBrowserSource() + EOL + territoryBrowserSource());
    try { new Function(code); }
    catch (e) { throw new Error("<script> ก้อนที่ " + (i + 1) + " ไวยากรณ์พัง: " + e.message); }
  });
});

ok("🔑 ครบเส้นแบบที่จอทำจริง: planTrips → assignTrucks(territory) → ได้คนขับ + เหตุผล", () => {
  const { planBrowserSource, territoryBrowserSource } = require("./delivery-page.js");
  const win = {};
  new Function("window", planBrowserSource() + EOL + territoryBrowserSource())(win);
  const mk = (pr, d, dLat, dLng) => ({ pr: pr, district: d, province: "กรุงเทพมหานคร",
    lat: WH.lat + dLat, lng: WH.lng + dLng, geo: "tambon",
    items: [{ tracking: "TK" + pr, boxes: 2, weightKg: 40, cbm: 0.3 }] });
  const stops = [mk("PR179", "บางกรวย", 0.09, 0.14), mk("PR751", "บางกรวย", 0.10, 0.15),
    mk("PR075", "คลองสามวา", 0.16, 0.42), mk("PR204", "หนองจอก", 0.14, 0.50)];
  const r = win.DP_PLAN.planTrips(stops, { origin: WH, maxStops: 2 });
  const trips = win.DP_PLAN.assignTrucks(r.trips, FLEET, { territory: win.DP_TERRITORY });
  assert.ok(trips.length >= 2, "ควรได้หลายเที่ยว");
  const bang = trips.filter((t) => t.stops.some((s) => s.district === "บางกรวย"))[0];
  assert.ok(bang && bang.truck, "เที่ยวบางกรวยต้องได้รถ");
  assert.equal(bang.truck.driver_name, "เบน", "บางกรวยเป็นเขตของเบน · ได้ " + bang.truck.driver_name);
  assert.ok(/\d+% ของ \d+ ใบ/.test(bang.truckWhy || ""), "ต้องมีเหตุผลที่ตรวจได้: " + bang.truckWhy);
});

console.log("\n🗺 เขตติดกัน = เที่ยวเดียวกัน (กติกาภูม 11/12)");

/* กลางเขตจริงจากตาราง delivery_area_geo ของ Pacred — ไม่ใช่พิกัดสมมติ */
const WH2 = { lat: 13.7109246, lng: 100.3241082 };          // โกดัง
const D = {
  ตลิ่งชัน: { lat: 13.7772, lng: 100.4290 },
  บางกรวย: { lat: 13.8036, lng: 100.4762 },                   // ห่างตลิ่งชัน 6.7 กม.
  บางแค: { lat: 13.7158, lng: 100.4093 },
  ภาษีเจริญ: { lat: 13.7230, lng: 100.4383 },                  // ห่างบางแค 3.1 กม.
  บางพลี: { lat: 13.6045, lng: 100.7449 },                    // คนละฟากเมือง
};
const zAt = (d, i) => ({
  pr: d + i, zone: d, lat: D[d].lat + i * 0.002, lng: D[d].lng + i * 0.002,
  items: [{ tracking: d + i }], boxes: 1, weightKg: 50, cbm: 0.1,
});
const zTripsOf = (r, zone) => {
  const out = new Set();
  r.trips.forEach((t, i) => (t.stops || []).forEach((s) => { if (s.zone === zone) out.add(i + 1); }));
  return out;
};
const together = (r, a, b) => {
  const A = zTripsOf(r, a), B = zTripsOf(r, b);
  return A.size > 0 && B.size > 0 && [...A].some((x) => B.has(x));
};

ok("🔑 เขตติดกัน (6.7 กม.) อยู่เที่ยวเดียวกัน — ตลิ่งชัน ↔ บางกรวย ที่ภูมทัก", () => {
  const r = P.planTrips([zAt("ตลิ่งชัน", 0), zAt("ตลิ่งชัน", 1), zAt("บางกรวย", 0), zAt("บางกรวย", 1)], { origin: WH2 });
  assert.ok(together(r, "ตลิ่งชัน", "บางกรวย"), "ต้องอยู่เที่ยวเดียวกัน ได้ " + r.trips.length + " เที่ยว");
});

ok("🔑 เขตติดกัน (3.1 กม.) อยู่เที่ยวเดียวกัน — บางแค ↔ ภาษีเจริญ", () => {
  const r = P.planTrips([zAt("บางแค", 0), zAt("ภาษีเจริญ", 0)], { origin: WH2 });
  assert.equal(r.trips.length, 1);
});

ok("🔑 ห่างกันคนละฟากเมือง (>30 กม.) = คนละเที่ยว แม้รถยังว่าง — บางแค ↔ บางพลี", () => {
  const r = P.planTrips([zAt("บางแค", 0), zAt("บางพลี", 0)], { origin: WH2 });
  assert.equal(r.trips.length, 2, "ของเบาแค่ 2 กล่อง รถว่างมาก แต่ต้องแยกเพราะข้ามเขต");
  assert.ok(!together(r, "บางแค", "บางพลี"));
});

ok("ปรับเส้น 'ติดกัน' ได้บนจอ (nearKm) — ตั้งกว้างพอ บางแคกับบางพลีก็รวมกันได้", () => {
  const stops = [zAt("บางแค", 0), zAt("บางพลี", 0)];
  assert.equal(P.planTrips(stops, { origin: WH2, nearKm: 60 }).trips.length, 1);
  assert.equal(P.planTrips(stops, { origin: WH2, nearKm: 2 }).trips.length, 2);
});

ok("🪤 โซนที่ต้องใช้ 2 คัน = เกลี่ยจุดให้พอๆ กัน ไม่ทิ้งคันสุดท้ายไว้จุดเดียว", () => {
  /* 13 จุดในเขตเดียว · รถรับได้ 12 จุด ⇒ ต้องได้ 7 + 6 ไม่ใช่ 12 + 1 */
  const stops = [];
  for (let i = 0; i < 13; i++) stops.push(Object.assign(zAt("บางแค", i), { cbm: 0.5 }));
  const r = P.planTrips(stops, { origin: WH2 });
  assert.equal(r.trips.length, 2);
  const n = r.trips.map((t) => t.stops.length).sort((a, b) => a - b);
  assert.ok(n[0] >= 6, "คันที่จุดน้อยสุดต้องไม่โดดเดี่ยว ได้ " + n.join(" + "));
});

ok("🪤 เขตใกล้โกดังที่มุมเพี้ยน ไม่ถูกแยกอีกแล้ว (ของเดิมเรียงตามมุม = ตลิ่งชัน 63° vs บางกรวย 38°)", () => {
  const stops = [];
  for (let i = 0; i < 3; i++) { stops.push(zAt("ตลิ่งชัน", i)); stops.push(zAt("บางกรวย", i)); }
  const r = P.planTrips(stops, { origin: WH2 });
  assert.equal(r.trips.length, 1, "6 จุดเบาๆ ในย่านเดียวกัน ต้องได้เที่ยวเดียว");
});


console.log("\n🧭 สมุดเขต — \"ติดกัน\" ดูขอบเขตจริงบนแมพ (กติกาภูม 11/12 รอบ 2)");

/* 🔑 เทสชุดนี้ใช้ **สมุดเขตจริง** (district-near.json) + หมุดกลางเขตจริง
   ⇒ ถ้าวันไหนขอบเขตหรือสมุดเพี้ยน เทสชุดนี้จะร้องก่อนใครบนจอ */
const NBOOK = require("./district-near.json");
const NLIB = require("./district-near");
const nIdx = NLIB.openBook(NBOOK);
/** จุดสมมุติที่อยู่กลางเขตนั้นจริง · i = ขยับเล็กน้อยไม่ให้ทับกัน */
function dAt(name, prov, i) {
  const r = nIdx.find(name, prov);
  if (!r) throw new Error("ไม่มีเขต " + name + " ในสมุด");
  return {
    pr: name + (i || 0), zone: name,
    lat: r.lat + (i || 0) * 0.002, lng: r.lng + (i || 0) * 0.002,
    district: name, province: prov,
    items: [{ tracking: name + (i || 0) }], boxes: 1, weightKg: 30, cbm: 0.1,
  };
}
/* เพดานชั่วโมงกว้างในเทสชุดนี้ — กำลังทดสอบ "เขตไหนอยู่ด้วยกัน" ไม่ใช่ "เที่ยวยาวแค่ไหน"
   (เขตฝั่งตะวันออกไกลจากโกดังสมุทรสาครมาก ถ้าไม่ปลดเพดาน จะโดนตัดด้วยเวลาแทน) */
const BOOKED = { origin: WH2, districtBook: NBOOK, maxHours: 999 };
const PLAIN = { origin: WH2, maxHours: 999 };

ok("🔑 ขอบเขตชนกันแต่ไกลกว่า 12 กม. ก็ไปเที่ยวเดียวกัน — หนองจอก ↔ ลาดกระบัง (13.9 กม.)", () => {
  const stops = [dAt("หนองจอก", "กรุงเทพมหานคร", 0), dAt("ลาดกระบัง", "กรุงเทพมหานคร", 0)];
  assert.ok(together(P.planTrips(stops, BOOKED), "หนองจอก", "ลาดกระบัง"), "มีสมุด = ต้องอยู่ด้วยกัน");
  assert.ok(!together(P.planTrips(stops, PLAIN), "หนองจอก", "ลาดกระบัง"), "ไม่มีสมุด = ระยะ 13.9 เกิน 12 ⇒ แยก");
});
ok("🔑 กทม.ชั้นนอกพ่วงจังหวัดรอบๆ ได้ — ทุ่งครุ ↔ พระประแดง (สมุทรปราการ)", () => {
  const stops = [dAt("ทุ่งครุ", "กรุงเทพมหานคร", 0), dAt("พระประแดง", "สมุทรปราการ", 0)];
  assert.ok(together(P.planTrips(stops, BOOKED), "ทุ่งครุ", "พระประแดง"));
});
ok("🔑 เขตใหญ่ขอบชนกัน 20 กม. ก็ยังพ่วง — บางขุนเทียน ↔ เมืองสมุทรสาคร", () => {
  const stops = [dAt("บางขุนเทียน", "กรุงเทพมหานคร", 0), dAt("เมืองสมุทรสาคร", "สมุทรสาคร", 0)];
  assert.ok(together(P.planTrips(stops, BOOKED), "บางขุนเทียน", "เมืองสมุทรสาคร"));
});
ok("🔑 คนละฟากเมืองยังแยก แม้ปลดเส้นระยะกว้างถึง 40 กม. — บางขุนเทียน ↔ ตลิ่งชัน", () => {
  const stops = [dAt("บางขุนเทียน", "กรุงเทพมหานคร", 0), dAt("ตลิ่งชัน", "กรุงเทพมหานคร", 0)];
  const wide = Object.assign({ nearKm: 40 }, BOOKED);
  assert.ok(!together(P.planTrips(stops, wide), "บางขุนเทียน", "ตลิ่งชัน"),
    "ภูม: *'บางขึนเทียน แล้วไปส่งตลิ่งชันอีกมันคนละฟากกันเลยนะ'*");
  /* ไม่มีสมุด = ระยะอย่างเดียว ⇒ 20.4 กม. < 40 ⇒ รวมกัน (นี่คือ 'วิธีเดียว' ที่ภูมบอกว่าอย่าใช้) */
  assert.ok(together(P.planTrips(stops, { origin: WH2, maxHours: 999, nearKm: 40 }), "บางขุนเทียน", "ตลิ่งชัน"));
});
ok("ห่าง 2 เขตแต่ยังไม่ไกล = พ่วงได้ · ไกลเกินก็แยก (บางเขน↔ปากเกร็ด 15.7 vs ธัญบุรี↔ปากเกร็ด 30.9)", () => {
  const a = [dAt("บางเขน", "กรุงเทพมหานคร", 0), dAt("ปากเกร็ด", "นนทบุรี", 0)];
  const b = [dAt("ธัญบุรี", "ปทุมธานี", 0), dAt("ปากเกร็ด", "นนทบุรี", 0)];
  assert.ok(together(P.planTrips(a, BOOKED), "บางเขน", "ปากเกร็ด"));
  assert.ok(!together(P.planTrips(b, BOOKED), "ธัญบุรี", "ปากเกร็ด"));
});
ok("ทุกเที่ยวพ่วงเหตุผลที่ตัดโซน (zoneNote) ให้คนตรวจอ่าน", () => {
  const stops = [dAt("บางขุนเทียน", "กรุงเทพมหานคร", 0), dAt("ตลิ่งชัน", "กรุงเทพมหานคร", 0)];
  const r = P.planTrips(stops, BOOKED);
  assert.ok(r.trips.length >= 2, "ต้องแยกก่อนถึงจะมีเหตุผล");
  const notes = r.trips.map((t) => t.zoneNote).filter(Boolean);
  assert.ok(notes.length >= 1, "ต้องมีอย่างน้อย 1 เที่ยวที่บอกเหตุ");
  assert.ok(/คนละฟาก|เขต/.test(notes.join(" ")), "เหตุผลต้องอ่านรู้เรื่อง: " + notes.join(" | "));
});
ok("🪤 สมุดหาย/พัง = ไม่ล้ม กลับไปใช้ระยะอย่างเดียว", () => {
  const stops = [dAt("บางแค", "กรุงเทพมหานคร", 0), dAt("ภาษีเจริญ", "กรุงเทพมหานคร", 0)];
  for (const bad of [null, {}, { "เขต": null }, { "เขต": {} }]) {
    const r = P.planTrips(stops, { origin: WH2, maxHours: 999, districtBook: bad });
    assert.equal(r.trips.length, 1, "สมุดพังแบบ " + JSON.stringify(bad) + " ก็ยังต้องจัดได้");
  }
});
ok("🪤 ที่อยู่ไม่มีชื่อเขต (กรอกไม่ครบ) ยังจัดได้ด้วยระยะ", () => {
  const a = dAt("บางแค", "กรุงเทพมหานคร", 0);
  const b = dAt("ภาษีเจริญ", "กรุงเทพมหานคร", 0);
  delete a.district; delete a.province;
  const r = P.planTrips([a, b], BOOKED);
  assert.equal(r.trips.length, 1);
});
ok("บีบรัศมีโซนได้ถ้าอยากให้โซนแคบลง (zoneRadiusKm)", () => {
  const stops = [dAt("บางขุนเทียน", "กรุงเทพมหานคร", 0), dAt("เมืองสมุทรสาคร", "สมุทรสาคร", 0)];
  assert.ok(together(P.planTrips(stops, BOOKED), "บางขุนเทียน", "เมืองสมุทรสาคร"));
  const tight = Object.assign({ zoneRadiusKm: 10 }, BOOKED);
  assert.ok(!together(P.planTrips(stops, tight), "บางขุนเทียน", "เมืองสมุทรสาคร"));
});
ok("ตั้งต้นไม่จำกัดรัศมี — จุดเรียงยาวทางเดียวกันยังเป็นเที่ยวเดียว", () => {
  const far = [];
  for (let i = 1; i <= 6; i++) far.push({ pr: "P" + i, zone: "ยาว", lat: WH2.lat + 0.08 * i, lng: WH2.lng + 0.01 * i,
    items: [{ tracking: "T" + i }], boxes: 1, weightKg: 10, cbm: 0.05 });
  assert.equal(P.planTrips(far, { origin: WH2, maxHours: 999 }).trips.length, 1);
});

console.log("\n  " + pass + " ผ่าน · " + fail + " ไม่ผ่าน\n");
process.exit(fail ? 1 : 0);
