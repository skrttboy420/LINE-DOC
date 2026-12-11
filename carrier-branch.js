// ============================================================
// 📦 สมุดสาขาขนส่ง — ภูม 2026-12-11
//   *"พวกขนส่งบางที่มันก็อยู่โซนเดียวกันติดๆกันเลย จะได้แพลนขนส่งได้ด้วยเหมือนกัน"*
//   *"ถ้าถามว่าแล้วไปส่งขนส่งสาขาไหน ให้ดูจากหมุดโกดังเราอะ สาขาไหนใกล้โกดังสุด
//     ก็ไปขนส่งสาขานั้นแหละ"*
//
// 🔴 ปัญหาเดิม: งานที่ส่งผ่านขนส่งเอกชนถูกตั้งให้ **ไม่มีหมุด** (lat/lng = null)
//    เพราะที่อยู่บนงานคือบ้านลูกค้าที่ขนส่งจะไปส่งต่อ ไม่ใช่จุดที่คนขับเราไป
//    ⇒ ตัวจัดเส้นทางจับไม่ได้ ⇒ หน้าวางแผนซ่อนทิ้ง ("ซ่อน 77 งานที่เจ้าอื่นไปส่ง")
//
// 🔑 ของที่ขาดมีอย่างเดียว = **ที่อยู่สาขาขนส่ง** — ระบบ Pacred รู้แค่ชื่อเจ้า ("ธนามัย")
//    ไม่รู้ว่าสาขาอยู่ตรงไหน ⇒ สมุดเล่มนี้เก็บหมุดสาขาไว้เอง (ในบอท ไม่แตะฐาน Pacred)
//    พอมีหมุด งานขนส่งก็เป็น "จุด" ปกติ เข้าเที่ยวเดียวกับงานเหมาๆ ได้เลย
//
// 📒 เก็บที่ dp_setting key "carrier_branches" — รูปร่าง:
//      { "<คีย์เจ้า>": { label: "ธนามัย", branches: [ {name, lat, lng}, … ] } }
//    1 เจ้ามีหลายสาขาได้ · เวลาใช้ ระบบเลือก **สาขาที่ใกล้โกดังสุด** ให้เอง (กฎของภูม)
//
// 🪤 สมุดนี้ **ไม่มีข้อมูลตั้งต้น** — เริ่มเปล่า แล้วจอจะขึ้นรายชื่อเจ้าที่มีงานจริง
//    พร้อมป้าย "ยังไม่ปักหมุด" ให้ภูมปักทีละเจ้า ⇒ ไม่ต้องเดาว่ามีกี่เจ้า งานบอกเอง
// ============================================================

/** กรอบประเทศไทยหยาบๆ — กันปักหมุดหลุดทะเล/ต่างประเทศ (ชุดเดียวกับ inThai ใน delivery.js) */
const TH_BOUNDS = { latMin: 5.5, latMax: 20.6, lngMin: 97.3, lngMax: 105.7 };

function inThai(lat, lng) {
  return (
    Number.isFinite(lat) && Number.isFinite(lng) &&
    lat >= TH_BOUNDS.latMin && lat <= TH_BOUNDS.latMax &&
    lng >= TH_BOUNDS.lngMin && lng <= TH_BOUNDS.lngMax
  );
}

/**
 * คีย์ของเจ้าขนส่ง — ใช้เทียบว่า "เจ้าเดียวกัน" ไหม
 * 🪤 ในฐานจริงชื่อเจ้ามาไม่นิ่ง: "ธนามัย" · "ธนามัย " · "ธนามัย  ขนส่ง" · "NIM EXPRESS" vs "nim express"
 *    ⇒ ตัดช่องว่างหัวท้าย ยุบช่องว่างกลาง ทำตัวพิมพ์เล็ก แล้วค่อยเทียบ
 *    ❌ ห้ามตัดคำว่า "ขนส่ง" ออก — "ขนส่ง เอส.พี.สุภาภัณฑ์" เป็นชื่อจริงของเจ้า ไม่ใช่คำต่อท้าย
 */
function carrierKey(name) {
  return String(name == null ? "" : name).trim().replace(/\s+/g, " ").toLowerCase();
}

function clip(s, n) {
  return String(s == null ? "" : s).trim().slice(0, n);
}

/** ระยะเส้นตรงระหว่าง 2 หมุด (กม.) — สูตรเดียวกับ haversineKm ใน trip-plan.js */
function kmBetween(a, b) {
  const R = Math.PI / 180;
  const dLat = (b.lat - a.lat) * R;
  const dLng = (b.lng - a.lng) * R;
  const s =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(a.lat * R) * Math.cos(b.lat * R) * Math.sin(dLng / 2) ** 2;
  return 2 * 6371 * Math.asin(Math.sqrt(s));
}

/**
 * ล้างสาขา 1 แถวที่รับมาจากจอ/ฐาน → คืน {name, lat, lng} หรือ null ถ้าใช้ไม่ได้
 * 🪤 ไม่เชื่อค่าที่อ่านจากฐาน — ของในฐานอาจถูกเขียนไว้ตอนโค้ดยังไม่มีด่าน
 */
function cleanBranch(raw) {
  if (!raw || typeof raw !== "object") return null;
  const lat = Number(raw.lat);
  const lng = Number(raw.lng);
  if (!inThai(lat, lng)) return null;
  const name = clip(raw.name, 60);
  return { name: name || "สาขา", lat: +lat.toFixed(7), lng: +lng.toFixed(7) };
}

/**
 * ล้างสมุดทั้งเล่มที่อ่านมาจากฐาน → ทรงที่โค้ดที่เหลือเชื่อได้
 * เจ้าที่ไม่มีสาขาที่ใช้ได้เลย = ตัดทิ้งจากเล่ม (เท่ากับ "ยังไม่ปักหมุด")
 */
function cleanBook(raw) {
  const out = {};
  if (!raw || typeof raw !== "object") return out;
  for (const k of Object.keys(raw)) {
    const key = carrierKey(k);
    if (!key) continue;
    const v = raw[k];
    if (!v || typeof v !== "object") continue;
    const list = Array.isArray(v.branches) ? v.branches : [];
    const branches = list.map(cleanBranch).filter(Boolean).slice(0, 50);
    if (!branches.length) continue;
    out[key] = { label: clip(v.label, 60) || key, branches: branches };
  }
  return out;
}

/**
 * สาขาที่ใกล้โกดังสุด — **กฎของภูม 2026-12-11**
 * คืน {name, lat, lng, km} · ไม่มีสาขา/โกดังไม่มีหมุด = null
 */
function nearestBranch(branches, origin) {
  const list = (Array.isArray(branches) ? branches : []).map(cleanBranch).filter(Boolean);
  if (!list.length) return null;
  if (!origin || !inThai(Number(origin.lat), Number(origin.lng))) {
    /* โกดังยังไม่ได้ปักหมุด = เลือกไม่ได้ว่าสาขาไหนใกล้ ⇒ เอาสาขาแรกไปก่อน ดีกว่าไม่มีหมุดเลย */
    return Object.assign({}, list[0], { km: null });
  }
  const o = { lat: Number(origin.lat), lng: Number(origin.lng) };
  let best = null;
  for (const b of list) {
    const km = kmBetween(o, b);
    if (!best || km < best.km) best = Object.assign({}, b, { km: +km.toFixed(2) });
  }
  return best;
}

/** หาสาขาที่จะไปวางของของเจ้านี้ — ยังไม่ปักหมุด = null */
function branchFor(book, carrier, origin) {
  const key = carrierKey(carrier);
  if (!key) return null;
  const entry = (book || {})[key];
  if (!entry) return null;
  return nearestBranch(entry.branches, origin);
}

/** เพิ่ม/แก้สาขา 1 แห่ง — คืนสมุดเล่มใหม่ (ไม่แก้ของเดิมในที่) */
function putBranch(book, carrier, branch) {
  const key = carrierKey(carrier);
  if (!key) throw new Error("ไม่รู้ว่าเป็นขนส่งเจ้าไหน");
  const b = cleanBranch(branch);
  if (!b) throw new Error("หมุดสาขาไม่ถูกต้อง (ต้องอยู่ในไทย)");
  const next = cleanBook(book);
  const entry = next[key] || { label: clip(carrier, 60) || key, branches: [] };
  /* ชื่อสาขาซ้ำ = แก้หมุดของสาขาเดิม ไม่ใช่เพิ่มแถวใหม่ (ภูมกดปักซ้ำไม่ให้ของงอก) */
  const same = entry.branches.findIndex((x) => clip(x.name, 60) === b.name);
  if (same >= 0) entry.branches[same] = b;
  else entry.branches.push(b);
  next[key] = { label: entry.label, branches: entry.branches.slice(0, 50) };
  return next;
}

/** ลบสาขา 1 แห่ง — ลบสาขาสุดท้ายของเจ้าไหน เจ้านั้นหลุดจากเล่ม (= กลับเป็นยังไม่ปักหมุด) */
function removeBranch(book, carrier, branchName) {
  const key = carrierKey(carrier);
  const next = cleanBook(book);
  const entry = next[key];
  if (!entry) return next;
  const nm = clip(branchName, 60);
  entry.branches = entry.branches.filter((x) => clip(x.name, 60) !== nm);
  if (!entry.branches.length) delete next[key];
  else next[key] = entry;
  return next;
}

/**
 * รายการให้หน้าจอโชว์ — "เจ้าไหนปักแล้ว เจ้าไหนยังไม่ปัก และมีงานค้างกี่ชิ้น"
 * @param counts  {"<ชื่อเจ้าตามที่ Pacred ส่งมา>": จำนวนงาน}
 * 🔑 เรียง **ยังไม่ปักขึ้นก่อน แล้วงานเยอะก่อน** — เจ้าที่ค้างเยอะสุดคือเจ้าที่ควรปักก่อน
 */
function carrierDesk(book, counts, origin) {
  const clean = cleanBook(book);
  const seen = new Map();
  /* เจ้าที่มีงานจริงวันนี้ */
  for (const name of Object.keys(counts || {})) {
    const key = carrierKey(name);
    if (!key) continue;
    const prev = seen.get(key);
    const jobs = (prev ? prev.jobs : 0) + (Number(counts[name]) || 0);
    seen.set(key, { key: key, label: clip(name, 60) || key, jobs: jobs });
  }
  /* เจ้าที่ปักหมุดไว้แล้วแต่วันนี้ไม่มีงาน — ยังต้องขึ้นให้เห็น (จะได้แก้หมุดได้) */
  for (const key of Object.keys(clean)) {
    if (!seen.has(key)) seen.set(key, { key: key, label: clean[key].label, jobs: 0 });
  }
  const rows = [...seen.values()].map((r) => {
    const entry = clean[r.key];
    const branches = entry ? entry.branches : [];
    return {
      key: r.key,
      label: entry ? entry.label : r.label,
      jobs: r.jobs,
      branches: branches,
      pinned: branches.length > 0,
      nearest: nearestBranch(branches, origin),
    };
  });
  rows.sort((a, b) => {
    if (a.pinned !== b.pinned) return a.pinned ? 1 : -1;  // ยังไม่ปัก ขึ้นก่อน
    if (b.jobs !== a.jobs) return b.jobs - a.jobs;         // งานเยอะ ขึ้นก่อน
    return a.label.localeCompare(b.label, "th");
  });
  return rows;
}

module.exports = {
  TH_BOUNDS, inThai, carrierKey, kmBetween,
  cleanBranch, cleanBook, nearestBranch, branchFor,
  putBranch, removeBranch, carrierDesk,
};
