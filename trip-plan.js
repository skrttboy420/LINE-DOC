// ============================================================
// 🚚 trip-plan.js — "จัดรถอัตโนมัติ" (ภูม 2026-11-23)
//
// ภูม: *"สมมุติ PR นี่บ้านอยู่โซนนี้ แล้วอีก PR อยู่โซนใกล้เคียงกัน คือระบบจับมอบหมายให้
//        อัตโนมัติเลย แต่ไม่ได้กดส่งไปเลย แค่กดแล้วระบบจัดมาให้ดูก่อนว่ามีกี่จุด …
//        ไม่ใช่แค่ระบบจัดเส้นทางให้ว่าควรไปที่ไหนก่อนแค่นั้นนะ"*
//
// ⇒ ของเดิมทำแค่ **เรียงลำดับจุดในเที่ยวเดียว** · ตัวนี้ทำ **แบ่งเป็นหลายเที่ยว** ให้เลย
//   แล้วเอาไปโชว์ให้คนดูก่อน ⇒ **ไม่เขียนฐาน ไม่สั่งงานใคร** คนกดเก็บเองทีละเที่ยว
//
// 🔑 ตัวตัดสินเดียวของทั้งหน้า — ไฟล์นี้ถูกฝังซอร์สลง delivery.html ตอนเสิร์ฟ
//    (แพทเทินเดียวกับ manager-checklist.js) ⇒ เทสในเครื่องกับที่รันบนจอ **เป็นโค้ดบรรทัดเดียวกัน**
//
// 📐 วิธีแบ่ง = "กวาดเป็นซี่พัด" (sweep) จากโกดัง ไม่ใช่สุ่มหรือไล่ใกล้สุด
//    ① วัดมุมของทุกจุดเทียบโกดัง → เรียงตามมุม ⇒ จุดที่มุมติดกัน = อยู่ทางเดียวกันจริง
//    ② ไล่ตามมุม ใส่เข้าเที่ยวจนเต็มพิกัด (กก. / คิว / จำนวนจุด) แล้วขึ้นเที่ยวใหม่
//    ③ ในเที่ยวค่อยเรียง "ใกล้สุดก่อน" (ตัวเดียวกับปุ่มจัดเส้นทาง)
//    🪤 ไล่ใกล้สุดทีเดียวทั้งกองไม่ได้ — มันจะได้เที่ยวที่พุ่งข้ามเมืองไปหยิบจุดที่หลงเหลือ
//
// 🪤 **ลองจิจูดต้องคูณ cos(lat) ก่อนวัดมุม** — ไม่คูณ มุมจะเพี้ยนตามละติจูด
//    (ที่ไทย 1 องศาลองจิจูด ≈ 0.97 ของละติจูด · ไม่คูณแล้วซี่พัดจะบิด)
// ============================================================

/* ── 🚚 งานไหน "รถของเราวิ่งเอง" (ภูม 2026-11-24) ──────────────────────────
 * ภูม: *"รถขนส่งของเราที่วิ่งมันวิ่งเฉพาะเหมาๆ … มันมีแยกส่งตั้งหลายแบบนะ
 *       อันนี้เหมือนแกดึงมาหมดเลย ถูกไหม"* — **ถูก** ของเดิมกรองออกแค่
 *       "รับเองหน้าโกดัง" อย่างเดียว ⇒ งานที่ Flash / Lalamove / J&T / ไปรษณีย์
 *       ไปส่ง ถูกนับเป็นจุดส่ง **และกินน้ำหนัก/คิวในรถเรา** ตอนแนะนำรถ
 *
 * 📏 วัด prod 24/11 — งานบนชั้นที่ถึงไทยแล้ว 892 แถว:
 *      เหมาๆ 407 · รับเองหน้าโกดัง 282 · ขนส่งเอกชนเจ้าอื่น 118 · Pacred Express 75 · Flash 10
 *      ⇒ หน้าวางแผนเคยเห็น 610 งาน ทั้งที่รถเราวิ่งจริง 482
 *
 * 🔑 รหัสยกมาจากตัวตัดสินของ Pacred เอง (`isPacredDriver` ใน /admin/drivers/new)
 *      เหมาๆ = PCSF · PRF     Pacred Express = PCSE · PRE
 *    ภูมเคาะ 24/11: **เอาทั้ง 2 กลุ่ม** (ทั้งคู่คนขับเราขับเอง ต่างกันแค่วิธีคิดราคา)
 *
 * 🪤 **"ไม่มีรหัส" ไม่ใช่ "ไม่ใช่รถเรา"** — prod มี 32 แถวที่ช่องนี้ว่าง
 *    ถ้าเหมาว่าไม่ใช่แล้วตัดทิ้งเงียบๆ = งานที่ลูกค้าจ่ายเงินแล้วหายจากหน้าวางแผน
 *    โดยไม่มีใครรู้ (รูปเดียวกับ "แทรคตกหล่น" ที่เพิ่งไล่กันวันนี้)
 *    ⇒ แยกเป็น "unknown" คืนให้จอบอกคน **ไม่ให้โค้ดเดาแทน** */
const OWN_TRUCK_CARRIERS = ["PCSF", "PRF", "PCSE", "PRE"];

/** "own" = รถเราวิ่ง · "other" = เจ้าอื่นไปส่ง · "unknown" = ไม่มีรหัส ตัดสินไม่ได้ */
/* 🗺 "เขตติดกัน" = ห่างกันไม่เกินกี่ กม. — ภูม 2026-12-11
   *"ถ้าเขตไหนมันอยู่ติดกัน แล้ววันนั้นมีงานที่ต้องไปส่ง ก็จัดให้ไปเส้นทางเดียวกันได้เลย
     แล้วถ้าเกิด ไอ้ 2 จุดนี่ ห่างกัน 2 เขต ก็ให้ไว้ไปโซนอื่นเลยก็ได้"*
   📏 วัดจากกลางเขตจริง (delivery_area_geo): บางแค↔ภาษีเจริญ 3.1 · คลองสามวา↔มีนบุรี 4.7 ·
      ตลิ่งชัน↔บางกรวย 6.7 · มีนบุรี↔ลาดกระบัง 9.9 (ภูมบอกว่า 2 คู่หลังนี้ 'อยู่ใกล้กัน')
   ⇒ 12 กม. = เส้นแบ่ง 'ติดกัน' กับ 'ข้ามเขตไปแล้ว' · ปรับบนจอได้ (opts.nearKm) */
const NEAR_KM = 12;

/* 🗺 รัศมีโซน — เพดานความกว้างของโซน (ภูม 11/12 รอบ 2)
   **ตั้งต้น = ไม่จำกัด (0)** — ของที่คุมความยาวเที่ยวจริงคือ เพดานชั่วโมง + พิกัดรถ
   ซึ่งตรงกับสิ่งที่คนขับเจอจริงกว่า "รัศมีกี่กิโล"
   🪤 เคยตั้ง 25 กม. แล้วลองดู: จุด 6 จุดเรียงยาวทางเดียวกัน (ห่างกันคู่ละ 9 กม.)
      ถูกผ่าเป็นหลายเที่ยวทั้งที่เป็นเส้นทางเดียว ⇒ ผิดเจตนา
      และจำลองกับเขตจริง 39 จุด: ไม่จำกัด = เที่ยวจุดเดียวเหลือ 4 (จำกัด 25 ได้ 5 · ของเดิม 6)
   ⇒ เปิดช่องให้ตั้งเองได้ที่ opts.zoneRadiusKm ถ้าวันไหนอยากบีบโซนให้แคบ */
const ZONE_RADIUS_KM = 0;

/* 🗺 ตัวตัดสิน "เขตติดกันไหม" อยู่ไฟล์ district-near.js — ที่นี่แค่หยิบมาใช้
   Node: require ตรงๆ · บนจอ: delivery-page ฝัง window.DP_NEARLIB + window.DP_NEAR ให้
   🪤 หยิบ **ตอนเรียก** ไม่ใช่ตอนโหลดไฟล์ — ลำดับสคริปต์บนหน้าจะได้ไม่ใช่เรื่องเป็นเรื่องตาย
   🪤 หยิบไม่ได้ = คืน null ⇒ planTrips กลับไปใช้ระยะอย่างเดียว **ไม่ล้มทั้งหน้า**
      (ต่างจาก trip-plan.js เองที่หายแล้วต้องพังเสียงดัง เพราะปุ่มจะกดไม่ติดเงียบๆ) */
function nearLib() {
  try {
    if (typeof module !== "undefined" && typeof require === "function") return require("./district-near");
  } catch (e) { /* ไฟล์หาย = ใช้ระยะอย่างเดียว */ }
  if (typeof window !== "undefined" && window.DP_NEARLIB) return window.DP_NEARLIB;
  return null;
}

function carrierKindOf(code) {
  const c = String(code == null ? "" : code).trim().toUpperCase();
  if (!c) return "unknown";
  return OWN_TRUCK_CARRIERS.indexOf(c) >= 0 ? "own" : "other";
}

/* ── พิกัดรถของบ้านเรา — ตรงกับ src/lib/admin/vehicle-recommendation.ts ของ pacred ──
   🔑 ที่เดียวของระบบบอท: delivery.js กับหน้าจอ **อ่านตัวนี้** ไม่เขียนสูตรเอง */
const VEHICLES = [
  { type: "รถกระบะ", kg: 1800, cbm: 6 },
  { type: "6 ล้อเล็ก", kg: 3500, cbm: 12 },
  { type: "6 ล้อใหญ่", kg: 5000, cbm: 30 },
];
const OVER_VEHICLE = "มากกว่ารถที่กำหนด";

/** รถที่เล็กสุดที่รับของก้อนนี้ได้ — เกินทุกคัน = บอกตรงๆ ว่าเกิน */
function recommendVehicle(kg, cbm) {
  const w = Number(kg) || 0;
  const v = Number(cbm) || 0;
  for (const x of VEHICLES) if (w <= x.kg && v <= x.cbm) return x.type;
  return OVER_VEHICLE;
}

/* 🚚 พิกัดตั้งต้นตอนยังไม่เลือกรถ = คันใหญ่สุด ⇒ เสนอเที่ยวเต็มที่ไว้ก่อน แล้วคนค่อยเลือกรถ
   📍 12 จุด/เที่ยว = ค่าเริ่มต้นที่ **ปรับได้บนจอ** (ภูม 2026-11-23: *"มันบอกไม่ได้ว่าเที่ยวนึงมีกี่จุด"*)
      ⇒ ไม่ฝังเป็นกฎ · ตั้งไว้ให้พอดีงานกล่องแถวปริมณฑล แล้วเลื่อนเองตอนใช้จริง */
const BIG = VEHICLES[VEHICLES.length - 1];
/* ⏱ เพดานเวลาต่อเที่ยว (ภูม 2026-11-24 *"ถ้าวิ่งแบบนี้ คิดว่าคนขับไม่วิ่งแทบทั้งวันเลยหรอ
   ไหนจะรถติดอีก"* — เลือก **ไม่เกิน 8 ชม./เที่ยว**)

   🪤 ของเดิมคุมแค่ จำนวนจุด · กก. · คิว ⇒ **ไม่มีอะไรห้ามเที่ยวยืดออกไปเรื่อยๆ**
      วัดงานจริง 24/11: เที่ยวนึงจบที่ บางบ่อ **ห่างโกดัง 55.7 กม.** แล้ววิ่งกลับเปล่าอีก 55.7
      รวม 155 กม. (เส้นตรง) · 12 จุด

   🛣 **ต้องคิดบนระยะถนนจริง ไม่ใช่เส้นตรง** — เส้นตรงหลอกตัวเอง ถนนจริงแถบ กทม./ปริมณฑล
      ยาวกว่าราว 1.3–1.4 เท่า (ทางเลี้ยว · สะพาน · ทางเดียว) ⇒ ใช้ 1.35
   🚦 ความเร็วเฉลี่ย 25 กม./ชม. = ในเมืองที่มีรถติด (ไม่ใช่ความเร็วบนทางโล่ง)
      **ปรับได้บนจอ** เพราะรถติดแต่ละวัน/แต่ละเส้นไม่เท่ากัน — ไม่ฝังเป็นกฎตายตัว */
const ROAD_FACTOR = 1.35;
const PLAN_DEFAULTS = { maxStops: 12, maxKg: BIG.kg, maxCbm: BIG.cbm, maxHours: 8, kmh: 25, minPerStop: 10 };

const RAD = Math.PI / 180;
const num = (v) => (Number.isFinite(Number(v)) ? Number(v) : 0);
const n2 = (x) => Math.round(num(x) * 100) / 100;
const n3 = (x) => Math.round(num(x) * 1000) / 1000;

/** จุดนี้มีหมุดไหม — 🪤 0,0 ไม่ใช่หมุด แปลว่า "ยังไม่ปัก" (ฐาน pacred ตั้งต้นไว้แบบนั้น) */
function hasGeo(o) {
  const la = Number(o && o.lat);
  const ln = Number(o && o.lng);
  return Number.isFinite(la) && Number.isFinite(ln) && !(la === 0 && ln === 0);
}

/** ระยะทางบนผิวโลก (กม.) */
function haversineKm(a, b) {
  const dLat = (b.lat - a.lat) * RAD;
  const dLng = (b.lng - a.lng) * RAD;
  const s =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(a.lat * RAD) * Math.cos(b.lat * RAD) * Math.sin(dLng / 2) ** 2;
  return 2 * 6371 * Math.asin(Math.sqrt(s));
}

/** มุมจากโกดังไปจุดนั้น (เรเดียน 0..2π · ทิศเหนือ = 0 แล้ววนตามเข็มนาฬิกา) */
function bearingFrom(origin, p) {
  const north = p.lat - origin.lat;
  const east = (p.lng - origin.lng) * Math.cos(((origin.lat + p.lat) / 2) * RAD);
  let a = Math.atan2(east, north);
  if (a < 0) a += 2 * Math.PI;
  return a;
}

const COMPASS = [
  "เหนือ", "ตะวันออกเฉียงเหนือ", "ตะวันออก", "ตะวันออกเฉียงใต้",
  "ใต้", "ตะวันตกเฉียงใต้", "ตะวันตก", "ตะวันตกเฉียงเหนือ",
];
/** ทิศจากมุม — ใช้ตอนไม่รู้ชื่อพื้นที่ (เอาไว้บอกคนอ่านว่าเที่ยวนี้ไปทางไหน) */
function compassOf(rad) {
  return COMPASS[Math.round(num(rad) / (Math.PI / 4)) % 8];
}

const stopKg = (s) => (s.items || []).reduce((n, it) => n + num(it.weightKg), 0);
const stopCbm = (s) => (s.items || []).reduce((n, it) => n + num(it.cbm), 0);
const stopBoxes = (s) => (s.items || []).reduce((n, it) => n + (num(it.boxes) || 1), 0);

/** เรียงจุดในเที่ยว "ใกล้สุดก่อน" จากโกดัง — 🪤 จุดไม่มีหมุดวัดระยะไม่ได้ ⇒ ต่อท้ายตามลำดับที่กดเพิ่ม */
function orderByNearest(stops, origin) {
  const list = (stops || []).slice();
  if (!origin || !hasGeo(origin) || list.length < 2) return list;
  const rest = list.filter(hasGeo);
  const tail = list.filter((s) => !hasGeo(s));
  const out = [];
  let pt = { lat: origin.lat, lng: origin.lng };
  while (rest.length) {
    let bi = 0;
    let bd = Infinity;
    for (let i = 0; i < rest.length; i++) {
      const d = haversineKm(pt, rest[i]);
      if (d < bd) { bd = d; bi = i; }
    }
    pt = { lat: rest[bi].lat, lng: rest[bi].lng };
    out.push(rest.splice(bi, 1)[0]);
  }
  return out.concat(tail);
}

/** ระยะทางทั้งเที่ยว (โกดัง → ทุกจุด → กลับโกดัง) — นับเฉพาะจุดที่มีหมุด */
function routeKm(stops, origin) {
  if (!origin || !hasGeo(origin)) return 0;
  const pts = (stops || []).filter(hasGeo);
  if (!pts.length) return 0;
  let pt = { lat: origin.lat, lng: origin.lng };
  let km = 0;
  for (const s of pts) { km += haversineKm(pt, s); pt = { lat: s.lat, lng: s.lng }; }
  return km + haversineKm(pt, { lat: origin.lat, lng: origin.lng });
}

/** ค่าที่เจอบ่อยสุดในช่องนั้น + จำนวนค่าที่ต่างกันทั้งหมด */
function topValue(stops, key) {
  const n = {};
  let best = null;
  for (const s of stops) {
    const v = String((s && s[key]) || "").trim();
    if (!v) continue;
    n[v] = (n[v] || 0) + 1;
    if (!best || n[v] > n[best]) best = v;
  }
  return { top: best, kinds: Object.keys(n).length };
}

/** ชื่อโซนที่คนอ่านรู้เรื่องทันที — ชื่อจังหวัด/อำเภอมาก่อน ทิศเป็นตัวสำรอง
 *  🪤 เที่ยวคร่อม 3 อำเภอแล้วเขียนชื่ออำเภอเดียว = หลอกคนอ่าน ⇒ บอกจำนวนไปด้วย */
function zoneOf(stops, origin) {
  const p = topValue(stops, "province");
  const d = topValue(stops, "district");
  if (p.top) {
    if (p.kinds > 2) return p.top + " +" + (p.kinds - 1) + " จังหวัด";
    if (p.kinds === 2) {
      const other = topValue(stops.filter((s) => String(s.province || "").trim() !== p.top), "province");
      return p.top + " · " + (other.top || "");
    }
    if (d.kinds === 1 && d.top) return p.top + " · " + d.top;
    if (d.kinds > 1) return p.top + " (" + d.kinds + " อำเภอ)";
    return p.top;
  }
  if (d.top) return d.kinds > 1 ? d.top + " +" + (d.kinds - 1) : d.top;
  /* ไม่มีชื่อพื้นที่เลย (งานเก่าที่ยังไม่กรอก) = บอกทิศ + ระยะไกลสุด */
  const pinned = stops.filter(hasGeo);
  if (!origin || !pinned.length) return "ไม่ทราบพื้นที่";
  const far = Math.max.apply(null, pinned.map((s) => haversineKm(origin, s)));
  return "ทาง" + compassOf(bearingFrom(origin, pinned[0])) + " ~" + Math.round(far) + " กม.";
}

function capsOf(opts) {
  const o = opts || {};
  const pick = (v, dflt) => (Number.isFinite(Number(v)) && Number(v) > 0 ? Number(v) : dflt);
  return {
    maxStops: pick(o.maxStops, PLAN_DEFAULTS.maxStops),
    maxKg: pick(o.maxKg, PLAN_DEFAULTS.maxKg),
    maxCbm: pick(o.maxCbm, PLAN_DEFAULTS.maxCbm),
    maxHours: pick(o.maxHours, PLAN_DEFAULTS.maxHours),
    kmh: pick(o.kmh, PLAN_DEFAULTS.kmh),
    minPerStop: pick(o.minPerStop, PLAN_DEFAULTS.minPerStop),
  };
}

/**
 * ⏱ เที่ยวนี้กินเวลาคนขับกี่ชั่วโมง — **ตัวเดียวของระบบ** (จอกับตัวจัดรถอ่านตัวนี้)
 * @param km    ระยะ **เส้นตรง** ไป-กลับโกดัง (routeKm) — ฟังก์ชันนี้คูณเป็นถนนจริงให้เอง
 * @param stops จำนวนจุดส่ง (เวลาจอด/ยกของ/เซ็นรับ)
 */
function estHours(km, stops, caps) {
  const c = capsOf(caps);
  const drive = (num(km) * ROAD_FACTOR) / c.kmh;
  const serve = (num(stops) * c.minPerStop) / 60;
  return drive + serve;
}

/** ใส่จุดนี้เพิ่มในเที่ยวได้ไหม (เที่ยวว่างต้องรับได้เสมอ ไม่งั้นวนไม่จบ) */
function fits(acc, s, caps, origin) {
  if (!acc.stops.length) return true;
  if (acc.stops.length >= caps.maxStops) return false;
  if (acc.kg + stopKg(s) > caps.maxKg + 1e-9) return false;
  if (acc.cbm + stopCbm(s) > caps.maxCbm + 1e-9) return false;
  /* ⏱ เพดานเวลา — วัดบน **เส้นทางที่จะวิ่งจริง** (เรียงใกล้สุดก่อน เหมือนตอนสรุปเที่ยว)
     ไม่ใช่ลำดับที่บังเอิญกวาดมาได้ ⇒ เลขที่ใช้ตัดสิน = เลขเดียวกับที่โชว์บนการ์ด */
  if (origin && hasGeo(origin) && caps.maxHours > 0) {
    const trial = acc.stops.concat([s]);
    const km = routeKm(orderByNearest(trial, origin), origin);
    if (estHours(km, trial.length, caps) > caps.maxHours + 1e-9) return false;
  }
  return true;
}

/** สรุปเที่ยว 1 เที่ยว — เลขทุกตัวที่จอต้องโชว์ คิดที่นี่ที่เดียว */
function summarize(stops, origin, caps, seq) {
  const ordered = orderByNearest(stops, origin);
  const kg = n2(ordered.reduce((n, s) => n + stopKg(s), 0));
  const cbm = n3(ordered.reduce((n, s) => n + stopCbm(s), 0));
  return {
    seq: seq,
    stops: ordered,
    stopCount: ordered.length,
    boxes: ordered.reduce((n, s) => n + stopBoxes(s), 0),
    trackings: ordered.reduce((n, s) => n + (s.items || []).length, 0),
    kg: kg,
    cbm: cbm,
    km: n2(routeKm(ordered, origin)),
    /* ⏱ เวลาที่คนขับต้องใช้จริง (ระยะถนน ÷ ความเร็วในเมือง + เวลาต่อจุด) */
    hours: n2(estHours(routeKm(ordered, origin), ordered.length, caps)),
    zone: zoneOf(ordered, origin),
    vehicle: recommendVehicle(kg, cbm),
    noPin: ordered.filter((s) => !hasGeo(s)).length,
    /* 🪤 จุดเดียวที่หนัก/ไกลเกินพิกัดต้อง "ขึ้นเที่ยวแล้วติดธง" ไม่ใช่หายไปเงียบๆ */
    over: {
      kg: kg > caps.maxKg + 1e-9,
      cbm: cbm > caps.maxCbm + 1e-9,
      hours: estHours(routeKm(ordered, origin), ordered.length, caps) > caps.maxHours + 1e-9,
    },
  };
}

/**
 * จัดรถอัตโนมัติ — คืน "ข้อเสนอ" ไม่เขียนอะไร ไม่สั่งงานใคร
 *
 * @param stops [{ pr, lat, lng, geo, address, customer, province, district, items:[{tracking,boxes,weightKg,cbm}] }]
 * @param opts  { origin:{lat,lng}, maxStops, maxKg, maxCbm }
 * @returns { trips:[สรุปเที่ยว], noPin:[จุดที่ยังไม่มีหมุด], caps }
 */
function planTrips(stops, opts) {
  const caps = capsOf(opts);
  const origin = (opts && opts.origin) || null;
  const all = (stops || []).filter((s) => s && (s.items || []).length);

  /* 🔑 จุดไม่มีหมุด **ไม่เข้าการจัดกลุ่ม** — จัดโซนให้ไม่ได้ (ไม่รู้ว่าอยู่ไหน)
     ⇒ กองไว้ต่างหากให้คนจัดมือ · ไม่ใช่ยัดลงเที่ยวแรกแล้วเงียบ */
  const pinned = all.filter(hasGeo);
  const noPin = all.filter((s) => !hasGeo(s));
  if (!origin || !hasGeo(origin) || !pinned.length) {
    return { trips: [], noPin: all, caps: caps };
  }

  /* 🔑 จัดกลุ่มตามกติกาของภูม (11/12 รอบ 2): **"ติดกัน" ดูที่ขอบเขตจริงบนแมพ ไม่ใช่ระยะอย่างเดียว**
     ภูม: *"ถ้าอย่าง นน-ปทุม ก็ดูเขตในแมพว่ามีเขตไหนในกรุงเทพที่อยุ่โซนนอกติดกัน ก็พ่วงไปได้ ไรงี้อะ
            … คืออย่าใช้แค่วิธีเดียวอะเข้าใจใช่ไหม"*

     ① เริ่มจากจุดที่ใกล้โกดังสุด → หยิบจุดที่ใกล้จุดล่าสุดที่สุด ต่อไปเรื่อยๆ
     ② ตัดเป็นโซนใหม่เมื่อ **สมุดเขตบอกว่าคนละโซน** (ตัวตัดสินอยู่ district-near.js):
        เขตเดียวกัน · ขอบชนกัน · ห่าง 2 เขตแต่ยังใกล้ = โซนเดียวกัน
        3 เขตขึ้นไป = คนละฟากเมือง ⇒ ภูม: *"บางขึนเทียน แล้วไปส่งตลิ่งชันอีกมันคนละฟากกันเลยนะ"*
     ③ หรือเมื่อโซนกว้างเกินรัศมีที่ตั้งไว้ — กันลูกโซ่ "เขตติดกัน" ลากยาวข้ามเมือง
        (บางขุนเทียน→ทุ่งครุ→ราษฎร์บูรณะ→…→บางเขน ติดกันทุกต่อ แต่รวมเป็นเที่ยวเดียวไม่ได้)

     🪤 ของเดิม (รอบแรก 11/12) ใช้ **ระยะเส้นตรงอย่างเดียว** ⇒ ทุ่งครุ↔พระประแดง
        (กทม.↔สมุทรปราการ ขอบชนกันเลย) กับ หนองจอก↔ลาดกระบัง 13.9 กม. ถูกตัดคนละเที่ยว
        ทั้งที่ขับจากกันไม่กี่นาที — นี่คือ "วิธีเดียว" ที่ภูมบอกว่าอย่าใช้
     🪤 ไม่มีสมุดเขต (ไฟล์หาย / จอยังไม่ฝัง) = **ไม่ล้ม** กลับไปใช้ระยะอย่างเดียวเหมือนเดิม */
  const nearKm = Number(opts && opts.nearKm) > 0 ? Number(opts.nearKm) : NEAR_KM;
  /* 0 = ไม่จำกัด (ตั้งต้น) — เพดานชั่วโมง + พิกัดรถคุมความยาวเที่ยวแทน */
  const zoneRadiusKm = Number(opts && opts.zoneRadiusKm) > 0 ? Number(opts.zoneRadiusKm) : ZONE_RADIUS_KM;
  const NL = nearLib();
  const dBook = (opts && opts.districtBook) ||
    (typeof window !== "undefined" && window.DP_NEAR ? window.DP_NEAR : null);
  const dIdx = NL && dBook ? NL.openBook(dBook) : null;
  const zOpts = {
    nearKm: nearKm,
    hop1Km: Number(opts && opts.hop1Km) > 0 ? Number(opts.hop1Km) : undefined,
    hopKm: Number(opts && opts.hopKm) > 0 ? Number(opts.hopKm) : undefined,
    maxHops: Number(opts && opts.maxHops) >= 1 ? Number(opts.maxHops) : undefined,
  };
  /** 2 จุดนี้อยู่โซนเดียวกันไหม — มีสมุดเขตใช้สมุด ไม่มีก็ใช้ระยะ */
  function zoneLink(a, b) {
    if (NL && dIdx && dIdx.size) return NL.sameZone(a, b, dIdx, zOpts);
    const d = haversineKm(a, b);
    return { same: d <= nearKm, hops: -1, km: d,
      why: "ห่างกัน " + d.toFixed(1) + " กม." + (d <= nearKm ? " — ใกล้พอ" : " — ไกลเกิน " + nearKm + " กม.") };
  }

  const left = pinned.slice();
  const sorted = [];
  const jumpAt = new Set();   // ดัชนีที่ต้องตัดโซน
  const cutWhy = {};          // ดัชนี → เหตุที่ตัดตรงนั้น (เอาไปโชว์บนจอให้คนค้านได้)
  let cur = left[0];
  for (const p of left) if (haversineKm(origin, p) < haversineKm(origin, cur)) cur = p;
  left.splice(left.indexOf(cur), 1);
  sorted.push(cur);
  let head = cur;             /* จุดแรกของโซนที่กำลังสะสม — ไว้วัดว่าโซนกว้างเกินไปหรือยัง */
  while (left.length) {
    let bi = 0, bd = Infinity;
    for (let k = 0; k < left.length; k++) {
      const d = haversineKm(cur, left[k]);
      if (d < bd) { bd = d; bi = k; }
    }
    const nx = left[bi];
    const link = zoneLink(cur, nx);
    const tooWide = zoneRadiusKm > 0 && haversineKm(head, nx) > zoneRadiusKm;
    if (!link.same || tooWide) {
      jumpAt.add(sorted.length);
      cutWhy[sorted.length] = link.same
        ? "โซนกว้างเกิน " + zoneRadiusKm + " กม. — ขึ้นโซนใหม่"
        : link.why;
      head = nx;
    }
    cur = left.splice(bi, 1)[0];
    sorted.push(cur);
  }

  const trips = [];
  let zoneNote = "";
  let acc = { stops: [], kg: 0, cbm: 0 };
  const close = () => {
    if (acc.stops.length) trips.push({ stops: acc.stops, note: zoneNote });
    acc = { stops: [], kg: 0, cbm: 0 };
  };
  /* แบ่ง sorted เป็น 'โซน' ตามรอยตัด แล้วค่อยซอยแต่ละโซนตามที่รถรับไหว */
  const zones = [];
  for (let n = 0; n < sorted.length; n++) {
    if (n === 0 || jumpAt.has(n)) zones.push({ stops: [], why: cutWhy[n] || "" });
    zones[zones.length - 1].stops.push(sorted[n]);
  }

  /** โซนนี้ต้องใช้กี่เที่ยว (เติมจนเต็มไปเรื่อยๆ) */
  function tripsNeeded(zone) {
    let n = 1, a = { stops: [], kg: 0, cbm: 0 };
    for (const z of zone) {
      if (!fits(a, z, caps, origin)) { n++; a = { stops: [], kg: 0, cbm: 0 }; }
      a.stops.push(z); a.kg += stopKg(z); a.cbm += stopCbm(z);
    }
    return n;
  }

  for (const zone of zones) {
    /* 🪤 เติมจนเต็มแล้วค่อยขึ้นคันใหม่ = คันสุดท้ายเหลือจุดเดียวโดดๆ ได้
       (โซน 13 จุด ⇒ 12 + 1 — คนขับต้องวิ่งรอบนึงเพื่อกล่องเดียว)
       ⇒ รู้ก่อนว่าโซนนี้ต้องใช้กี่คัน แล้ว**เกลี่ยจุดให้พอๆ กัน** (13 ⇒ 7 + 6)
       ของที่รถรับไม่ไหวยังตัดก่อนเสมอ — เกลี่ยไม่ชนะน้ำหนัก/ปริมาตร */
    zoneNote = zone.why;
    const want = Math.ceil(zone.stops.length / tripsNeeded(zone.stops));
    for (const z of zone.stops) {
      if (acc.stops.length >= want || !fits(acc, z, caps, origin)) close();
      acc.stops.push(z);
      acc.kg += stopKg(z);
      acc.cbm += stopCbm(z);
    }
    close();   /* จบโซน = จบเที่ยว ไม่เอาจุดข้ามเขตมาต่อท้าย */
  }

  return {
    trips: trips.map((t, i) => Object.assign(summarize(t.stops, origin, caps, i + 1), { zoneNote: t.note || "" })),
    noPin: noPin,
    caps: caps,
  };
}

/**
 * 📍 หมุดที่ควรขึ้นบนแผนที่ (ภูม 2026-11-25)
 *
 * ภูม: *"ในแผนที่ตอนนี้จะขึ้นหมุดของทุกเจ้าที่เรามีเลย … ซึ่งมันเยอะไปอะ
 *       อยากให้มันขึ้นแค่หมุดของลูกค้าที่มีของต้องส่งแค่นั้น"*
 *
 * ตั้งต้น = เฉพาะงานที่ต้องส่งรอบนี้ · สมุดหมุดทั้งเล่มเปิดดูได้จากสวิตช์มุมขวาบน (`all`)
 *
 * 🔑 โหมดงานใช้หมุดที่ **ตัวงานถืออยู่** ไม่ใช่สมุดหมุด ⇒ ลูกค้าที่ไม่เคยปักหมุดเองก็ขึ้น
 *    (หมุดระดับตำบล/อำเภอมาจาก pacred แล้ว · ลำดับหมุดตัดสินที่ `loadJobs` ที่เดียว)
 * 🔑 งานที่อยู่ในเที่ยวแล้วไม่ปักซ้ำ — มันมีหมุดเลขจุดของตัวเองอยู่แล้ว
 * 🪤 งานที่ยังไม่มีหมุดเลย **ไม่ปักมั่ว** — ขึ้นในรายการซ้ายมือว่า "ยังไม่มีหมุด" แทน
 *
 * @param o { all, pins, jobs, routePrs }
 */
function pinsForMap(o) {
  const opt = o || {};
  if (opt.all) return (opt.pins || []).slice();
  const placed = {};
  for (const pr of opt.routePrs || []) placed[String(pr == null ? "" : pr).trim()] = true;
  const seen = {};
  const out = [];
  for (const j of opt.jobs || []) {
    const pr = String((j && j.pr) == null ? "" : j.pr).trim();
    if (!pr || !hasGeo(j) || placed[pr] || seen[pr]) continue;
    seen[pr] = true;
    out.push({ pr: pr, lat: num(j.lat), lng: num(j.lng), address: j.address || null });
  }
  return out;
}

/** พิกัดของรถคันนั้น — กรอกเองมาก่อน ไม่ได้กรอกค่อยใช้พิกัดมาตรฐานของประเภทรถ */
function truckCaps(t) {
  const std = VEHICLES.filter((v) => v.type === String((t && t.vehicle_type) || "").trim())[0];
  const kg = num(t && t.cap_kg) > 0 ? num(t.cap_kg) : (std ? std.kg : 0);
  const cbm = num(t && t.cap_cbm) > 0 ? num(t.cap_cbm) : (std ? std.cbm : 0);
  return { kg: kg, cbm: cbm };
}

/* ════════════════════════════════════════════════════════════════════
 * 🧑‍✈️ จับ "คนขับ" ให้เที่ยว — ตามดินแดนประจำ (ภูม 2026-12-11)
 *
 * ภูม: *"คือภูมิอ่านแล้วงงว่า โซนที่แกแยกมานี่ ในแต่ละวัน ภูมิจะจัดคนขับรถยังไงอะ
 *        นึกไม่ออกเลยอะ เพราะคนขับ มี 3 คนนะ มี เบน / บอม / แป๊ป"*
 *
 * 🪤 ของเดิม `assignTrucks` เลือกจาก **ความจุ** อย่างเดียว — แต่รถในระบบตอนนี้
 *    เป็นกระบะเหมือนกันหมด 3 คัน ⇒ ความจุเท่ากัน ⇒ ใครได้เที่ยวไหน = แล้วแต่ลำดับ
 *    ในลิสต์ ซึ่งแปลว่า **สุ่ม** · เบนอาจได้ลาดกระบังที่ไม่เคยไป ส่วนป๊าปได้บางกรวย
 *    ที่เบนวิ่งประจำ 29% ของงานตัวเอง
 *
 * 📏 ดินแดนประจำ **วัดจากงานจริงในฐาน pacred** (`driver-territory.json` ·
 *    5,160 ใบ · 67 เขต · 12/10–11/12/2026 · เฉพาะเลนรถเราเอง) — ไม่ใช่เดา
 *
 * 🔑 สัดส่วนหาร **เฉพาะคนขับที่ยังอยู่** ⇒ คนที่ออกไปแล้ว (กร AD034 ออก 30/11)
 *    เขตของเขาเกลี่ยให้คนที่เหลือเอง **ไม่ต้องมีใครไปแก้ตาราง**
 * 🪤 เขตที่คนออกไปแล้วถือไว้คนเดียว (ธนบุรี 21 ใบ = กร 100%) ⇒ คะแนน 0 ทุกคน
 *    ⇒ ตกไปที่ "จัดตามคิว" **พร้อมป้ายบอกว่ายังไม่มีประวัติ** ไม่ใช่เดาให้เงียบๆ
 *    (ภูม 2026-12-11 *"ยังไม่ต้องทำสิ เก็บข้อมูลไปก่อนก็ได้หนิ"* — ไฟล์ตารางคือตัวเก็บ
 *     ⇒ ที่นี่ **ห้ามฝังกฎรายเขต** ปล่อยตัวเลขพูดเอง พอวิ่งไปสักพักตารางจะเต็มเอง)
 * ════════════════════════════════════════════════════════════════════ */

/**
 * ชื่อเขตที่เทียบกันได้ — 🪤 ฐานจริงสะกดเขตเดียวกันหลายแบบ แล้วกลายเป็นคนละแถว:
 *   "เขตคลองสามวา กรุงเทพมหานคร 10510" · "คลองสามวา"   = เขตเดียวกัน
 *   "เขตสวนหลวง" · "แขวงสวนหลวง"  ·  "เขตจตุจักร" · "จตุจักร"
 * ⇒ ตัดคำนำหน้า + ตัดจังหวัด/รหัสไปรษณีย์ที่ต่อท้าย (ชื่อเขตไทยไม่มีช่องว่างในตัวเอง)
 * 🪤 **ห้ามตัดคำว่า "เมือง"** — "เมืองสมุทรปราการ" · "เมืองนนทบุรี" คือชื่อเขตจริง
 */
function normDistrict(v) {
  var s = String(v == null ? "" : v).trim();
  if (!s || s === "-") return "";
  s = s.split(/\s+/)[0];
  s = s.replace(/^(เขต|อำเภอ|อ\.|แขวง|ตำบล|ต\.)/, "");
  return s.trim();
}

/** รหัสคนขับที่ใช้เทียบกับตาราง — ไม่มีรหัสก็เทียบด้วยชื่อ (ช่องรหัสในหน้ารถว่างได้) */
function driverCodeOf(d, territory) {
  var code = String((d && (d.code || d.driver_code)) || "").trim();
  var name = String((d && (d.name || d.driver_name)) || "").trim();
  var book = (territory && (territory["คนขับ"] || territory.drivers)) || null;
  if (code && (!book || book[code])) return code;
  if (book && name) {
    for (var k in book) if (Object.prototype.hasOwnProperty.call(book, k) && String(book[k]).trim() === name) return k;
  }
  return code || name;
}

/**
 * ตาราง "เขตนี้เป็นของใครกี่ %" — หารเฉพาะคนขับใน `codes` (คนที่ยังอยู่)
 * @param territory เนื้อไฟล์ driver-territory.json
 * @param codes     รหัสคนขับที่จะจัดงานให้รอบนี้
 */
/* 📏 เขตนี้ "เป็นของใคร" ก็ต่อเมื่อถือ **เกินครึ่ง** (ภูม 2026-12-11)
 *
 * 🔴 วัดของจริงแล้วเจอว่า ดินแดนประจำ **ไม่ได้ชัดอย่างที่คิด**:
 *    เขตที่มี ≥20 ใบ มี 32 เขต · คนที่ถือมากสุดถือเฉลี่ย (ค่ากลาง) แค่ **57%**
 *    มีเจ้าของชัด (คนเดียว ≥70%) แค่ 10 เขต · **ก้ำกึ่ง (<50%) อีก 10 เขต**
 *
 * 🪤 ไม่มีเพดาน = จอจะขึ้นเหตุผลหลอกตาว่า "ทวีวัฒนา 29% เป็นงานของป๊าป"
 *    29% คือ **เสียงข้างน้อย** — เอามาอ้างเป็นเหตุผลไม่ได้ มันเถียงตัวเองอยู่
 *    ⇒ ต่ำกว่าครึ่ง = ถือว่า **เขตนี้ไม่มีเจ้าประจำ** คะแนน 0 ทุกคน ⇒ ตกไปที่จัดตามคิว
 *      (ซึ่งตรงกับที่คนจัดจริงทำอยู่: วัดแล้ว "ใครว่าง" ทายถูก 62% · "เขตใคร" 52%)
 */
const DISTRICT_OWNER_MIN_SHARE = 0.5;

/* 📏 ...และเขตนั้นต้องมีงาน **อย่างน้อย 20 ใบ** ถึงจะเชื่อสัดส่วนได้
 *
 * 🪤 ไม่มีขั้นต่ำ = "ธนบุรี 100% เป็นงานของป๊าป" ทั้งที่ตัดกร (ออกแล้ว) ออกเหลือแค่ **6 ใบ**
 *    อ่านบนจอแล้วดูหนักแน่นเท่า "คลองสามวา 83% จาก 448 ใบ" ซึ่งคนละเรื่องกันเลย
 * 🔑 20 ใบ = เกณฑ์เดียวกับตอนวัด (เขตที่มี ≥20 ใบ มี 32 เขต · ที่เหลือเสียงดังเกินใช้งาน)
 * 🔑 ป้ายเหตุผลบนจอ **บอกจำนวนใบด้วยเสมอ** ⇒ คนอ่านตัดสินเองได้ว่าหนักแน่นแค่ไหน
 */
const DISTRICT_MIN_JOBS = 20;
function territoryIndex(territory, codes) {
  var live = {};
  for (var i = 0; i < (codes || []).length; i++) {
    var c = String(codes[i] == null ? "" : codes[i]).trim();
    if (c) live[c] = true;
  }
  var raw = (territory && (territory["เขต"] || territory.districts)) || {};
  var byDist = {};
  for (var key in raw) {
    if (!Object.prototype.hasOwnProperty.call(raw, key)) continue;
    var d = normDistrict(key);
    if (!d) continue;
    var row = byDist[d] || (byDist[d] = { total: 0, by: {} });
    var counts = raw[key] || {};
    for (var code in counts) {
      if (!Object.prototype.hasOwnProperty.call(counts, code)) continue;
      if (!live[code]) continue;              /* คนออกไปแล้ว ไม่นับทั้งเศษและส่วน */
      var v = num(counts[code]);
      if (v <= 0) continue;
      row.by[code] = (row.by[code] || 0) + v;
      row.total += v;
    }
  }
  return {
    share: function (district, code) {
      var r = byDist[normDistrict(district)];
      if (!r || r.total < DISTRICT_MIN_JOBS) return 0;
      var v = (r.by[code] || 0) / r.total;
      /* 🪤 เสียงข้างน้อย = ไม่ใช่เจ้าของเขต ⇒ 0 (ไม่ใช่ตัวเลขน้อยๆ ที่ยังชนะคนอื่นได้) */
      return v >= DISTRICT_OWNER_MIN_SHARE ? v : 0;
    },
    known: function (district) {
      var r = byDist[normDistrict(district)];
      return !!(r && r.total);
    },
    /** เขตนี้มีงานกี่ใบ · ใครถือมากสุดกี่ % (ดิบ ไม่ผ่านเพดาน — ไว้เขียนป้ายให้ตรงจริง) */
    info: function (district) {
      var r = byDist[normDistrict(district)];
      if (!r || !r.total) return { total: 0, top: null, share: 0 };
      var top = null;
      for (var c in r.by) if (!top || r.by[c] > r.by[top]) top = c;
      return { total: r.total, top: top, share: top ? r.by[top] / r.total : 0 };
    },
  };
}

/** เที่ยวนี้ "เป็นเขตของเขา" แค่ไหน 0..1 — จุดที่มีงานเยอะถ่วงน้ำหนักมากกว่า */
function tripAffinity(trip, code, idx) {
  var stops = (trip && trip.stops) || [];
  var w = 0, sum = 0;
  for (var i = 0; i < stops.length; i++) {
    var k = Math.max(1, ((stops[i] && stops[i].items) || []).length);
    w += k;
    sum += idx.share(stops[i] && stops[i].district, code) * k;
  }
  return w ? sum / w : 0;
}

/** เหตุผลสั้นๆ ที่คนอ่านแล้วตรวจเองได้ — "บางกรวย 51% เป็นงานของเบน" */
function driverWhyOf(trip, code, name, idx) {
  var stops = (trip && trip.stops) || [];
  var seen = {}, bestD = null, bestV = -1;
  for (var i = 0; i < stops.length; i++) {
    var d = normDistrict(stops[i] && stops[i].district);
    if (!d || seen[d]) continue;
    seen[d] = true;
    var v = idx.share(d, code);   /* ผ่านเพดานเกินครึ่งมาแล้ว */
    if (v > bestV) { bestV = v; bestD = d; }
  }
  if (!bestD || !(bestV > 0)) return null;
  return bestD + " " + Math.round(bestV * 100) + "% ของ " + idx.info(bestD).total + " ใบ เป็นงานของ" + (name || code);
}

/** ทำไมเที่ยวนี้ไม่มีเจ้าประจำ — บอกเหตุที่ตรงจริง ไม่ใช่ประโยคเดียวใช้ทุกกรณี */
function noOwnerNote(trip, idx) {
  var stops = (trip && trip.stops) || [];
  var best = null;
  for (var i = 0; i < stops.length; i++) {
    var inf = idx.info(stops[i] && stops[i].district);
    if (!best || inf.total > best.total) { best = inf; best.d = normDistrict(stops[i] && stops[i].district); }
  }
  if (!best || !best.total) return "ยังไม่เคยมีใครวิ่งเขตนี้ — จัดตามคิว";
  if (best.total < DISTRICT_MIN_JOBS) return "เขตนี้มีแค่ " + best.total + " ใบ ยังบอกไม่ได้ว่าของใคร — จัดตามคิว";
  return "เขตนี้ไม่มีเจ้าประจำ (สูงสุด " + Math.round(best.share * 100) + "% จาก " + best.total + " ใบ) — จัดตามคิว";
}

/**
 * จับคนขับให้แต่ละเที่ยว — คืน "ข้อเสนอ" ไม่เขียนฐาน ไม่สั่งงานใคร (เหมือน planTrips)
 *
 * 🔑 เที่ยวที่ "ชัดว่าของใคร" ได้เลือกก่อน (เรียงด้วยช่องว่างคะแนนที่ 1 กับที่ 2)
 *    ไม่งั้นเที่ยวกำกวมมาคว้าคนที่เที่ยวชัดต้องการไปก่อน แล้วเที่ยวชัดเหลือคนที่ไม่รู้ทาง
 * 🪤 คะแนนเท่ากัน (รวมกรณี 0 ทุกคน) = ให้คนที่เที่ยวน้อยสุด ⇒ ไม่กองที่คนเดียว
 * 🪤 เกินเพดานเที่ยว/คน = คืน driver:null แล้วบอกเหตุ **ไม่ใช่ยัดคนเดิมเงียบๆ**
 *    (รูปเดียวกับ assignTrucks — คนขับคนเดียวได้ 3 ใบงานโดยไม่มีใครรู้)
 *
 * @param trips   ผลจาก planTrips().trips
 * @param drivers [{ code:"AD020", name:"เบน" }] — หรือแถว dp_truck (driver_code/driver_name)
 * @param opts    { territory, maxTripsPerDriver }
 */
function assignDrivers(trips, drivers, opts) {
  var list = (trips || []).slice();
  if (!list.length) return [];
  var terr = (opts && opts.territory) || null;
  var crew = [];
  for (var i = 0; i < (drivers || []).length; i++) {
    var d = drivers[i];
    var name = String((d && (d.name || d.driver_name)) || "").trim();
    var code = driverCodeOf(d, terr);
    if (!code && !name) continue;
    crew.push({ code: code, name: name, raw: d, key: code || name });
  }
  if (!crew.length) {
    return list.map(function (t) {
      return Object.assign({}, t, {
        driver: null, driverScore: 0, driverWhy: null,
        driverNote: "ยังไม่ได้ลงชื่อคนขับ — ใส่ชื่อ/รหัสคนขับในหน้า 🚛 รถ ก่อน",
        driverCap: 0,
      });
    });
  }

  var idx = territoryIndex(terr, crew.map(function (c) { return c.code; }));
  var capRaw = Number(opts && opts.maxTripsPerDriver);
  var cap = Number.isFinite(capRaw) && capRaw > 0
    ? Math.floor(capRaw)
    : Math.max(1, Math.ceil(list.length / crew.length));

  var scored = list.map(function (t, n) {
    var s = crew.map(function (c) { return { c: c, v: tripAffinity(t, c.code, idx) }; })
      .sort(function (a, b) { return b.v - a.v; });
    return { i: n, t: t, s: s, edge: s.length > 1 ? s[0].v - s[1].v : s[0].v };
  });
  scored.sort(function (a, b) { return (b.edge - a.edge) || (b.s[0].v - a.s[0].v) || (a.i - b.i); });

  var load = {};
  for (var j = 0; j < crew.length; j++) load[crew[j].key] = 0;
  var out = {};
  for (var k = 0; k < scored.length; k++) {
    var row = scored[k];
    var free = row.s.filter(function (x) { return load[x.c.key] < cap; });
    if (!free.length) {
      out[row.i] = { driver: null, score: 0, why: null, note: "คนขับไม่พอ — เกิน " + cap + " เที่ยว/คน" };
      continue;
    }
    var best = free[0].v;
    var tie = free.filter(function (x) { return Math.abs(x.v - best) < 1e-9; });
    tie.sort(function (a, b) { return (load[a.c.key] - load[b.c.key]) || a.c.key.localeCompare(b.c.key); });
    var pick = tie[0].c;
    load[pick.key] += 1;
    out[row.i] = {
      driver: pick.raw,
      score: n2(best),
      why: driverWhyOf(row.t, pick.code, pick.name, idx),
      note: best > 0 ? null : noOwnerNote(row.t, idx),
    };
  }
  return list.map(function (t, n) {
    return Object.assign({}, t, {
      driver: out[n].driver, driverScore: out[n].score,
      driverWhy: out[n].why, driverNote: out[n].note, driverCap: cap,
    });
  });
}

/**
 * จับรถให้แต่ละเที่ยว — **คันเล็กสุดที่รับไหว** · คันละ 1 เที่ยวต่อ 1 รอบแผน
 *
 * 🔑 ไล่จากเที่ยวที่หนักสุดก่อน ⇒ ของหนักได้คันใหญ่ก่อนที่เที่ยวเล็กจะมาหยิบไป
 *    (ไล่จากเที่ยวแรกเฉยๆ แล้วเที่ยวเล็กคว้า 6 ล้อใหญ่ไป ของหนักจะเหลือแต่กระบะ)
 * 🪤 รถไม่พอ = คืน truck:null แล้วบอกเหตุ **ไม่ใช่ยัดคันเดิมซ้ำ 2 เที่ยว**
 *    (ซ้ำแล้วคนขับคนเดียวได้ 2 ใบงานในวันเดียวโดยไม่มีใครรู้)
 *
 * 🧑‍✈️ ภูม 2026-12-11 — **ในบรรดาคันที่รับไหว เอาคันของคนขับที่วิ่งเขตนั้นประจำ**
 *    เพราะรถทั้ง 3 คันตอนนี้เป็นกระบะเหมือนกันหมด ⇒ เทียบความจุอย่างเดียวแล้ว
 *    "คันแรกที่เจอ" ชนะเสมอ = สุ่มคนขับ · ส่ง `opts.territory` มาถึงจะเรียงใหม่
 *    ไม่ส่ง = คะแนน 0 เท่ากันหมด ⇒ **ได้คันเล็กสุดเหมือนเดิมเป๊ะ** (ของเดิมไม่เปลี่ยน)
 */
function assignTrucks(trips, trucks, opts) {
  const terr = (opts && opts.territory) || null;
  const free = (trucks || [])
    .filter((t) => t && t.id && t.active !== false)
    .map((t) => ({ t: t, c: truckCaps(t), code: driverCodeOf(t, terr) }))
    .sort((a, b) => a.c.kg - b.c.kg || a.c.cbm - b.c.cbm);
  const idx = territoryIndex(terr, free.map((f) => f.code));
  const used = {};
  const order = (trips || []).map((x, i) => ({ x: x, i: i })).sort((a, b) => b.x.kg - a.x.kg);
  const got = {};
  const why = {};
  for (const o of order) {
    const cands = free.filter((f) => !used[f.t.id] && f.c.kg >= o.x.kg && f.c.cbm >= o.x.cbm);
    if (!cands.length) continue;
    /* คันเล็กสุดมาก่อนอยู่แล้ว (free เรียงจากเล็ก) ⇒ ชนะได้ต้อง "คะแนนเขตมากกว่าจริง" */
    let hit = cands[0];
    let hv = tripAffinity(o.x, cands[0].code, idx);
    for (let k = 1; k < cands.length; k++) {
      const v = tripAffinity(o.x, cands[k].code, idx);
      if (v > hv + 1e-9) { hit = cands[k]; hv = v; }
    }
    used[hit.t.id] = true;
    got[o.i] = hit.t;
    why[o.i] = hv > 0 ? driverWhyOf(o.x, hit.code, String(hit.t.driver_name || "").trim(), idx) : null;
  }
  return (trips || []).map((x, i) => Object.assign({}, x, {
    truck: got[i] || null,
    truckWhy: why[i] || null,
    truckNote: got[i] ? null : ((trucks || []).length ? "ไม่มีรถว่างที่รับไหว" : "ยังไม่ได้ลงทะเบียนรถ"),
  }));
}

module.exports = { NEAR_KM, ZONE_RADIUS_KM, nearLib, DISTRICT_OWNER_MIN_SHARE, DISTRICT_MIN_JOBS, normDistrict, driverCodeOf, territoryIndex, tripAffinity, driverWhyOf, assignDrivers, OWN_TRUCK_CARRIERS, carrierKindOf, ROAD_FACTOR, estHours, pinsForMap, VEHICLES, OVER_VEHICLE, PLAN_DEFAULTS, COMPASS, recommendVehicle, hasGeo, haversineKm, bearingFrom, compassOf, orderByNearest, routeKm, zoneOf, planTrips, truckCaps, assignTrucks };
