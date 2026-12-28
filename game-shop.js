/**
 * 🔧 ร้านของอู่รถ — ซื้ออะไหล่ · เปลี่ยนรถ · ซ่อม (ภูม 2026-12-28)
 *
 * ⛔ นี่คือส่วนที่แตะ "เงิน" ของเกม พลาดแล้วพนักงานเถียงกันทันที
 *    กติกาที่ห้ามรั่วเด็ดขาด
 *    ① เหรียญไม่พอ = ซื้อไม่ได้ · เหรียญห้ามติดลบไม่ว่ากรณีไหน
 *    ② กดรัวๆ ต้องได้ของชิ้นเดียว หักเหรียญครั้งเดียว
 *    ③ ของที่มีแล้วซื้อซ้ำไม่ได้
 *
 * 🔑 ลำดับการเขียนสำคัญมาก — **ลงของก่อน แล้วค่อยหักเหรียญ**
 *    ตาราง game_item มีคีย์ไม่ซ้ำ (login + item_key) ⇒ กดรัวๆ ครั้งที่สองล้มเอง
 *    ถ้าหักเหรียญก่อน แล้วลงของล้ม = เหรียญหายฟรี
 *    (ตรงข้ามกันคือได้ของฟรี ซึ่งแย่กว่าเพราะคนจะรู้แล้วทำซ้ำ)
 *
 * 🪤 เหรียญคงเหลือคิดจากผลรวม game_earn เสมอ ไม่เคยเขียนทับตรงๆ
 *    การซื้อจึงลงเป็นบรรทัดติดลบ ⇒ หน้างานของฉันเห็นว่าเงินหายไปไหน
 */

"use strict";

const { TRUCKS, PARTS, EARNED, REPAIR_PRICE, TICKET_PRICE, truckOf } = require("./game-truck");

const PART_OF = new Map(PARTS.map((p) => [p.key, p]));
const EARNED_KEYS = new Set(EARNED.map((e) => e.key));

/** วันไทยวันนี้ */
function today() {
  return new Date(Date.now() + 7 * 3600000).toISOString().slice(0, 10);
}

/**
 * ตรวจก่อนซื้อ — คืน { ok } หรือ { error } พร้อมเหตุผลที่คนอ่านรู้เรื่อง
 *
 * @param {string} key   รหัสของ
 * @param {number} coins เหรียญที่มี
 * @param {string[]} have ของที่มีแล้ว
 */
function canBuyPart(key, coins, have) {
  const k = String(key || "").trim();
  const part = PART_OF.get(k);
  if (!part) return { error: "ไม่มีของชิ้นนี้ในร้าน" };
  if (EARNED_KEYS.has(k)) return { error: "ของชิ้นนี้ซื้อด้วยเหรียญไม่ได้ ต้องทำงานให้เนี้ยบ" };
  if ((Array.isArray(have) ? have : []).includes(k)) return { error: "มีของชิ้นนี้อยู่แล้ว" };
  if ((Number(coins) || 0) < part.price) {
    return { error: `เหรียญไม่พอ ต้องมี ${part.price} มีอยู่ ${Math.floor(Number(coins) || 0)}` };
  }
  return { ok: true, part };
}

/** ตรวจก่อนเปลี่ยนรถ */
function canBuyTruck(tier, coins, nowTier) {
  const t = Number(tier);
  const truck = TRUCKS.find((x) => x.tier === t);
  if (!truck) return { error: "ไม่มีรถคันนี้" };
  if (t === Number(nowTier)) return { error: "ใช้รถคันนี้อยู่แล้ว" };
  /* 🪤 รถที่ถูกกว่าหรือฟรี = เคยซื้อแล้ว สลับกลับได้ไม่ต้องจ่ายซ้ำ
     (ไม่งั้นคนที่อัปรถแล้วอยากกลับไปใช้คันเดิมต้องจ่ายใหม่ ซึ่งไม่สมเหตุผล) */
  if (t < Number(nowTier) || truck.price === 0) return { ok: true, truck, pay: 0 };
  if ((Number(coins) || 0) < truck.price) {
    return { error: `เหรียญไม่พอ ต้องมี ${truck.price} มีอยู่ ${Math.floor(Number(coins) || 0)}` };
  }
  return { ok: true, truck, pay: truck.price };
}

/** ตรวจก่อนซ่อม */
function canRepair(coins, condition) {
  const c = Number(condition);
  if (Number.isFinite(c) && c >= 100) return { error: "รถสภาพเต็มอยู่แล้ว" };
  if ((Number(coins) || 0) < REPAIR_PRICE) {
    return { error: `เหรียญไม่พอ ซ่อมครั้งละ ${REPAIR_PRICE} มีอยู่ ${Math.floor(Number(coins) || 0)}` };
  }
  return { ok: true, pay: REPAIR_PRICE };
}

/**
 * บรรทัดเหรียญของการซื้อ — ลง game_earn เป็นค่าติดลบ
 *
 * 🪤 ref ต้องไม่ซ้ำกับครั้งก่อน ไม่งั้น upsert จะทับแถวเดิมแทนที่จะเพิ่มแถวใหม่
 *    · ซื้อของ/รถ: ซื้อได้ครั้งเดียวอยู่แล้ว ⇒ ใช้รหัสของเป็น ref
 *    · ซ่อม: ซ่อมได้หลายครั้ง ⇒ ต้องมีเวลาใน ref
 */
function spendRow(login, kind, ref, amount, detail) {
  return {
    login: String(login),
    day: today(),
    kind,
    ref: String(ref),
    amount: -Math.abs(Number(amount) || 0),
    detail: String(detail || ""),
  };
}

function buyPartRow(login, part) {
  return spendRow(login, "buy", "part:" + part.key, part.price, "ซื้อ" + part.name);
}

function buyTruckRow(login, truck) {
  return spendRow(login, "buy", "truck:" + truck.tier, truck.price, "ซื้อ" + truck.name);
}

function repairRow(login, at) {
  const t = at === undefined ? Date.now() : Number(at);
  return spendRow(login, "repair", "repair:" + t, REPAIR_PRICE, "ซ่อมรถ");
}

function ticketRow(login, at) {
  const t = at === undefined ? Date.now() : Number(at);
  return spendRow(login, "ticket", "ticket:" + t, TICKET_PRICE, "ซื้อตั๋ววิ่งเพิ่ม 1 รอบ");
}

/** รายการของในร้าน พร้อมสถานะว่าซื้อได้ไหม — ไว้วาดหน้าจอ */
function shelfOf(coins, have, nowTier) {
  const own = new Set(Array.isArray(have) ? have : []);
  return {
    trucks: TRUCKS.map((t) => {
      const c = canBuyTruck(t.tier, coins, nowTier);
      return {
        tier: t.tier, name: t.name, price: t.price, hp: t.hp, art: t.art,
        using: Number(nowTier) === t.tier,
        can: !!c.ok,
        pay: c.ok ? c.pay : t.price,
        why: c.error || "",
      };
    }),
    parts: PARTS.map((p) => {
      const c = canBuyPart(p.key, coins, have);
      return {
        key: p.key, name: p.name, price: p.price, hp: p.hp, grip: p.grip,
        own: own.has(p.key), can: !!c.ok, why: c.error || "",
      };
    }),
    earned: EARNED.map((e) => ({
      key: e.key, name: e.name, hp: e.hp, how: e.how, own: own.has(e.key),
    })),
  };
}

module.exports = {
  canBuyPart, canBuyTruck, canRepair, shelfOf,
  buyPartRow, buyTruckRow, repairRow, ticketRow, spendRow, today,
};
