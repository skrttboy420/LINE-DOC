/**
 * 🏅 ป้ายสะสม (ภูม 2026-12-28)
 *
 * ภารกิจสัปดาห์ให้ของแต่ง — ป้ายให้ "ความภูมิใจ" แทน
 *   ได้แล้วติดตัวตลอด ไม่หาย ใครเปิดดูกระดานก็เห็น
 *
 * 🪤 ป้ายต้องได้จาก "ของจริงที่ทำ" ไม่ใช่เวลาที่ผ่านไป
 *    ป้ายแบบ "เล่นครบ 7 วัน" ใครก็ได้ ไม่มีความหมาย
 *    ป้ายที่ดีคือป้ายที่คนเห็นแล้วรู้ว่า "คนนี้เก่งจริง"
 */

"use strict";

/**
 * ป้ายทั้งหมด
 *   from  — ดูจากอะไร: work (ผลงานสะสม) · race (การวิ่ง) · truck (รถ)
 *   kind  — ชนิดงาน (เฉพาะ from work)
 *   mode  — count (นับครั้ง) · amount (รวมจำนวน)
 *   need  — ถึงเท่านี้ได้ป้าย
 */
const BADGES = [
  /* ── งานโกดัง ───────────────────────────────── */
  { key: "box100",  name: "มือยิงกล่อง",     icon: "📦", from: "work", kind: "scan", mode: "amount", need: 100,
    how: "ยิงรับเข้าครบ 100 กล่อง" },
  { key: "box1000", name: "เจ้าของโกดัง",    icon: "🏭", from: "work", kind: "scan", mode: "amount", need: 1000,
    how: "ยิงรับเข้าครบ 1,000 กล่อง" },
  { key: "shelf50", name: "นักจัดชั้น",      icon: "🗄", from: "work", kind: "shelf", mode: "count", need: 50,
    how: "เก็บเข้าชั้นครบ 50 รอบ" },

  /* ── งานขนส่ง ───────────────────────────────── */
  { key: "run50",   name: "มือรถตัวจริง",    icon: "🚚", from: "work", kind: "run_done", mode: "count", need: 50,
    how: "วิ่งรอบส่งครบ 50 รอบ" },
  { key: "stop500", name: "พันจุดส่ง",       icon: "📍", from: "work", kind: "stop", mode: "amount", need: 500,
    how: "ส่งครบ 500 จุด" },
  { key: "photo30", name: "ถ่ายครบทุกจุด",   icon: "📸", from: "work", kind: "photo", mode: "count", need: 30,
    how: "ถ่ายรูปปิดงานครบทุกจุด 30 รอบ" },

  /* ── ทีมกลางคืน ─────────────────────────────── */
  { key: "pit30",   name: "ทีมกลางคืน",      icon: "🌙", from: "work", kind: "pit", mode: "count", need: 30,
    how: "อยู่ทีมปิดตู้ครบ 30 รอบ" },

  /* ── การวิ่ง ────────────────────────────────── */
  { key: "race25",  name: "ขาประจำสนาม",     icon: "🏁", from: "race", mode: "count", need: 25,
    how: "ลงวิ่งครบ 25 รอบ" },
  { key: "sub12",   name: "นักซิ่ง",          icon: "⚡", from: "race", mode: "best", need: 12000,
    how: "ทำเวลาต่ำกว่า 12 วินาที" },
  { key: "sub10",   name: "สายฟ้า",           icon: "🔥", from: "race", mode: "best", need: 10000,
    how: "ทำเวลาต่ำกว่า 10 วินาที" },

  /* ── รถ ─────────────────────────────────────── */
  { key: "tier4",   name: "รถหัวลาก",        icon: "👑", from: "truck", mode: "tier", need: 4,
    how: "ขับรถหัวลากหกล้อ" },
  { key: "full",    name: "แต่งเต็มคัน",     icon: "🔧", from: "truck", mode: "cap", need: 1,
    how: "แต่งรถจนเต็มเพดาน" },
];

const BY_KEY = new Map(BADGES.map((b) => [b.key, b]));

/** รวมผลงานจากบรรทัดเหรียญ — คืน { kind: {count, amount} } */
function workTally(earns) {
  const out = {};
  for (const e of earns || []) {
    /* 🪤 บรรทัดติดลบคือการซื้อของ ไม่ใช่ผลงาน */
    if ((Number(e && e.amount) || 0) <= 0) continue;
    const k = String((e && e.kind) || "");
    if (!k) continue;
    if (!out[k]) out[k] = { count: 0, amount: 0 };
    out[k].count += 1;
    out[k].amount += amountIn(e && e.detail);
  }
  return out;
}

/** อ่านจำนวนจริงจากรายละเอียด (กล่อง / จุด) — ไม่มี = นับเป็น 1 */
function amountIn(detail) {
  if (!detail || typeof detail !== "object") return 1;
  for (const f of ["boxes", "stops", "n", "amount"]) {
    const v = Number(detail[f]);
    if (Number.isFinite(v) && v > 0) return v;
  }
  return 1;
}

/**
 * ป้ายที่ได้แล้ว + ความคืบหน้าของป้ายที่ยังไม่ได้
 *
 * @param {object} ctx
 *   earns  บรรทัดเหรียญทั้งหมดของคนนี้
 *   races  จำนวนรอบที่วิ่งไปแล้ว
 *   best   เวลาดีที่สุด (ms) · null = ยังไม่เคยวิ่ง
 *   tier   ระดับรถ
 *   capped แต่งเต็มเพดานแล้วหรือยัง
 */
function badgesOf(ctx) {
  const c = ctx || {};
  const work = workTally(c.earns);
  const races = Number(c.races) || 0;
  const best = Number(c.best) || 0;
  const tier = Number(c.tier) || 1;

  return BADGES.map((b) => {
    let now = 0, goal = b.need, done = false;

    if (b.from === "work") {
      const t = work[b.kind] || { count: 0, amount: 0 };
      now = b.mode === "amount" ? t.amount : t.count;
      done = now >= b.need;
    } else if (b.from === "race") {
      if (b.mode === "best") {
        /* 🪤 เวลายิ่งน้อยยิ่งดี — ความคืบหน้าจึงกลับข้าง
           ยังไม่เคยวิ่ง (best 0) ต้องไม่ถือว่าได้ป้ายทันที */
        done = best > 0 && best <= b.need;
        now = best > 0 ? best : 0;
        goal = b.need;
      } else {
        now = races;
        done = races >= b.need;
      }
    } else if (b.from === "truck") {
      if (b.mode === "tier") { now = tier; done = tier >= b.need; }
      else { now = c.capped ? 1 : 0; done = !!c.capped; }
    }

    const percent = b.mode === "best"
      ? (done ? 100 : 0)
      : Math.max(0, Math.min(100, Math.round((now / goal) * 100)));

    return {
      key: b.key, name: b.name, icon: b.icon, how: b.how,
      now: Math.round(now * 100) / 100, goal, done, percent,
      left: done ? 0 : Math.max(0, Math.round((goal - now) * 100) / 100),
    };
  });
}

/** นับว่าได้กี่ป้ายจากทั้งหมด */
function badgeScore(list) {
  const rows = Array.isArray(list) ? list : [];
  return { got: rows.filter((b) => b && b.done).length, all: rows.length };
}

/** ป้ายที่เพิ่งได้ใหม่ (เทียบกับรอบก่อน) — เอาไว้เด้งบอก */
function newlyGot(before, after) {
  const had = new Set((before || []).filter((b) => b && b.done).map((b) => b.key));
  return (after || []).filter((b) => b && b.done && !had.has(b.key));
}

module.exports = { BADGES, BY_KEY, badgesOf, badgeScore, newlyGot, workTally, amountIn };
