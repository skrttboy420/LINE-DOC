/**
 * เทสลานอู่ — ใครยืนโซนไหน
 * 🪤 ประเด็นหลัก: คนที่เป็นหลายอย่าง (โกดัง+เช็คเกอร์) ต้องยืนที่เดียว ไม่โคลนตัว
 */
"use strict";
const assert = require("assert");
const Y = require("./game-yard");

let n = 0;
const ok = (name, fn) => { fn(); n++; console.log("  ✓ " + name); };
const zoneOf = (yard, id) => yard.find((z) => z.id === id);
const nameIn = (yard, id) => zoneOf(yard, id).people.map((p) => p.name);

ok("ลานมี 5 โซน เรียงบนลงล่างตามผัง", () => {
  assert.deepEqual(Y.ZONE_IDS, ["manager", "receiving", "admin", "racks", "bays"]);
  assert.equal(Y.ZONES[4].en, "TUNING BAYS");
});

ok("คนขับยืนที่ลานรถ", () => {
  assert.equal(Y.spotOf({ position: "พนักงานขับรถ" }).zone, "bays");
  assert.equal(Y.spotOf({ position: "คนขับรถส่งของ" }).zone, "bays");
  assert.equal(Y.spotOf({ position: "Driver" }).zone, "bays");
  assert.equal(Y.spotOf({ roles: ["driver"] }).zone, "bays");
});

ok("เช็คเกอร์ยืนที่จุดตรวจรับ", () => {
  const s = Y.spotOf({ department: "WAREHOUSE", position: "เช็คเกอร์" });
  assert.equal(s.zone, "receiving");
  assert.equal(s.pose, "check");
});

ok("โกดังยืนที่ชั้นวางของ", () => {
  assert.equal(Y.spotOf({ department: "WAREHOUSE", position: "พนักงานคลัง" }).zone, "racks");
  assert.equal(Y.spotOf({ position: "แพ็คของ" }).zone, "racks");
});

/* 🪟 ภูม 2026-12-30: ผู้จัดการมีโต๊ะของตัวเองหลังกระจกมุมขวาบน */
ok("ผู้จัดการอยู่โต๊ะตัวเอง ถือแท็บเล็ต", () => {
  const s = Y.spotOf({ department: "ITDT", position: "โปรแกรมเมอร์" });
  assert.equal(s.zone, "manager");
  assert.equal(s.pose, "tab");
  assert.equal(Y.spotOf({ position: "ผู้จัดการคลังสินค้า" }).zone, "manager");
  assert.equal(Y.spotOf({ position: "หัวหน้าโกดัง" }).zone, "manager", "หัวหน้าชนะโกดัง");
});

/* 💻 ภูม: เคาน์เตอร์ประสานงานกลางลาน */
ok("ธุรการ/ประสานงานอยู่เคาน์เตอร์", () => {
  assert.equal(Y.spotOf({ position: "ธุรการประสานงาน" }).zone, "admin");
  assert.equal(Y.spotOf({ position: "แอดมิน" }).zone, "admin");
  assert.equal(Y.spotOf({ department: "WAREHOUSE", position: "ธุรการ" }).also[0], "โกดัง");
});

ok("ไม่รู้ตำแหน่ง = ยืนรอที่ชั้นวาง ไม่หายไปจากลาน", () => {
  const s = Y.spotOf({ login: "x" });
  assert.equal(s.zone, "racks");
  assert.equal(s.pose, "idle");
  assert.equal(Y.spotOf(null).zone, "racks");
});

/* 🪤 ข้อสำคัญ — ภูม: *"เวทูเป็นโกดัง+เช็คเกอร์"* */
ok("คนทำหลายอย่างยืนที่งานหลักที่เดียว + มีป้ายบอกงานอีกอย่าง", () => {
  const s = Y.spotOf({ department: "WAREHOUSE", position: "เช็คเกอร์" });
  assert.equal(s.zone, "receiving");
  assert.deepEqual(s.also, ["โกดัง"]);

  const d = Y.spotOf({ department: "WAREHOUSE", position: "คนขับรถ · เช็คเกอร์" });
  assert.equal(d.zone, "bays", "คนขับชนะ — ยืนข้างรถตัวเอง");
  assert.deepEqual(d.also, ["เช็คเกอร์"]);
});

ok("เสื้อของใครของมัน เรียกกี่ครั้งก็ได้ตัวเดิม", () => {
  const a = Y.skinOf("admin_tuu", "check");
  assert.equal(Y.skinOf("admin_tuu", "check"), a);
  assert.ok(Y.POSES.check.files.includes(a));
  /* ท่าไม่รู้จัก = ยืนเฉย ไม่พัง */
  assert.ok(Y.POSES.idle.files.includes(Y.skinOf("x", "ไม่มีท่านี้")));
});

ok("เดินเริ่มคนละจังหวะ จะได้ไม่เดินพร้อมกันทั้งลาน", () => {
  const a = Y.walkOf("admin_tuu"), b = Y.walkOf("admin_keetar");
  assert.equal(a.files.length, 4, "ต้องครบวงจรก้าว 4 เฟรม");
  assert.ok(Y.WALK_SETS.some((w) => w.join() === a.files.join()), "ต้องเป็นชุดที่มีจริง");
  assert.equal(Y.walkOf("admin_tuu").offset, a.offset, "คนเดิมจังหวะเดิม");
  assert.deepEqual(Y.walkOf("admin_tuu").files, a.files, "คนเดิมเสื้อเดิม");
  assert.ok(a.offset !== b.offset || a.delayMs !== b.delayMs, "คนละคนต้องไม่ตรงกันเป๊ะ");
});

/* 🚶 ภูม 2026-12-30: *"ตัดทำเป็นท่าเดินให้มันดูสมจริง ดูสมูท"* */
ok("ทีมไม่ได้ใส่เสื้อแบบเดียวกันหมด", () => {
  assert.ok(Y.WALK_SETS.length >= 3, "ต้องมีหลายชุด");
  const got = new Set(["tuu", "om", "poom", "nil", "kee", "bom", "ben", "pab"].map((l) => Y.walkOf(l).files[0]));
  assert.ok(got.size >= 2, "ทีม 8 คนต้องไม่ได้ชุดเดียวกันหมด");
  Y.WALK_SETS.forEach((w) => assert.equal(w.length, 4));
});

ok("ไฟบนช่องบอกสถานะรอบ", () => {
  assert.equal(Y.lampOf({ stops: 8, doneStops: 8, allPhotos: true }), "gold");
  assert.equal(Y.lampOf({ stops: 8, doneStops: 8, allPhotos: false }), "green");
  assert.equal(Y.lampOf({ stops: 12, doneStops: 5 }), "amber");
  assert.equal(Y.lampOf({ stops: 12, doneStops: 0 }), "red");
  assert.equal(Y.lampOf(null), "red");
});

ok("จัดคนลงลานครบทุกคน ไม่ตกหล่น", () => {
  const staff = [
    { login: "a", nickname: "เอ", department: "WAREHOUSE", position: "พนักงานคลัง" },
    { login: "tuu", nickname: "ตู่", department: "WAREHOUSE", position: "เช็คเกอร์" },
    { login: "kee", nickname: "กีตาร์", position: "พนักงานขับรถ" },
  ];
  const yard = Y.yardOf(staff, null);
  assert.deepEqual(nameIn(yard, "racks"), ["เอ"]);
  assert.deepEqual(nameIn(yard, "receiving"), ["ตู่"]);
  assert.deepEqual(nameIn(yard, "bays"), ["กีตาร์"]);
});

ok("คนที่ปิดใช้งานแล้วไม่โผล่ในลาน", () => {
  const yard = Y.yardOf([{ login: "z", nickname: "ซี", active: false }], null);
  assert.equal(yard.reduce((s, z) => s + z.people.length, 0), 0);
});

ok("งานวันนี้ไหลเข้าตัวละคร", () => {
  const staff = [
    { login: "a", nickname: "เอ", department: "WAREHOUSE", position: "พนักงานคลัง" },
    { login: "kee", nickname: "กีตาร์", position: "พนักงานขับรถ" },
  ];
  const work = {
    warehouse: [{ login: "a", boxes: 142, jobs: 9 }],
    driverRuns: [{ runId: 5, driver: "kee", stops: 12, doneStops: 5, stopsWithPhoto: 5, allDone: false, allPhotos: false }],
  };
  const yard = Y.yardOf(staff, work);
  const a = zoneOf(yard, "racks").people[0];
  assert.equal(a.boxes, 142);
  assert.equal(a.jobs, 9);
  const k = zoneOf(yard, "bays").people[0];
  assert.equal(k.run.stops, 12);
  assert.equal(k.run.doneStops, 5);
  assert.equal(k.run.lamp, "amber");
});

/* 🪤 คนเดียววิ่ง 2 รอบ = ช่องเดียว ไม่ใช่ 2 ช่อง */
ok("คนขับหลายรอบรวมเป็นช่องเดียว ยอดบวกกัน", () => {
  const work = {
    driverRuns: [
      { runId: 1, driver: "kee", stops: 5, doneStops: 5, stopsWithPhoto: 5, allDone: true, allPhotos: true },
      { runId: 2, driver: "kee", stops: 4, doneStops: 2, stopsWithPhoto: 1, allDone: false, allPhotos: false },
    ],
  };
  const yard = Y.yardOf([{ login: "kee", nickname: "กีตาร์", position: "คนขับ" }], work);
  const bays = zoneOf(yard, "bays").people;
  assert.equal(bays.length, 1, "ช่องเดียว");
  assert.equal(bays[0].run.stops, 9);
  assert.equal(bays[0].run.doneStops, 7);
  assert.deepEqual(bays[0].run.runIds, [1, 2]);
  assert.equal(bays[0].run.allDone, false, "รอบไหนยังไม่ครบ = ยังไม่ครบ");
  assert.equal(bays[0].run.lamp, "amber");
});

ok("คนที่ทำงานวันนี้อยู่หน้าแถว", () => {
  const staff = [
    { login: "z", nickname: "ซี", department: "WAREHOUSE", position: "คลัง" },
    { login: "a", nickname: "เอ", department: "WAREHOUSE", position: "คลัง" },
  ];
  const yard = Y.yardOf(staff, { warehouse: [{ login: "z", boxes: 90, jobs: 3 }] });
  assert.deepEqual(nameIn(yard, "racks"), ["ซี", "เอ"]);
});

ok("ลานเปล่าไม่พัง", () => {
  assert.equal(Y.yardOf(null, null).length, Y.ZONE_IDS.length);
  assert.equal(Y.yardOf([], { warehouse: null, driverRuns: null }).length, Y.ZONE_IDS.length);
});

/* 🪤 ภูม: ช่องจอดต้องเป็นช่องประจำ ไม่ใช่สลับไปมาตามงานของวันนั้น */
ok("คนขับอยู่ช่องเดิมทุกวัน ไม่ว่างานเยอะหรือน้อย", () => {
  const staff = [
    { login: "kee", nickname: "กีตาร์", position: "คนขับ" },
    { login: "boy", nickname: "บอย", position: "คนขับ" },
  ];
  const dayA = Y.yardOf(staff, { driverRuns: [{ runId: 1, driver: "kee", stops: 20, doneStops: 20, stopsWithPhoto: 20, allDone: true, allPhotos: true }] });
  const dayB = Y.yardOf(staff, { driverRuns: [{ runId: 2, driver: "boy", stops: 30, doneStops: 1, stopsWithPhoto: 0, allDone: false, allPhotos: false }] });
  assert.deepEqual(nameIn(dayA, "bays"), nameIn(dayB, "bays"), "สลับช่อง = จำไม่ได้ว่าใครอยู่ตรงไหน");
});

ok("ทุกคนได้พิกัดบนผัง ช่องจอดไม่ซ้อนกัน", () => {
  assert.equal(Y.LAMP_SPOTS.length, 4, "ไฟครบทุกช่อง");
  const seen = new Set();
  for (let i = 0; i < 4; i++) {
    const at = Y.placeOf("bays", i);
    assert.ok(at.x > 0 && at.x < 100 && at.y > 0 && at.y < 100, "พิกัดต้องอยู่ในผัง");
    seen.add(at.x + "," + at.y);
  }
  assert.equal(seen.size, 4, "4 ช่องต้องอยู่คนละจุด");
  /* คนที่ 5 ขึ้นไป = ขยับออก ไม่ทับคนแรก */
  assert.notDeepEqual(Y.placeOf("bays", 4), Y.placeOf("bays", 0));
  assert.ok(Y.placeOf("ไม่มีโซนนี้", 0).x > 0, "โซนแปลกๆ ต้องไม่พัง");
});

/* 🚶 ภูม: *"ทำไมตัวละครมันไม่ขยับเลยอะ"* — คนมีงานต้องเดิน คนว่างยืนรอ */
ok("คนมีงานวันนี้มีจุดให้เดินไป คนว่างยืนอยู่กับที่", () => {
  const busy = Y.routeOf("racks", 0, true);
  const free = Y.routeOf("racks", 0, false);
  assert.ok(busy.length > 1, "คนมีงานต้องมีจุดแวะ");
  assert.equal(free.length, 1, "คนว่างต้องไม่เดิน");
  assert.deepEqual(busy[0], free[0], "จุดประจำต้องเป็นจุดเดียวกัน");
});

ok("ทุกโซนมีเส้นทางเดิน และจุดแวะอยู่ในผัง", () => {
  Y.ZONE_IDS.forEach(function (z) {
    const r = Y.routeOf(z, 0, true);
    assert.ok(r.length > 1, z + " ไม่มีจุดแวะ");
    r.forEach(function (p) {
      assert.ok(p.x > 0 && p.x < 100 && p.y > 0 && p.y < 100, z + " จุดแวะหลุดออกนอกผัง");
    });
  });
  /* คนละคนแวะคนละจุด จะได้ไม่เดินตามกันเป็นขบวน */
  assert.notDeepEqual(Y.routeOf("racks", 0, true)[1], Y.routeOf("racks", 1, true)[1]);
});

console.log("ลานอู่ ✓ " + n + " ข้อ");
