/**
 * 🔔 เด้งบอกตอนได้เหรียญ (ภูม 2026-12-28)
 *
 * ภูม: *"ให้มันเด้งบอกตอนได้เลย"* — เดิมเหรียญเข้าตอน 3 ทุ่มทีเดียว
 *   คนยิงของตอนเช้าไม่รู้สึกอะไร ⇒ ไม่ได้ผลตามที่ตั้งใจ
 *
 * วิธี: ซิงก์งานของวันนี้ทุก ๆ ช่วง แล้วถ้าใครได้เหรียญเพิ่ม ก็เด้งบอก
 *   ⛔ ใช้แจ้งเตือนมือถือ (web push) ไม่ใช่ LINE — LINE มีโควตา 300/เดือน
 *      และตอนนี้เต็มแล้ว ถ้าใช้ LINE จะไปเบียดแจ้งเตือนงานจริง
 *
 * 🪤 กฎกันรำคาญ 3 ข้อ (สำคัญกว่าตัวเลข — เด้งถี่ไปคนปิดแจ้งเตือนทิ้ง แล้วจบเลย)
 *   ① นอกเวลาทำงานไม่เด้ง
 *   ② ได้เพิ่มน้อยกว่าเกณฑ์ไม่เด้ง (รอสะสม)
 *   ③ เด้งแล้วเว้นช่วงก่อนเด้งคนเดิมอีก
 */

"use strict";

const OPEN_HOUR = 8;        /* เริ่มเด้งตอน 8 โมง */
const CLOSE_HOUR = 20;      /* หยุดเด้ง 2 ทุ่ม */
const MIN_GAIN = 8;         /* ได้เพิ่มอย่างน้อยเท่านี้ถึงเด้ง */
const QUIET_MS = 45 * 60000; /* เด้งคนเดิมซ้ำได้หลังจากนี้ */

/** ชั่วโมงไทยของเวลานี้ */
function thHour(now) {
  const t = now === undefined ? Date.now() : Number(now);
  return new Date(t + 7 * 3600000).getUTCHours();
}

/** ตอนนี้เด้งได้ไหม (ตามเวลา) */
function inWindow(now) {
  const h = thHour(now);
  return h >= OPEN_HOUR && h < CLOSE_HOUR;
}

/**
 * ตัดสินว่าใครควรได้รับการเด้ง
 *
 * @param {object} before  { login: ยอดเหรียญวันนี้ก่อนซิงก์ }
 * @param {object} after   { login: ยอดหลังซิงก์ }
 * @param {object} lastAt  { login: เวลาที่เด้งครั้งล่าสุด }
 * @param {number} now
 */
function whoToPing(before, after, lastAt, now) {
  const t = now === undefined ? Date.now() : Number(now);
  if (!inWindow(t)) return [];

  const b = before || {}, a = after || {}, L = lastAt || {};
  const out = [];
  for (const login of Object.keys(a)) {
    const gain = Math.round(((Number(a[login]) || 0) - (Number(b[login]) || 0)) * 100) / 100;
    if (gain < MIN_GAIN) continue;
    const last = Number(L[login]) || 0;
    if (last && t - last < QUIET_MS) continue;
    out.push({ login, gain, total: Math.round((Number(a[login]) || 0) * 100) / 100 });
  }
  /* ได้เยอะสุดขึ้นก่อน — เผื่อวันไหนต้องจำกัดจำนวน */
  return out.sort((x, y) => y.gain - x.gain);
}

/** ข้อความที่เด้ง — สั้น อ่านจบในแวบเดียวบนจอล็อก */
function pingText(row) {
  const gain = Number(row && row.gain) || 0;
  const total = Number(row && row.total) || 0;
  const g = Number.isInteger(gain) ? gain : gain.toFixed(2);
  const t = Number.isInteger(total) ? total : total.toFixed(2);
  return {
    title: "+" + g + " เหรียญ 🪙",
    body: "วันนี้ได้ " + t + " เหรียญแล้ว · แตะเพื่อไปแต่งรถ",
    url: "/garage",
    tag: "garage-coins",   /* ทับอันเก่าบนจอล็อก ไม่กองซ้อน */
  };
}

module.exports = { whoToPing, pingText, inWindow, thHour, OPEN_HOUR, CLOSE_HOUR, MIN_GAIN, QUIET_MS };
