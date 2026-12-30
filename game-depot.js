/**
 * 🏭 ตัวคิดค่าโกดังของพนักงาน (ภูม 2026-12-30)
 *
 * ภูม: *"ไม่อยากให้เป็นอู่อะอยากให้เปลี่ยนเป็นโกดังมากกว่า
 *        เพราะงานจริงๆเราเป็นนำเข้าส่งออก"*
 *
 * ตอบ 3 คำถาม: โกดังนี้เก็บของได้กี่ชิ้น · จัดของเร็วแค่ไหน · เคลียร์ตู้ได้กี่วินาที
 *
 * 🔑 กติกาที่ห้ามเพี้ยน (ยกมาจากตัวคิดรถเดิม เพราะเหตุผลเดียวกัน)
 *    ① อุปกรณ์ที่ซื้อด้วยเหรียญ เพิ่มความไวรวมได้ไม่เกิน +90
 *       ⇒ คนเล่นนานซื้อครบก็ตัน คนใหม่ไล่ทันได้
 *    ② ของที่ได้จากความเนี้ยบไม่ติดเพดาน ⇒ คนทำงานเนี้ยบแซงได้เสมอ
 *    ③ 🔴 ในสูตรเวลาไม่มีตัวแปร "ความเร็วยิงของจริง" เด็ดขาด
 *       ถ้าคนโกดังรู้ว่ายิงเร็ว = โกดังในเกมแรงขึ้น เขาจะรีบจนยิงผิด/ของตก
 *       นั่นคือเอาความถูกต้องของงานจริงไปแลกกับของในเกม
 */

"use strict";

/** โกดัง 4 ระดับ — ราคาเป็นเหรียญ */
const DEPOTS = [
  { tier: 1, name: "ห้องเก็บของเช่า",   price: 0,     space: 110, speed: 40, art: "tier1" },
  { tier: 2, name: "โกดังชั้นเดียว",     price: 1200,  space: 150, speed: 48, art: "tier2" },
  { tier: 3, name: "โกดังมีชั้นลอย",     price: 4000,  space: 210, speed: 58, art: "tier3" },
  { tier: 4, name: "คลังสินค้าเต็มระบบ", price: 12000, space: 280, speed: 70, art: "tier4" },
];

/** อุปกรณ์ซื้อด้วยเหรียญ — ติดเพดาน +90 ความไวรวม */
const GEAR = [
  { key: "cart",    name: "รถเข็นของ",       price: 300, space: 0,  speed: 8 },
  { key: "scanner", name: "เครื่องยิงรุ่นใหม่", price: 450, space: 15, speed: 0 },
  { key: "rack",    name: "ชั้นเหล็กเพิ่ม",    price: 250, space: 0,  speed: 5 },
  { key: "pallet",  name: "แฮนด์ลิฟต์",       price: 600, space: 10, speed: 6 },
];

/** ของที่ซื้อด้วยเหรียญไม่ได้ — แลกด้วยความเนี้ยบ ไม่ติดเพดาน */
const EARNED = [
  { key: "belt",    name: "สายพานลำเลียง", space: 40, how: "แนบรูปปิดงานครบ 7 วันติด" },
  { key: "forklift", name: "โฟล์คลิฟต์",    space: 60, how: "ทั้งสัปดาห์ไม่มียิงผิดเลย" },
  { key: "wms",     name: "ระบบจัดเก็บอัตโนมัติ", space: 80, how: "เดือนนี้ไม่มีของตีกลับ" },
  { key: "crew",    name: "ทีมช่วยจัดของ",  space: 0,  how: "ความเนี้ยบ ≥ 95% ติดกัน 14 วัน" },
];

const GEAR_CAP = 90;        /* เพดานความจุจากของที่ซื้อ */
const FIX_PRICE = 200;      /* ซ่อมโกดังครั้งละ */
const WEAR_PER_RUN = 2;     /* เคลียร์ 1 ตู้ สภาพลด 2% */
const WEAR_FLOOR = 70;      /* ต่ำกว่านี้เริ่มจัดของช้าลง */
const FREE_RUNS = 5;        /* รับตู้ฟรีวันละ */
const TICKET_PRICE = 50;    /* คิวตู้เพิ่ม */

const byKey = (list) => new Map(list.map((x) => [x.key, x]));
const GEAR_OF = byKey(GEAR);
const EARNED_OF = byKey(EARNED);

function depotOf(tier) {
  const t = Number(tier) || 1;
  return DEPOTS.find((x) => x.tier === t) || DEPOTS[0];
}

/**
 * สรุปค่าโกดังของผู้เล่นคนหนึ่ง
 *
 * @param {object} p   แถวจาก game_player (truck_tier = ระดับโกดัง · condition · accuracy)
 * @param {string[]} items รหัสของที่ติดตั้งอยู่
 */
function statsOf(p, items) {
  const depot = depotOf(p && p.truck_tier);
  const have = Array.isArray(items) ? items : [];

  /* ① ของที่ซื้อ — ติดเพดานรวม */
  let boughtSpace = 0, speed = depot.speed;
  for (const k of have) {
    const g = GEAR_OF.get(k);
    if (!g) continue;
    boughtSpace += g.space;
    speed += g.speed;
  }
  const cappedSpace = Math.min(boughtSpace, GEAR_CAP);

  /* ② ของจากความเนี้ยบ — ไม่ติดเพดาน */
  let earnedSpace = 0;
  for (const k of have) {
    const e = EARNED_OF.get(k);
    if (e) earnedSpace += e.space;
  }

  /* ③ สภาพโกดัง — ต่ำกว่า 70% เริ่มเสียความจุตามส่วน
     🪤 ค่าว่าง/อ่านไม่ออก = ถือว่าเต็ม 100 ไม่ใช่ 0
        (Number(null) ได้ 0 ซึ่งทำให้โกดังคนที่ฐานยังไม่มีค่าทรุดสุดทันที) */
  const raw = p ? p.condition : undefined;
  const parsed = raw === null || raw === undefined || raw === "" ? 100 : Number(raw);
  const cond = Number.isFinite(parsed) ? Math.max(0, Math.min(100, parsed)) : 100;
  const totalSpace = depot.space + cappedSpace + earnedSpace;
  const realSpace = cond >= WEAR_FLOOR ? totalSpace : Math.round(totalSpace * (cond / 100));

  return {
    depot,
    space: totalSpace,
    spaceReal: realSpace,
    /** ความจุที่หายไปเพราะโกดังทรุด — ไว้บอกบนจอว่าควรซ่อมได้แล้ว */
    spaceLost: totalSpace - realSpace,
    speed: Math.min(100, speed),
    condition: cond,
    /** ซื้อของเพิ่มความจุได้อีกเท่าไหร่ก่อนตันเพดาน */
    capLeft: Math.max(0, GEAR_CAP - boughtSpace),
    capped: boughtSpace > GEAR_CAP,
    needFix: cond < WEAR_FLOOR,
  };
}

/**
 * คิดเวลาเคลียร์ตู้ 1 ตู้ (วินาที)
 *
 * 🔴 ตัวแปรมีแต่ความเนี้ยบ ไม่มีความเร็วยิงจริง — ตั้งใจแบบนั้น
 *
 * @param {object} st     ผลของ statsOf
 * @param {number} acc    ความเนี้ยบเมื่อวาน 0-100
 * @param {number} skill  ฝีมือจัดของที่คนเล่นทำได้รอบนี้ 0-10
 * @param {number} luck   ดวง 0-5 (ส่งมาเองได้ เพื่อให้เทสคุมผลได้)
 */
function sortTime(st, acc, skill, luck) {
  const sp = Number(st && st.spaceReal) || 0;
  /* 🪤 ยังไม่มีข้อมูลความเนี้ยบ (คนใหม่) = ถือว่าเต็ม ไม่ใช่ศูนย์
     ไม่งั้นวันแรกจะทำได้แย่ที่สุดทั้งที่ยังไม่เคยทำอะไรผิด */
  const raw = acc === null || acc === undefined || acc === "" ? 100 : Number(acc);
  const a = Number.isFinite(raw) ? Math.max(0, Math.min(100, raw)) : 100;
  const t = Math.max(0, Math.min(10, Number(skill) || 0));
  const l = Math.max(0, Math.min(5, luck === undefined ? Math.random() * 5 : Number(luck) || 0));

  /* 🔑 ความเนี้ยบเป็น "ตัวคูณความจุ" ไม่ใช่คะแนนบวก
     ถ้าบวกตรงๆ คนโกดังใหญ่ที่ทำงานหยาบจะชนะคนที่ทำงานเนี้ยบ ซึ่งกลับหัวเจตนาทั้งหมด
     ⇒ ทำงานหยาบ = ใช้โกดังไม่เต็มที่ (ความเนี้ยบ 100 ได้เต็ม · 0 เหลือ 30%) */
  const careSpace = sp * (0.3 + (a / 100) * 0.7);
  const score = careSpace + t + l;
  /* 🪤 หารตรงๆ ใช้ไม่ได้ — ช่วงความจุ 110→470 กว้างกว่าช่วงเวลา 14→10 มาก
     ⇒ ใช้แบบผลตอบแทนลดหลั่น ซื้อของเพิ่มช่วยน้อยลงเรื่อยๆ
        ผลพลอยได้คือคนเล่นนานทิ้งห่างคนใหม่ไม่ได้มาก */
  const sec = 18.0 - 10 * (score / (score + 200));
  /* กันเวลาติดลบ/เร็วเกินจริงถ้าวันหลังมีใครปรับตัวเลขจนเพี้ยน */
  return Math.round(Math.max(6, sec) * 1000) / 1000;
}

/** คิวตู้ที่เหลือวันนี้ */
function runsLeft(usedToday) {
  return Math.max(0, FREE_RUNS - (Number(usedToday) || 0));
}

module.exports = {
  DEPOTS, GEAR, EARNED, GEAR_CAP, FIX_PRICE, WEAR_PER_RUN, WEAR_FLOOR,
  FREE_RUNS, TICKET_PRICE,
  depotOf, statsOf, sortTime, runsLeft,
};
