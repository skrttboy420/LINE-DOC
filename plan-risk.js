/**
 * 🚨 นัดไหน "น่าห่วง" — ตัวตัดสินล้วน (ภูม 2026-12-21)
 *
 * ภูม: *"เตือนแบบรู้เรื่อง ผูกกับปฏิทินให้เรียบร้อยด้วย"*
 *
 * 🔑 "รู้เรื่อง" แปลว่าอะไร
 *    เดิมเตือนว่า "พรุ่งนี้มีนัด 5 งาน" — จริงแต่ไม่ช่วยอะไร เพราะไม่รู้ว่าอันไหนต้องรีบ
 *    ตัวนี้เอา **นัด** มาจับคู่กับ **ของจริงในระบบ** แล้วบอกว่าอันไหนจะไม่ทัน
 *
 *    นัดพรุ่งนี้ + ยังไม่มีของในระบบเลย      = 🔴 ไม่ทันแน่ ต้องโทรหาลูกค้า
 *    นัดพรุ่งนี้ + ของมา 3 จาก 5 กล่อง       = 🟠 ส่งได้ไม่ครบ ต้องตัดสินใจ
 *    นัดวันนี้ บ่ายแล้วยังไม่ปิด             = 🟡 เช็คหน่อยว่าออกรถยัง
 *    นัดเลยวันแล้วยังไม่ปิด                  = 🔴 ตกหล่น
 *
 * 🔒 ไม่แตะฐาน ไม่แตะเวลาเอง — รับ today/hour เข้ามา ⇒ เทสได้ทุกเคส
 *
 * ของที่รับเข้ามา
 *   plan   = แถวนัดจาก dp_plan (day · at_time · pr · customer · note · closed_at · state)
 *   status = จากท่อ plan-status ของ Pacred { pieces, delivered, allDone, lastAt, customer }
 */

/** บ่ายโมงขึ้นไป = ถือว่า "ควรออกรถแล้ว" สำหรับนัดวันนี้ */
const LATE_HOUR = 13;

/** ลำดับความแรง — ใช้เรียงว่าอันไหนขึ้นก่อน */
const RANK = { red: 3, orange: 2, yellow: 1 };

/** ชื่อเดือนย่อไทย — ซ้ำกับ axis-plan-brief โดยตั้งใจ
 *  🪤 import ข้ามไปไม่ได้: ไฟล์นั้น import riskIcon กลับมาที่นี่ = วงกลม */
const TH_MON = ["ม.ค.", "ก.พ.", "มี.ค.", "เม.ย.", "พ.ค.", "มิ.ย.", "ก.ค.", "ส.ค.", "ก.ย.", "ต.ค.", "พ.ย.", "ธ.ค."];

/** YYYY-MM-DD → "18 ธ.ค." — เลขดิบคนอ่านไม่ออกว่าวันไหน */
function thDay(day) {
  const [, m, d] = String(day).split("-").map(Number);
  return Number(d) + " " + (TH_MON[Number(m) - 1] || "");
}

/** ปิดงานแล้วหรือยัง (ปิดมือ หรือระบบบอกว่าส่งครบ) */
function closed(plan, status) {
  if (plan && (plan.closed_at || plan.closed_by)) return true;
  if (status && status.allDone) return true;
  return String((plan && plan.state) || "").toLowerCase() === "done";
}

/**
 * นัดนี้น่าห่วงไหม
 *
 * @param {object} plan  แถวนัด
 * @param {object|null} status  สถานะของจริงจากระบบ Pacred (ไม่มี = null)
 * @param {{today:string, hour?:number}} ctx
 * @returns {{level:"red"|"orange"|"yellow", why:string, day:string, pr:string}|null}
 */
function riskOf(plan, status, ctx) {
  const c = ctx || {};
  const today = String(c.today || "");
  if (!plan || !plan.day || !today) return null;
  if (closed(plan, status)) return null;          /* ปิดแล้ว ไม่ต้องกวน */

  const day = String(plan.day);
  const pr = String(plan.pr || "").toUpperCase();
  const at = plan.at_time ? " " + plan.at_time : "";
  const who = plan.customer || (status && status.customer) || pr || "ไม่ระบุ";
  const mk = (level, why) => ({ level, why, day, pr, at_time: plan.at_time || null, customer: who });

  /* ① เลยวันแล้วยังไม่ปิด — ตกหล่นชัดๆ */
  if (day < today) return mk("red", who + " นัด " + thDay(day) + at + " เลยวันแล้วยังไม่ปิดงาน");

  const pieces = Number((status && status.pieces) || 0);
  const sent = Number((status && status.delivered) || 0);
  const soon = day === today || day === addDay(today, 1);

  /* ② ใกล้ถึงนัดแต่ของไม่พร้อม — อันนี้แหละที่ช่วยได้จริง */
  if (soon) {
    const when = day === today ? "วันนี้" : "พรุ่งนี้";
    /* 🪤 ไม่มี status เลย ≠ ไม่มีของ — อาจแค่ถามระบบไม่ได้ ⇒ เงียบไว้ ดีกว่าปลุกผิด */
    if (status && pieces === 0) {
      return mk("red", who + " นัด" + when + at + " แต่ยังไม่มีของในระบบเลย");
    }
    if (status && pieces > 0 && sent < pieces) {
      const left = pieces - sent;
      /* ยังไม่ออกรถเลย = แรงกว่า · ส่งไปบ้างแล้วเหลือเศษ = เบากว่า */
      return sent === 0
        ? mk("orange", who + " นัด" + when + at + " ของครบ " + pieces + " กล่อง แต่ยังไม่ได้ส่งสักกล่อง")
        : mk("yellow", who + " นัด" + when + at + " ส่งไปแล้ว " + sent + "/" + pieces + " กล่อง เหลืออีก " + left);
    }
  }

  /* ③ นัดวันนี้ บ่ายแล้วยังไม่ปิด — ของอาจพร้อม แต่ยังไม่มีใครกดปิด */
  if (day === today && Number.isFinite(Number(c.hour)) && Number(c.hour) >= LATE_HOUR) {
    return mk("yellow", who + " นัดวันนี้" + at + " ยังไม่ปิดงาน");
  }

  return null;
}

/** บวกวัน (ซ้ำกับ axis-plan-brief แต่ไฟล์นี้ต้องยืนได้เอง ไม่งั้นเทสต้องลาก dependency) */
function addDay(day, n) {
  const [y, m, d] = String(day).split("-").map(Number);
  const t = new Date(Date.UTC(y, m - 1, d));
  t.setUTCDate(t.getUTCDate() + Number(n || 0));
  return t.toISOString().slice(0, 10);
}

/**
 * ดูทั้งกองแล้วคัดเฉพาะที่น่าห่วง — แรงสุดขึ้นก่อน
 *
 * @param {Array} rows นัดทั้งช่วง
 * @param {object} statusMap { PR1156: {...} }
 * @param {{today:string, hour?:number}} ctx
 */
function risksIn(rows, statusMap, ctx) {
  const map = statusMap || {};
  const out = [];
  for (const r of Array.isArray(rows) ? rows : []) {
    const st = map[String((r && r.pr) || "").toUpperCase()] || null;
    const x = riskOf(r, st, ctx);
    if (x) out.push(x);
  }
  /* แรงก่อน · วันใกล้ก่อน */
  out.sort((a, b) => (RANK[b.level] - RANK[a.level]) || String(a.day).localeCompare(String(b.day)));
  return out;
}

/**
 * ข้อความเตือนบนจอมือถือ — สั้น
 *
 * 🪤 ภูม 2026-12-18 สั่งไว้: *"สรุปออกมา ไม่ใช่มันพูดยาวตามข้อมูลเลย"*
 *    ⇒ บอกเรื่องที่แรงที่สุด 1 เรื่อง + ว่ามีอีกกี่เรื่อง
 */
function riskAlert(risks) {
  const list = Array.isArray(risks) ? risks.filter(Boolean) : [];
  if (!list.length) return "";
  const head = list[0];
  const rest = list.length - 1;
  return head.why + (rest > 0 ? " · อีก " + rest + " นัดต้องเช็ค" : "");
}

/** ไอคอนไว้โชว์หน้าเว็บ */
function riskIcon(level) {
  if (level === "red") return "🔴";
  if (level === "orange") return "🟠";
  return "🟡";
}

module.exports = { riskOf, risksIn, riskAlert, riskIcon, closed, thDay, LATE_HOUR, RANK };
