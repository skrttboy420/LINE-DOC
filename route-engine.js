// ============================================================
// 🛣 ตัวหาเส้นทางตามถนนจริง — ภูม 2026-12-12
//   *"ตอนนี้เส้นทางมันยังเป็นเส้นตรง เส้นปะอยู่ ถ้าให้ขึ้นแบบ gps ตามถนนจริงเลยได้หรือป่าว
//     จะได้คำนวณระยะเวลาในการเดินทางคร่าวๆได้ด้วย"*
//   *"ใช้ทั้ง mapbox ทั้ง OSRM ด้วยเลยได้มั้ย ทำไงให้ใช้ฟรี แต่มีประสิทธิภาพ"*
//
// 🔑 กติกา "ฟรีแต่ดี" — 3 ชั้น เรียงจากถูกสุดไปแพงสุด:
//    ① แคช     — เส้นทางเดิม (จุดชุดเดิม) ไม่ยิงซ้ำ · จุดส่งแทบไม่เปลี่ยนทุกวัน
//                 ⇒ ยิงจริงน้อยกว่าที่คิดมาก
//    ② OSRM    — เซิร์ฟเวอร์สาธารณะ ฟรีไม่จำกัด ไม่ต้องมีคีย์
//                 ข้อเสีย: ไม่รู้รถติด · บางเวลาช้า/ล่ม ⇒ จึงต้องมีชั้น ③
//    ③ Mapbox  — ฟรี 100,000 ครั้ง/เดือน · **รู้รถติดจริง** (profile driving-traffic)
//                 ใช้เฉพาะตอน ② ล้ม/ช้าเกิน หรือเมื่อผู้เรียกขอความแม่น (wantTraffic)
//
// 📏 ประเมินจริง: ภูมจัดรถวันละ ~20 ครั้ง × 30 วัน = ~600 ครั้ง/เดือน
//    ⇒ ต่อให้ยิง Mapbox ทุกครั้งก็ใช้โควต้าแค่ 0.6% · มี OSRM นำหน้าอีก ⇒ ฟรีสบาย
//
// 🪤 ทุกชั้นล้ม = คืน ok:false **ไม่โยน error** — จอต้องวาดเส้นปะแบบเดิมต่อได้
//    (เส้นทางเป็นของประกอบ ไม่ใช่ของหลัก · ล่มแล้วห้ามทำหน้าวางแผนใช้ไม่ได้)
// ============================================================

/** เพดานจุดต่อคำขอ — OSRM สาธารณะรับ ~100 แต่เอาพอดีกับเที่ยวจริง (ภูมตั้งเพดาน 12 จุด/เที่ยว) */
const MAX_POINTS = 25;

/** แคชในหน่วยความจำ — Render รีสตาร์ทแล้วหาย แต่ระหว่างวันช่วยได้มาก */
const CACHE_MAX = 500;
const CACHE_TTL_MS = 6 * 60 * 60 * 1000;   /* 6 ชม. — ถนนไม่เปลี่ยน แต่รถติดเปลี่ยน */
const cache = new Map();

/** เวลารอ OSRM ก่อนยอมแพ้ไปใช้ Mapbox — สาธารณะช้าได้ แต่ถ้าเกินนี้รอไม่ไหว */
const OSRM_TIMEOUT_MS = 6000;
const MAPBOX_TIMEOUT_MS = 8000;

function num(v) { return typeof v === "number" && Number.isFinite(v) ? v : NaN; }

/**
 * ล้างรายการจุด → [{lat,lng}] ที่ใช้ได้จริง
 * 🪤 จุดที่พิกัดเพี้ยน (0,0 · นอกโลก) ต้องตกตรงนี้ ไม่ใช่ไปโผล่เป็นเส้นพาดข้ามทะเล
 */
function cleanPoints(points) {
  const out = [];
  for (const p of points || []) {
    const lat = num(p && p.lat), lng = num(p && p.lng);
    if (!Number.isFinite(lat) || !Number.isFinite(lng)) continue;
    if (lat < -85 || lat > 85 || lng < -180 || lng > 180) continue;
    if (lat === 0 && lng === 0) continue;
    /* จุดซ้ำติดกัน = ไม่ต้องส่งไปให้บริการคิด (บางเจ้าตอบ error) */
    const last = out[out.length - 1];
    if (last && Math.abs(last.lat - lat) < 1e-7 && Math.abs(last.lng - lng) < 1e-7) continue;
    out.push({ lat: lat, lng: lng });
  }
  return out.slice(0, MAX_POINTS);
}

/** คีย์แคช — ปัดทศนิยม 5 ตำแหน่ง (~1 เมตร) เพื่อให้จุดที่ขยับนิดเดียวใช้แคชเดิมได้ */
function cacheKey(pts, profile) {
  return profile + "|" + pts.map((p) => p.lat.toFixed(5) + "," + p.lng.toFixed(5)).join(";");
}

function cacheGet(key) {
  const hit = cache.get(key);
  if (!hit) return null;
  if (Date.now() - hit.at > CACHE_TTL_MS) { cache.delete(key); return null; }
  /* แตะแล้วเลื่อนไปท้าย — ตัวที่ไม่ได้ใช้นานจะหลุดก่อน (LRU อย่างง่าย) */
  cache.delete(key); cache.set(key, hit);
  return hit.val;
}

function cachePut(key, val) {
  cache.set(key, { at: Date.now(), val: val });
  while (cache.size > CACHE_MAX) cache.delete(cache.keys().next().value);
}

/** ล้างแคชทั้งเล่ม — ไว้ให้เทสเริ่มใหม่สะอาดๆ */
function clearCache() { cache.clear(); }

/** ดึงด้วยเพดานเวลา — fetch ของ Node 18+ รองรับ AbortSignal */
async function getJson(url, timeoutMs) {
  const ctl = new AbortController();
  const t = setTimeout(() => ctl.abort(), timeoutMs);
  try {
    const r = await fetch(url, { signal: ctl.signal });
    if (!r.ok) throw new Error("HTTP " + r.status);
    return await r.json();
  } finally { clearTimeout(t); }
}

/** พิกัดเป็นข้อความแบบที่ทั้ง 2 เจ้าใช้: lng,lat คั่นด้วย ; */
function coordPath(pts) {
  return pts.map((p) => p.lng.toFixed(6) + "," + p.lat.toFixed(6)).join(";");
}

/**
 * แปลงคำตอบของทั้ง 2 เจ้า (รูปร่างเดียวกัน — Mapbox ใช้ OSRM เป็นฐาน) → ของเรา
 * คืน null ถ้าคำตอบไม่มีเส้นทางที่ใช้ได้
 */
function readRoute(data, via) {
  const r = data && Array.isArray(data.routes) && data.routes[0];
  if (!r) return null;
  const coords = r.geometry && Array.isArray(r.geometry.coordinates) ? r.geometry.coordinates : [];
  if (coords.length < 2) return null;
  return {
    ok: true,
    via: via,
    distanceKm: Math.round((Number(r.distance) || 0) / 100) / 10,   /* เมตร → กม. ทศนิยม 1 */
    durationMin: Math.round((Number(r.duration) || 0) / 60),
    /* คืนเป็น [lat,lng] ให้ Leaflet วาดได้เลย (ของต้นทางเป็น lng,lat — สลับกัน) */
    line: coords.map((c) => [c[1], c[0]]),
  };
}

async function viaOsrm(pts) {
  const url =
    "https://router.project-osrm.org/route/v1/driving/" + coordPath(pts) +
    "?overview=full&geometries=geojson";
  return readRoute(await getJson(url, OSRM_TIMEOUT_MS), "osrm");
}

async function viaMapbox(pts, token, wantTraffic) {
  /* driving-traffic = รู้รถติดจริง (ของที่ OSRM ให้ไม่ได้) · จำกัด 25 จุดเท่ากัน */
  const profile = wantTraffic ? "driving-traffic" : "driving";
  const url =
    "https://api.mapbox.com/directions/v5/mapbox/" + profile + "/" + coordPath(pts) +
    "?overview=full&geometries=geojson&access_token=" + encodeURIComponent(token);
  return readRoute(await getJson(url, MAPBOX_TIMEOUT_MS), wantTraffic ? "mapbox-traffic" : "mapbox");
}

/**
 * หาเส้นทางตามถนนจริง
 *
 * @param {Array}  points   [{lat,lng}] เรียงตามลำดับที่จะวิ่ง (จุดแรก = ออกจากโกดัง)
 * @param {object} opts     { token: คีย์ Mapbox · traffic: อยากได้เวลาที่รวมรถติด · noCache: ข้ามแคช }
 * @returns {object} { ok, via, distanceKm, durationMin, line } หรือ { ok:false, error }
 */
async function routePath(points, opts) {
  const o = opts || {};
  const pts = cleanPoints(points);
  if (pts.length < 2) return { ok: false, error: "ต้องมีอย่างน้อย 2 จุดที่มีหมุด" };

  const wantTraffic = !!o.traffic && !!o.token;
  const key = cacheKey(pts, wantTraffic ? "traffic" : "plain");
  if (!o.noCache) {
    const hit = cacheGet(key);
    if (hit) return { ...hit, cached: true };
  }

  const errs = [];

  /* ③ อยากได้เวลารวมรถติด = ต้องเป็น Mapbox เท่านั้น (OSRM ไม่มีข้อมูลนี้) ⇒ ลองก่อน */
  if (wantTraffic) {
    try {
      const r = await viaMapbox(pts, o.token, true);
      if (r) { cachePut(key, r); return r; }
      errs.push("mapbox: ไม่มีเส้นทาง");
    } catch (e) { errs.push("mapbox: " + (e && e.message)); }
  }

  /* ② ทางหลักของงานปกติ — ฟรี ไม่จำกัด ไม่ต้องมีคีย์ */
  try {
    const r = await viaOsrm(pts);
    if (r) { cachePut(key, r); return r; }
    errs.push("osrm: ไม่มีเส้นทาง");
  } catch (e) { errs.push("osrm: " + (e && e.message)); }

  /* ③ สำรอง — OSRM ล่ม/ช้า แล้วมีคีย์ Mapbox ก็ยังไปต่อได้ */
  if (o.token && !wantTraffic) {
    try {
      const r = await viaMapbox(pts, o.token, false);
      if (r) { cachePut(key, r); return r; }
      errs.push("mapbox: ไม่มีเส้นทาง");
    } catch (e) { errs.push("mapbox: " + (e && e.message)); }
  }

  return { ok: false, error: errs.join(" · ") || "หาเส้นทางไม่ได้" };
}

module.exports = {
  routePath, cleanPoints, cacheKey, clearCache, readRoute,
  MAX_POINTS, CACHE_MAX, CACHE_TTL_MS,
};
