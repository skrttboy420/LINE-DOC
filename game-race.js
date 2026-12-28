/**
 * 🏁 การวิ่ง — ตัวคิดเวลาและกติกาการลงสนาม (ภูม 2026-12-28)
 *
 * เป้าหมายของเกม: ให้คนอยากทำงานให้ "เนี้ยบ" ไม่ใช่แค่ "เยอะ"
 *   ⇒ เวลาที่วิ่งได้ขึ้นกับ 3 อย่าง
 *      ① แรงม้า — ซื้อด้วยเหรียญ (ตันที่เพดาน คนใหม่ไล่ทัน)
 *      ② ความเนี้ยบ — ปิดงานครบ แนบรูปครบ (ซื้อไม่ได้ ไม่มีเพดาน)
 *      ③ จังหวะเปลี่ยนเกียร์ — ฝีมือล้วน
 *
 * ⛔ ห้ามให้ "เหรียญเยอะ" ชนะขาด ไม่งั้นคนที่เข้าทีหลังจะเลิกเล่นตั้งแต่วันแรก
 *
 * 🪤 จังหวะเกียร์คนกดเองที่หน้าจอ ⇒ ค่าที่ส่งมาปลอมได้
 *    กันด้วย 2 ชั้น ① เพดานค่าที่รับ ② ให้มันมีผลน้อยกว่าความเนี้ยบ
 *    (โกงเต็มที่ก็ยังแพ้คนที่ทำงานเนี้ยบ — ไม่คุ้มที่จะโกง)
 */

"use strict";

const { statsOf, runTime, runsLeft, WEAR_PER_RUN } = require("./game-truck");

/** จำนวนเกียร์ที่ต้องกดในหนึ่งรอบ */
const GEARS = 4;
/** คะแนนจังหวะเต็มที่ได้จากการกดครบทุกเกียร์แบบเป๊ะ */
const TIMING_MAX = 10;

/**
 * แปลงผลการกดเกียร์เป็นคะแนนจังหวะ 0 – 10
 *
 * @param {number[]} hits คะแนนแต่ละเกียร์ 0–1 (1 = เป๊ะกลางแถบ)
 *
 * 🪤 ส่งมากี่ตัวก็ได้ แต่คิดแค่ GEARS ตัวแรก และค่านอกช่วงถูกบีบเข้าช่วง
 *    ⇒ ส่ง [99,99,99,99,99,99] ก็ได้เท่ากับกดเป๊ะครบ ไม่ได้มากกว่านั้น
 */
function timingOf(hits) {
  const list = Array.isArray(hits) ? hits.slice(0, GEARS) : [];
  let sum = 0;
  for (const h of list) {
    const v = Number(h);
    /* 🪤 เช็ค NaN ก่อน ไม่ใช่ isFinite — ไม่งั้น Infinity กลายเป็น 0
       ซึ่งกลับหัวเจตนา: คนส่งค่าเว่อร์มาจะ "เสียคะแนน" แทนที่จะโดนบีบเป็นเต็ม */
    if (Number.isNaN(v)) continue;
    sum += Math.max(0, Math.min(1, v));
  }
  return Math.round((sum / GEARS) * TIMING_MAX * 100) / 100;
}

/**
 * คิดผลการวิ่งหนึ่งรอบ
 *
 * @param {object} player   แถวผู้เล่น (truck_tier · condition)
 * @param {string[]} items  ของที่มี
 * @param {number} accuracy ความเนี้ยบ 0–100
 * @param {number[]} hits   ผลการกดเกียร์
 * @param {number} [luck]   ใส่เองเฉพาะตอนเทส
 */
function raceOnce(player, items, accuracy, hits, luck) {
  const st = statsOf(player, items);
  const timing = timingOf(hits);
  const timeMs = Math.round(runTime(st, accuracy, timing, luck) * 1000);

  /* สภาพรถลดทุกรอบที่วิ่ง — เป็นเหตุให้ต้องกลับมาซ่อม */
  const wornRaw = Number(st.condition) - WEAR_PER_RUN;
  const worn = Math.max(0, Math.min(100, wornRaw));

  return {
    timeMs,
    timing,
    hp: st.hpReal,
    grip: st.grip,
    conditionAfter: worn,
    /* 🪤 เก็บไว้ดูย้อนหลังว่าเวลานั้นมาจากรถแบบไหน
       ถ้าวันหลังมีใครได้เวลาผิดปกติ จะได้ตรวจได้ว่ารถแรงพอจริงไหม */
    power: Math.round(st.hpReal + (Number(accuracy) || 0) * 0.15 + timing),
  };
}

/**
 * ลงสนามได้ไหม
 *
 * @param {number} usedToday วิ่งไปแล้วกี่รอบวันนี้
 */
function canRace(usedToday) {
  const left = runsLeft(usedToday);
  if (left <= 0) return { error: "วันนี้วิ่งครบแล้ว พรุ่งนี้เริ่มใหม่" };
  return { ok: true, left };
}

/**
 * เวลานี้ดีกว่าสถิติเดิมไหม
 *
 * 🪤 ยังไม่เคยวิ่ง (null / 0 / ค่าเพี้ยน) = ถือว่าดีกว่าเสมอ
 *    ถ้าเช็คแค่ `timeMs < best` ค่า null จะกลายเป็น 0 แล้วไม่มีใครทำลายสถิติได้เลย
 */
function isBest(timeMs, best) {
  const t = Number(timeMs);
  if (!Number.isFinite(t) || t <= 0) return false;
  const b = Number(best);
  if (!Number.isFinite(b) || b <= 0) return true;
  return t < b;
}

/**
 * จัดอันดับ — เร็วสุดขึ้นก่อน
 *
 * 🪤 คนที่ยังไม่เคยวิ่งต้องไม่ติดอันดับ 1 เพราะเวลาเป็นค่าว่าง
 */
function rankOf(rows) {
  return (Array.isArray(rows) ? rows : [])
    .map((r) => ({
      login: String((r && r.login) || ""),
      nickname: String((r && r.nickname) || "") || String((r && r.login) || ""),
      timeMs: Number(r && r.best_time_ms),
      tier: Number(r && r.truck_tier) || 1,
    }))
    .filter((r) => r.login && Number.isFinite(r.timeMs) && r.timeMs > 0)
    .sort((a, b) => a.timeMs - b.timeMs)
    .map((r, i) => Object.assign({ rank: i + 1 }, r));
}

module.exports = { raceOnce, timingOf, canRace, isBest, rankOf, GEARS, TIMING_MAX };
