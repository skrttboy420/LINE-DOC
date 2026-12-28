/**
 * 🎨 สีรถ (ภูม 2026-12-28 *"ทำสีรถเลือกเองต่อเลย"*)
 *
 * 🪤 ไม่ทำรูปแยกสีละไฟล์ — 4 ระดับรถ × 8 สี × 2 มุม = 64 รูป
 *    หนักเกินจำเป็น และเพิ่มรถใหม่ทีต้องวาดใหม่ 16 รูป
 *    ⇒ หมุนสีรูปเดิมด้วย CSS (hue-rotate) ลองบนจอแล้วสวยทุกสี
 *
 * สีไม่มีผลต่อความเร็ว — เป็นของอวดล้วน ๆ
 *    ถ้าสีทำให้วิ่งเร็วขึ้น คนจะเลือกสีที่เร็วที่สุดแล้วจบ ไม่ใช่สีที่ชอบ
 */

"use strict";

/**
 * hue  — องศาที่หมุน (0 = สีเดิมของรูป คือแดง-ทอง)
 * need — เงื่อนไขปลดล็อก: null = ซื้อได้เลย · คีย์ป้าย = ต้องได้ป้ายนั้นก่อน
 */
const PAINTS = [
  { key: "red",    name: "แดงเดิม",   hue: 0,   price: 0,   need: null,     swatch: "#c62828" },
  { key: "orange", name: "ส้มสด",     hue: 25,  price: 150, need: null,     swatch: "#e2641a" },
  { key: "yellow", name: "เหลืองมัน", hue: 45,  price: 150, need: null,     swatch: "#d79a13" },
  { key: "green",  name: "เขียวซิ่ง", hue: 100, price: 250, need: null,     swatch: "#2e8b2e" },
  { key: "teal",   name: "เขียวมรกต", hue: 180, price: 250, need: null,     swatch: "#128473" },
  { key: "blue",   name: "น้ำเงิน",   hue: 215, price: 350, need: null,     swatch: "#1f5fc4" },
  /* สองสีท้ายต้องมีป้ายก่อน — ให้มีอะไรให้ไล่ล่าหลังซื้อของครบ */
  { key: "purple", name: "ม่วงเข้ม",  hue: 265, price: 400, need: "sub12",  swatch: "#6a3bbf" },
  { key: "pink",   name: "ชมพูจัด",   hue: 310, price: 400, need: "tier4",  swatch: "#c0309a" },
];

const BY_KEY = new Map(PAINTS.map((p) => [p.key, p]));
const FREE = PAINTS[0].key;

/** องศาที่ใช้หมุนสีรูป — สีที่ไม่รู้จักถือเป็นสีเดิม */
function hueOf(key) {
  const p = BY_KEY.get(String(key || ""));
  return p ? p.hue : 0;
}

/** ชื่อสีไว้โชว์ */
function nameOf(key) {
  const p = BY_KEY.get(String(key || ""));
  return p ? p.name : PAINTS[0].name;
}

/**
 * ชั้นวางสี — สีไหนมีแล้ว ซื้อได้ หรือยังติดเงื่อนไข
 *
 * @param {string}   now     สีที่ใช้อยู่
 * @param {string[]} owned   คีย์สีที่ซื้อแล้ว
 * @param {number}   coins   เหรียญที่มี
 * @param {string[]} badges  คีย์ป้ายที่ได้แล้ว
 */
function shelfOf(now, owned, coins, badges) {
  const have = new Set([FREE, ...(owned || []).map(String)]);
  const got = new Set((badges || []).map(String));
  const money = Number(coins) || 0;
  const cur = String(now || FREE);

  return PAINTS.map((p) => {
    const mine = have.has(p.key);
    const locked = !!p.need && !got.has(p.need);
    const canPay = money >= p.price;
    return {
      key: p.key, name: p.name, swatch: p.swatch, hue: p.hue, price: p.price,
      using: cur === p.key,
      mine,
      /* มีแล้ว = เปลี่ยนได้ฟรี · ยังไม่มี = ต้องมีเงินและไม่ติดล็อก */
      can: mine ? cur !== p.key : (!locked && canPay),
      locked,
      pay: mine ? 0 : p.price,
      why: mine ? (cur === p.key ? "ใช้อยู่" : "")
         : locked ? "ต้องได้ป้าย " + badgeName(p.need) + " ก่อน"
         : canPay ? "" : "เหรียญไม่พอ ขาดอีก " + round2(p.price - money),
    };
  });
}

/** ชื่อป้ายแบบอ่านรู้เรื่อง — อ่านจากทะเบียนป้าย ไม่พิมพ์ซ้ำ */
function badgeName(key) {
  try {
    const b = require("./game-badge").BY_KEY.get(String(key || ""));
    return b ? b.name : String(key || "");
  } catch (e) { return String(key || ""); }
}

/**
 * ตัดสินว่าซื้อ/เปลี่ยนสีได้ไหม
 * @returns {{ok:boolean, pay?:number, buy?:boolean, error?:string}}
 */
function canUse(key, owned, coins, badges) {
  const p = BY_KEY.get(String(key || ""));
  if (!p) return { ok: false, error: "ไม่รู้จักสีนี้" };

  const have = new Set([FREE, ...(owned || []).map(String)]);
  if (have.has(p.key)) return { ok: true, pay: 0, buy: false };

  if (p.need && !new Set((badges || []).map(String)).has(p.need)) {
    return { ok: false, error: "ต้องได้ป้าย " + badgeName(p.need) + " ก่อน" };
  }
  const money = Number(coins) || 0;
  if (money < p.price) {
    return { ok: false, error: "เหรียญไม่พอ ขาดอีก " + round2(p.price - money) };
  }
  return { ok: true, pay: p.price, buy: true };
}

/** แถวหักเหรียญตอนซื้อสี */
function buyRow(login, p, day) {
  return {
    login: String(login || ""), day: String(day || ""),
    kind: "paint", ref: "paint:" + p.key,
    amount: -Math.abs(Number(p.price) || 0),
    detail: { name: p.name },
  };
}

function round2(n) { return Math.round((Number(n) || 0) * 100) / 100; }

module.exports = { PAINTS, BY_KEY, FREE, hueOf, nameOf, shelfOf, canUse, buyRow, badgeName };
