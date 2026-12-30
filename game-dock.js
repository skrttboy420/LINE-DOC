/**
 * 📦 ตัวคิดด่านจัดของเข้าตู้ (ภูม 2026-12-30)
 *
 * ภูม: *"อยากให้มันเป็นเกม simulator ให้พนักงานเล่นคลายเครียดได้"*
 *      *"เปลี่ยนเป็นโกดัง คลังสินค้า แบบนี้ไหม แทนการเลือกอะไหล่"*
 *
 * วิธีเล่น — ตู้เข้ามาจอดที่จุดตรวจรับ เปิดตู้แล้วของไหลออกมา
 * ลากของเข้าชั้นที่ถูกหมวดให้ทันเวลา จัดถูกได้แต้ม จัดผิดเสียแต้ม
 *
 * 🔑 กติกาที่ห้ามเพี้ยน
 *    ① ของในตู้สุ่มจากเลขที่ส่งมา (seed) ⇒ ทุกคนในวันเดียวกันเจอตู้เหมือนกัน
 *       ไม่งั้นคนกดรีจนได้ตู้ง่ายจะได้เปรียบ และกระดานอันดับจะไม่มีความหมาย
 *    ② 🔴 ของในเกมไม่เกี่ยวกับของในงานจริงเลย — ไม่อ่าน ไม่เขียนฐาน Pacred
 *    ③ จัดผิดเสียแต้มน้อยกว่าจัดถูกได้ ⇒ ลองแล้วผิดยังดีกว่าไม่กล้าลง
 */

"use strict";

/**
 * หมวดของในตู้ — ตรงกับชั้นวาง 4 กลุ่มในผังโกดัง
 * 🪤 ใช้ชื่อหมวดแบบที่คนโกดังเรียกจริง ไม่ใช่ศัพท์เกม
 */
const KINDS = [
  { key: "box",   th: "กล่องพัสดุ", art: "crate-a", shelf: 1 },
  { key: "crate", th: "ลังไม้",     art: "crate-b", shelf: 2 },
  { key: "tyre",  th: "ยาง/ล้อ",    art: "tyre-a",  shelf: 3 },
  { key: "drum",  th: "ถัง/ของเหลว", art: "crate-c", shelf: 4 },
];
const KIND_OF = new Map(KINDS.map((k) => [k.key, k]));

const HIT = 10;        /* จัดถูก 1 ชิ้น */
/* 🪤 วัดแล้วเจอว่าโทษจัดผิด -4 ทำให้ "ยืนเฉยไม่ลง" ได้แต้มดีกว่า "ลองแล้วผิด"
   (ผิด 3 ชิ้น = -12 · ค้าง 3 ชิ้น = -6) ⇒ คนจะเล่นแบบไม่กล้าแตะ ซึ่งไม่สนุก
   ⇒ โทษจัดผิดอยู่ที่ "เวลา" แทน — ลงผิดแล้วของเด้งกลับ กินวินาทีไปเอง
      แต้มจึงเสียเท่าปล่อยค้าง ไม่มากกว่า */
const MISS = -2;       /* จัดผิด 1 ชิ้น — โทษจริงคือเวลาที่เสียไปตอนของเด้งกลับ */
const LEFT = -2;       /* ของที่เหลือค้างตอนหมดเวลา */
const MISS_PENALTY_MS = 700;  /* ลงผิด 1 ชิ้น = เสียเวลาเท่านี้ */
const PERFECT = 50;    /* โบนัสจัดครบไม่ผิดเลย */
const COIN_PER = 25;   /* กี่แต้มต่อ 1 เหรียญ */
const COIN_CAP = 60;   /* 🔴 เพดานเหรียญต่อตู้ — เกมต้องไม่กลายเป็นทางหาเหรียญหลัก */

/** ตัวสุ่มที่ให้ผลเหมือนเดิมทุกครั้งถ้า seed เท่ากัน */
function rngOf(seed) {
  let x = (Number(seed) || 1) >>> 0 || 1;
  return function () {
    x ^= x << 13; x >>>= 0;
    x ^= x >> 17;
    x ^= x << 5; x >>>= 0;
    return x / 4294967296;
  };
}

/**
 * สร้างตู้ 1 ตู้
 *
 * @param {number} seed  เลขประจำตู้ (วัน + รอบ) ⇒ คนเดียวกันกดซ้ำได้ตู้เดิม
 * @param {number} size  จำนวนชิ้น (มาจากระดับโกดัง)
 */
function makeContainer(seed, size) {
  /* 🪤 ส่ง 0 มา = ตั้งใจให้น้อยสุด (4) · ไม่ส่งมาเลย = ค่ากลาง (8)
     `Number(size) || 8` แยก 2 กรณีนี้ไม่ออก เพราะ 0 เป็นค่าเท็จ */
  const raw = size === null || size === undefined || size === "" ? 8 : Number(size);
  const n = Number.isFinite(raw) ? Math.max(4, Math.min(30, Math.round(raw))) : 8;
  const rnd = rngOf(seed);
  const items = [];
  for (let i = 0; i < n; i++) {
    const k = KINDS[Math.floor(rnd() * KINDS.length) % KINDS.length];
    items.push({ id: i + 1, kind: k.key, th: k.th, art: k.art });
  }
  return { seed: Number(seed) || 1, items, size: n };
}

/** ชั้นนี้รับของหมวดนี้ไหม */
function fits(kind, shelf) {
  const k = KIND_OF.get(String(kind || ""));
  return !!k && k.shelf === Number(shelf);
}

/**
 * คิดคะแนนรอบหนึ่ง
 *
 * @param {object} r  { hit, miss, left, ms, limitMs }
 */
function scoreOf(r) {
  const hit = Math.max(0, Number(r && r.hit) || 0);
  const miss = Math.max(0, Number(r && r.miss) || 0);
  const left = Math.max(0, Number(r && r.left) || 0);
  const ms = Math.max(0, Number(r && r.ms) || 0);
  const limit = Math.max(1, Number(r && r.limitMs) || 1);

  let pts = hit * HIT + miss * MISS + left * LEFT;
  const clean = hit > 0 && miss === 0 && left === 0;
  if (clean) pts += PERFECT;

  /* เหลือเวลา = ได้โบนัสตามสัดส่วน แต่เฉพาะตอนจัดครบ
     🪤 ไม่งั้นกดจบเร็วๆ โดยไม่จัดอะไรเลยจะได้โบนัสฟรี */
  const spare = left === 0 ? Math.max(0, 1 - ms / limit) : 0;
  const timeBonus = Math.round(spare * 30);
  pts += timeBonus;

  const score = Math.max(0, pts);
  return {
    score, hit, miss, left, clean, timeBonus,
    coins: Math.min(COIN_CAP, Math.floor(score / COIN_PER)),
    /** ความเนี้ยบรอบนี้ 0-100 — ไว้โชว์ ไม่เอาไปปนกับความเนี้ยบงานจริง */
    rate: hit + miss + left === 0 ? 0 : Math.round((hit / (hit + miss + left)) * 100),
  };
}

/**
 * เวลาที่ให้ในรอบนั้น (มิลลิวินาที)
 * โกดังดี = จัดเร็ว ⇒ เวลาต่อชิ้นน้อยลง แต่ชิ้นเยอะขึ้นตามระดับ
 */
function limitOf(perItemSec, size) {
  const per = Math.max(0.6, Math.min(4, Number(perItemSec) || 1.4));
  const n = Math.max(1, Number(size) || 8);
  return Math.round(per * n * 1000);
}

/** ตู้ใบนี้มีของกี่ชิ้น — โกดังใหญ่รับได้เยอะกว่า */
function sizeOf(tier) {
  const t = Math.max(1, Math.min(4, Number(tier) || 1));
  return [8, 11, 14, 18][t - 1];
}

/** ข้อความสรุปหลังจบรอบ */
function resultText(s) {
  if (!s) return "";
  if (s.clean) return "จัดครบไม่ผิดเลย +" + s.coins + " เหรียญ";
  if (s.left) return "หมดเวลา เหลือค้าง " + s.left + " ชิ้น · +" + s.coins + " เหรียญ";
  if (s.miss) return "จัดครบ แต่ผิด " + s.miss + " ชิ้น · +" + s.coins + " เหรียญ";
  return "+" + s.coins + " เหรียญ";
}

module.exports = {
  KINDS, KIND_OF, HIT, MISS, LEFT, PERFECT, COIN_PER, COIN_CAP,
  MISS_PENALTY_MS,
  rngOf, makeContainer, fits, scoreOf, limitOf, sizeOf, resultText,
};

/* ────────────────────────────────────────────────────────────
 * ตัวคุมรอบเล่น — ต่อกับฐานผ่าน game-sync
 * ──────────────────────────────────────────────────────────── */

const depot = require("./game-depot");

/** เวลาต่อชิ้น (วินาที) — โกดังไวกว่าได้เวลาน้อยลง แต่รับของเยอะขึ้น */
function perItemOf(st) {
  const sp = Math.max(0, Math.min(100, Number(st && st.speed) || 40));
  return Math.round((2.0 - (sp / 100) * 0.9) * 100) / 100;
}

const clamp = (v, lo, hi) => {
  const n = Number(v);
  return Number.isFinite(n) ? Math.max(lo, Math.min(hi, Math.round(n))) : lo;
};

/**
 * คิดผลรอบจัดของหนึ่งรอบ
 *
 * 🔴 ผลที่ส่งมาจากหน้าจอปลอมได้ — ตัวนี้บีบทุกค่าเข้ากรอบก่อนคิดเหรียญ
 *    ส่ง hit 999 มาก็ได้ไม่เกินจำนวนของในตู้จริง
 *
 * @param {object} player  แถว game_player
 * @param {string[]} items ของที่ติดตั้งอยู่
 * @param {number} accuracy ความเนี้ยบงานจริงเมื่อวาน (ใช้แค่คิดเวลา)
 * @param {object} said    ผลที่หน้าจอส่งมา { hit, miss, ms }
 * @param {number} seed    เลขตู้
 */
function dockRun(player, items, accuracy, said, seed) {
  const st = depot.statsOf(player, items);
  const size = sizeOf(st.depot.tier);
  const limitMs = limitOf(perItemOf(st), size);

  const hit = clamp(said && said.hit, 0, size);
  const miss = clamp(said && said.miss, 0, size - hit);
  const left = Math.max(0, size - hit - miss);
  const ms = clamp(said && said.ms, 0, limitMs);

  const s = scoreOf({ hit, miss, left, ms, limitMs });

  /* สภาพโกดังลดทุกรอบ — เป็นเหตุให้ต้องกลับมาซ่อม */
  const wornRaw = Number(st.condition) - depot.WEAR_PER_RUN;
  const worn = Math.max(0, Math.min(100, Number.isFinite(wornRaw) ? wornRaw : 100));

  return {
    ...s,
    seed: Number(seed) || 1,
    size, limitMs, ms,
    space: st.spaceReal,
    speed: st.speed,
    conditionAfter: worn,
    needFix: worn < depot.WEAR_FLOOR,
  };
}

/** วันนี้รับตู้ได้อีกไหม */
function canDock(usedToday) {
  const left = depot.runsLeft(usedToday);
  if (left <= 0) return { error: "วันนี้เคลียร์ตู้ครบแล้ว พรุ่งนี้เริ่มใหม่" };
  return { ok: true, left };
}

/**
 * คะแนนนี้ดีกว่าสถิติเดิมไหม
 * 🪤 ยังไม่เคยเล่น (null / ค่าเพี้ยน) = ถือว่าดีกว่าเสมอ
 *    ถ้าเช็คแค่ `score > best` ค่า null จะกลายเป็น 0 ซึ่งบังเอิญถูก
 *    แต่ค่าเพี้ยน (NaN) จะทำให้ไม่มีใครทำลายสถิติได้เลย
 */
function isBest(score, best) {
  const s = Number(score);
  if (!Number.isFinite(s) || s <= 0) return false;
  const b = Number(best);
  if (!Number.isFinite(b) || b <= 0) return true;
  return s > b;
}

/** เรียงกระดานอันดับ — คะแนนมากอยู่บน */
function rankOf(rows) {
  const best = new Map();
  for (const r of rows || []) {
    if (!r || !r.login) continue;
    const s = Number(r.score);
    /* 🪤 Number(null) ได้ 0 ซึ่งผ่าน isFinite ⇒ คนที่ยังไม่เคยเล่นจะติดบนกระดาน
       ต้องตัดคะแนน 0 ออกด้วย ไม่ใช่เช็คแค่ว่าเป็นตัวเลข */
    if (!Number.isFinite(s) || s <= 0) continue;
    const cur = best.get(r.login);
    if (!cur || s > cur.score) best.set(r.login, { login: r.login, score: s, day: r.day });
  }
  return [...best.values()].sort((a, b) => b.score - a.score)
    .map((x, i) => ({ ...x, rank: i + 1 }));
}

module.exports.perItemOf = perItemOf;
module.exports.dockRun = dockRun;
module.exports.canDock = canDock;
module.exports.isBest = isBest;
module.exports.rankOf = rankOf;
