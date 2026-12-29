/**
 * 🏆 รอบแข่งรายสัปดาห์ (ภูม 2026-12-29 *"เอาตามแกว่าเลย รอบแข่ง"*)
 *
 * ปัญหาของกระดานตลอดกาล: คนที่ทำ 11.4 วิ ไว้เมื่อสามอาทิตย์ก่อนอยู่ที่หนึ่งไปเรื่อย ๆ
 *   คนใหม่เห็นแล้วรู้ว่าไล่ไม่ทัน เลยไม่อยากลง ⇒ เหลือคนเล่นไม่กี่คน
 *
 * รอบแข่ง = ล้างกระดานทุกจันทร์ ทุกคนเริ่มที่ศูนย์พร้อมกัน
 *   ไม่ต้องกดเล่นพร้อมกัน — วิ่งเมื่อไหร่ก็ได้ในสัปดาห์นั้น
 *   เอาเวลาที่ดีที่สุดของแต่ละคนมาเทียบกันตอนปิดรอบ (เหมือนแข่งกอล์ฟ)
 *
 * 🪤 สถิติตลอดกาลยังอยู่เหมือนเดิม ไม่ได้ลบ — แค่ไม่ใช่กระดานหลักแล้ว
 *    ของที่คนภูมิใจมาหลายอาทิตย์ อยู่ ๆ หายไปคือเสียความรู้สึกฟรี ๆ
 */

"use strict";

/** รางวัลปิดรอบ — เทียบกับรายได้ทั้งสัปดาห์ราว 700-1000 เหรียญ
 *  ให้มีความหมายพอจะอยากได้ แต่ไม่มากจนคนไม่ทำงานแล้วมารอวิ่งอย่างเดียว */
const PRIZE = [300, 200, 100];

/** วันจันทร์ของสัปดาห์ที่วันนี้อยู่ (เวลาไทย) */
function weekStart(day) {
  const d = new Date(String(day || "") + "T00:00:00Z");
  if (Number.isNaN(d.getTime())) return null;
  /* getUTCDay: 0=อาทิตย์ … 1=จันทร์ ⇒ ถอยกลับไปจันทร์ */
  const back = (d.getUTCDay() + 6) % 7;
  return new Date(d.getTime() - back * 86400000).toISOString().slice(0, 10);
}

/** วันอาทิตย์ปิดรอบ */
function weekEnd(day) {
  const s = weekStart(day);
  if (!s) return null;
  return new Date(new Date(s + "T00:00:00Z").getTime() + 6 * 86400000).toISOString().slice(0, 10);
}

/** ชื่อรอบ เช่น 2026-W52 — ใช้เป็นกุญแจกันจ่ายรางวัลซ้ำ */
function seasonKey(day) {
  const s = weekStart(day);
  if (!s) return "";
  /* นับสัปดาห์แบบ ISO: วันพฤหัสของสัปดาห์นั้นอยู่ปีไหน = สัปดาห์นั้นเป็นของปีนั้น */
  const thu = new Date(new Date(s + "T00:00:00Z").getTime() + 3 * 86400000);
  const year = thu.getUTCFullYear();
  const jan1 = new Date(Date.UTC(year, 0, 1));
  const week = Math.floor((thu - jan1) / (7 * 86400000)) + 1;
  return year + "-W" + String(week).padStart(2, "0");
}

/** ช่วงของรอบที่วันนี้อยู่ */
function seasonOf(day) {
  const from = weekStart(day), to = weekEnd(day);
  if (!from) return null;
  const d = new Date(String(day) + "T00:00:00Z");
  const end = new Date(to + "T00:00:00Z");
  return {
    key: seasonKey(day), from, to,
    /* เหลืออีกกี่วัน — วันอาทิตย์ = วันสุดท้าย นับเป็น 1 */
    daysLeft: Math.max(0, Math.round((end - d) / 86400000) + 1),
  };
}

/** รอบก่อนหน้า — ตัวปิดรอบใช้หาว่าต้องจ่ายรางวัลของสัปดาห์ไหน */
function prevSeason(day) {
  const s = weekStart(day);
  if (!s) return null;
  const back = new Date(new Date(s + "T00:00:00Z").getTime() - 86400000).toISOString().slice(0, 10);
  return seasonOf(back);
}

/**
 * จัดอันดับจากผลวิ่งดิบ — เอาเวลาที่ดีที่สุดของแต่ละคน
 *
 * @param {Array} runs [{login, time_ms, ...}]
 * @returns [{rank, login, timeMs, runs}]
 */
function rankOf(runs) {
  const best = new Map();
  for (const r of runs || []) {
    const login = String((r && r.login) || "");
    const ms = Number(r && (r.time_ms !== undefined ? r.time_ms : r.timeMs));
    if (!login || !Number.isFinite(ms) || ms <= 0) continue;
    const cur = best.get(login);
    if (!cur) best.set(login, { login, timeMs: ms, runs: 1 });
    else { cur.runs += 1; if (ms < cur.timeMs) cur.timeMs = ms; }
  }

  const rows = [...best.values()].sort((a, b) => a.timeMs - b.timeMs || a.login.localeCompare(b.login));
  /* 🪤 เวลาเท่ากันเป๊ะ = อันดับเดียวกัน (แล้วข้ามอันดับถัดไป)
     ไม่งั้นคนที่ทำเวลาเท่ากันจะได้รางวัลต่างกันเพราะเรียงตามตัวอักษร */
  let rank = 0, last = null;
  return rows.map((r, i) => {
    if (last === null || r.timeMs !== last) { rank = i + 1; last = r.timeMs; }
    return { rank, login: r.login, timeMs: r.timeMs, runs: r.runs };
  });
}

/** เหรียญรางวัลของอันดับนี้ — นอกสามอันดับแรกไม่ได้ */
function prizeOf(rank) {
  const r = Number(rank) || 0;
  return r >= 1 && r <= PRIZE.length ? PRIZE[r - 1] : 0;
}

/**
 * แถวจ่ายรางวัล — ลงวันแรกของรอบถัดไป
 * 🪤 ref ผูกกับชื่อรอบ ⇒ รันตัวปิดรอบซ้ำกี่ครั้งก็จ่ายครั้งเดียว
 */
function prizeRow(row, season, payDay) {
  const coin = prizeOf(row && row.rank);
  return {
    login: String((row && row.login) || ""),
    day: String(payDay || ""),
    kind: "prize",
    ref: "season:" + String((season && season.key) || "") + ":" + (row && row.rank),
    amount: coin,
    detail: { rank: row && row.rank, timeMs: row && row.timeMs, season: season && season.key },
  };
}

/** คนที่ได้รางวัลของรอบนี้ */
function winnersOf(rows) {
  return (rows || []).filter((r) => prizeOf(r && r.rank) > 0);
}

/** ข้อความสั้น ๆ บอกสถานะรอบ */
function seasonText(s) {
  if (!s) return "";
  if (s.daysLeft <= 0) return "รอบนี้ปิดแล้ว";
  if (s.daysLeft === 1) return "วันสุดท้ายของรอบ!";
  return "เหลืออีก " + s.daysLeft + " วันปิดรอบ";
}

module.exports = {
  PRIZE, weekStart, weekEnd, seasonKey, seasonOf, prevSeason,
  rankOf, prizeOf, prizeRow, winnersOf, seasonText,
};
