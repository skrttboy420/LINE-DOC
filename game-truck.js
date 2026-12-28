/**
 * 🚚 ตัวคิดค่ารถของอู่ Pacred (ภูม 2026-12-28)
 *
 * ตอบ 3 คำถาม: รถคันนี้แรงเท่าไหร่ · เกาะถนนเท่าไหร่ · วิ่งได้กี่วินาที
 *
 * 🔑 กติกาที่ห้ามเพี้ยน (จากสเปก เกมโกดัง-สเปก.md)
 *    ① อะไหล่ที่ซื้อด้วยเหรียญ เพิ่มแรงม้ารวมได้ไม่เกิน +90
 *       ⇒ คนเล่นนานซื้อครบก็ตัน คนใหม่ไล่ทันได้
 *    ② ของจากความเนี้ยบไม่ติดเพดาน ⇒ คนทำงานเนี้ยบแซงได้เสมอ
 *    ③ ในสูตรเวลาไม่มีตัวแปร "ความเร็วบนถนนจริง" เด็ดขาด
 *       ถ้าคนขับรู้ว่าส่งเร็ว = รถแรงขึ้น เขาจะเหยียบ
 *       นั่นคือเอาความปลอดภัยไปแลกกับของในเกม
 */

"use strict";

/** รถ 4 ระดับ — ราคาเป็นเหรียญ */
const TRUCKS = [
  { tier: 1, name: "กระบะตู้ทึบ มือสอง", price: 0,     hp: 110, grip: 40, art: "tier1" },
  { tier: 2, name: "กระบะตู้ทึบ ซ่อมแล้ว", price: 1200, hp: 150, grip: 48, art: "tier2" },
  { tier: 3, name: "กระบะแต่งซิ่ง",       price: 4000, hp: 210, grip: 58, art: "tier3" },
  { tier: 4, name: "ตัวแรงประจำอู่",      price: 12000, hp: 280, grip: 70, art: "tier4" },
];

/** อะไหล่ซื้อด้วยเหรียญ — ติดเพดาน +90 แรงม้ารวม */
const PARTS = [
  { key: "wheel",   name: "ล้อแม็ก",      price: 300, hp: 0,  grip: 8 },
  { key: "exhaust", name: "ท่อไอเสีย",    price: 450, hp: 15, grip: 0 },
  { key: "bumper",  name: "กันชนหน้า",    price: 250, hp: 0,  grip: 5 },
  { key: "shock",   name: "โช้คอัพ",      price: 600, hp: 10, grip: 6 },
  { key: "paint",   name: "สี / สติกเกอร์", price: 100, hp: 0, grip: 0 },
];

/** ของที่ซื้อด้วยเหรียญไม่ได้ — แลกด้วยความเนี้ยบ ไม่ติดเพดาน */
const EARNED = [
  { key: "turbo",   name: "เทอร์โบ",   hp: 40, how: "แนบรูปปิดงานครบ 7 วันติด" },
  { key: "engine",  name: "เครื่องใหม่", hp: 60, how: "ทั้งสัปดาห์ไม่มียิงผิดเลย" },
  { key: "nitro",   name: "ไนตรัส",    hp: 80, how: "เดือนนี้ไม่มีของตีกลับ" },
  { key: "gearbox", name: "เกียร์ซิ่ง", hp: 0,  how: "ความเนี้ยบ ≥ 95% ติดกัน 14 วัน" },
];

const PART_CAP = 90;        /* เพดานแรงม้าจากของที่ซื้อ */
const REPAIR_PRICE = 200;   /* ซ่อมครั้งละ */
const WEAR_PER_RUN = 2;     /* วิ่ง 1 รอบ สภาพลด 2% */
const WEAR_FLOOR = 70;      /* ต่ำกว่านี้เริ่มเสียแรงม้า */
const FREE_RUNS = 5;        /* วิ่งฟรีวันละ */
const TICKET_PRICE = 50;    /* ตั๋ววิ่งเพิ่ม */

const byKey = (list) => new Map(list.map((x) => [x.key, x]));
const PART_OF = byKey(PARTS);
const EARNED_OF = byKey(EARNED);

function truckOf(tier) {
  const t = Number(tier) || 1;
  return TRUCKS.find((x) => x.tier === t) || TRUCKS[0];
}

/**
 * สรุปค่ารถของผู้เล่นคนหนึ่ง
 *
 * @param {object} p   แถวจาก game_player (truck_tier · condition · accuracy)
 * @param {string[]} items รหัสของที่ใส่อยู่
 */
function statsOf(p, items) {
  const truck = truckOf(p && p.truck_tier);
  const have = Array.isArray(items) ? items : [];

  /* ① ของที่ซื้อ — ติดเพดานรวม */
  let boughtHp = 0, grip = truck.grip;
  for (const k of have) {
    const part = PART_OF.get(k);
    if (!part) continue;
    boughtHp += part.hp;
    grip += part.grip;
  }
  const cappedHp = Math.min(boughtHp, PART_CAP);

  /* ② ของจากความเนี้ยบ — ไม่ติดเพดาน */
  let earnedHp = 0;
  for (const k of have) {
    const e = EARNED_OF.get(k);
    if (e) earnedHp += e.hp;
  }

  /* ③ สภาพรถ — ต่ำกว่า 70% เริ่มเสียแรงม้าตามส่วน
     🪤 ค่าว่าง/อ่านไม่ออก = ถือว่าเต็ม 100 ไม่ใช่ 0
        (Number(null) ได้ 0 ซึ่งทำให้รถคนที่ฐานยังไม่มีค่าทรุดสุดทันที) */
  const raw = p ? p.condition : undefined;
  const parsed = raw === null || raw === undefined || raw === "" ? 100 : Number(raw);
  const cond = Number.isFinite(parsed) ? Math.max(0, Math.min(100, parsed)) : 100;
  const totalHp = truck.hp + cappedHp + earnedHp;
  const realHp = cond >= WEAR_FLOOR ? totalHp : Math.round(totalHp * (cond / 100));

  return {
    truck,
    hp: totalHp,
    hpReal: realHp,
    /** แรงม้าที่หายไปเพราะรถทรุด — ไว้บอกบนจอว่าควรซ่อมได้แล้ว */
    hpLost: totalHp - realHp,
    grip: Math.min(100, grip),
    condition: cond,
    /** ซื้อของเพิ่มแรงม้าได้อีกเท่าไหร่ก่อนตันเพดาน */
    capLeft: Math.max(0, PART_CAP - boughtHp),
    capped: boughtHp > PART_CAP,
    needRepair: cond < WEAR_FLOOR,
  };
}

/**
 * คิดเวลาวิ่งทางตรง (วินาที)
 *
 * 🔴 ตัวแปรมีแต่ความเนี้ยบ ไม่มีความเร็วบนถนนจริง — ตั้งใจแบบนั้น
 *
 * @param {object} st     ผลของ statsOf
 * @param {number} acc    ความเนี้ยบเมื่อวาน 0-100
 * @param {number} timing จังหวะเกียร์ที่คนเล่นกด 0-10
 * @param {number} luck   ดวง 0-5 (ส่งมาเองได้ เพื่อให้เทสคุมผลได้)
 */
function runTime(st, acc, timing, luck) {
  const hp = Number(st && st.hpReal) || 0;
  /* 🪤 ยังไม่มีข้อมูลความเนี้ยบ (คนใหม่) = ถือว่าเต็ม ไม่ใช่ศูนย์
     ไม่งั้นวันแรกจะวิ่งได้แย่ที่สุดทั้งที่ยังไม่เคยทำอะไรผิด */
  const raw = acc === null || acc === undefined || acc === "" ? 100 : Number(acc);
  const a = Number.isFinite(raw) ? Math.max(0, Math.min(100, raw)) : 100;
  const t = Math.max(0, Math.min(10, Number(timing) || 0));
  const l = Math.max(0, Math.min(5, luck === undefined ? Math.random() * 5 : Number(luck) || 0));

  /* 🔑 ความเนี้ยบเป็น "ตัวคูณแรงม้า" ไม่ใช่คะแนนบวก
     ร่างแรกบวก acc × 0.15 ⇒ วัดจริงแล้วแรงม้าต่าง 60 ความเนี้ยบต่างแค่ 6.75
     คนรถแรงที่ปิดงานไม่ครบจึงชนะคนที่ทำงานเนี้ยบ ซึ่งกลับหัวเจตนาของเกมทั้งหมด
     ⇒ ทำงานหยาบ = ขับไม่เต็มที่ (ความเนี้ยบ 100 ได้เต็ม · 0 เหลือ 30%)
        แบบนี้ "ยิ่งซื้อของแพง ยิ่งเสียเยอะถ้าทำงานหยาบ" ซึ่งตรงกับที่อยากได้ */
  const careHp = hp * (0.3 + (a / 100) * 0.7);
  const score = careHp + t + l;
  /* 🪤 สูตรหารตรงๆ ของร่างแรก (18 − คะแนน/28) ใช้ไม่ได้จริง
     รถแต่งเต็มคิดได้ 0.4 วินาที เพราะแรงม้าช่วง 110→470 กว้างกว่าช่วงเวลา 14→10 มาก
     ⇒ ใช้แบบผลตอบแทนลดหลั่นแทน ซื้อของเพิ่มช่วยน้อยลงเรื่อยๆ
        ได้ผลพลอยได้คือคนรวยทิ้งห่างคนใหม่ไม่ได้มาก */
  const sec = 18.0 - 10 * (score / (score + 200));
  /* กันเวลาติดลบ/เร็วเกินจริงถ้าวันหลังมีใครปรับตัวเลขจนเพี้ยน */
  return Math.round(Math.max(6, sec) * 1000) / 1000;
}

/** รอบวิ่งที่เหลือวันนี้ */
function runsLeft(usedToday) {
  return Math.max(0, FREE_RUNS - (Number(usedToday) || 0));
}

module.exports = {
  TRUCKS, PARTS, EARNED, PART_CAP, REPAIR_PRICE, WEAR_PER_RUN, WEAR_FLOOR,
  FREE_RUNS, TICKET_PRICE,
  truckOf, statsOf, runTime, runsLeft,
};
