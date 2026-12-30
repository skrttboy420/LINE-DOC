/**
 * 🔧 ร้านของอู่รถ — ซื้ออุปกรณ์ · เปลี่ยนรถ · ซ่อม (ภูม 2026-12-28)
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

const { DEPOTS, GEAR, EARNED, FIX_PRICE, TICKET_PRICE, depotOf } = require("./game-depot");

const GEAR_OF = new Map(GEAR.map((p) => [p.key, p]));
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
function canBuyGear(key, coins, have) {
  const k = String(key || "").trim();
  const gear = GEAR_OF.get(k);
  if (!gear) return { error: "ไม่มีของชิ้นนี้ในร้าน" };
  if (EARNED_KEYS.has(k)) return { error: "ของชิ้นนี้ซื้อด้วยเหรียญไม่ได้ ต้องทำงานให้เนี้ยบ" };
  if ((Array.isArray(have) ? have : []).includes(k)) return { error: "มีของชิ้นนี้อยู่แล้ว" };
  if ((Number(coins) || 0) < gear.price) {
    return { error: `เหรียญไม่พอ ต้องมี ${gear.price} มีอยู่ ${Math.floor(Number(coins) || 0)}` };
  }
  return { ok: true, gear };
}

/** ตรวจก่อนเปลี่ยนโกดัง */
function canBuyDepot(tier, coins, nowTier) {
  const t = Number(tier);
  const depot = DEPOTS.find((x) => x.tier === t);
  if (!depot) return { error: "ไม่มีโกดังแบบนี้" };
  if (t === Number(nowTier)) return { error: "ใช้โกดังนี้อยู่แล้ว" };
  /* 🪤 รถที่ถูกกว่าหรือฟรี = เคยซื้อแล้ว สลับกลับได้ไม่ต้องจ่ายซ้ำ
     (ไม่งั้นคนที่อัปรถแล้วอยากกลับไปใช้คันเดิมต้องจ่ายใหม่ ซึ่งไม่สมเหตุผล) */
  if (t < Number(nowTier) || depot.price === 0) return { ok: true, depot, pay: 0 };
  if ((Number(coins) || 0) < depot.price) {
    return { error: `เหรียญไม่พอ ต้องมี ${depot.price} มีอยู่ ${Math.floor(Number(coins) || 0)}` };
  }
  return { ok: true, depot, pay: depot.price };
}

/** ตรวจก่อนซ่อม */
function canRepair(coins, condition) {
  const c = Number(condition);
  if (Number.isFinite(c) && c >= 100) return { error: "รถสภาพเต็มอยู่แล้ว" };
  if ((Number(coins) || 0) < FIX_PRICE) {
    return { error: `เหรียญไม่พอ ซ่อมครั้งละ ${FIX_PRICE} มีอยู่ ${Math.floor(Number(coins) || 0)}` };
  }
  return { ok: true, pay: FIX_PRICE };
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

function buyGearRow(login, gear) {
  return spendRow(login, "buy", "gear:" + gear.key, gear.price, "ซื้อ" + gear.name);
}

function buyDepotRow(login, depot) {
  return spendRow(login, "buy", "depot:" + depot.tier, depot.price, "ซื้อ" + depot.name);
}

function repairRow(login, at) {
  const t = at === undefined ? Date.now() : Number(at);
  return spendRow(login, "repair", "repair:" + t, FIX_PRICE, "ซ่อมโกดัง");
}

function ticketRow(login, at) {
  const t = at === undefined ? Date.now() : Number(at);
  return spendRow(login, "ticket", "ticket:" + t, TICKET_PRICE, "ซื้อตั๋ววิ่งเพิ่ม 1 รอบ");
}

/** รายการของในร้าน พร้อมสถานะว่าซื้อได้ไหม — ไว้วาดหน้าจอ */
function shelfOf(coins, have, nowTier) {
  const own = new Set(Array.isArray(have) ? have : []);
  return {
    depots: DEPOTS.map((t) => {
      const c = canBuyDepot(t.tier, coins, nowTier);
      return {
        tier: t.tier, name: t.name, price: t.price, space: t.space, speed: t.speed, art: t.art,
        using: Number(nowTier) === t.tier,
        can: !!c.ok,
        pay: c.ok ? c.pay : t.price,
        why: c.error || "",
      };
    }),
    gear: GEAR.map((p) => {
      const c = canBuyGear(p.key, coins, have);
      return {
        key: p.key, name: p.name, price: p.price, space: p.space, speed: p.speed,
        own: own.has(p.key), can: !!c.ok, why: c.error || "",
      };
    }),
    earned: EARNED.map((e) => ({
      key: e.key, name: e.name, space: e.space, how: e.how, own: own.has(e.key),
    })),
  };
}

module.exports = {
  canBuyGear, canBuyDepot, canRepair, shelfOf,
  buyGearRow, buyDepotRow, repairRow, ticketRow, spendRow, today,
};
