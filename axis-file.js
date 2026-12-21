/**
 * 📄 ขอผลเป็นไฟล์ — A.X.I.S. (ภูม 2026-12-21)
 *
 * ภูม: *"2. ขอเป็นไฟล์ได้"*
 *
 * 🔑 ทำไมต้องมี
 *    ถามว่า "ตู้นี้ยังไม่ขึ้นชั้นกี่ใบ" แล้วได้ "155 ใบ" — รู้จำนวนแต่เอาไปทำงานต่อไม่ได้
 *    พนักงานต้องได้ **รายการ** ไปเปิด Excel ไล่เช็ค หรือส่งต่อให้ทีม
 *
 * 🔴 กติกาความปลอดภัยที่ยึดไว้
 *    ① ไฟล์อยู่ในหน่วยความจำ ไม่เขียนลงดิสก์/ถัง — ปิดเครื่องแล้วหาย ไม่มีของตกค้าง
 *    ② หมดอายุ 30 นาที — ลิงก์หลุดไปก็ใช้ไม่ได้แล้ว
 *    ③ เฉพาะคนที่ขอเท่านั้นโหลดได้ — ผูกกับคนที่ล็อกอินอยู่
 *    ④ **ไม่ใส่เบอร์โทรลูกค้า** — ไฟล์ส่งต่อกันง่าย ของที่ไม่จำเป็นต่องานไม่ควรไหลออก
 *       (อยากได้เบอร์ค่อยเพิ่มทีหลัง แต่ต้องตั้งใจเพิ่ม ไม่ใช่ติดมาเอง)
 *
 * 🪤 Excel เปิด CSV ภาษาไทยเป็นขยะถ้าไม่มี BOM — ใส่ \uFEFF หัวไฟล์เสมอ
 */

const TTL_MS = 30 * 60 * 1000;     /* ลิงก์อยู่ได้ครึ่งชั่วโมง */
const MAX_FILES = 20;              /* เก็บพร้อมกันได้เท่านี้ — เกินแล้วทิ้งอันเก่าสุด */
const MAX_ROWS = 5000;             /* กันไฟล์ยักษ์จนเครื่องอืด */

/** ชุดคอลัมน์ต่อเรื่อง — ชื่อหัวเป็นภาษาคน เพราะคนเปิดอ่าน ไม่ใช่โปรแกรม */
const SHEETS = {
  /* ของบนชั้นในโกดังไทย · รายการในตู้ */
  shelf: {
    title: "ของในโกดัง",
    cols: [
      ["รหัสลูกค้า", (r) => r.memberCode || r.pr || ""],
      ["เลขแทรค", (r) => r.tracking || r.ftrackingchn || ""],
      ["ช่องวาง", (r) => r.location || (r.awaitingShelf ? "ยังไม่ขึ้นชั้น" : "")],
      ["กล่อง", (r) => r.boxes ?? ""],
      ["น้ำหนัก (กก.)", (r) => r.weightKg ?? ""],
      ["คิว (CBM)", (r) => r.cbm ?? ""],
      ["ตู้", (r) => r.container || ""],
      ["ถึงไทย", (r) => dayOnly(r.arrivedAt)],
      ["ผู้รับ", (r) => r.receiver || ""],
      ["จังหวัด", (r) => r.province || ""],
      ["ขนส่ง", (r) => r.carrierName || r.carrier || ""],
      ["จ่ายแล้ว", (r) => (r.paid ? "จ่ายแล้ว" : "ยังไม่จ่าย")],
    ],
  },
  /* นัดในปฏิทิน */
  plan: {
    title: "ปฏิทินแพลนงาน",
    cols: [
      ["วันนัด", (r) => r.day || ""],
      ["เวลา", (r) => r.at_time || ""],
      ["รหัสลูกค้า", (r) => r.pr || ""],
      ["ลูกค้า", (r) => r.customer || ""],
      ["เรื่อง", (r) => r.note || ""],
      ["แจ้งโดย", (r) => r.asked_by || ""],
      ["สถานะ", (r) => sayState(r)],
      ["ส่งแล้ว/ทั้งหมด", (r) => (r.live ? (r.live.delivered ?? 0) + "/" + (r.live.pieces ?? 0) : "")],
    ],
  },
  /* ของค้างผิดปกติ */
  stuck: {
    title: "ของค้างในโกดัง",
    cols: [
      ["เลขแทรค", (r) => r.tracking || ""],
      ["เรื่อง", (r) => r.note || r.why || ""],
      ["ตู้", (r) => r.container || ""],
      ["รหัสลูกค้า", (r) => r.memberCode || r.pr || ""],
    ],
  },
  /* นัดที่น่าห่วง (ตัวชี้จาก plan-risk) */
  risk: {
    title: "นัดที่ต้องรีบเช็ค",
    cols: [
      ["ระดับ", (r) => (r.level === "red" ? "ด่วนมาก" : r.level === "orange" ? "ต้องเช็ค" : "เฝ้าดู")],
      ["วันนัด", (r) => r.day || ""],
      ["เวลา", (r) => r.at_time || ""],
      ["รหัสลูกค้า", (r) => r.pr || ""],
      ["ลูกค้า", (r) => r.customer || ""],
      ["เรื่อง", (r) => r.why || ""],
    ],
  },
};

/** "2026-12-18T07:00:00Z" → "2026-12-18" (เวลาไม่ช่วยอะไรในไฟล์) */
function dayOnly(v) {
  const s = String(v == null ? "" : v);
  return s.length >= 10 ? s.slice(0, 10) : s;
}

/** สถานะนัดเป็นภาษาคน */
function sayState(r) {
  const st = String((r && r.state) || "").toLowerCase();
  if (st === "done") return "ปิดงานแล้ว";
  if (st === "late") return "เลยกำหนด";
  return "รอดำเนินการ";
}

/**
 * ค่าหนึ่งช่องของ CSV
 *
 * 🔴 กันสูตรฝังในไฟล์ (CSV injection) — ช่องที่ขึ้นต้นด้วย = + - @ Excel จะรันเป็นสูตร
 *    ข้อมูลมาจากที่ลูกค้า/พนักงานพิมพ์เอง ⇒ ใส่ ' นำหน้าให้เป็นข้อความเสมอ
 */
function cell(v) {
  let s = v == null ? "" : String(v);
  s = s.replace(/[\r\n]+/g, " ").trim();
  if (/^[=+\-@\t]/.test(s)) s = "'" + s;
  return /[",;]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
}

/**
 * แปลงกองข้อมูลเป็น CSV
 * @param {string} kind คีย์ใน SHEETS
 * @param {Array} rows
 * @returns {{csv:string, count:number, title:string}|null}
 */
function toCsv(kind, rows) {
  const sheet = SHEETS[String(kind || "").toLowerCase()];
  if (!sheet) return null;
  const list = (Array.isArray(rows) ? rows : []).filter(Boolean).slice(0, MAX_ROWS);

  const head = sheet.cols.map((c) => cell(c[0])).join(",");
  const body = list.map((r) => sheet.cols.map((c) => {
    try { return cell(c[1](r)); } catch { return ""; }   /* ช่องพัง = ว่าง ดีกว่าไฟล์ล้มทั้งใบ */
  }).join(","));

  /* 🪤 \uFEFF = BOM — ไม่มีแล้ว Excel อ่านไทยเป็นขยะ */
  return { csv: "\uFEFF" + [head, ...body].join("\r\n") + "\r\n", count: list.length, title: sheet.title };
}

/** ชื่อไฟล์ — มีวันเวลาไทยกำกับ กันโหลดซ้ำแล้วทับกัน */
function fileName(title, nowMs) {
  const t = new Date(typeof nowMs === "number" ? nowMs : Date.now())
    .toLocaleString("sv-SE", { timeZone: "Asia/Bangkok" })      /* "2026-12-21 16:30:00" */
    .replace(/[: ]/g, "-").slice(0, 16);
  return String(title || "axis").replace(/[\\/:*?"<>|]/g, "") + "-" + t + ".csv";
}

/** ตู้เก็บไฟล์ชั่วคราว */
function createFiles() {
  const box = new Map();     /* id → { csv, name, by, at, count, title } */
  let seq = 0;

  /** ทิ้งของหมดอายุ + ของเก่าเกินเพดาน */
  function sweep(nowMs) {
    const now = typeof nowMs === "number" ? nowMs : Date.now();
    for (const [id, f] of box) if (now - f.at > TTL_MS) box.delete(id);
    while (box.size > MAX_FILES) box.delete(box.keys().next().value);
  }

  /**
   * ทำไฟล์แล้วคืนลิงก์
   * @returns {{ok:true, id:string, name:string, count:number, url:string}|{ok:false, error:string}}
   */
  function make(kind, rows, by, nowMs) {
    const now = typeof nowMs === "number" ? nowMs : Date.now();
    sweep(now);
    const made = toCsv(kind, rows);
    if (!made) return { ok: false, error: "ไม่รู้จักชนิดไฟล์: " + kind };
    if (!made.count) return { ok: false, error: "ไม่มีข้อมูลให้ทำไฟล์" };

    seq += 1;
    const id = now.toString(36) + "-" + seq.toString(36);
    const name = fileName(made.title, now);
    box.set(id, { csv: made.csv, name, by: by || null, at: now, count: made.count, title: made.title });
    sweep(now);     /* 🪤 ต้องกวาด**หลัง**ใส่ ไม่งั้นเพดานเกินไป 1 เสมอ (เทสจับได้) */
    return { ok: true, id, name, count: made.count, url: "/jarvis/api/file/" + id };
  }

  /**
   * หยิบไฟล์ไปส่ง — เช็คว่าเป็นคนเดียวกับที่ขอ
   * 🔒 ไม่ใช่เจ้าของ = ตอบเหมือนไม่มีไฟล์ ไม่บอกว่า "มีแต่ไม่ใช่ของคุณ"
   */
  function take(id, by, nowMs) {
    const now = typeof nowMs === "number" ? nowMs : Date.now();
    const f = box.get(String(id || ""));
    if (!f) return null;
    if (now - f.at > TTL_MS) { box.delete(String(id)); return null; }
    if (f.by && String(f.by) !== String(by || "")) return null;
    return f;
  }

  function size() { return box.size; }

  return { make, take, sweep, size };
}

module.exports = { createFiles, toCsv, cell, fileName, dayOnly, sayState, SHEETS, TTL_MS, MAX_ROWS, MAX_FILES };
