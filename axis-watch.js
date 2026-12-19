/**
 * 🔔 ตัวเฝ้าของ A.X.I.S. — เตือนเองก่อนที่คนจะต้องถาม
 *
 * ภูม 2026-12-18: *"เตือนก่อนถามอันนี้ axis จะเด้งเตือนมาใช่มั้ย"*
 *
 * เฝ้า 2 เรื่องที่ "เจอช้า = เสียหายจริง":
 *   ① ของที่ MOMO แจ้งมาแต่ในระบบไม่ครบ  — รู้ช้า = ตามของไม่ทันรอบตู้
 *   ② แทรคที่ระบบไม่กล้าอัพให้เอง         — ค้างไว้ = ลูกค้าไม่เห็นของตัวเอง
 *
 * 🔑 กติกาที่ทำให้ไม่กวนคน:
 *   • เตือนเฉพาะ "ของใหม่" — เลขที่เคยเตือนไปแล้วไม่เตือนซ้ำ จนกว่ามันจะหายไปแล้วกลับมาใหม่
 *   • เตือนเฉพาะเวลาทำงาน — ตี 3 ไม่ต้องปลุก
 *   • เตือนห่างกันอย่างน้อย 30 นาที แม้รอบตรวจจะเดินทุก 5 นาที
 *   • ส่งหาเฉพาะคนที่เปิดสวิตช์แจ้งเตือนไว้เอง
 *
 * 🔒 อ่านอย่างเดียวทั้งหมด — ไม่เขียนอะไรกลับเข้าระบบงาน
 *    สิ่งเดียวที่เขียนคือ "เคยเตือนอะไรไปแล้ว" ในช่องตั้งค่าส่วนตัวของคนนั้น
 */

const WATCH_EVERY_MS = 30 * 60 * 1000;   /* เตือนห่างกันอย่างน้อยครึ่งชั่วโมง */
const WORK_FROM = 8;                      /* เวลาไทย */
const WORK_TO = 20;
const MAX_SEEN = 300;                     /* จำเลขที่เคยเตือนได้เท่านี้ ไม่งั้นช่องตั้งค่าบวม */

/* ── ตัวตัดสินล้วน (เทสได้ ไม่แตะฐาน ไม่แตะเวลา) ───────────────────────── */

/** ตอนนี้อยู่ในเวลาทำงานไหม — รับชั่วโมงเวลาไทย 0-23 */
function inWorkHours(hour) {
  const h = Number(hour);
  return Number.isFinite(h) && h >= WORK_FROM && h < WORK_TO;
}

/** ถึงรอบเตือนหรือยัง — lastAt เป็น ISO หรือว่าง */
function dueNow(lastAt, nowMs) {
  if (!lastAt) return true;
  const t = Date.parse(lastAt);
  if (!Number.isFinite(t)) return true;
  return nowMs - t >= WATCH_EVERY_MS;
}

/** ดึงเลขที่ใช้เป็น "ตัวตน" ของแถว — ท่อแต่ละตัวตั้งชื่อช่องไม่เหมือนกัน */
function keyOf(row) {
  if (!row) return "";
  if (typeof row === "string") return row.trim();
  /* 🔑 ท่อ stuck ส่ง key มาเอง (กันชนกันระหว่าง "ไม่ขึ้นชั้น" กับ "มาไม่ครบ" ของใบเดียวกัน) */
  const v = row.key || row.track || row.tracking || row.ftracking || row.code || row.no || row.id;
  return String(v == null ? "" : v).trim();
}

/** ของใหม่ที่ยังไม่เคยเตือน — คืนเลขเรียงตามที่เจอ ไม่ซ้ำ */
function freshKeys(rows, seen) {
  const had = new Set((seen || []).map((x) => String(x)));
  const out = [];
  for (const r of Array.isArray(rows) ? rows : []) {
    const k = keyOf(r);
    if (!k || had.has(k)) continue;
    had.add(k);
    out.push(k);
  }
  return out;
}

/** เก็บเลขที่เตือนแล้ว — ของใหม่อยู่ท้าย ตัดหัวทิ้งเมื่อเกินเพดาน */
function trimSeen(seen, added) {
  const all = [...(seen || []).map(String), ...(added || []).map(String)];
  const uniq = [...new Set(all)];
  return uniq.length > MAX_SEEN ? uniq.slice(uniq.length - MAX_SEEN) : uniq;
}

/**
 * ข้อความเตือน — สรุปสั้น ไม่ใช่เทข้อมูลทั้งกอง
 *
 * 🪤 ภูม 2026-12-18: *"สรุปออกมา ไม่ใช่มันพูดยาวตามข้อมูลเลย อันนี้ไม่เอานะ"*
 *    เดิมใส่เลขแทรค 5 ตัวลงในข้อความ — เลขละ 15 หลัก สองเรื่องก็ยาวเกินจอแจ้งเตือนแล้ว
 *    แถมเวลาอ่านออกเสียงก็สะกดทีละตัวเหมือนลิงก์ ฟังไม่ไหว
 * ✅ บอกแค่ "เรื่องอะไร กี่รายการ" — อยากดูเลขก็กดเข้าแอปถามได้
 *
 * @returns {string} ว่าง = ไม่มีของใหม่ ไม่ต้องส่ง
 */
function alertText(found) {
  const parts = [];
  for (const f of found || []) {
    if (!f || !f.keys || !f.keys.length) continue;
    parts.push(f.label + " " + f.keys.length + " รายการ");
  }
  return parts.join(" · ");
}

/* ── ตัวเดินจริง ─────────────────────────────────────────────────────────── */

/**
 * ตรวจ 1 รอบแล้วเตือนคนที่เปิดสวิตช์ไว้
 * @param {object} deps - { staffReg, pacredGet, push, hourNow, nowMs, log }
 * @returns {Promise<{skipped?:string, sent:number, found:number}>}
 */
async function runWatch(deps) {
  const { staffReg, pacredGet, push, hourNow, nowMs, log } = deps || {};
  if (!staffReg || !pacredGet || !push || !push.pushReady || !push.pushReady()) {
    return { skipped: "ยังไม่พร้อม", sent: 0, found: 0 };
  }
  if (!inWorkHours(hourNow)) return { skipped: "นอกเวลาทำงาน", sent: 0, found: 0 };

  /* ใครเปิดแจ้งเตือนไว้บ้าง — ไม่มีใครเปิด ก็ไม่ต้องไปกวนเว็บ Pacred */
  let people = [];
  try {
    people = (await staffReg.listLinked()).filter(
      (s) => s && s.active !== false &&
        s.jarvis_prefs && s.jarvis_prefs.push === true &&
        Array.isArray(s.push_subs) && s.push_subs.length,
    );
  } catch (e) {
    if (log) log("[axis-watch] อ่านทะเบียนไม่ได้: " + ((e && e.message) || e));
    return { skipped: "อ่านทะเบียนไม่ได้", sent: 0, found: 0 };
  }
  const due = people.filter((s) => dueNow(s.jarvis_prefs && s.jarvis_prefs.watchAt, nowMs));
  if (!due.length) return { skipped: "ยังไม่ถึงรอบ", sent: 0, found: 0 };

  /* ถามเว็บครั้งเดียว แล้วแจกให้ทุกคน — ไม่ยิงซ้ำตามจำนวนคน */
  const WATCH = [
    /* ป้ายสั้นๆ พอให้รู้เรื่อง — ยาวกว่านี้ล้นจอแจ้งเตือนบนมือถือ */
    { q: "lots-missing", label: "ของขาดจาก MOMO" },
    { q: "risky-tracks", label: "แทรคเสี่ยง" },
    /* 🚨 ภูม 2026-12-19 — *"บอกเองเมื่อของค้างผิดปกติ"*
       ถึงไทยเกิน 5 วันยังไม่เก็บเข้าชั้น · กล่องแตกในตู้เดียวมาไม่ครบ
       🔴 ท่อนับ "ครบไหม" ทีละตู้ ไม่ใช่ทั้งชุด — ชุดเดียวมาคนละตู้ได้ (ภูมถามเอง) */
    { q: "stuck", label: "ของค้างในโกดัง" },
  ];
  const results = [];
  for (const w of WATCH) {
    try {
      const d = await pacredGet(w.q, {});
      const rows = (d && (d.rows || d.tracks || d.items || d.missing)) || [];
      results.push({ ...w, rows: Array.isArray(rows) ? rows : [] });
    } catch (e) {
      /* 🪤 ท่อล่ม ≠ ไม่มีของ — ข้ามเรื่องนี้ไปเงียบๆ ดีกว่าบอกว่า "ไม่มีอะไรค้าง" */
      if (log) log("[axis-watch] " + w.q + " ถามไม่ได้: " + ((e && e.message) || e));
    }
  }
  if (!results.length) return { skipped: "ถามเว็บไม่ได้", sent: 0, found: 0 };

  let sent = 0, foundTotal = 0;
  for (const s of due) {
    const prefs = s.jarvis_prefs || {};
    const seenAll = prefs.watchSeen || {};
    const found = [];
    const nextSeen = { ...seenAll };

    for (const r of results) {
      const keys = freshKeys(r.rows, seenAll[r.q]);
      if (keys.length) found.push({ label: r.label, keys });
      nextSeen[r.q] = trimSeen(seenAll[r.q], r.rows.map(keyOf).filter(Boolean));
    }

    const body = alertText(found);
    /* ไม่มีของใหม่ = ยังต้องจดเวลา/รายการไว้ ไม่งั้นรอบหน้าเตือนย้อนทั้งกอง */
    try {
      await staffReg.setJarvisPrefs(s.line_user_id, { watchAt: new Date(nowMs).toISOString(), watchSeen: nextSeen });
    } catch (e) {
      if (log) log("[axis-watch] จดรอบไม่ได้: " + ((e && e.message) || e));
    }
    if (!body) continue;

    foundTotal += found.reduce((n, f) => n + f.keys.length, 0);
    try {
      const r = await push.sendToSubs(s.push_subs, {
        title: "A.X.I.S. เจอของค้าง",
        body,
        tag: "axis-watch",
        url: "/jarvis",
        keep: true,     /* ค้างบนจอจนกด — เรื่องนี้พลาดไม่ได้ */
      });
      if (r && r.sent) sent += r.sent;
      if (r && r.dead && r.dead.length) await staffReg.removePushSub(s.line_user_id, r.dead);
    } catch (e) {
      if (log) log("[axis-watch] ส่งไม่ได้: " + ((e && e.message) || e));
    }
  }
  return { sent, found: foundTotal };
}

module.exports = {
  runWatch, inWorkHours, dueNow, freshKeys, trimSeen, alertText, keyOf,
  WATCH_EVERY_MS, WORK_FROM, WORK_TO, MAX_SEEN,
};
