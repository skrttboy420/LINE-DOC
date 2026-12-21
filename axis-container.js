/**
 * 📦 เลขตู้ — จับจากเสียง/ข้อความ แล้วสรุปของทั้งตู้
 *
 * 🔴 ภูม 2026-12-21 *"ตอนนี้มันถามเรื่องเลขตู้ได้หรือยังอะ พวกเลขตู้ GZE / GZS ไรงี้
 *    ตอนนี้เหมือนมันตอบได้แค่แทรคถูกมั้ย"* — ถูก: ท่อโกดังส่งช่อง `container` มาให้ตั้งนานแล้ว
 *    แต่ AXIS ไม่เคยอ่าน ⇒ ถามไม่ได้สักคำถาม
 *
 * 🪤 กับดักที่ต้องกันตั้งแต่แรก — **เสียงพูดไม่เคยได้เลขตู้ตรงรูป**
 *    พูด "จีแซดอี 261214 ดาวน์ 1" เครื่องถอดเสียงจะได้สารพัดรูป:
 *      "จีแซดอี 261214-1" · "GZE 261214 1" · "จี แซด อี 261214" · "gze261214"
 *    ⇒ ตัวจับต้องยอมทุกรูป แล้วปั้นกลับเป็น `GZE261214-1` รูปเดียว
 *    (บทเรียนเดียวกับเลขแทรคที่เสียงแทรกช่องว่างกลางเลข — ภูม 12-19)
 *
 * 🔑 รูปจริงจากฐาน (วัดเอง 12-21 · 43 ตู้ที่มีของอยู่ในมือ):
 *      GZE261214-1   = ทางรถ   (28 ตู้)
 *      GZS261202-1   = ทางเรือ (14 ตู้)
 *      YWS261212-9T  = อี้อู    (1 ตู้ · ลำดับมีตัวอักษรต่อท้ายได้)
 *    ⇒ คำนำหน้าเป็นตัวอักษร · กลางเป็นวันที่ 6 หลัก · ท้ายเป็นลำดับ (เลข หรือ เลข+อักษร)
 */

/** เสียงไทยอ่านคำนำหน้าได้หลายรูป — แปลงกลับเป็นตัวอักษรอังกฤษ */
const SPOKEN_PREFIX = [
  // ทางรถ GZE
  [/จี\s*แซด\s*อี/gi, "GZE"],
  [/จี\s*เซด\s*อี/gi, "GZE"],
  [/จี\s*ซี\s*อี/gi, "GZE"],
  [/จี\s*แซ\s*อี/gi, "GZE"],
  // ทางเรือ GZS
  [/จี\s*แซด\s*เอส/gi, "GZS"],
  [/จี\s*เซด\s*เอส/gi, "GZS"],
  [/จี\s*ซี\s*เอส/gi, "GZS"],
  [/จี\s*แซ\s*เอส/gi, "GZS"],
  // อี้อู YWS
  [/วาย\s*ดับ\s*เบิ้?ล\s*ยู\s*เอส/gi, "YWS"],
  [/วาย\s*ดับ\s*บลิว\s*เอส/gi, "YWS"],
  [/วาย\s*ดับ\s*ยู\s*เอส/gi, "YWS"],
];

/** เลขไทย → อารบิก (เครื่องถอดเสียงบางตัวคืนเลขไทย) */
const THAI_DIGITS = { "๐": "0", "๑": "1", "๒": "2", "๓": "3", "๔": "4", "๕": "5", "๖": "6", "๗": "7", "๘": "8", "๙": "9" };

/**
 * ล้างเลขตู้ให้เป็นรูปเดียว — `GZE261214-1`
 * คืน "" ถ้าไม่ใช่เลขตู้
 */
function cleanContainer(v) {
  let t = String(v == null ? "" : v).trim();
  if (!t) return "";

  t = t.replace(/[๐-๙]/g, (d) => THAI_DIGITS[d] || d);
  for (const [re, en] of SPOKEN_PREFIX) t = t.replace(re, en);

  t = t.toUpperCase();

  // 🔑 คำนำหน้าอาจมีช่องว่างคั่นทีละตัว ("G Z E") — ยุบก่อน
  t = t.replace(/\b([A-Z])\s+([A-Z])\s+([A-Z])\b/g, "$1$2$3");

  // เอาเฉพาะตัวอักษร/เลข/ขีด แล้วยุบช่องว่าง
  t = t.replace(/[^A-Z0-9-]/g, "");

  /* รูปที่รับ:
       GZE261214-1 · GZE261214 · GZE-261214-1 · 261214-1 · 261214
     วันที่ต้องเป็น 6 หลักติดกัน · ลำดับเป็นเลข (อาจมีอักษรต่อท้าย เช่น 9T) */
  const m = t.match(/^([A-Z]{0,4})-?(\d{6})(?:-?(\d{1,3}[A-Z]{0,2}))?$/);
  if (!m) return "";

  const prefix = m[1] || "";
  const date = m[2];
  const seq = m[3] || "";
  return prefix + date + (seq ? "-" + seq : "");
}

/**
 * ใช่คำถามเรื่องเลขตู้ไหม — ไว้ให้สมองตัดสินใจเรียกเครื่องมือตัวไหน
 * (ไม่ใช่ตัวกัน — แค่ช่วยชี้)
 */
function looksLikeContainer(v) {
  return cleanContainer(v) !== "";
}

/** เทียบเลขตู้ 2 ตัว — ถามสั้น (ไม่มีคำนำหน้า/ไม่มีลำดับ) ก็ให้เจอ */
function containerMatches(asked, actual) {
  const q = cleanContainer(asked);
  const a = cleanContainer(actual);
  if (!q || !a) return false;
  if (q === a) return true;

  const partsOf = (s) => {
    const m = s.match(/^([A-Z]*)(\d{6})(?:-(.+))?$/);
    return m ? { prefix: m[1], date: m[2], seq: m[3] || "" } : null;
  };
  const qp = partsOf(q);
  const ap = partsOf(a);
  if (!qp || !ap) return false;

  if (qp.date !== ap.date) return false;
  if (qp.prefix && qp.prefix !== ap.prefix) return false;
  if (qp.seq && qp.seq !== ap.seq) return false;
  return true;
}

/** ทางที่ของมา — เดาจากคำนำหน้า */
function routeOfContainer(v) {
  const c = cleanContainer(v);
  if (c.startsWith("GZE")) return "ทางรถ";
  if (c.startsWith("GZS")) return "ทางเรือ";
  if (c.startsWith("YWS")) return "อี้อู";
  return "";
}

/**
 * สรุปของทั้งตู้จากข้อมูลท่อโกดัง
 * @param {Array} rows แถวจากท่อ (มีช่อง container · tracking · memberCode · location · arrivedAt · boxes)
 * @param {string} asked เลขตู้ที่ถาม
 */
function summarizeContainer(rows, asked) {
  const q = cleanContainer(asked);
  if (!q) return { error: "ไม่ใช่เลขตู้ — เลขตู้หน้าตาแบบ GZE261214-1" };

  const list = Array.isArray(rows) ? rows : [];
  const hit = list.filter((r) => containerMatches(q, r && r.container));

  if (!hit.length) {
    return {
      found: 0,
      ถามถึง: q,
      note: `ไม่เจอตู้ "${q}" ในของที่อยู่บนชั้นโกดังไทย — อาจยังไม่ถึงไทย หรือส่งออกไปหมดแล้ว`,
    };
  }

  /* 🔑 เลขตู้จริงอาจต่างจากที่ถาม (ถามสั้น) ⇒ บอกเลขเต็มที่เจอจริง */
  const realNames = Array.from(new Set(hit.map((r) => String(r.container || "").trim()).filter(Boolean)));

  const num = (v) => (Number.isFinite(Number(v)) ? Number(v) : 0);
  const onShelf = hit.filter((r) => {
    const v = String((r && r.location) || "").trim().toUpperCase();
    return v && v !== "TEMP";
  });
  const arrived = hit.filter((r) => String((r && r.arrivedAt) || "").trim());
  const owners = Array.from(new Set(hit.map((r) => String((r && r.memberCode) || "").toUpperCase()).filter(Boolean))).sort();

  /* ชั้นที่ของตู้นี้กระจายอยู่ — บอกเป็นรายชั้นพร้อมจำนวน ไม่ไล่ทีละใบ (ตู้มีเป็นร้อยใบ) */
  const byShelf = new Map();
  for (const r of onShelf) {
    const k = String(r.location).trim().toUpperCase();
    byShelf.set(k, (byShelf.get(k) || 0) + 1);
  }
  const shelves = [...byShelf.entries()].sort((a, b) => b[1] - a[1]).map(([k, n]) => k + " (" + n + " ใบ)");

  return {
    ถามถึง: q,
    เลขตู้: realNames.length === 1 ? realNames[0] : realNames,
    ทางที่มา: routeOfContainer(realNames[0] || q) || undefined,
    ของในตู้: hit.length + " ใบ",
    กล่องรวม: hit.reduce((n, r) => n + num(r && r.boxes), 0),
    น้ำหนักรวม: Math.round(hit.reduce((n, r) => n + num(r && r.weight), 0) * 100) / 100,
    ลูกค้า: owners.length + " ราย",
    รหัสลูกค้า: owners.slice(0, 20),
    ยิงรับเข้าแล้ว: arrived.length + " จาก " + hit.length + " ใบ",
    ครบไหม: arrived.length === hit.length ? "ครบแล้ว" : "ยังไม่ครบ",
    ขึ้นชั้นแล้ว: onShelf.length + " จาก " + hit.length + " ใบ",
    ชั้นที่อยู่: shelves.slice(0, 15),
    ยังไม่มีชั้น: hit.length - onShelf.length,

    /* 🔑 ภูม 2026-12-21 — คำถามจริงของพนักงานคือ "ใบไหนยังไม่ยิง" "ใบไหนยังไม่ขึ้นชั้น"
          เดิมบอกแค่จำนวน ⇒ ถามต่อว่า "ใบไหนบ้าง" ตอบไม่ได้ ต้องให้รายการไปด้วย
          ตู้มีเป็นร้อยใบ ⇒ ส่งแค่ 20 ใบแรก + บอกว่าเหลืออีกเท่าไหร่ (ไม่งั้นคำตอบยาวจนอ่านไม่ไหว) */
    ใบที่ยังไม่ยิงรับ: hit
      .filter((r) => !String((r && r.arrivedAt) || "").trim())
      .slice(0, 20)
      .map((r) => r.tracking),
    ใบที่ยังไม่ขึ้นชั้น: hit
      .filter((r) => {
        const v = String((r && r.location) || "").trim().toUpperCase();
        return !v || v === "TEMP";
      })
      .slice(0, 20)
      .map((r) => r.tracking),

    /* 🚚 ของตู้นี้ถึงไทยหรือยัง — ตอบคำถาม "ตู้รถ 261214 เข้าไทยหรือยัง" ได้ตรงๆ
          ท่อส่งเฉพาะของที่ถึงไทยแล้วอยู่แล้ว ⇒ เจอในท่อ = ถึงแล้ว */
    ถึงไทยแล้ว: arrived.length > 0 ? "ถึงแล้ว" : "ยังไม่ถึง",
    วันถึงไทยล่าสุด: (() => {
      const ds = arrived.map((r) => String(r.arrivedAt).slice(0, 10)).filter(Boolean).sort();
      return ds.length ? ds[ds.length - 1] : null;
    })(),
    วิธีตอบ:
      "🔴 นี่คือ **เลขตู้** ไม่ใช่เลขแทรค ⇒ **ห้ามพูดว่า \"ท้าย xxx\"** เด็ดขาด (กติกา 6 ตัวท้ายใช้กับเลขแทรคเท่านั้น) · " +
      "พูดเลขตู้ให้เต็มเสมอ เช่น \"ตู้ จี-แซด-อี 261214 ดาช 1\" · " +
      "ตอบแค่สิ่งที่เขาถาม ไม่ต้องไล่ทุกช่อง — ถามว่ากี่ใบก็บอกกี่ใบ ไม่ต้องพ่วงเรื่องชั้นมาด้วย · " +
      "ห้ามไล่รหัสลูกค้าทีละราย · " +
      "เขียนในแชท: แจงชั้นที่อยู่ + รหัสลูกค้าได้",
  };
}

/** ตู้ทั้งหมดที่มีของอยู่ตอนนี้ — ไว้ตอบ "ตู้ไหนมาถึงแล้วบ้าง" */
function listContainers(rows) {
  const list = Array.isArray(rows) ? rows : [];
  const by = new Map();
  for (const r of list) {
    const c = String((r && r.container) || "").trim();
    if (!c) continue;
    const cur = by.get(c) || { ใบ: 0, ขึ้นชั้นแล้ว: 0, ยิงรับแล้ว: 0 };
    cur["ใบ"] += 1;
    const loc = String((r && r.location) || "").trim().toUpperCase();
    if (loc && loc !== "TEMP") cur["ขึ้นชั้นแล้ว"] += 1;
    if (String((r && r.arrivedAt) || "").trim()) cur["ยิงรับแล้ว"] += 1;
    by.set(c, cur);
  }
  const rowsOut = [...by.entries()]
    .sort((a, b) => b[1]["ใบ"] - a[1]["ใบ"])
    .map(([c, v]) => ({ เลขตู้: c, ทาง: routeOfContainer(c) || "-", ...v }));

  return {
    ตู้ที่มีของอยู่: rowsOut.length,
    รายตู้: rowsOut.slice(0, 20),
    วิธีตอบ: "พูด: บอกจำนวนตู้ + ไล่ตู้ใหญ่สุด 3-5 ตู้พอ · เขียนในแชท: แจงได้ทั้งหมด",
  };
}

module.exports = {
  cleanContainer,
  looksLikeContainer,
  containerMatches,
  routeOfContainer,
  summarizeContainer,
  listContainers,
};
