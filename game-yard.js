// ============================================================
// 🏭 ลานอู่ — ใครยืนโซนไหน ทำท่าอะไร (ภูม 2026-12-29)
//
// ภูม: *"เอาตามแผนก ตามตำแหน่งอะ เช่น เวทูเป็นโกดัง+เช็คเกอร์ ตัวละครในเกม
//        ก็จะยืนอยู่ในโกดัง หรือเดินแถวโกดังไรงี้อะ ส่วนคนขับ ก็จะเดินอยู่ที่รถ
//        เดินอยู่บริเวณรถตัวเองไรงี้อะ"*
//
// 🔑 ตัวตัดสินตัวเดียว — จอวาดตามที่ไฟล์นี้บอก ไม่คิดเอง
//    (ก๊อปเงื่อนไขไว้ในจอ = วันไหนเพิ่มตำแหน่งใหม่ จะมีที่ที่ลืมแก้)
//
// 🪤 ไม่ใช้ GPS ไม่เดาจากเวลา — ภูมสั่งว่า *"ไม่ๆไม่ต้องขนาดใช้ gps"*
//    ตำแหน่งในลาน = แผนก/ตำแหน่งในทะเบียน `bot_staff` (มี department · position · roles อยู่แล้ว)
// ============================================================

/** 🗺 โซนในลาน — เรียงตามผังที่ภูมวาด (บน → ล่าง) */
const ZONES = [
  { id: "manager", th: "โต๊ะผู้จัดการ", en: "MANAGER" },
  { id: "receiving", th: "จุดตรวจรับ", en: "RECEIVING & INSPECTION" },
  { id: "admin", th: "เคาน์เตอร์ประสานงาน", en: "ADMIN DESK" },
  { id: "racks", th: "ชั้นวางของ", en: "PARTS & RACKS STORAGE" },
  { id: "bays", th: "ลานรถ", en: "TUNING BAYS" },
];

const ZONE_IDS = ZONES.map((z) => z.id);

/**
 * 🧍 ท่าของตัวละคร — ชื่อชุดรูปใน `game-art/char/`
 * เฟรมเดิน (`walk-1..4`) ใช้ร่วมกันทุกคน ท่านี้บอกแค่ "ตอนยืนอยู่กับที่ทำอะไร"
 */
const POSES = {
  check: { files: ["note", "clip", "write", "hold-tab"], th: "เช็คของ" },
  lift: { files: ["kneel-box", "carry-2", "carry-3", "carry-1"], th: "ยกกล่อง" },
  crate: { files: ["crate-a", "crate-b", "crate-c", "clip"], th: "ถือลัง" },
  tool: { files: ["tyre-b", "tyre-c", "tyre-d", "tyre-a"], th: "ซ่อมรถ" },
  tab: { files: ["sit-pc", "hold-tab", "write", "note"], th: "ดูงาน" },
  wave: { files: ["hi", "drive", "sit-chair", "hold-tab"], th: "ทักทาย" },
  idle: { files: ["idle-shirt-a", "idle-shirt-b", "idle-shirt-c", "idle-shirt-d"], th: "ยืนรอ" },
};

/**
 * 🚶 ท่าเดิน — ภูม 2026-12-30: *"ตัดทำเป็นท่าเดินให้มันดูสมจริง ดูสมูท"*
 *
 * 3 ชุดเสื้อต่างกัน แต่ละคนได้ชุดคงที่ตามชื่อผู้ใช้ ⇒ ทีมดูไม่เหมือนโคลนกัน
 * 🪤 ลำดับต้องเป็นวงจรก้าว (ขวานำ → ซ้ายนำ → ขวานำ → ขาชิด) ไม่งั้นเดินกระตุก
 */
const WALK_SETS = [
  ["walk-a-1", "walk-a-2", "walk-a-3", "walk-a-4"],   /* แจ็คเก็ตน้ำตาล */
  ["walk-b-1", "walk-b-2", "walk-b-3", "walk-b-4"],   /* แจ็คเก็ตดำ */
  ["walk-c-1", "walk-c-2", "walk-c-3", "walk-c-4"],   /* ฮู้ดดี้ */
];
const WALK = WALK_SETS[0];

/** 📦 ท่าเดินถือกล่อง — ใช้ตอนคนโกดังขนของ */
const WALK_CARRY = ["carry-1", "carry-2", "carry-3", "carry-4"];

/** ข้อความของคน (ตำแหน่ง + แผนก + บทบาท) รวมเป็นก้อนเดียวสำหรับค้นคำ */
function textOf(staff) {
  const s = staff || {};
  const roles = Array.isArray(s.roles) ? s.roles.join(" ") : String(s.roles || "");
  return [s.position, s.department, roles].map((x) => String(x || "")).join(" ");
}

function isDriver(staff) {
  return /คนขับ|ขับรถ|driver/i.test(textOf(staff));
}

function isChecker(staff) {
  return /เช็คเกอร์|เช็คของ|ตรวจรับ|checker/i.test(textOf(staff));
}

function isWarehouse(staff) {
  const t = textOf(staff);
  const dep = String((staff || {}).department || "").trim().toUpperCase();
  return dep === "WAREHOUSE" || /โกดัง|คลัง|warehouse|แพ็ค|แพค|pack/i.test(t);
}

function isTech(staff) {
  return /ITDT|ไอที|ช่าง|technician/i.test(textOf(staff));
}

/** 🪟 ผู้จัดการ/หัวหน้างาน — มีโต๊ะของตัวเองหลังกระจก มองเห็นทั้งลาน */
function isManager(staff) {
  return /ผู้จัดการ|ผจก|หัวหน้า|manager|supervisor|ITDT/i.test(textOf(staff));
}

/** 💻 ธุรการ/ประสานงาน — นั่งเคาน์เตอร์กลางลาน */
function isAdminDesk(staff) {
  return /ธุรการ|ประสานงาน|แอดมิน|คีย์ข้อมูล|coordinator|admin desk/i.test(textOf(staff));
}

/**
 * 📍 คนนี้ยืนโซนไหน ทำท่าอะไร
 *
 * ลำดับการตัดสิน (บนชนะล่าง) — คนที่เป็นหลายอย่างยืนที่ "งานหลัก" ของตัวเอง
 *   1. คนขับ → ลานรถ (ข้างรถตัวเอง)
 *   2. เช็คเกอร์ → จุดตรวจรับ
 *   3. โกดัง → ชั้นวางของ
 *   4. ทีมระบบ/ช่าง → จุดตรวจรับ (ที่มีเครื่องมือ)
 *   5. ที่เหลือ → ชั้นวางของ (ยืนรอ)
 *
 * 🏷 `also` = งานอีกอย่างที่เขาทำ — ขึ้นเป็นป้ายเล็กใต้ชื่อ
 *    (ภูม: *"เวทูเป็นโกดัง+เช็คเกอร์"* ⇒ ยืนที่งานหลัก แต่บอกให้รู้ว่าทำอะไรอีก)
 */
function spotOf(staff) {
  const s = staff || {};
  const driver = isDriver(s), checker = isChecker(s), wh = isWarehouse(s);
  const tech = isTech(s), boss = isManager(s), desk = isAdminDesk(s);
  const also = [];
  if (driver && (checker || wh)) also.push(checker ? "เช็คเกอร์" : "โกดัง");
  else if (boss && (wh || checker)) also.push(checker ? "เช็คเกอร์" : "โกดัง");
  else if (checker && wh) also.push("โกดัง");
  else if (desk && wh) also.push("โกดัง");
  else if (tech && (wh || checker)) also.push("ทีมระบบ");

  if (driver) return { zone: "bays", pose: "wave", also };
  if (boss) return { zone: "manager", pose: "tab", also };
  if (desk) return { zone: "admin", pose: "check", also };
  if (checker) return { zone: "receiving", pose: "check", also };
  if (wh) return { zone: "racks", pose: "crate", also };
  if (tech) return { zone: "receiving", pose: "tab", also };
  return { zone: "racks", pose: "idle", also };
}

/**
 * 👕 เสื้อของใครของมัน — คงที่ตลอด ไม่สุ่มใหม่ทุกครั้งที่เปิดจอ
 * (คนเดิมเปลี่ยนชุดทุกครั้ง = จำกันไม่ได้ว่าใครเป็นใคร)
 */
function skinOf(login, pose) {
  const files = (POSES[pose] || POSES.idle).files;
  let h = 0;
  const s = String(login || "");
  for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) % 100000;
  return files[h % files.length];
}

/** 🚶 เฟรมเดินของคนนี้ — เริ่มคนละจังหวะ จะได้ไม่เดินพร้อมกันเป๊ะทั้งลาน */
function walkOf(login) {
  let h = 0;
  const s = String(login || "");
  for (let i = 0; i < s.length; i++) h = (h * 17 + s.charCodeAt(i)) % 100000;
  const files = WALK_SETS[h % WALK_SETS.length];
  return { files: files.slice(), offset: h % files.length, delayMs: (h % 7) * 180 };
}

/**
 * 🏭 จัดคนทั้งทีมลงลาน
 *
 * @param staffList ทะเบียนพนักงานที่เปิดใช้งาน
 * @param work      สรุปงานวันนี้ (`summarizeWorkDay`) — ไม่มีก็วาดลานเปล่าได้
 * @returns โซนพร้อมคน + ช่องรถของคนขับ
 */
function yardOf(staffList, work) {
  const people = (Array.isArray(staffList) ? staffList : []).filter((s) => s && s.active !== false);
  const wh = new Map();
  for (const w of (work && work.warehouse) || []) wh.set(String(w.login || ""), w);
  const runByDriver = new Map();
  for (const r of (work && work.driverRuns) || []) {
    const k = String(r.driver || "");
    if (!k) continue;
    const old = runByDriver.get(k);
    /* คนเดียวหลายรอบ = รวมเป็นช่องเดียว ไม่ใช่หลายช่อง */
    if (!old) runByDriver.set(k, { ...r, runIds: [r.runId] });
    else {
      old.stops += r.stops; old.doneStops += r.doneStops;
      old.stopsWithPhoto += r.stopsWithPhoto;
      old.allDone = old.allDone && r.allDone;
      old.allPhotos = old.allPhotos && r.allPhotos;
      old.runIds.push(r.runId);
    }
  }

  const byZone = new Map(ZONE_IDS.map((z) => [z, []]));
  for (const s of people) {
    const spot = spotOf(s);
    const login = String(s.login || "");
    const w = wh.get(login) || null;
    const run = runByDriver.get(login) || null;
    byZone.get(spot.zone).push({
      login,
      name: String(s.nickname || s.name || login).trim(),
      zone: spot.zone,
      zoneTh: (ZONES.find((z) => z.id === spot.zone) || {}).th || "",
      pose: spot.pose,
      also: spot.also,
      skin: skinOf(login, spot.pose),
      walk: walkOf(login),
      boxes: w ? w.boxes : 0,
      jobs: w ? w.jobs : 0,
      run: run
        ? {
            runIds: run.runIds,
            stops: run.stops,
            doneStops: run.doneStops,
            stopsWithPhoto: run.stopsWithPhoto,
            allDone: run.allDone,
            allPhotos: run.allPhotos,
            lamp: lampOf(run),
          }
        : null,
    });
  }

  for (const [zid, list] of byZone.entries()) {
    /* 🅿️ ลานรถ: ช่องประจำ — เรียงตามรหัสล็อกอิน คนเดิมอยู่ช่องเดิมทุกวัน
       (เรียงตามปริมาณงาน = วันนี้ช่อง 1 พรุ่งนี้ช่อง 3 ⇒ จำกันไม่ได้) */
    if (zid === "bays") { list.sort((a, b) => a.login.localeCompare(b.login)); continue; }
    /* โซนอื่น: คนที่ทำงานวันนี้ขึ้นก่อน */
    list.sort((a, b) => {
      const aw = (a.run ? a.run.stops : 0) + a.boxes, bw = (b.run ? b.run.stops : 0) + b.boxes;
      if (aw !== bw) return bw - aw;
      return a.name.localeCompare(b.name, "th");
    });
  }

  return ZONES.map((z) => ({ ...z, people: byZone.get(z.id) || [] }));
}

/**
 * 🚦 ไฟสัญญาณบนช่องรถ — ใช้รูปใน `game-art/fx/lamp-*.png`
 *   ทอง  = ส่งครบ + ถ่ายรูปครบ (เต็มสิบ)
 *   เขียว = ส่งครบแล้ว แต่รูปยังไม่ครบ
 *   เหลือง = กำลังส่ง
 *   แดง  = รับงานแล้วแต่ยังไม่ปิดสักจุด
 */
function lampOf(run) {
  const r = run || {};
  const stops = Number(r.stops) || 0, done = Number(r.doneStops) || 0;
  if (stops > 0 && done >= stops) return r.allPhotos ? "gold" : "green";
  if (done > 0) return "amber";
  return "red";
}

/**
 * 📍 จุดยืนบนผังอู่ — หน่วยเป็น % ของรูป `game-art/bg/yard.jpg` (756 x 1344)
 *
 * ภูม 2026-12-29 วาดผังมาให้เอง ⇒ จอใช้รูปนั้นเป็นพื้น แล้ววางตัวละครทับตามพิกัดนี้
 * 🪤 ย้ายของในผังเมื่อไหร่ ต้องมาขยับเลขที่นี่ที่เดียว (จออ่านจากตัวตัดสิน ไม่เขียนเลขเอง)
 */
const SPOTS = {
  /* 🪟 โต๊ะผู้จัดการมุมขวาบน หลังกระจก — เห็นทั้งช่องรับรถและลานโกดัง */
  manager: [{ x: 81, y: 24 }],
  /* ช่องตรวจรับ A01 · A02 — ยืนข้างลิฟต์ */
  receiving: [{ x: 43, y: 28 }, { x: 65.5, y: 28 }],
  /* 💻 เคาน์เตอร์ประสานงานกลางลาน (จอคอม + วิทยุ) */
  admin: [{ x: 47, y: 52 }],
  /* ทางเดินระหว่างชั้นวาง */
  racks: [{ x: 26, y: 48 }, { x: 73, y: 47 }, { x: 26, y: 60 }, { x: 73, y: 59 }],
  /* หน้าช่องจอด BAY 01-04 — ยืนบนพื้นโล่ง ไม่ทับรถ */
  bays: [{ x: 17.5, y: 94 }, { x: 36, y: 92 }, { x: 55.5, y: 94 }, { x: 78, y: 92 }],
};

/**
 * 🚶 เส้นทางเดินของแต่ละโซน — จุดที่ตัวละครแวะเดินไปมาระหว่างวัน
 *
 * ภูม 2026-12-30: *"ตั้ง Waypoint แวะเดินตรวจชั้นวางเป็นพักๆ จะเนียนกว่า"*
 * 🪤 ยืนนิ่งทั้งวัน = ดูเหมือนรูปติดผนัง · เดินมั่วทั้งลาน = ดูไม่ออกว่าใครทำงานอะไร
 *    ⇒ เดินเฉพาะในโซนงานของตัวเอง แล้วกลับมาที่จุดประจำ
 */
const ROUTES = {
  /* 🪟 ผู้จัดการ — ออกจากโต๊ะมาเดินตรวจชั้นวางเป็นพักๆ (ภูมสั่งไว้) */
  manager: [{ x: 72, y: 38 }, { x: 58, y: 55 }],
  /* ช่องตรวจรับ — เดินระหว่างช่อง A01 กับ A02 */
  receiving: [{ x: 54, y: 31 }, { x: 50, y: 25 }],
  /* 💻 แอดมิน — ลุกจากเคาน์เตอร์ไปส่งของเข้าชั้นวาง แล้วกลับมานั่ง */
  admin: [{ x: 38, y: 58 }, { x: 60, y: 55 }],
  /* ชั้นวางของ — เดินตามทางเดินขึ้นลง ตรวจของบนชั้น */
  racks: [{ x: 26, y: 63 }, { x: 43, y: 45 }, { x: 73, y: 62 }],
  /* ลานรถ — เดินหน้าช่องจอด เช็ครถก่อนออกงาน */
  bays: [{ x: 46, y: 95 }, { x: 64, y: 94 }],
};

/**
 * คนนี้เดินไปไหนได้บ้าง (จุดประจำ + จุดแวะ)
 * 🔒 คนที่ไม่มีงานวันนี้ไม่เดิน — ยืนรอที่จุดประจำ จะได้ดูออกว่าใครทำงานอยู่
 */
function routeOf(zone, i, busy) {
  const home = placeOf(zone, i);
  if (!busy) return [home];
  const stops = ROUTES[zone] || [];
  if (!stops.length) return [home];
  /* คนละคนแวะคนละจุด จะได้ไม่เดินตามกันเป็นขบวน */
  const pick = stops[i % stops.length];
  return [home, pick];
}

/** 🚦 ไฟสถานะใต้ป้าย BAY — ช่องละดวง เรียงซ้ายไปขวา */
const LAMP_SPOTS = [{ x: 8.5, y: 96.7 }, { x: 25.5, y: 96.7 }, { x: 44.5, y: 96.7 }, { x: 64, y: 96.7 }];

/**
 * คนที่ `i` ในโซนนั้นยืนตรงไหน
 * 🪤 คนเยอะกว่าจุดที่วางไว้ = วนใช้จุดเดิมแต่ขยับออกข้าง ไม่ใช่ซ้อนทับกันสนิท
 */
function placeOf(zone, i) {
  const list = SPOTS[zone] || SPOTS.racks;
  const base = list[i % list.length];
  const round = Math.floor(i / list.length);
  if (!round) return { x: base.x, y: base.y };
  /* รอบถัดไปขยับเฉียงออกไป จะได้ยังเห็นว่ามีหลายคน */
  return { x: base.x + round * 5.5, y: base.y + round * 2.2 };
}

module.exports = {
  ZONES, ZONE_IDS, POSES, WALK, WALK_SETS, WALK_CARRY,
  isDriver, isChecker, isWarehouse, isTech, isManager, isAdminDesk,
  SPOTS, LAMP_SPOTS, ROUTES, placeOf, routeOf, spotOf, skinOf, walkOf, yardOf, lampOf,
};
