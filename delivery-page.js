// ============================================================
// 🚚 Delivery Planner — หน้าเว็บ + ท่อข้อมูล (ภูม 2026-11-22)
//
// เปิดที่: https://<บอทบน Render>/delivery   (ครั้งแรกต่อ ?key=<ADMIN_KEY/MANAGER_KEY> แล้วคีย์จะหายจาก URL เอง)
// 🧭 มีแถบสลับแอปด้านซ้าย (app-rail.js) — ไป "ศูนย์จัดการโกดัง" ได้ไม่ต้องกลับไลน์
// 🔒 แค่วางแผน — ปุ่มในบอทโชว์เฉพาะเจ้าของ/ทีมระบบ · มอบงาน/ปิดงานจริงทำใน pacred เท่านั้น
// 🔒 ไม่เขียนกลับ pacred — เก็บแผนในฐานบอท (dp_*) · อ่านงานพร้อมส่งผ่านท่อเดิมของโกดัง
// ============================================================

const fs = require("node:fs");
const path = require("node:path");

/* 🔐 ภูม 2026-12-07 — ยกด่านของศูนย์จัดการโกดังมาใช้ (คีย์ชุดเดียวกันอยู่แล้ว:
 *    MANAGER_KEY ไม่มีก็ ADMIN_KEY) ⇒ เข้าครั้งเดียวใช้ได้ทั้ง 2 แอป
 *    และ **กุญแจไม่ติดอยู่ใน URL อีก** — แลกเป็นคุกกี้ครั้งแรกแล้วเด้งไป URL สะอาด
 *    (ของดีที่ภูมทำไว้ที่ /manager 20/11 · หน้านี้เพิ่งได้ใช้)
 *    🪤 คุกกี้ Path=/ ⇒ ครอบ /delivery อยู่แล้ว ไม่ต้องตั้งใบใหม่
 *    🪤 แถบสลับแอปลิงก์ไป /delivery เปล่าๆ ⇒ ถ้าวันไหนเอาคุกกี้ออก แถบจะพาไปหน้ากรอกคีย์ */
const { checkKey, cameWithKey, setSession, signInPage, activeKey } = require("./manager-auth");
const { injectRail } = require("./app-rail");
const ROUTE = require("./route-engine");
const { injectPwa, mountPwa } = require("./pwa");

/* ⚙️ รายการของหน้านี้ในแถบซ้าย — ภูม 2026-12-12:
   *"ให้เอาตั้งค่ามาไว้ sidebar ที่มีศูนย์จัดการ กับ วางแผนจัดส่งไง"*
   กดแล้วหน้าเปิดลิ้นชักตั้งค่าเอง (ไม่โหลดหน้าใหม่ — สวิตช์ต้องคุมแผนที่ได้ทันที) */
const RAIL_ITEMS = [
  {
    id: "set",
    label: "ตั้งค่า",
    title: "ตั้งค่าการวางแผนจัดส่ง",
    icon:
      '<circle cx="12" cy="12" r="3"/>' +
      '<path d="M12 2.5v2.2M12 19.3v2.2M4.2 7.2l1.9 1.1M17.9 15.7l1.9 1.1M4.2 16.8l1.9-1.1M17.9 8.3l1.9-1.1"/>',
  },
];

const NO_KEY_MSG =
  "ยังไม่ได้ตั้ง ADMIN_KEY (หรือ MANAGER_KEY) ที่ Render — หน้าวางแผนจัดส่งถูกปิดไว้";

const fileCache = {};
function readFileCached(file) {
  if (process.env.NODE_ENV !== "production") return fs.readFileSync(path.join(__dirname, file), "utf8");
  if (!fileCache[file]) fileCache[file] = fs.readFileSync(path.join(__dirname, file), "utf8");
  return fileCache[file];
}

/* ── 🚚 ฝังตัวจัดรถลงหน้าเว็บ ───────────────────────────────────────
 *
 * 🔑 **สูตรแนะนำรถ · วิธีแบ่งเที่ยว · วิธีเรียงจุด · การจับรถ** อยู่ใน trip-plan.js ที่เดียว
 *    แล้วยก "ซอร์สจริง" ฝังเข้าหน้าเว็บตอนเสิร์ฟ (แพทเทินเดียวกับ manager-checklist.js)
 *    ⇒ เลขที่เทสในเครื่อง กับ เลขที่ขึ้นบนจอ **เป็นโค้ดบรรทัดเดียวกัน**
 *    (ก๊อปไว้ 2 ที่ วันไหนแก้สูตร จอกับเทสจะไม่ตรงกัน แล้วไม่มีใครรู้ว่าอันไหนถูก)
 * 🪤 หาเครื่องหมายไม่เจอ / แปลงซอร์สไม่ได้ = **พังเสียงดังทันที** ไม่ใช่ปล่อยให้ปุ่มกดไม่ติดเงียบๆ
 */
const PLAN_MARK = /\/\*__PLAN_MODULE__\*\/[\s\S]*?\/\*__PLAN_MODULE_END__\*\//;
const EXPORT_LINE = /^module\.exports\s*=.*$/m;

function planBrowserSource() {
  const src = fs.readFileSync(path.join(__dirname, "trip-plan.js"), "utf8");
  if (!EXPORT_LINE.test(src)) {
    throw new Error("trip-plan.js: หาบรรทัด module.exports ไม่เจอ — แปลงเป็นสคริปต์เบราว์เซอร์ไม่ได้");
  }
  /* 🔴 ภูม 2026-11-25 — หน้าวางแผน **ค้างทั้งหน้า กดอะไรไม่ได้เลย** บน prod
     เหตุ: บรรทัดนี้เคยเป็น **ลิสต์ชื่อที่พิมพ์มือ** ⇒ เพิ่มฟังก์ชันใหม่ใน trip-plan.js
     แล้วลืมมาเติมที่นี่ ⇒ เบราว์เซอร์ได้ `PLAN.pinsForMap === undefined`
     ⇒ โยน TypeError กลางขั้นตอนเปิดหน้า ⇒ ทั้งหน้าตายเงียบ (ไม่มี error ให้เห็นบนจอ)

     ⇒ เลิกพิมพ์มือ: **ยกวงเล็บของ `module.exports` มาตรงๆ** ⇒ เพิ่มอะไรใน trip-plan.js
        เบราว์เซอร์ได้ตามเสมอ ไม่มีอะไรให้ลืมอีก (ยาม `plan-exports` ล็อกไว้ด้วย) */
  const body = src.replace(EXPORT_LINE, (line) =>
    "window.DP_PLAN = " + line.replace(/^module\.exports\s*=\s*/, ""));
  return "(function(){\n" + body + "\n})();";
}

/* ── 🧑‍✈️ ตารางดินแดนประจำของคนขับ (ภูม 2026-12-11) ──────────────────
 * วัดจากงานจริงในฐาน pacred — `driver-territory.json` (5,154 ใบ · 59 เขต)
 * ใช้ตอนจับรถ: ในบรรดาคันที่รับไหว เอาคันของคนขับที่วิ่งเขตนั้นประจำ
 *
 * 🪤 ไฟล์หาย/พัง = **ไม่ล้มทั้งหน้า** — จัดรถยังทำงานได้ แค่ไม่รู้ว่าเขตไหนของใคร
 *    (ต่างจาก trip-plan.js ที่หายแล้วต้องพังเสียงดัง เพราะปุ่มจะกดไม่ติดเงียบๆ)
 */
function territoryBrowserSource() {
  let data = null;
  try {
    data = JSON.parse(fs.readFileSync(path.join(__dirname, "driver-territory.json"), "utf8"));
  } catch (e) {
    console.warn("[delivery] อ่าน driver-territory.json ไม่ได้ — จัดคนขับจะใช้คิวอย่างเดียว: " + e.message);
  }
  /* 🪤 กันลำดับ "</script>" ที่อาจหลุดมาในชื่อเขต ไม่ให้ปิดแท็กกลางคัน */
  return "window.DP_TERRITORY = " + JSON.stringify(data).replace(/</g, "\\u003c") + ";";
}

/* ── 🗺 สมุดเขต (ภูม 2026-12-11 รอบ 2) ────────────────────────────────
 * ภูม: *"ถ้าอย่าง นน-ปทุม ก็ดูเขตในแมพว่ามีเขตไหนในกรุงเทพที่อยุ่โซนนอกติดกัน ก็พ่วงไปได้"*
 *
 * ฝังลงหน้า 2 ก้อน:
 *   window.DP_NEARLIB = ตัวตัดสิน (ซอร์สจริงของ district-near.js — เทสในเครื่องกับบนจอบรรทัดเดียวกัน)
 *   window.DP_NEAR    = สมุดเขต (หมุดกลาง + ติดกับใคร · ~58 KB)
 *
 * 🪤 **เส้นขอบเขตไม่ฝัง** — 270 KB ไม่คุ้มที่จะถ่วงทุกครั้งที่เปิดหน้า
 *    ⇒ โหลดทีหลังผ่าน /delivery/api/districts ตอนคนกดเปิดชั้น "เขต" บนแผนที่
 * 🪤 ไฟล์หาย/พัง = **ไม่ล้มทั้งหน้า** — จัดโซนกลับไปใช้ระยะอย่างเดียวเหมือนก่อนมีสมุด
 */
function nearLibBrowserSource() {
  const src = fs.readFileSync(path.join(__dirname, "district-near.js"), "utf8");
  if (!EXPORT_LINE.test(src)) {
    throw new Error("district-near.js: หาบรรทัด module.exports ไม่เจอ — แปลงเป็นสคริปต์เบราว์เซอร์ไม่ได้");
  }
  const body = src.replace(EXPORT_LINE, (line) =>
    "window.DP_NEARLIB = " + line.replace(/^module\.exports\s*=\s*/, ""));
  return "(function(){\n" + body + "\n})();";
}

function districtBookBrowserSource() {
  let data = null;
  try {
    data = JSON.parse(fs.readFileSync(path.join(__dirname, "district-near.json"), "utf8"));
  } catch (e) {
    console.warn("[delivery] อ่าน district-near.json ไม่ได้ — จัดโซนจะใช้ระยะอย่างเดียว: " + e.message);
  }
  /* 🪤 กันลำดับ "</script>" ที่อาจหลุดมาในชื่อเขต ไม่ให้ปิดแท็กกลางคัน */
  return "window.DP_NEAR = " + JSON.stringify(data).replace(/</g, "\\u003c") + ";";
}

function injectPlan(html) {
  const out = html.replace(PLAN_MARK, () => [
    nearLibBrowserSource(),        /* ตัวตัดสิน 'เขตติดกันไหม' */
    districtBookBrowserSource(),   /* สมุดเขต */
    planBrowserSource(),           /* ตัวจัดรถ (ต้องมี 2 อันบนก่อนถึงจะจัดโซนตามเขตได้) */
    territoryBrowserSource(),      /* ดินแดนประจำของคนขับ */
    /* 🔗 ที่อยู่เว็บ Pacred — ปุ่ม "ดูงานในระบบ Pacred" ของจุดที่ส่งแล้ว (ภูม 2026-12-12)
       จอบอทมีได้แค่ปุ่มพาไป · สั่งงานจริงทำในระบบ Pacred เท่านั้น */
    /* 🔴 เครื่องหมาย __PLAN_MODULE__ อยู่ **ข้างใน** <script> อยู่แล้ว
       ⇒ ใส่แท็ก <script> ซ้อนเข้าไปที่นี่ = ไวยากรณ์พังทั้งก้อน · window.DP_PLAN ไม่ถูกตั้ง
       ⇒ จอ return ตั้งแต่บรรทัดแรก = แผนที่ว่าง + "ดึงงานไม่สำเร็จ" (เจอจริง 12/12)
       ⇒ ตรงนี้ใส่ได้แค่ **โค้ด JS ล้วน** ห้ามมีแท็ก */
    "window.PACRED_BASE=" + JSON.stringify(String(process.env.PACRED_API_URL || "https://pacred.co.th").replace(/\/+$/, "")) + ";",
  ].join("\n"));
  if (out === html) {
    throw new Error("delivery.html: หาเครื่องหมาย __PLAN_MODULE__ ไม่เจอ — ปุ่มจัดรถอัตโนมัติจะกดไม่ติด");
  }
  return out;
}

function mountDelivery(app, delivery, session) {
  const express = require("express");
  const json = express.json({ limit: "2mb" });

  /* หน้าเว็บ */
  app.get("/delivery", async (req, res) => {
    /* 🚪 ด่านใหม่ (ภูม 2026-12-14): ลิงก์ส่วนตัวของพนักงาน **หรือ** กุญแจเดิมของภูม
       🪤 ยังไม่ได้ต่อ session (เช่น เทสเก่า) = ใช้ด่านกุญแจเดิมเหมือนเดิมทุกอย่าง */
    let allowIds = null;
    if (session) {
      const who = await session.pageGuard(req, res, "delivery", {
        cleanUrl: "/delivery",
        /* ไม่มีลิงก์ส่วนตัว = ให้หน้ากรอกคีย์เดิมขึ้นมา (ภูมยังเข้าทางเดิมได้) */
        signInPage: () => signInPage(false, { title: "วางแผนจัดส่ง", emoji: "🚚", next: "/delivery" }),
      });
      if (!who) return;                       // ตอบไปแล้ว (เด้ง/ปฏิเสธ)
      allowIds = session.railIdsFor(who);
    } else {
      const k = checkKey(req);
      if (k === "no-key") return res.status(503).type("text/plain; charset=utf-8").send(NO_KEY_MSG);
      if (k === "bad-key") {
        const tried = !!String(req.query.key || req.get("x-delivery-key") || "").trim();
        return res.status(tried ? 401 : 200).type("html")
          .send(signInPage(tried, { title: "วางแผนจัดส่ง", emoji: "🚚", next: "/delivery" }));
      }
      if (cameWithKey(req)) { setSession(res); return res.redirect(302, "/delivery"); }
    }
    res.type("html").send(injectPwa(
      injectRail(injectPlan(readFileCached("delivery.html")), "delivery", "delivery.html", RAIL_ITEMS, allowIds),
      "/delivery"
    ));
  });

  /* หมุดลูกค้า (ไฟล์ static · จับคู่กับงานด้วยรหัส PR) */
  app.get("/delivery/api/pins", async (req, res) => {
    if (!(await guard(req, res))) return;
    try { res.type("application/json").send(readFileCached("delivery-pins.json")); }
    catch (e) { res.json({ count: 0, pins: [], error: "ยังไม่มีไฟล์หมุด (delivery-pins.json)" }); }
  });

  /* 🗺 เส้นขอบเขต (ไฟล์ static ~270 KB) — โหลดตอนคนเปิดชั้น "เขต" บนแผนที่เท่านั้น
     ภูม: *"เวลากดก็จะมีเส้นปะตามเขตที่เรากดเลย เหมือนในgoogle map"* */
  app.get("/delivery/api/districts", async (req, res) => {
    if (!(await guard(req, res))) return;
    try { res.type("application/json").send(readFileCached("district-shape.json")); }
    catch (e) { res.json({ "ขอบ": {}, error: "ยังไม่มีไฟล์ขอบเขต (district-shape.json) — รัน node scripts/build-district-geo.mjs" }); }
  });

  /* 📱 ไฟล์ที่ทำให้ติดตั้งเป็นแอปบนมือถือได้ (ภูม 2026-12-12)
     🔓 ไม่มีด่านคีย์ — เป็นของหน้าตาล้วน (ชื่อแอป · ไอคอน · ตัวช่วย) ไม่มีข้อมูลงาน
        และมือถือขอไฟล์พวกนี้ตอนยังไม่มีคุกกี้ ⇒ ใส่ด่าน = ติดตั้งไม่ได้เลย
     🔒 ข้อมูลจริงทุกเส้นยังผ่าน guard เหมือนเดิม — เปิดแอปมาก็ยังต้องมีคีย์/คุกกี้ */
  mountPwa(app, {
    base: "/delivery",
    name: "วางแผนจัดส่ง · Pacred",
    short: "จัดส่ง",
    desc: "แผนที่ · จัดรถ · ตำแหน่งคนขับ ของ Pacred",
  });
  mountPwa(app, {
    base: "/delivery/driver",
    name: "งานคนขับ · Pacred",
    short: "งานคนขับ",
    desc: "งานที่ต้องส่งวันนี้ · แชร์ตำแหน่งให้หัวหน้า",
  });

  async function guard(req, res) {
    /* 🚪 ลิงก์ส่วนตัว **หรือ** กุญแจเดิม — ตัวตัดสินเดียวกับหน้าเว็บ */
    if (session) return !!(await session.apiGuard(req, res, "delivery"));
    const k = checkKey(req);
    if (k === "no-key") { res.status(503).json({ error: NO_KEY_MSG }); return false; }
    if (k === "bad-key") { res.status(401).json({ error: "คีย์ไม่ถูกต้อง" }); return false; }
    return true;
  }
  const api = (method, route, run) =>
    app[method](route, method === "post" ? json : (req, res, next) => next(), async (req, res) => {
      if (!(await guard(req, res))) return;
      try { res.json(await run(req)); }
      catch (e) {
        const msg = (e && e.message) || "มีบางอย่างผิดพลาด";
        res.status(/ยังไม่ได้ลงตาราง/.test(msg) ? 503 : 400).json({ error: msg });
      }
    });

  /* โหลดทีเดียวตอนเปิด (จุดโกดัง + รถ + เที่ยว) */
  api("get", "/delivery/api/bootstrap", async () => {
    const [origin, trucks, trips, placed] = await Promise.all([
      delivery.getOrigin(), delivery.listTrucks(), delivery.listTrips(), delivery.placedTrackings(),
    ]);
    return { origin, trucks, trips, placed };
  });

  /* จุดโกดัง */
  api("get", "/delivery/api/origin", async () => ({ origin: await delivery.getOrigin() }));
  api("post", "/delivery/api/origin", async (req) =>
    ({ origin: await delivery.setOrigin(req.body.lat, req.body.lng, req.body.label) }));

  /* 📦 สมุดสาขาขนส่ง (ภูม 2026-12-11) — ปักหมุดสาขาแล้ว งานขนส่งเข้าแผนได้
     🔑 สาขาไหนใกล้โกดังสุดก็ไปสาขานั้น (ระบบเลือกให้เอง) */
  api("get", "/delivery/api/carriers", async () => delivery.carrierDesk());
  api("post", "/delivery/api/carrier/pin", async (req) =>
    ({ ok: true, book: await delivery.putCarrierBranch(req.body.carrier, req.body.name, req.body.lat, req.body.lng) }));
  api("post", "/delivery/api/carrier/unpin", async (req) =>
    ({ ok: true, book: await delivery.removeCarrierBranch(req.body.carrier, req.body.name) }));

  /* รถ */
  api("get", "/delivery/api/trucks", async () => ({ trucks: await delivery.listTrucks() }));
  api("post", "/delivery/api/truck/add", async (req) => delivery.addTruck(req.body));
  api("post", "/delivery/api/truck/update", async (req) => delivery.updateTruck(req.body.id, req.body));
  api("post", "/delivery/api/truck/delete", async (req) => delivery.deleteTruck(req.body.id));

  /* เที่ยวส่ง + จุดส่ง */
  api("get", "/delivery/api/trips", async () => ({ trips: await delivery.listTrips() }));
  api("get", "/delivery/api/trip", async (req) => ({ trip: await delivery.getTrip(req.query.id) }));
  api("post", "/delivery/api/trip/create", async (req) => delivery.createTrip(req.body));
  api("post", "/delivery/api/trip/update", async (req) => delivery.updateTrip(req.body.id, req.body));
  api("post", "/delivery/api/trip/delete", async (req) => delivery.deleteTrip(req.body.id));
  api("post", "/delivery/api/trip/stops", async (req) => ({ trip: await delivery.setStops(req.body.id, req.body.stops) }));

  /* 🛣 เส้นทางตามถนนจริง (ภูม 2026-12-12) — OSRM ฟรีเป็นหลัก · Mapbox สำรอง/รถติด
     🪤 ล้ม = ตอบ ok:false ไม่ใช่ 400 — จอจะได้วาดเส้นปะแบบเดิมต่อได้ ไม่ใช่ขึ้น error ทั้งแผง */
  api("post", "/delivery/api/route", async (req) =>
    ROUTE.routePath(req.body && req.body.points, {
      token: process.env.MAPBOX_TOKEN || "",
      traffic: !!(req.body && req.body.traffic),
    }));

  /* งานพร้อมส่ง (จากท่อ pacred เดิม — แค่อ่าน) */
  api("get", "/delivery/api/jobs", async () => delivery.readyJobs());
  /* 📋 รอบมอบงานคนขับของวันนั้น (ภูม 2026-11-25) — ?day=YYYY-MM-DD · ไม่ส่ง = วันนี้ */
  api("get", "/delivery/api/runs", async (req) =>
    delivery.driverRuns(String(req.query.day || "").trim() || null, Number(req.query.run) || null));
  /* 🔗 ลิงก์ให้คนขับของรอบที่มอบในระบบ Pacred แล้ว (ภูม 2026-11-25)
     🔑 ประกอบ url ด้วยสูตรเดียวกับปุ่มลิงก์ของเที่ยวปกติ — ไม่มีรูปลิงก์ที่สอง */
  api("post", "/delivery/api/runs/link", async (req) => {
    const r = await delivery.linkForRun(req.body && req.body.run, req.body && req.body.name);
    const base = String(process.env.RENDER_EXTERNAL_URL || process.env.SELF_URL || "").replace(/[/]+$/, "");
    return Object.assign({}, r, {
      url: base ? base + "/delivery/driver?trip=" + encodeURIComponent(String(r.tripId)) + "&t=" + r.token : "",
    });
  });

  /* ── หน้าคนขับ + ติดตามรถ (เฟส 4) ─────────────────────────────── */
  /* แอดมิน (ต้องมีคีย์): ตำแหน่งรถล่าสุด + ขอลิงก์ให้คนขับของเที่ยว */
  api("get", "/delivery/api/positions", async () => ({
    positions: await delivery.listTripPositions(),
    /* คนที่กดเปิดสวิตช์แล้วแต่ GPS ยังไม่มา — ยังไม่มีหมุดให้วาด แต่หัวหน้าควรรู้ */
    waiting: await delivery.listDriversWaiting(),
  }));
  api("post", "/delivery/api/trip/driver-link", async (req) => {
    const token = await delivery.driverTripToken(req.body.id);
    const base = String(process.env.RENDER_EXTERNAL_URL || process.env.SELF_URL || "").replace(/[/]+$/, "");
    return { token, url: base ? base + "/delivery/driver?trip=" + encodeURIComponent(String(req.body.id || "")) + "&t=" + token : "" };
  });

  /* คนขับ: หน้า + ท่อข้อมูล — ไม่ใช้คีย์แอดมิน · ยืนยันด้วยโทเคนของเที่ยว (ดูอย่างเดียว) */
  app.get("/delivery/driver", (req, res) => {
    res.type("html").send(injectPwa(readFileCached("driver.html"), "/delivery/driver"));
  });
  app.get("/delivery/api/driver/trip", async (req, res) => {
    try { res.json({ trip: await delivery.getTripForDriver(req.query.trip, req.query.t) }); }
    catch (e) { res.status(400).json({ error: (e && e.message) || "เปิดเที่ยวไม่ได้" }); }
  });
  app.post("/delivery/api/driver/ping", json, async (req, res) => {
    try { res.json(await delivery.driverPing(req.body.trip, req.body.t, req.body.lat, req.body.lng)); }
    catch (e) { res.status(400).json({ error: (e && e.message) || "ส่งตำแหน่งไม่ได้" }); }
  });
  /* 📍 คนขับยืนหน้าบ้านลูกค้าแล้วกดปักหมุดกลับเข้าระบบ Pacred (ภูม 2026-11-25) */
  app.post("/delivery/api/driver/pin", json, async (req, res) => {
    const b = req.body || {};
    try {
      res.json(await delivery.driverPinStop(b.trip, b.t, b.trackings, b.lat, b.lng, b.accuracyM));
    } catch (e) { res.status(400).json({ error: (e && e.message) || "ปักหมุดไม่สำเร็จ" }); }
  });

  console.log(
    activeKey()
      ? "🚚 หน้าวางแผนจัดส่งเปิดอยู่ที่ /delivery (ใส่คีย์ครั้งแรกครั้งเดียว · แถบซ้ายสลับไปศูนย์จัดการได้)"
      : "⚠️ ยังไม่ได้ตั้ง MANAGER_KEY/ADMIN_KEY — หน้าวางแผนจัดส่งปิดอยู่",
  );
}

/** ลิงก์หน้าวางแผนจัดส่ง (พากุญแจไปด้วย) — "" = เปิดไม่ได้ · ใช้ทำปุ่มในบอท */
function deliveryLink() {
  const base = String(process.env.RENDER_EXTERNAL_URL || process.env.SELF_URL || "").replace(/[/]+$/, "");
  /* 🔑 ต้องเป็นคีย์ "ใบที่ด่านรับ" (activeKey = MANAGER_KEY ก่อน ไม่มีก็ ADMIN_KEY)
     ❌ เดิมที่นี่สลับลำดับเป็น ADMIN ก่อน ⇒ วันไหนตั้ง 2 ใบไม่เหมือนกัน ลิงก์ในบอทจะถูกด่านตีกลับ */
  const key = activeKey();
  if (!base || !key) return "";
  return base + "/delivery?key=" + encodeURIComponent(key);
}

module.exports = { mountDelivery, deliveryLink, checkKey, planBrowserSource, territoryBrowserSource, nearLibBrowserSource, districtBookBrowserSource, injectPlan };
