/**
 * 🏁 ตัวคิดเหรียญของเกมอู่รถ — แปลงงานจริงของวันหนึ่งเป็นเหรียญ (ภูม 2026-12-28)
 *
 * ⛔ ไม่แตะระบบงานจริงเลย — รับผลสรุปที่ท่อ `/api/bot?q=game-day` ส่งมา
 *    แล้วคืนรายการเหรียญ ส่วนคนเรียกเป็นคนเอาไปลงฐานของเกมเอง
 *
 * 🔑 ทุกเหรียญต้องบอกได้ว่ามาจากอะไร
 *    วันที่สองจะมีคนถามว่า "ทำไมกูได้แค่นี้" ถ้าตอบไม่ได้
 *    เกมจะถูกมองว่าเลขมั่ว แล้วไม่มีใครเล่นตั้งแต่สัปดาห์แรก
 *    ⇒ ทุกบรรทัดมี kind + detail + ref ที่ไล่ย้อนไปหางานจริงได้
 */

"use strict";

/* ── อัตราตามสเปก ──────────────────────────────────────────── */
const RATE = {
  /* โกดัง */
  perBox: 1,          // ยิงรับเข้า กล่องละ (วัด 8 วันจริง 28/12 — 0.5 ทำให้โกดังแพ้ 6 ใน 8 วัน)
  shelfRound: 10,     // เก็บของเข้าชั้นครบรอบ
  scanMistake: -2,    // ยิงผิดแล้วต้องแก้ทีหลัง
  /* คนขับ */
  perStop: 1,         // จุดละ
  photosAll: 5,       // แนบรูปปิดงานครบทุกจุดในรอบ
  runDone: 10,        // ปิดงานครบทั้งรอบ
  noReturn: 10,       // รอบนั้นไม่มีของตีกลับ
  /* ร่วม */
  pitPool: 10,        // Pit Bonus ต่อรอบ แบ่งตามสัดส่วนคนจัดของ (5 น้อยไปเมื่อเทียบโบนัสคนขับ 15/รอบ)
};

/** ปัดทศนิยม 2 ตำแหน่ง — เหรียญย่อยได้ถึงสตางค์ แต่ไม่เอาเศษยาว */
function round2(n) {
  return Math.round((Number(n) || 0) * 100) / 100;
}

/**
 * แปลงผลสรุปงานของวันหนึ่งเป็นรายการเหรียญ
 *
 * @param {object} workDay ผลจาก `/api/bot?q=work-day`
 * @returns {{ day: string, rows: Array, totals: Array }}
 *   rows   = บรรทัดเหรียญทั้งหมด (ลงตาราง game_earn ได้ตรงๆ)
 *   totals = สรุปรายคน เรียงมากไปน้อย
 */
function coinsOfDay(workDay) {
  const day = String(workDay && workDay.day ? workDay.day : "").trim();
  const warehouse = Array.isArray(workDay && workDay.warehouse) ? workDay.warehouse : [];
  const runs = Array.isArray(workDay && workDay.driverRuns) ? workDay.driverRuns : [];
  const rows = [];

  /* ① โกดัง — ยิงรับเข้า */
  for (const w of warehouse) {
    const login = String(w && w.login ? w.login : "").trim();
    const boxes = Number(w && w.boxes) || 0;
    if (!login || boxes <= 0) continue;
    rows.push({
      login, day, kind: "scan",
      amount: round2(boxes * RATE.perBox),
      detail: `ยิงรับเข้า ${boxes} กล่อง`,
      ref: "scan",      // 🪤 ค่าคงที่ ⇒ ซิงก์ซ้ำวันเดิมทับแถวเดิม ไม่แจกซ้ำ
    });
  }

  /* ② คนขับ + ③ Pit Bonus */
  for (const r of runs) {
    const runId = Number(r && r.runId) || 0;
    const driver = String(r && r.driver ? r.driver : "").trim();
    const stops = Number(r && r.stops) || 0;
    const ref = `run:${runId}`;

    if (driver && stops > 0) {
      rows.push({
        login: driver, day, kind: "stop",
        amount: round2(stops * RATE.perStop),
        detail: `รอบ #${runId} ส่ง ${stops} จุด`,
        ref,
      });
      if (r.allPhotos) {
        rows.push({ login: driver, day, kind: "photo", amount: RATE.photosAll,
          detail: `รอบ #${runId} แนบรูปครบทุกจุด`, ref });
      }
      if (r.allDone) {
        rows.push({ login: driver, day, kind: "run_done", amount: RATE.runDone,
          detail: `รอบ #${runId} ปิดงานครบ`, ref });
      }
    }

    /* Pit Bonus — แบ่ง 5 เหรียญตามสัดส่วนใบที่แต่ละคนยิงรับเข้า
       🪤 ไม่มีปุ่มเคลม ระบบจับคู่จากของจริง (ถ้าให้กดเอง = ใครกดก่อนได้ก่อน) */
    const crew = Array.isArray(r && r.pitCrew) ? r.pitCrew : [];
    const total = crew.reduce((s, c) => s + (Number(c && c.share) || 0), 0);
    const good = crew.filter((c) => String(c && c.login ? c.login : "").trim() && (Number(c && c.share) || 0) > 0);
    if (total > 0 && good.length > 0) {
      /* 🪤 เศษปัด — แบ่ง 5 เหรียญให้ 6 คน จะได้คนละ 0.83 รวม 4.98 เหรียญหายไป 0.02 ทุกรอบ
         วันละสิบรอบก็หายวันละ 0.2 ⇒ คนสุดท้ายรับเศษ ให้รวมเท่ากองกลางเป๊ะเสมอ */
      let left = RATE.pitPool;
      good.forEach((c, i) => {
        const login = String(c.login).trim();
        const share = Number(c.share) || 0;
        const amount = i === good.length - 1 ? round2(left) : round2((RATE.pitPool * share) / total);
        left = round2(left - amount);
        rows.push({
          login, day, kind: "pit", amount,
          detail: `รอบ #${runId} จัดของให้ ${share} ใบ จาก ${total}`,
          ref,
        });
      });
    }
  }

  /* สรุปรายคน */
  const sum = new Map();
  for (const x of rows) sum.set(x.login, round2((sum.get(x.login) || 0) + x.amount));
  const totals = [...sum.entries()]
    .map(([login, coins]) => ({ login, coins }))
    .sort((a, b) => b.coins - a.coins || a.login.localeCompare(b.login));

  return { day, rows, totals };
}

/**
 * ความเนี้ยบของคนขับในวันนั้น (%) — งานที่ทำถูกครบ ÷ งานทั้งหมด
 * ใช้เปอร์เซ็นต์ เพื่อให้คนงานน้อยกับคนงานเยอะวัดกันที่มาตรฐานเดียว
 * ไม่มีงานเลย = คืน null (ไม่ใช่ 100 — ไม่งั้นคนไม่มางานได้คะแนนเต็ม)
 */
function accuracyOfDriver(runs, login) {
  const who = String(login || "").trim();
  const mine = (Array.isArray(runs) ? runs : []).filter(
    (r) => String(r && r.driver ? r.driver : "").trim() === who
  );
  let all = 0, good = 0;
  for (const r of mine) {
    const stops = Number(r && r.stops) || 0;
    all += stops;
    /* จุดที่ "ทำถูกครบ" = ปิดแล้วและมีรูป */
    good += Math.min(Number(r && r.stopsWithPhoto) || 0, stops);
  }
  if (all === 0) return null;
  return Math.round((good / all) * 100);
}

/** ความเนี้ยบของคนโกดัง — ยิงถูกครบ ÷ ยิงทั้งหมด (ยังไม่มีข้อมูลยิงผิด = null) */
function accuracyOfWarehouse(row) {
  const boxes = Number(row && row.boxes) || 0;
  const bad = Number(row && row.mistakes) || 0;
  if (boxes <= 0) return null;
  return Math.max(0, Math.round(((boxes - bad) / boxes) * 100));
}

module.exports = { RATE, coinsOfDay, accuracyOfDriver, accuracyOfWarehouse, round2 };
