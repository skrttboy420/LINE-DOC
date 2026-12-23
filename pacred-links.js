/**
 * pacred-links.js — ทะเบียน "หน้างานในระบบ Pacred" ที่ JARVIS ส่งลิงก์ให้ได้
 *
 * ภูม 2026-12-17: *"บอก javis ว่า 'ขอลิงค์หน้ามอบหมายงานคนขับ' … เพื่อสามารถจิ้มเข้าไปได้เลย"*
 *
 * 🔑 ทำไมเก็บไว้ที่นี่ ไม่ดึงจากเว็บ Pacred
 *    เมนูฝั่งนั้นเก็บเป็น "รหัสภาษา" (labelKey) ไม่ใช่ชื่อไทย ⇒ ดึงมาก็ยังต้องแปลอีกต่อ
 *    ทะเบียนเล็กๆ ที่นี่ **ภูมแก้เองได้ทันที** ไม่ต้องรอ deploy เว็บ Pacred
 *
 * 🔧 เพิ่มหน้าใหม่: ใส่อีกบรรทัดใน PAGES — `words` คือคำที่คนน่าจะพูด (ยิ่งหลายยิ่งเจอง่าย)
 * 🪤 path ต้องมีจริงในเว็บ (เช็คแล้ว 2026-12-18) — พิมพ์ผิด = คนกดแล้วเจอหน้า 404
 */

const BASE = () => (process.env.PACRED_API_URL || "https://pacred.co.th").replace(/\/+$/, "");

/** หน้างานที่ส่งลิงก์ให้ได้ — เรียงตามกลุ่มงาน */
const PAGES = [
  // ── คนขับ / จัดส่ง ────────────────────────────────────────────
  { path: "/admin/drivers",                    name: "มอบงานคนขับ",
    words: ["มอบงานคนขับ", "มอบหมายงานคนขับ", "มอบหมายคนขับ", "จัดรถ", "จ่ายงานคนขับ", "มอบงาน"] },
  { path: "/admin/drivers/monitor",            name: "ตรวจการมอบหมายคนขับ",
    words: ["ตรวจการมอบหมาย", "ตรวจคนขับ", "เช็คคนขับ", "ติดตามคนขับ", "คนขับถึงไหน"] },
  { path: "/admin/driver-runs",                name: "รอบมอบงานคนขับ",
    words: ["รอบมอบงาน", "รอบคนขับ", "รอบวิ่ง", "ใบมอบงาน"] },
  { path: "/admin/planning",                   name: "วางแผนจัดส่ง",
    words: ["วางแผนจัดส่ง", "แพลนรถ", "วางแผนส่ง", "planning"] },

  // ── โกดัง ────────────────────────────────────────────────────
  { path: "/admin/barcode/driver/import",      name: "ยิงรับเข้าโกดังไทย",
    words: ["ยิงรับเข้า", "ยิงของเข้า", "รับเข้าโกดัง", "สแกนรับเข้า", "ยิงเข้าโกดังไทย"] },
  { path: "/admin/barcode/putaway",            name: "เก็บเข้าชั้น",
    words: ["เก็บเข้าชั้น", "ยิงเข้าชั้น", "ขึ้นชั้น", "เก็บของเข้าล็อก", "putaway"] },
  { path: "/admin/warehouse/pending-shelf",    name: "ของรอเก็บเข้าชั้น",
    words: ["รอเก็บเข้าชั้น", "ของค้างที่พัก", "ของยังไม่ขึ้นชั้น", "temp"] },
  { path: "/admin/warehouse/cabinet-check",    name: "ตรวจนับตู้",
    words: ["ตรวจนับตู้", "เช็คตู้", "นับตู้"] },
  { path: "/admin/warehouse/location-labels",  name: "พิมพ์ป้ายล็อกโกดัง",
    words: ["พิมพ์ป้าย", "ป้ายล็อก", "สติกเกอร์ล็อก", "ป้ายชั้นวาง"] },
  { path: "/admin/warehouse/worker",           name: "จอพนักงานโกดัง",
    words: ["จอพนักงานโกดัง", "หน้าโกดัง", "งานโกดัง"] },

  // ── ตู้ / นำเข้า ──────────────────────────────────────────────
  { path: "/admin/forwarders",                 name: "รายการนำเข้า (ฝากนำเข้า)",
    words: ["รายการนำเข้า", "ฝากนำเข้า", "งานนำเข้า", "forwarders", "รายการขนส่ง"] },
  { path: "/admin/report-cnt",                 name: "รายงานตู้สินค้า",
    words: ["รายงานตู้", "ตรวจตู้", "report cnt", "ข้อมูลตู้", "ตู้สินค้า"] },
  { path: "/admin/momo-containers",            name: "ตู้ MOMO",
    words: ["ตู้โมโม่", "momo", "โมโม่", "ตู้ momo"] },
  { path: "/admin/api-forwarder-momo/sync",    name: "ซิงก์ข้อมูล MOMO",
    words: ["ซิงก์ momo", "ดึงข้อมูลโมโม่", "sync momo"] },
  { path: "/admin/api-forwarder-momo/packing-upload", name: "อัปไฟล์ packing MOMO",
    words: ["อัปไฟล์ packing", "packing list", "อัปโหลด packing"] },

  // ── เงิน / ลูกค้า ─────────────────────────────────────────────
  { path: "/admin/service-orders",             name: "ฝากสั่งซื้อ",
    words: ["ฝากสั่งซื้อ", "สั่งซื้อ", "ออเดอร์", "service orders"] },
  { path: "/admin/yuan-payments",              name: "ฝากโอน (หยวน)",
    words: ["ฝากโอน", "โอนหยวน", "yuan"] },
  { path: "/admin/wallet",                     name: "กระเป๋าเงิน",
    words: ["กระเป๋าเงิน", "wallet", "เงินในระบบ"] },
  { path: "/admin/wallet/pay-user",            name: "จ่ายแทนลูกค้า",
    words: ["จ่ายแทน", "จ่ายแทนลูกค้า", "pay user"] },
  { path: "/admin/customers",                  name: "ข้อมูลลูกค้า",
    words: ["ลูกค้า", "ข้อมูลลูกค้า", "customers", "ทะเบียนลูกค้า"] },
  { path: "/admin/search",                     name: "ค้นหาทั้งระบบ",
    words: ["ค้นหา", "search", "หาของ", "ค้นทั้งระบบ"] },
  { path: "/admin",                            name: "หน้าแรกหลังบ้าน",
    words: ["หน้าแรก", "หลังบ้าน", "dashboard", "แดชบอร์ด", "หน้าหลัก"] },
];

/** ลิงก์เต็มของ path ในระบบ Pacred */
function pacredUrl(path) {
  const p = String(path || "").trim();
  if (!p) return BASE();
  return BASE() + (p.startsWith("/") ? p : "/" + p);
}

/** ลิงก์หน้างานฝากนำเข้ารายชิ้น (เลขงานในระบบ) */
function jobUrl(fid) {
  const n = Number(fid);
  return Number.isFinite(n) && n > 0 ? pacredUrl("/admin/forwarders/" + n) : null;
}

/**
 * 🔎 ลิงก์หน้ารายการนำเข้าที่ **ค้นแทรคนี้ไว้ให้แล้ว** (ภูม 2026-12-23)
 *
 * ภูม: *"ส่งลิงค์ของหน้างานนั้นมาให้ได้เลย อาจจะเป็นลิงค์หน้า /admin/forwarders นี้
 *        หน้ารายการนำเข้า ที่ค้นหาแทรคชิบเม้นนั้นมาให้แล้ว"*
 *
 * 🔑 `all=1` = หนีกรอบ "30 วันล่าสุด" ของหน้านั้น — ไม่ใส่แล้วของเก่าจะหาไม่เจอ
 *    (กดลิงก์ไปแล้วหน้าว่าง ทั้งที่ของมีอยู่ = เสียเวลากว่าไม่ส่งลิงก์)
 * 🔒 ค้นด้วย **เลขฐานของชิปเม้น** (ตัดหาง -1/8 ทิ้ง) ⇒ เห็นทั้งชิปเม้น ไม่ใช่กล่องเดียว
 */
function trackSearchUrl(tracking) {
  const t = String(tracking == null ? "" : tracking).trim();
  if (!t) return null;
  const base = t.replace(/-\d+\/\d+$/, "").trim();
  if (!base) return null;
  return pacredUrl("/admin/forwarders") + "?q=" + encodeURIComponent(base) + "&all=1";
}

const norm = (s) => String(s || "").toLowerCase().replace(/[\s\-_.]/g, "");

/**
 * ค้นหน้าจากคำพูดของคน — คืนมากสุด `limit` หน้า เรียงตามความตรง
 *
 * ให้คะแนน: ชื่อหน้าตรงเป๊ะ 100 · คำพ้องตรงเป๊ะ 90 · ชื่อหน้ามีคำนั้น 60 ·
 *           คำพ้องอยู่ในประโยค 50 · คำในประโยคอยู่ในชื่อหน้า 30
 */
function findPages(ask, limit = 3) {
  const q = norm(ask);
  if (!q) return [];

  const scored = [];
  for (const p of PAGES) {
    const n = norm(p.name);
    let score = 0;
    if (q === n) score = 100;
    else if (p.words.some((w) => norm(w) === q)) score = 90;
    else if (q.includes(n) && n.length >= 4) score = 60;
    else {
      for (const w of p.words) {
        const nw = norm(w);
        if (nw.length >= 3 && q.includes(nw)) { score = Math.max(score, 50 + nw.length); break; }
      }
      if (!score && n.length >= 4 && n.includes(q) && q.length >= 3) score = 30;
    }
    if (score > 0) scored.push({ ...p, score, url: pacredUrl(p.path) });
  }

  scored.sort((a, b) => b.score - a.score || a.name.length - b.name.length);
  return scored.slice(0, Math.max(1, limit)).map(({ name, path, url }) => ({ name, path, url }));
}

/** รายชื่อหน้าทั้งหมด (ไว้ให้ AI บอกคนถามว่ามีหน้าอะไรบ้าง) */
function allPageNames() {
  return PAGES.map((p) => p.name);
}

module.exports = { PAGES, pacredUrl, jobUrl, trackSearchUrl, findPages, allPageNames };
