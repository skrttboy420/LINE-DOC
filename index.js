// ============================================================
// LINE BOT — HS CODE ASSISTANT
// ============================================================
require("dotenv").config();
const express     = require("express");
const { Client, middleware } = require("@line/bot-sdk");
const axios       = require("axios");
const { createClient } = require("@supabase/supabase-js");

// ============================================================
// INIT
// ============================================================
const supabase = createClient(
  process.env.SUPABASE_URL,
  process.env.SUPABASE_KEY
);

const lineConfig = {
  channelAccessToken: process.env.CHANNEL_ACCESS_TOKEN,
  channelSecret:      process.env.CHANNEL_SECRET,
};

const lineClient = new Client(lineConfig);
const app        = express();

// ============================================================
// CONFIG
// ============================================================
const STAFF_LINE_ID = "0921313786"; // LINE ID ของเจ้าหน้าที่

// ============================================================
// 🤖 ผู้ช่วยงาน Pacred (ภูม 2026-08-27) — ถามสถานะการอัพข้อมูลในระบบ Pacred ผ่าน API ลับ
//    ตั้ง env เพิ่ม 2 ตัว:
//      PACRED_API_URL    = https://pacred.co.th   (โดเมนเว็บ Pacred · ไม่ต้องมี / ท้าย)
//      MAPBOX_TOKEN      = pk.xxx  (ไม่ใส่ก็ได้ — เส้นทางใช้ OSRM ฟรีเป็นหลักอยู่แล้ว
//                           ใส่แล้วได้: ตัวสำรองตอน OSRM ล่ม + เวลาที่รวมรถติดจริง)
//      PACRED_API_SECRET = <secret ตัวเดียวกับที่ตั้งใน Vercel ของ Pacred>
// ============================================================
const PACRED_API_URL    = (process.env.PACRED_API_URL || "").replace(/\/+$/, "");
const PACRED_API_SECRET = process.env.PACRED_API_SECRET || "";
const PR_RED = "#B30000"; // แดงแบรนด์ Pacred

// extra = พารามิเตอร์เพิ่ม เช่น { all: 1 } สำหรับ ?q=staff&all=1 (ภูม 2026-10-20)
async function pacredGet(q, extra) {
  if (!PACRED_API_URL || !PACRED_API_SECRET) throw new Error("ยังไม่ได้ตั้ง PACRED_API_URL / PACRED_API_SECRET");
  const res = await axios.get(`${PACRED_API_URL}/api/bot`, {
    params: { q, ...(extra || {}) }, headers: { Authorization: `Bearer ${PACRED_API_SECRET}` }, timeout: 12000,
  });
  return res.data;
}

/**
 * ✍️ ท่อ **เขียน** กลับเว็บ Pacred — ตอนนี้มีทางเดียวคือ q=pin
 * (คนขับปักหมุดหน้าบ้านลูกค้า · ภูม 2026-11-25)
 *
 * เว็บ Pacred ตีกลับเป็น 400 + {error:"..."} ที่เขียนไว้ให้คนขับอ่านรู้เรื่อง
 * ⇒ ต้องส่งข้อความนั้นต่อขึ้นจอ ไม่ใช่กลืนแล้วบอกแค่ว่า "ผิดพลาด"
 */
async function pacredPost(q, body) {
  if (!PACRED_API_URL || !PACRED_API_SECRET) throw new Error("ยังไม่ได้ตั้ง PACRED_API_URL / PACRED_API_SECRET");
  try {
    const res = await axios.post(`${PACRED_API_URL}/api/bot`, body || {}, {
      params: { q }, headers: { Authorization: `Bearer ${PACRED_API_SECRET}` }, timeout: 15000,
    });
    return res.data;
  } catch (e) {
    const msg = e && e.response && e.response.data && e.response.data.error;
    throw new Error(msg || (e && e.message) || "ติดต่อระบบ Pacred ไม่ได้");
  }
}

// ============================================================
// 👥 ทะเบียนพนักงาน + ด่านสิทธิ์ (ภูม 2026-10-20) — ดู staff.js
// ============================================================
const { createStaffRegistry } = require("./staff");
const { planNotifications, summarizeBacklog } = require("./notify-feed");
const axisWatch = require("./axis-watch");
/* 💰 โควตาข้อความ push ของ LINE — กันยิงรัวตอนโควตาหมด (ภูม 2026-11-13) */
const { createLineBudget } = require("./line-budget");
const lineBudget = createLineBudget();

/* 🪫 โหมดประหยัดโควตา — กองแจ้งเตือนไว้ แล้วส่งรวมเป็นรอบ (ภูม 2026-11-13 สั่งเปิด)
   ตั้งรอบเองได้: NOTIFY_HOURS=9,13,17 · ปิดโหมดนี้: NOTIFY_MODE=live
   🔑 ตั้งต้นเป็นโหมดประหยัด เพราะแพลนฟรีให้ push แค่ 300 ข้อความ/เดือน
      โหมดเดิม (ทุก 5 นาที) หมดโควตาภายในไม่กี่ชั่วโมงแล้วเงียบทั้งเดือน */
const { createNotifySaver } = require("./notify-saver");
const SAVER_ON = String(process.env.NOTIFY_MODE || "saver").toLowerCase() !== "live";
const notifySaver = createNotifySaver({
  hours: String(process.env.NOTIFY_HOURS || "9,13,17").split(",").map((x) => Number(x.trim())),
});
const { renderNotification } = require("./notify-template");
const { createTemplateStore } = require("./notify-template-store");
const { mountStaffAdmin } = require("./staff-admin");
/* 🏭 โกดัง 3D (Digital Twin · ภูม 2026-11-12) — ตำแหน่งของเก็บในฐานของบอท
      สถานะงานอ่านสดจากเว็บผ่าน /api/bot?q=warehouse · ไม่แตะระบบ Pacred */
const { createWarehouse } = require("./warehouse");
const { mountWarehouse, warehouseLink } = require("./warehouse-page");
const { createCount } = require("./warehouse-count");
/* 🧑‍💼 ศูนย์จัดการโกดัง (ภูม 2026-11-20) — แอปแยกของหัวหน้า เก็บในฐานของบอท (mgr_*) ไม่แตะ Pacred */
const { createManager } = require("./manager");
const { mountManager, managerLink } = require("./manager-page");
/* 🪐 ผู้ช่วยพูดถามได้ (ภูม 2026-12-15) — สมองแยกไฟล์ · หน้าเว็บแยกไฟล์ */
const { createJarvis } = require("./jarvis-brain");
const { createUnknown } = require("./axis-unknown");
const { createTeach } = require("./axis-teach");
const { createFiles } = require("./axis-file");
const { createChats } = require("./axis-chat");
const { createReminders } = require("./axis-remind");
const { createPicks } = require("./axis-pick");
const { createGameSync } = require("./game-sync");
const { mountGarage } = require("./garage-page");
const { createCabChecks } = require("./axis-cabinet");
const remindWatch = require("./remind-watch");
const { createBrain } = require("./axis-brain");
const { createMemory } = require("./axis-memory");
const { withCache } = require("./pacred-cache");
const { createPlans } = require("./plan-calendar");
const planWatch = require("./plan-watch");
const { mountPlan } = require("./plan-page");
const { mountJarvis } = require("./jarvis-page");
const staffRegistry = createStaffRegistry(supabase, pacredGet);
const warehouse = createWarehouse(supabase, pacredGet, pacredPost);

/* 🎫 ใครเปิดหน้าไหนได้ (ภูม 2026-12-14) — ลิงก์ส่วนตัวของพนักงาน หรือ กุญแจเดิมของภูม
   🔑 ต่อให้ทุกหน้าใช้ตัวเดียวกัน ⇒ ติ๊กสิทธิ์ที่เดียว มีผลทุกหน้าพร้อมกัน */
const appSession = require("./app-session").createAppSession(
  staffRegistry,
  require("./manager-auth"),
);
const manager = createManager(supabase);
/* 🚚 Delivery Planner (ภูม 2026-11-22) — วางแผนจัดส่ง · ดึงงานพร้อมส่งผ่านท่อโกดังเดิม · ไม่แตะ Pacred */
const { createDelivery } = require("./delivery");
const { mountDelivery, deliveryLink } = require("./delivery-page");
/* 🚚 แอปคนขับ — งานของตัวเองวันนี้ · เปิดด้วยลิงก์ส่วนตัว (ภูม 2026-12-14) */
const { mountDriverApp } = require("./driver-app");
const delivery = createDelivery(supabase, warehouse, staffRegistry);
/* 📋 ตรวจนับสต็อก (ภูม 2026-11-27) — เดินยิงรัวทุกกล่อง แล้วระบบเทียบกับที่ควรมี
   🔒 ไม่แก้อะไรในระบบ Pacred — บันทึกว่าเห็นอะไรจริง แล้วให้คนตัดสินต่อ */
const warehouseCount = createCount(supabase, warehouse);
/** ✏️ ข้อความแจ้งเตือนที่ภูมแก้เอง — อ่านไม่ได้ = ใช้ตัวสำรองในโค้ด (ไม่เคยทำให้แจ้งเตือนเงียบ) */
const templateStore = createTemplateStore(supabase);

/**
 * เจ้าของบอท — ผ่านด่านสิทธิ์เสมอ (กันล็อกตัวเองออก)
 * ตั้ง `OWNER_LINE_ID` ที่ Render · ไม่ตั้ง = ใช้ NOTIFY_TO ถ้าเป็นไลน์ส่วนตัว (ขึ้นต้น U)
 */
const OWNER_LINE_ID = (process.env.OWNER_LINE_ID || "").trim();
function isBotOwner(userId) {
  if (!userId) return false;
  if (OWNER_LINE_ID) return userId === OWNER_LINE_ID;
  const n = (process.env.NOTIFY_TO || "").trim();
  return n.startsWith("U") && userId === n;
}

/**
 * 🪪 "คนที่พิมพ์มาคือใคร" — ใช้ร่วมกันทั้งปุ่มสรุปงานและการ์ดเมนู
 * @returns {Promise<{userId: string, isOwner: boolean, me: object|null}>}
 *   `me` = แถวทะเบียนที่ผูกไลน์ไว้ (null = ยังไม่ผูก · เช่น เจ้าของบอทที่ข้ามด่าน)
 */
async function botCallerContext(userId) {
  let me = null;
  try { me = await staffRegistry.whoIs(userId); } catch (_) { /* ถามไม่ได้ = ถือว่ายังไม่ผูก */ }
  return { userId, isOwner: isBotOwner(userId), me };
}

// พิมพ์อะไรถึงเรียกผู้ช่วย (เมนู / อัพล่าสุด / แทรคค้าง / สรุปงานวันนี้)
function isWorkCommand(text) {
  const t = (text || "").toLowerCase();
  return /^เมนู|ผู้ช่วย|^ช่วย|อัพล่าสุด|อัปเดตล่าสุด|อัพเดทล่าสุด|^ล่าสุด|แทรคค้าง|^ค้าง|ยังไม่เข้า|งานค้าง|สรุปงาน|สถานะงาน|รอตอบพิกัด|รอพิกัด|ตอบพิกัด|งานพิกัด|^ค้นพิกัด|^หาพิกัด|^พิกัด|^แจ้งเตือน|^งานที่ต้องทำ|^คิวงาน|^งานค้าง|^เช็คงาน|ของขาด|ล็อตขาด|ของหาย|ล็อตหาย|ชีต ?pw|ชีท ?pw|เข้าชีต|เข้าชีท/.test(t);
}

// 🕒 เวลาไทย (Asia/Bangkok) — Render รันบน UTC · d.getHours() = UTC ไม่ใช่เวลาไทย
// (ภูม 2026-09-01: อัพจริง 16:14 แต่บอทโชว์ 09:14 = เพี้ยน 7 ชม. · ทำ KPI เพี้ยน).
// แปลง tz ด้วย Intl → วัน/เดือน/ชม./นาที ตามเวลาในไทยจริง ไม่ว่าเซิร์ฟเวอร์อยู่โซนไหน.
function bkkParts(iso) {
  const d = new Date(iso);
  if (isNaN(d.getTime())) return null;
  const f = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Asia/Bangkok", year: "numeric", month: "2-digit", day: "2-digit",
    hour: "2-digit", minute: "2-digit", hour12: false,
  }).formatToParts(d);
  const g = (t) => (f.find((p) => p.type === t) || {}).value || "";
  let hour = g("hour"); if (hour === "24") hour = "00";
  return { year: Number(g("year")), month: g("month"), day: g("day"), hour, minute: g("minute") };
}

// dd/mm/yy hh:mm (พ.ศ.) — เวลาไทย
function fmtWhen(iso) {
  if (!iso) return "-";
  const b = bkkParts(iso);
  if (!b) return String(iso);
  return `${b.day}/${b.month}/${String(b.year + 543).slice(2)} ${b.hour}:${b.minute}`;
}

/* ══ 🧭 เมนูทั้งหมดอยู่ในรายการเดียว (ภูม 2026-10-21) ══════════════════════════
 *
 * ภูม: *"ตอนนี้มันแสดงแค่อัพเดตล่าสุด กับ แทรคค้าง จะลบไปเลยมั้ยหรือว่าจะเพิ่มปุ่มให้ครบ"*
 *      → *"โอเค เติมให้ครบเลย"*
 *
 * 🔑 เดิมปุ่มลัด (แถวล่าง) กับการ์ดเมนูเขียนแยกกัน ⇒ ปุ่มลัดมี 5 · การ์ดมี 2
 *    = กดเมนูแล้วได้ของ **น้อยลง** · เพิ่มปุ่มที่หนึ่งแล้วลืมอีกที่
 *    ⇒ ตอนนี้ทั้ง 2 ที่สร้างจาก MENU_ITEMS ตัวเดียว — เพิ่มที่นี่ที่เดียว ขึ้นครบทั้งคู่
 *
 * label = บนปุ่มลัด (ไลน์จำกัด 20 ตัวอักษร) · menuLabel = บนการ์ด (ยาวได้)
 */
/* 🏢 เมนูหลัก — **ทุกแผนกเห็นเท่ากัน 2 ปุ่ม** (ภูม 2026-10-22)
 *   ภูม: *"ตอนนี้ให้ทุกแผนกมีแค่ แจ้งเตือน กับ สรุปงานวันนี้ไปก่อน ยังไม่ต้องเพิ่มฟังชั่น
 *         อะไรให้ เดี๋ยวจะยิ่งวุ่นวายเอา"*
 *   🔴 เดิมทุกคนได้ 6 ปุ่มเท่ากันหมด ⇒ ออม (บัญชี) เปิดมาเจอ "แทรคค้าง · อัพเดตล่าสุด"
 *      ซึ่งเป็นงานคลังล้วน = เมนูไม่ใช่ของเขา
 *   🔑 **ตัดแค่ "ปุ่ม" ไม่ได้ตัด "ความสามารถ"** — ใครพิมพ์ "แทรคค้าง" เองยังใช้ได้ทุกคน
 *      (ตัดฟังก์ชันทิ้ง = คนที่เคยใช้อยู่ทำงานไม่ได้ · ภูมสั่งแค่ "ยังไม่ต้องเพิ่ม") */
const CORE_MENU = [
  { label: "🔔 งานค้างของฉัน", menuLabel: "🔔 เช็คงานที่ค้าง",      text: "งานค้าง",       color: "#e53935" },
  { label: "📊 งานวันนี้",   menuLabel: "📊 สรุปงานวันนี้ของฉัน",  text: "สรุปงานวันนี้",  color: "#2e7d32" },
];

/* 🧰 เครื่องมือเฉพาะทาง — คนทำงานพิกัด/ระบบ (ภูมต้องใช้ตอบพิกัด + เทสระบบ)
 *   คนอื่นพิมพ์คำสั่งเองได้เหมือนเดิม แค่ไม่มีปุ่มมาให้รก */
const TOOL_MENU = [
  { label: "📦 อัพล่าสุด",   menuLabel: "📦 อัพเดตล่าสุด",        text: "อัพล่าสุด",      color: PR_RED },
  { label: "🔴 แทรคค้าง",    menuLabel: "🔴 แทรคค้าง",            text: "แทรคค้าง",      color: "#e53935" },
  { label: "🧾 รอตอบพิกัด",  menuLabel: "🧾 งานรอตอบพิกัด",       text: "รอตอบพิกัด",    color: "#f57c00" },
  { label: "🔍 ค้นพิกัด",    menuLabel: "🔍 ค้นพิกัดในคลัง",       text: "ค้นพิกัด",      color: "#00897b" },
  { label: "✨ Gemini",      menuLabel: "✨ ให้ Gemini เดาพิกัด",  text: "Gemini",       color: "#5e35b1" },
  /* 🔴⚠️ 2 ปุ่มรีเช็คของหาย (ภูม 2026-10-28)
   *    *"ส่วนของเราถ้าเจอเคสแบบนี้อีกต้องแจ้งเตือนภูมิมาเลยนะ แล้วทำปุ่ม
   *      🔴 ของขาดจากที่ MOMO แจ้ง / ⚠️ แทรคเข้าชีต PW ไม่ได้ 2 ตัวนี้มาด้วยสิ จะได้กดรีเช็คได้ด้วยอะ"*
   *    ⚠️ ป้ายปุ่มของไลน์ยาวได้ **20 ตัวอักษร** ⇒ ชื่อเต็มที่ภูมเขียนมา (24–25 ตัว) ใส่ไม่ได้
   *       ⇒ ย่อป้าย แต่คำในหัวข้อความที่ตอบกลับใช้ชื่อเต็มตามที่ภูมเรียก */
  { label: "🔴 ของขาด MOMO", menuLabel: "🔴 ของขาดจาก MOMO",     text: "ของขาด",        color: "#c62828" },
  { label: "⚠️ ชีต PW",      menuLabel: "⚠️ ไม่เข้าชีต PW",       text: "ชีต PW",        color: "#ef6c00" },
];

/* 🔑 "ปุ่มเมนูทั้งหมด" = หลัก + เครื่องมือ — ใช้ตัดสินว่าข้อความที่พิมพ์มาเป็น "ปุ่ม" หรือ "ชื่อสินค้า"
      🔴 ถ้าเทียบแค่ CORE_MENU: กด 🔍 ค้นพิกัด แล้วเปลี่ยนใจกด ✨ Gemini จะถูกอ่านเป็น
         ชื่อสินค้า "Gemini" (ทางตันเดิมที่ยามข้อ "กดปุ่มเมนูอื่นระหว่างรอพิมพ์" กันไว้) */
const ALL_MENU = CORE_MENU.concat(TOOL_MENU);

// ปุ่มลัดใต้ข้อความ (Quick Reply) — กดถามซ้ำได้เร็ว · ไลน์รับได้สูงสุด 13 ปุ่ม
const quickOf = (items) => ({ items: items.map((m) => ({
  type: "action", action: { type: "message", label: m.label, text: m.text },
})) });
/** ปุ่มลัดของทุกแผนก (2 ปุ่ม) — ตัวตั้งต้นที่ข้อความทั่วไปใช้ */
const QUICK = quickOf(CORE_MENU);
/** ปุ่มลัดของทีมระบบ — เครื่องมือครบ (ภูมต้องกดต่อเนื่องตอนตอบพิกัด) */
const QUICK_TOOLS = quickOf(CORE_MENU.concat(TOOL_MENU));

function headerBox(title, color) {
  return { type: "box", layout: "vertical", backgroundColor: color || PR_RED, paddingAll: "14px",
    contents: [{ type: "text", text: title, color: "#ffffff", weight: "bold", size: "lg", wrap: true }] };
}

/**
 * ลิงก์หน้าจัดการสิทธิ์พนักงาน (มีคีย์ติดไปด้วย) — "" = เปิดไม่ได้
 * 🔒 ส่งให้ "เจ้าของบอท" เท่านั้น — ใครถือลิงก์นี้ออกรหัสเชิญ/ตัดสิทธิ์คนอื่นได้
 * 🔑 ไม่ต้องตั้ง env ใหม่: Render ใส่ RENDER_EXTERNAL_URL ให้เองอยู่แล้ว
 */
function staffAdminLink() {
  const base = String(process.env.RENDER_EXTERNAL_URL || process.env.SELF_URL || "").replace(/[/]+$/, "");
  const key = String(process.env.ADMIN_KEY || "").trim();
  if (!base || !key) return "";
  return base + "/admin?key=" + encodeURIComponent(key);
}

/**
 * 🔗 ลิงก์ส่วนตัวของแอปหนึ่งตัว (ภูม 2026-12-14)
 *
 * ภูม: *"พอเข้าจากบอทจะได้เอาลิงค์มาเปิดใน google chome แล้วกดติดตั้งลงในเครื่องไปเลย"*
 * 🔒 ลิงก์นี้ = กุญแจของคนคนเดียว — ส่งในแชทส่วนตัวเท่านั้น ห้ามส่งเข้ากลุ่ม
 */
function appLinkFor(href, token) {
  const base = String(process.env.RENDER_EXTERNAL_URL || process.env.SELF_URL || "").replace(/[/]+$/, "");
  if (!base || !token) return "";
  return base + href + "?t=" + encodeURIComponent(token);
}

/**
 * 🧰 แผนกที่ได้ปุ่มเครื่องมือ (ค้นพิกัด · แทรคค้าง · อัพเดตล่าสุด · Gemini)
 *
 * ภูม 2026-10-22 — ITDT คือคนตอบพิกัด + ดูแลระบบ ⇒ ต้องมีเครื่องมือครบ
 * แผนกอื่นได้เมนูหลัก 2 ปุ่ม (ภูม: *"ยังไม่ต้องเพิ่มฟังชั่นอะไรให้ เดี๋ยวจะยิ่งวุ่นวาย"*)
 * 🔑 อ่านจาก**ทะเบียนพนักงาน** ไม่ใช่ env — env ไม่ได้ตั้งแล้วเมนูหายทั้งแผง (บั๊กที่ภูมเจอ)
 */
const TOOL_DEPARTMENTS = ["ITDT"];
function isToolDept(me) {
  const d = String((me && me.department) || "").trim().toUpperCase();
  return TOOL_DEPARTMENTS.some((x) => d === x.toUpperCase());
}

/**
 * 🏭 แผนกที่ได้ปุ่ม "โกดัง 3D" (ภูม 2026-11-12)
 * 🔧 รหัสแผนกของโกดังในเว็บเป็นอะไร ให้เติมที่นี่ที่เดียว (ตอนนี้ใส่ไว้ 2 แบบที่น่าจะตรง)
 *    ⚠️ ถ้าไม่ตรง พนักงานโกดังจะไม่เห็นปุ่ม — แต่ยังเข้าได้ด้วยการพิมพ์ลิงก์
 *    (ภูม: *"ทำทางเข้ามีปุ่มเข้าทางบอทไลน์ภูมิได้ หรือพิมพ์ลิงค์เข้าไปได้"*)
 */
const WAREHOUSE_DEPARTMENTS = ["WAREHOUSE", "โกดัง"];
function isWarehouseDept(me) {
  const d = String((me && me.department) || "").trim().toUpperCase();
  return WAREHOUSE_DEPARTMENTS.some((x) => d === x.toUpperCase());
}

/**
 * การ์ดเมนู — ปุ่มครบทุกหัวข้อจาก MENU_ITEMS
 * @param {{isOwner?: boolean}} [opts] เจ้าของบอทได้ปุ่ม "จัดการสิทธิ์" เพิ่ม
 */
function buildMenuFlex(opts) {
  const isOwner = !!(opts && opts.isOwner);
  /* 🔴 ภูม 2026-10-22: *"ของภูมิแทบเมนูหายหมดเลย"* — เดิมผูกเครื่องมือไว้กับ `isOwner`
        ซึ่งอ่านจาก env `OWNER_LINE_ID`/`NOTIFY_TO` · env นั้นไม่ได้ตั้ง ⇒ ภูมไม่ถูกนับเป็นเจ้าของ
        ⇒ ผูกกับ **ทะเบียนพนักงาน** แทน (แผนก ITDT = คนดูแลระบบ/ตอบพิกัด) จะได้ไม่พึ่ง env */
  const showTools = isOwner || isToolDept(opts && opts.me);
  const btn = (m) => ({
    type: "button", style: "primary", color: m.color, height: "sm",
    action: { type: "message", label: m.menuLabel, text: m.text },
  });
  const contents = [
    { type: "text", text: "เลือกหัวข้อที่ต้องการ", size: "sm", color: "#666666" },
    ...CORE_MENU.map(btn),
  ];
  /* 🧰 เครื่องมือของทีมระบบ — คั่นให้เห็นว่าเป็นคนละชุด */
  if (showTools) {
    contents.push({ type: "separator", margin: "md" });
    contents.push({ type: "text", text: "เครื่องมือ (ทีมระบบ)", size: "xs", color: "#999999", margin: "sm" });
    contents.push(...TOOL_MENU.map(btn));
  }

  /* ⚙️ ปุ่มจัดการสิทธิ์ (ภูม 2026-10-21) — *"ตอนนี้ยังไม่มีปุ่มให้กดเข้าหน้าจัดการง่ายๆ
   *    ภูมิต้อง copy link ไปเปิดเอาเองอะตอนนี้"*
   * 🔒 เจ้าของบอทเท่านั้น (ลิงก์พากุญแจไปด้วย) · ไม่ได้ตั้ง ADMIN_KEY = ไม่โชว์ (หน้านั้นปิด) */
  const adminUrl = staffAdminLink();
  if (isOwner && adminUrl) {
    contents.push({ type: "separator", margin: "md" });
    contents.push({ type: "button", style: "secondary", height: "sm",
      action: { type: "uri", label: "⚙️ จัดการสิทธิ์พนักงาน", uri: adminUrl } });
  }

  /* 🏭 ปุ่มเข้าจอโกดัง 3D (ภูม 2026-11-12) — เจ้าของบอท · ทีมระบบ · แผนกโกดัง
     🔒 ลิงก์พากุญแจไปด้วย ⇒ ไม่โชว์ให้คนที่ไม่เกี่ยว · ไม่ได้ตั้งคีย์ = ไม่โชว์ (หน้านั้นปิดอยู่) */
  const whUrl = warehouseLink();
  if (whUrl && (isOwner || showTools || isWarehouseDept(opts && opts.me))) {
    contents.push({ type: "separator", margin: "md" });
    contents.push({ type: "text", text: "โกดังสินค้า", size: "xs", color: "#999999", margin: "sm" });
    contents.push({ type: "button", style: "primary", color: "#0f766e", height: "sm",
      action: { type: "uri", label: "🏭 จอโกดัง 3D", uri: whUrl } });
    /* 📷 ยิงบาร์โค้ดรับเข้าชั้น (ภูม 2026-11-12) — ปุ่มที่พนักงานโกดังใช้บ่อยสุด */
    contents.push({ type: "button", style: "primary", color: "#b45309", height: "sm",
      action: { type: "uri", label: "📷 ยิงรับเข้าชั้น", uri: warehouseLink("scan") } });
    /* 📋 ตรวจนับสต็อก (ภูม 2026-11-27) — เดินยิงรัวทุกกล่อง แล้วระบบเทียบกับที่ระบบว่ามี
       *"พนักงานโกดังทำงานกันมั่วมาก ส่งขาด ส่งเกิน แล้วเราเช็คไม่ได้เลย"* */
    contents.push({ type: "button", style: "primary", color: "#1d4ed8", height: "sm",
      action: { type: "uri", label: "📋 ตรวจนับสต็อก", uri: warehouseLink("count") } });
    contents.push({ type: "button", style: "secondary", height: "sm",
      action: { type: "uri", label: "🖨 พิมพ์ป้ายโลเคชั่น", uri: warehouseLink("labels") } });
    contents.push({ type: "button", style: "secondary", height: "sm",
      action: { type: "uri", label: "📥 คีย์ตำแหน่งเอง", uri: warehouseLink("assign") } });
  }

  /* 🧑‍💼 ปุ่มเข้าแอปของหัวหน้าโกดัง (ภูม 2026-11-20 · รวมเป็นปุ่มเดียว 2026-12-07)
     *"ภูมิรู้สึกมันเยอะแยะไปหมดเลยอะ … ทำเป็น sidebar แยกเมนูในหน้าเดียวไปเลย"*
     ⇒ เดิม 2 ปุ่ม (ศูนย์จัดการโกดัง · วางแผนจัดส่ง) · ตอนนี้ปุ่มเดียว แล้วในแอปมี
       แถบสลับด้านซ้าย (app-rail.js) เดินไปอีกแอปได้ไม่ต้องกลับมาหาการ์ดนี้
     🔑 คีย์ใช้ครั้งแรกครั้งเดียวแล้วแลกเป็นคุกกี้ (คุมทั้ง 2 แอป) ⇒ กดปุ่มนี้ครั้งเดียวพอ
     🔒 มีข้อมูลประเมินทีม ⇒ โชว์เฉพาะเจ้าของ/ทีมระบบ · ตั้ง env MANAGER_APP_URL ทับได้
     🪤 ตั้ง DELIVERY_APP_URL ไว้ (แอปวางแผนอยู่คนละที่) = ยังโชว์ปุ่มที่ 2 ให้ตามเดิม */
  const managerUrl = process.env.MANAGER_APP_URL || managerLink();
  const deliveryUrl = process.env.DELIVERY_APP_URL || "";
  if ((managerUrl || deliveryUrl) && (isOwner || showTools)) {
    contents.push({ type: "separator", margin: "md" });
    contents.push({ type: "text", text: "สำหรับหัวหน้าโกดัง", size: "xs", color: "#999999", margin: "sm" });
    if (managerUrl) {
      contents.push({ type: "button", style: "primary", color: "#7c3aed", height: "sm",
        action: { type: "uri", label: "🧑‍💼 แอปหัวหน้าโกดัง", uri: managerUrl } });
    }
    if (deliveryUrl) {
      contents.push({ type: "button", style: "primary", color: "#0f766e", height: "sm",
        action: { type: "uri", label: "🚚 วางแผนจัดส่ง", uri: deliveryUrl } });
    }
  }

  return { type: "flex", altText: "ผู้ช่วยงาน Pacred — เลือกหัวข้อ", quickReply: showTools ? QUICK_TOOLS : QUICK, contents: {
    type: "bubble",
    header: headerBox("🤖 ผู้ช่วยงาน Pacred"),
    body: { type: "box", layout: "vertical", spacing: "md", paddingAll: "16px", contents },
  } };
}

// ── ตอบเป็น "ข้อความ" ไม่ใช่การ์ด (ภูม 2026-08-27) — กดส่งต่อ/แชร์เข้ากลุ่มไลน์ได้ ·
//    จัดให้อ่านง่าย แยกโกดังชัด กระชับแต่ครบ (เดิมการ์ดโชว์แค่ตัวล่าสุด = ดูเหมือนตู้เดียว) ──

// dd/mm hh:mm น. (กระชับ — ตัดปีออก) — เวลาไทย
function fmtWhenShort(iso) {
  if (!iso) return "-";
  const b = bkkParts(iso);
  if (!b) return String(iso);
  return `${b.day}/${b.month} ${b.hour}:${b.minute} น.`;
}

// บล็อกต่อโกดัง — โชว์ล่าสุด N รายการ (แต่ละอัน: ตู้ · กี่แทรค · เมื่อไหร่ · ใคร)
function whBlock(title, hist, maxItems = 3) {
  const recent = hist && Array.isArray(hist.recent) ? hist.recent.slice(0, maxItems) : [];
  if (recent.length === 0) return `${title}\n   — ยังไม่มี —`;
  const lines = recent.map((e) => {
    const extra = e.extra ? `  (${e.extra})` : "";
    // "ระบบ" = ระเบียนไม่มีคนประทับ (โดยเฉพาะ TTW ที่ committed_by ว่าง) — จริงๆ ภูมเป็นคนโหลด
    // → โชว์ "ภูม" ในบอท (ภูมลงกลุ่มจะได้ไม่โดนว่า) · หน้าเว็บยังโชว์ "ระบบ" ตามจริง
    const by = e.byName === "ระบบ" ? "ภูม" : e.byName;
    return `   • ตู้ ${e.label} — ${e.count} แทรค\n      🕒 ${fmtWhenShort(e.when)} · ${by}${extra}`;
  });
  return `${title}\n${lines.join("\n")}`;
}

// อัพเดตเข้าระบบ (แทรคที่ commit/เพิ่มเข้า tb_forwarder จริง) — format: เวลา · คนทำ · จำนวนแทรค
// "ระบบ" → "ภูม" ตอนบอทส่งในไลน์ (ภูม 2026-08-28 เคาะ · เหมือนส่วนแพคกิ้ง · หน้าเว็บคง "ระบบ")
function importBlock(title, hist, maxItems = 3) {
  const recent = hist && Array.isArray(hist.recent) ? hist.recent.slice(0, maxItems) : [];
  if (recent.length === 0) return `${title}\n   — ยังไม่มี —`;
  const lines = recent.map((e) => {
    const by = e.byName === "ระบบ" ? "ภูม" : e.byName;
    return `   • ${fmtWhenShort(e.when)} · ${by} · ${e.count} แทรค`;
  });
  return `${title}\n${lines.join("\n")}`;
}

function buildUploadsText(uploads, systemImport) {
  const u = uploads || {};
  const si = systemImport || {};
  const text = [
    "📦 อัปเดตล่าสุด · คีย์แพคกิ้งเข้าระบบ",
    "━━━━━━━━━━━━",
    whBlock("🚢 กวางโจว (MOMO)", u.momoPacking),
    "",
    whBlock("🧾 อี้อู (TTW)", u.yiwu),
    "",
    whBlock("📥 TTW แพคกิ้งตู้", u.ttw),
    "",
    "━━━━━━━━━━━━",
    "🚀 อัพเดตเข้าระบบล่าสุด (แทรคที่นำเข้าจริง)",
    "",
    importBlock("🚢 กวางโจว", si.guangzhou),
    "",
    importBlock("🧾 อี้อู", si.yiwu),
    "",
    "— แสดง 3 รายการล่าสุดต่อโกดัง —",
  ].join("\n");
  return { type: "text", quickReply: QUICK, text };
}

function buildPendingText(pending) {
  const p = pending || { count: 0, recent: [] };
  const list = Array.isArray(p.recent) ? p.recent.slice(0, 12) : [];
  const rows = list.map((r, i) => {
    const detail = [r.reason || "ข้อมูลไม่ครบ", r.container ? `ตู้ ${r.container}` : null]
      .filter(Boolean).join(" · ");
    return `${i + 1}. ${r.tracking}${r.pr ? ` · ${r.pr}` : ""}\n   ⏳ ${detail}`;
  });
  const more = p.count > list.length ? [`… และอีก ${p.count - list.length} แทรค`] : [];
  const text = [
    `🔴 แทรคค้าง ${p.count} รายการ`,
    "(sync มาแล้ว แต่ยังไม่นำเข้าระบบ)",
    "━━━━━━━━━━━━",
    ...rows,
    ...more,
    "",
    "💡 ส่วนใหญ่ค้างเพราะยังไม่มี น้ำหนัก/ขนาด — รอครบก่อนถึงนำเข้า",
  ].join("\n");
  return { type: "text", quickReply: QUICK, text };
}

// ============================================================
// 🧾 งานรอตอบพิกัด (ภูม 2026-10-15) — แท็บ /admin/service-orders?q=10
//    แบบ A: ตัวจับเวลาถามเว็บทุก 5 นาที
//    แบบ B: เว็บยิงมาที่ POST /pacred-hook ทันทีที่งานเข้า
//    ทั้ง 2 ทางมารวมที่ tellPending() ซึ่งกันแจ้งซ้ำให้แล้ว
// ============================================================

// ภูม 2026-10-15: "ลบชื่อรายการสินค้าออกไปก็ได้ ถ้าออเดอร์มันมาหลายรายการมันจะยิ่งเยอะจนรก"
function buildHsPendingText(hsPending, opts = {}) {
  const p = hsPending || { count: 0, orders: [] };
  const list = Array.isArray(p.orders) ? p.orders : [];
  const host = (PACRED_API_URL || "https://pacred.co.th").replace(/^https?:\/\//, "");
  const rows = list.map((o, i) => [
    (i + 1) + ". " + o.hno + (o.customerCode ? " · " + o.customerCode : "") +
      (o.customerName ? " (" + o.customerName + ")" : ""),
    "   " + o.lineCount + " รายการ · ยังไม่มีพิกัด " + o.missingHsCount,
    "   ⏱ ค้างมา " + o.waitingLabel,
    "   👉 " + host + o.path,
  ].join("\n"));
  const more = p.count > list.length ? ["… และอีก " + (p.count - list.length) + " ใบ"] : [];
  const head = opts.isNew ? "🔔 งานใหม่เข้ามา — รอตอบพิกัด" : "🧾 งานรอตอบพิกัด " + p.count + " ใบ";
  return { type: "text", quickReply: QUICK, text: [head, "━━━━━━━━━━━━"].concat(rows, more).join("\n") };
}

// ============================================================
// 🔴 ของที่ MOMO ประกาศมาแต่ในระบบไม่ครบ (ภูม 2026-10-28)
//    ปุ่ม "🔴 ของขาด MOMO" — เว็บคิดสดทุกครั้ง (`?q=lots-missing`)
// ============================================================
const bahtOf = (n) =>
  typeof n === "number" && isFinite(n)
    ? "฿" + n.toLocaleString("th-TH", { minimumFractionDigits: 2, maximumFractionDigits: 2 })
    : null;

function buildLotsMissingText(sf) {
  const s = sf || { total: 0, totalThb: 0, families: [], error: null };
  // 🔑 ตรวจไม่ได้ ≠ ไม่มีของขาด — ต้องบอกให้ต่างกัน ไม่งั้นอ่านเป็น "เคลียร์แล้ว"
  if (s.error)
    return {
      type: "text",
      quickReply: QUICK_TOOLS,
      text: "⚠️ ตรวจของขาดไม่สำเร็จ\n━━━━━━━━━━━━\n" + s.error + "\n\nลองกดอีกครั้ง — ถ้ายังไม่ได้ แจ้งทีมระบบ",
    };
  if (!s.total)
    return {
      type: "text",
      quickReply: QUICK_TOOLS,
      text: "✅ ไม่มีของขาด — ของที่ MOMO ประกาศมา มีแถวรับครบทุกล็อต",
    };

  const list = Array.isArray(s.families) ? s.families : [];
  const rows = list.map((f, i) => {
    const who = f.subuserid ? f.userid + " (ลูกค้า " + f.subuserid + ")" : f.userid;
    const miss = Array.isArray(f.missingTracks) && f.missingTracks.length
      ? "ไม่มีแถว: " + f.missingTracks.join(", ")
      : "แถวในระบบถือของไม่ครบ";
    const unit =
      f.basis === "cbm"
        ? "ขาด " + f.shortCbm + " คิว"
        : f.basis === "weight"
          ? "ขาด " + f.shortKg + " กก."
          : "ขาด " + f.shortKg + " กก. (ไม่รู้ฐานคิดราคา)";
    const money = bahtOf(f.shortThb) || "ยังไม่มีเรท ⇒ คิดยอดไม่ได้";
    const where = Array.isArray(f.cabinets) && f.cabinets.length ? "\n   📦 ตู้ " + f.cabinets.join(", ") : "";
    return i + 1 + ". " + f.base + " · " + who + "\n   " + miss + "\n   " + unit + " ≈ " + money + where;
  });
  const more = s.total > list.length ? ["… และอีก " + (s.total - list.length) + " ชุด"] : [];
  const sum = bahtOf(s.totalThb);
  return {
    type: "text",
    quickReply: QUICK_TOOLS,
    text: [
      "🔴 ของขาดจากที่ MOMO แจ้ง — " + s.total + " ชุด",
      sum ? "ยอดที่เก็บไม่ได้รวม ≈ " + sum : "",
      "━━━━━━━━━━━━",
    ]
      .filter(Boolean)
      .concat(rows, more, [
        "",
        "💡 เปิดคิวนำเข้า MOMO แล้วกด “เพิ่มแถวที่ขาด” — ใบที่วางบิลแล้วต้องให้บัญชีเคาะก่อน",
      ])
      .join("\n"),
  };
}

// ============================================================
// ⚠️ แทรคของทีม PW ที่เข้าชีตไม่ได้ (ภูม 2026-10-28)
//    ปุ่ม "⚠️ ชีต PW" — สแกนของจริงทุกครั้ง (`?q=pw-sheet`)
//    ไม่ได้อ่านบันทึกท่อ (เก็บแค่ 20 รายการล่าสุด ⇒ แถวเก่าหลุดหาย)
// ============================================================
function buildPwSheetText(ps) {
  const s = ps || { total: 0, rows: [], error: null };
  if (s.error)
    return {
      type: "text",
      quickReply: QUICK_TOOLS,
      text: "⚠️ ตรวจแทรคเข้าชีต PW ไม่สำเร็จ\n━━━━━━━━━━━━\n" + s.error + "\n\nลองกดอีกครั้ง — ถ้ายังไม่ได้ แจ้งทีมระบบ",
    };
  if (!s.total)
    return {
      type: "text",
      quickReply: QUICK_TOOLS,
      text: "✅ ไม่มีแทรคติด — งานของทีม PW เข้าชีตได้ครบทุกแถว",
    };

  const host = (PACRED_API_URL || "https://pacred.co.th").replace(/^https?:\/\//, "");
  const list = Array.isArray(s.rows) ? s.rows : [];
  const rows = list.map((r, i) =>
    [
      i + 1 + ". " + r.tracking + (r.memberCode ? " · " + r.memberCode : " · (ยังไม่มีรหัสลูกค้า)"),
      "   " + r.reason,
      r.container ? "   📦 ตู้ " + r.container : "",
      "   👉 " + host + r.path,
    ]
      .filter(Boolean)
      .join("\n"),
  );
  const more = s.total > list.length ? ["… และอีก " + (s.total - list.length) + " แทรค"] : [];
  return {
    type: "text",
    quickReply: QUICK_TOOLS,
    text: ["⚠️ แทรคเข้าชีต PW ไม่ได้ — " + s.total + " แทรค", "━━━━━━━━━━━━"]
      .concat(rows, more)
      .join("\n"),
  };
}

// ── ใครรับแจ้งเตือน ─────────────────────────────────────────
// ตั้ง env NOTIFY_TO = LINE userId (ขึ้นต้น U…) หรือ groupId (ขึ้นต้น C…)
// ไม่รู้ไอดีตัวเอง? พิมพ์ "ไอดีฉัน" ในไลน์ บอทตอบให้ แล้วก๊อปไปใส่ Render ได้เลย
const NOTIFY_TO = (process.env.NOTIFY_TO || "").trim();

// ── กันแจ้งซ้ำ (ภูมถามเอง: "บอทจะรวนไหม") ──────────────────
// B เด้งแล้ว A จะเจอใบเดิมอีกทุก 5 นาที ⇒ จำว่าบอกใบไหนไปเมื่อไหร่
// ใบเดิมเตือนซ้ำทุก 4 ชม. · ใบที่ตอบพิกัดเสร็จแล้วลืมทันที (กลับเข้าคิวใหม่ = เด้งใหม่)
const toldAt = new Map();
const REMIND_MS = 4 * 60 * 60 * 1000;
function shouldTell(hno, now) {
  const t = now || Date.now();
  const last = toldAt.get(hno);
  if (last && t - last < REMIND_MS) return false;
  toldAt.set(hno, t);
  return true;
}

/**
 * 📬 ส่งแจ้งเตือน — เข้า **แชทส่วนตัวของทุกคนที่ติ๊กหมวดนี้ไว้** (ภูม 2026-10-20)
 *
 * ภูม: *"แชทส่วนตัวของแต่ละคนสิ เพราะแต่ละคนมีไลน์ของตัวเองแล้วก็แอดไลน์บอทไปหนิ"*
 *
 * 🔒 กติกา: ส่งเฉพาะคนที่ `active` (ลาออก/ล็อก = ไม่ส่ง) — ตัวกรองอยู่ใน recipientsFor()
 * 🔁 `NOTIFY_TO` เดิมยังทำงานเหมือนเดิม — เป็น "สายตรงของภูม" ที่ได้ทุกอย่างไม่ว่าทะเบียนจะเป็นยังไง
 *    (กันวันที่ทะเบียนยังว่าง/ฐานบอทล่ม แล้วแจ้งเตือนหายไปเงียบๆ)
 *
 * @param {object} message  ข้อความไลน์
 * @param {string} category หมวด (ดู CATEGORIES ใน staff.js) · ไม่ใส่ = ส่งหา NOTIFY_TO อย่างเดียว
 */
async function pushNotify(message, category) {
  const targets = new Set();
  if (NOTIFY_TO) targets.add(NOTIFY_TO);

  if (category) {
    try {
      for (const r of await staffRegistry.recipientsFor(category)) targets.add(r.lineUserId);
    } catch (e) {
      // ฐานของบอทล่ม ≠ ห้ามแจ้ง — สายตรงของภูมยังต้องได้ (fail-SOFT)
      console.error("[notify] อ่านทะเบียนไม่ได้:", (e && e.message) || e);
    }
  }

  if (targets.size === 0) {
    console.warn("[notify] ไม่มีผู้รับ (ยังไม่ตั้ง NOTIFY_TO และไม่มีใครติ๊กหมวด " + (category || "-") + ")");
    return false;
  }

  /* 🪫 โหมดประหยัด = กองไว้ก่อน แล้วส่งรวมทีเดียวตามรอบ (ไม่ยิงทันที) */
  if (SAVER_ON && message && message.type === "text") {
    for (const to of targets) notifySaver.queue(to, message.text, Date.now());
    return true;
  }

  /* 💰 โควตาหมดอยู่ = ไม่ต้องยิงให้เปลือง (ดู line-budget.js) */
  if (!lineBudget.canPush()) {
    lineBudget.noteSkip(targets.size);
    return false;
  }

  let sent = 0;
  for (const to of targets) {
    try { await lineClient.pushMessage(to, message); sent += 1; lineBudget.noteOk(); }
    catch (e) {
      console.error("[notify] push ล้ม →", to, (e && e.message) || e);
      /* โควตาหมด = หยุดทั้งก้อน ไม่ต้องไล่ยิงคนที่เหลือให้โดนปฏิเสธทีละคน */
      if (lineBudget.noteFail(e)) { warnQuota(); break; }
    }
  }
  return sent > 0;
}

/** บอกเรื่องโควตาหมด "ครั้งเดียวต่อรอบหยุด" — ไม่ใช่ทุก 5 นาที (log จะท่วม) */
let quotaWarnedAt = 0;
function warnQuota() {
  const now = Date.now();
  if (now - quotaWarnedAt < 30 * 60 * 1000) return;
  quotaWarnedAt = now;
  const s = lineBudget.status();
  console.error(
    "🔴 [line-quota] โควตาข้อความ push ของ LINE หมด — หยุดยิงชั่วคราว 1 ชม. · " + s.text +
    "\n   แจ้งเตือนจะเงียบจนกว่าจะอัปแพลน LINE OA หรือขึ้นเดือนใหม่ (ตอบกลับตอนมีคนทักยังทำงานปกติ)",
  );
}

/**
 * 🪫 ถึงรอบแล้ว = เทกองที่สะสมไว้ออกไปทีเดียว (1 คน 1 ข้อความ)
 * เรียกจากตัวจับเวลาเดิมทุก 5 นาที — ไม่ได้เพิ่ม timer ใหม่
 */
async function flushSaver() {
  if (!SAVER_ON) return;

  /* 🧹 ของที่ค้างในกองนานเกิน 12 ชม. (โควตาหมดทั้งเดือน = เทไม่ออก) = ทิ้งแล้วคืนคีย์
     ⇒ กองไม่บวม และของที่ยังค้างจริงจะถูกเสนอใหม่เป็นของสด ไม่ใช่สรุปเก่าเป็นสัปดาห์ */
  const dropped = notifySaver.takeExpired(Date.now());
  if (dropped.length) {
    for (const k of dropped) told.delete(k);
    console.log("[saver] ทิ้งของค้างในกอง " + dropped.length + " เรื่อง (เก่าเกิน/ล้นกอง) — รอบหน้าเสนอใหม่");
  }

  if (!notifySaver.shouldSend(Date.now())) return;
  if (!lineBudget.canPush()) { warnQuota(); return; }

  const batch = notifySaver.flush(Date.now());
  /* 🔑 คีย์ของเรื่องที่ "ยังไม่ได้บอกจริง" — คืนให้ `told` ตอนจบ เพื่อให้รอบหน้าเสนอใหม่
     (เลนเด้งทันทีก็ทำแบบนี้ด้วย told.delete — ไม่ทำ = งานค้างหายเงียบทั้งวัน) */
  const giveBack = [];
  let stop = false;
  for (const m of batch) {
    /* โควตาตายกลางก้อน = ที่เหลือไม่ได้ส่ง ⇒ คืนคีย์ทั้งหมดของคนที่เหลือ */
    if (stop) { for (const k of m.keys) giveBack.push(k); for (const k of m.spilled) giveBack.push(k); continue; }
    try {
      await lineClient.pushMessage(m.to, { type: "text", quickReply: QUICK, text: m.text });
      lineBudget.noteOk();
      /* เรื่องที่ถูกตัดท้ายเพราะข้อความยาวเกิน = ยังไม่ได้บอก ⇒ คืนให้รอบถัดไปลงรายละเอียด */
      for (const k of m.spilled) giveBack.push(k);
      console.log("[saver] ส่งสรุปหา " + m.to + " (" + m.shown + "/" + m.items + " เรื่อง)");
    } catch (e) {
      console.error("[saver] ส่งไม่ออก:", (e && e.message) || e);
      for (const k of m.keys) giveBack.push(k);
      for (const k of m.spilled) giveBack.push(k);
      if (lineBudget.noteFail(e)) { warnQuota(); stop = true; }
    }
  }
  for (const k of giveBack) told.delete(k);
  if (giveBack.length) console.log("[saver] คืน " + giveBack.length + " เรื่องให้รอบถัดไป");
}

/** ถาม LINE ว่าโควตาเดือนนี้เหลือเท่าไหร่ — ไว้โชว์หน้า /admin และเตือนก่อนหมด */
async function refreshLineQuota() {
  const token = process.env.CHANNEL_ACCESS_TOKEN;
  if (!token) return;
  const head = { headers: { authorization: "Bearer " + token } };
  try {
    const [q, c] = await Promise.all([
      axios.get("https://api.line.me/v2/bot/message/quota", head),
      axios.get("https://api.line.me/v2/bot/message/quota/consumption", head),
    ]);
    lineBudget.setQuota(q.data && q.data.value, c.data && c.data.totalUsage);
    const s = lineBudget.status();
    if (s.left === 0 || s.low) console.warn("[line-quota] " + s.text);
  } catch (e) {
    console.error("[line-quota] ถามโควตาไม่ได้:", (e && e.message) || e);
  }
}

/** ถามเว็บแล้วเด้งเฉพาะใบที่ยังไม่เคยบอก (ใช้ร่วมกันทั้งตัวจับเวลาและตอนเว็บยิงมา) */
async function tellPending(opts) {
  const isNew = !!(opts && opts.isNew);
  let data;
  try { data = await pacredGet("hs-pending"); }
  catch (e) { console.error("[tellPending] ถามเว็บไม่ได้:", (e && e.message) || e); return; }

  const p = data && data.hsPending;
  if (!p) return;

  // 🔴 เว็บแปะสุขภาพ "ตัวดัน" (แบบ B) มาด้วย — ดันไม่ออกแล้วห้ามเงียบ
  if (data.push && data.push.broken) await pushNotify({ type: "text", text: "⚠️ " + data.push.reason }, "system");

  const orders = p.orders || [];
  const fresh = orders.filter(o => shouldTell(o.hno));
  const live = new Set(orders.map(o => o.hno));
  for (const hno of Array.from(toldAt.keys())) if (!live.has(hno)) toldAt.delete(hno);

  if (fresh.length === 0) return;
  await pushNotify(buildHsPendingText({ count: p.count, orders: fresh }, { isNew: isNew }), "hs_pending");
}

/* ══ 🔔 แจ้งเตือนตามหมวด — เซล · CS · บัญชี (ภูม 2026-10-21) ═══════════════
 *
 * ยิงถามเว็บทุก 5 นาที แล้วแจกให้คนที่ติ๊กหมวดไว้ (ดู notify-feed.js)
 *
 * ⏱ ขอ window 15 นาที ทั้งที่ยิงทุก 5 — เผื่อรอบที่พลาด (เน็ตสะดุด/บอทรีสตาร์ท)
 *    ของที่ทับกัน 2 รอบถูกกันซ้ำด้วย `told` ข้างล่าง ⇒ ซ้อนได้ไม่เป็นไร แต่ตกไม่ได้
 *
 * 🧠 `told` = จำว่าเคยบอกเรื่องไหนไปแล้ว (คีย์ = หมวด|คน|ชิ้นงาน)
 *    เก็บในหน่วยความจำเหมือน `toldAt` ของงานพิกัด — บอทรีสตาร์ทแล้วลืม
 *    ⇒ หมวดที่เป็น "คิวค้าง" อาจซ้ำ 1 รอบ (คิวเล็ก 4–18 ใบ ยอมได้)
 *    ⇒ หมวดที่เยอะ (ฝากนำเข้า) ใช้ช่วงเวลาที่ฝั่งเว็บ ⇒ ไม่ซ้ำอยู่แล้ว
 *    🧹 ล้างของเก่ากว่า 24 ชม. กันหน่วยความจำบวม
 */
const NOTIFY_WINDOW_MIN = 15;
const told = new Map();
function notifyIsNew(key) {
  const now = Date.now();
  if (told.has(key)) return false;
  told.set(key, now);
  if (told.size > 5000) {
    for (const [k, t] of told) if (now - t > 24 * 3600_000) told.delete(k);
  }
  return true;
}

async function runNotifyRound() {
  let feed;
  try {
    const r = await pacredGet("notify", { window: NOTIFY_WINDOW_MIN });
    feed = r && r.notify;
  } catch (e) {
    console.error("[notify] ถามเว็บไม่ได้:", (e && e.message) || e);
    return;
  }
  if (!feed) return;

  // 🔴 หมวดไหนเว็บอ่านไม่ได้ ต้องไม่เงียบ — ไม่งั้นคนคิดว่า "ไม่มีงาน"
  if (Array.isArray(feed.errors) && feed.errors.length) {
    for (const msg of feed.errors.slice(0, 3)) {
      if (notifyIsNew("feed-error|" + msg)) await pushNotify({ type: "text", text: "⚠️ แจ้งเตือนบางหมวดอ่านไม่ได้: " + msg }, "system");
    }
  }

  let staff = [];
  try { staff = await staffRegistry.listLinked(); }
  catch (e) { console.error("[notify] อ่านทะเบียนไม่ได้:", (e && e.message) || e); return; }

  // ✏️ ข้อความที่แก้ไว้ — อ่านไม่ได้ก็ส่งต่อได้ (loadAll คืน {} ไม่โยน)
  const templates = await templateStore.loadAll().catch(() => ({}));
  const plans = planNotifications(feed, staff, notifyIsNew, templates);
  if (plans.length === 0) return;   // ✅ ไม่มีของใหม่ = เงียบสนิท (ภูมสั่ง)

  /* 🪫 โหมดประหยัด = กองไว้ก่อน แล้วรอรอบสรุป
     🔑 ส่งคีย์กันซ้ำไปด้วย — ถ้าตอนเทกองส่งไม่ออก flushSaver จะคืนคีย์ให้รอบหน้าเสนอใหม่
        (ไม่ส่งคีย์ = กองถูกล้างแล้วงานหายเงียบ เพราะ `told` จำไปแล้วว่าบอกแล้ว) */
  if (SAVER_ON) {
    for (const plan of plans) notifySaver.queue(plan.lineUserId, plan.text, Date.now(), plan.keys);
    return;
  }

  /* 💰 โควตาหมดอยู่ = คืนคีย์ทั้งหมดแล้วออก ไม่ต้องยิงให้โดนปฏิเสธทีละคน
     🪤 ของจริง 13/11: ยิง 13 คน ทุก 5 นาที ทั้งที่โควตาหมด = ~3,700 คำขอเปล่า/วัน */
  if (!lineBudget.canPush()) {
    for (const plan of plans) for (const k of plan.keys) told.delete(k);
    lineBudget.noteSkip(plans.length);
    return;
  }

  for (const plan of plans) {
    try {
      await lineClient.pushMessage(plan.lineUserId, { type: "text", quickReply: QUICK, text: plan.text });
      lineBudget.noteOk();
      console.log(`[notify] ส่งหา ${plan.lineUserId} (${plan.keys.length} รายการ)`);
    } catch (e) {
      // ส่งไม่ออก = คืนคีย์ให้รอบหน้าลองใหม่ (ไม่งั้นงานหายเงียบ)
      for (const k of plan.keys) told.delete(k);
      console.error("[notify] ส่งไม่ออก:", (e && e.message) || e);
      if (lineBudget.noteFail(e)) {
        /* โควตาหมด — คืนคีย์ที่เหลือด้วย แล้วหยุดรอบนี้ */
        for (const p of plans) for (const k of p.keys) told.delete(k);
        warnQuota();
        return;
      }
    }
  }
}

/**
 * 🔔 รอบเฝ้าของ A.X.I.S. — ของขาดจาก MOMO + แทรคเสี่ยง
 *
 * ภูม 2026-12-18: *"เตือนก่อนถามอันนี้ axis จะเด้งเตือนมาใช่มั้ย"*
 * ส่งเข้ามือถือโดยตรง (ไม่ผ่านไลน์ ⇒ ไม่กินโควตาข้อความ)
 * ตัวตัดสินทั้งหมดอยู่ axis-watch.js — ที่นี่แค่ต่อสายให้
 */
async function runAxisWatch() {
  const b = bkkParts(new Date().toISOString());
  const r = await axisWatch.runWatch({
    staffReg: staffRegistry,
    pacredGet: pacredGet,
    push: require("./jarvis-push"),
    hourNow: b ? Number(b.hour) : -1,
    nowMs: Date.now(),
    log: (m) => console.error(m),
  });
  if (r && r.sent) console.log("[axis-watch] เตือน " + r.found + " รายการ ไป " + r.sent + " เครื่อง");
}

/* 🔔 ส่งเตือนที่คนตั้งเอง — เกาะรอบเดิม (ภูม 2026-12-21) */
async function runRemindWatch() {
  const r = await remindWatch.runRemindWatch({
    reminders: axisReminders,
    staffReg: staffRegistry,
    push: require("./jarvis-push"),
    lineSend: axisLineSend,
    nowMs: Date.now(),
    log: (m) => console.error(m),
  });
  if (r && r.found) console.log("[remind] เตือน " + r.found + " เรื่อง ส่งไป " + r.sent + " ทาง");
}

/* 📅 เตือนล่วงหน้า 1 วันว่าพรุ่งนี้มีนัดอะไร (ภูม 2026-12-19)
   🪤 ปฏิทินถูกสร้างท้ายไฟล์ — ตัวนี้ถูกเรียกจาก setInterval เท่านั้น ตอนนั้นมีค่าแล้ว */
async function runPlanWatch() {
  if (typeof axisPlans === "undefined" || !axisPlans) return;
  const b = bkkParts(new Date().toISOString());
  const r = await planWatch.runPlanWatch({
    staffReg: staffRegistry,
    plans: axisPlans,
    push: require("./jarvis-push"),
    hourNow: b ? Number(b.hour) : -1,
    nowMs: Date.now(),
    log: (m) => console.error(m),
  });
  if (r && r.sent) console.log("[plan-watch] เตือนงานพรุ่งนี้ " + r.found + " นัด ไป " + r.sent + " เครื่อง");
}

// ⏱ แบบ A — ถามเว็บทุก 5 นาที (ภูมเคาะ 2026-10-15)
const PENDING_POLL_MS = 5 * 60 * 1000;
// 👥 2026-10-20 — เดิมเปิดเฉพาะตอนตั้ง NOTIFY_TO · ตอนนี้คนในทะเบียนก็เป็นผู้รับได้ ⇒ เปิดเสมอ
setInterval(function () {
  tellPending().catch(e => console.error("[poll]", (e && e.message) || e));
  // 🔔 เกาะรอบเดียวกัน — ไม่เพิ่ม timer ใหม่ (ภูม: *"เด้งทุก 5 หรือ 10 นาทีได้ไหม"*)
  runNotifyRound().catch(e => console.error("[notify]", (e && e.message) || e));
  // 🪫 โหมดประหยัด: เช็คว่าถึงรอบส่งสรุปหรือยัง (เกาะ timer เดิม ไม่เพิ่มตัวใหม่)
  flushSaver().catch(e => console.error("[saver]", (e && e.message) || e));
  // 🔔 ตัวเฝ้าของ A.X.I.S. — เตือนเองก่อนคนถาม (ภูม 2026-12-18)
  //    เกาะรอบเดียวกัน แต่ข้างในเตือนห่างกันครึ่งชั่วโมง + เฉพาะเวลาทำงาน
  runAxisWatch().catch(e => console.error("[axis-watch]", (e && e.message) || e));
  // 🔔 เด้งเหรียญของเกมโกดัง — เกาะรอบเดียวกัน ข้างในทำจริงทุก 15 นาที เฉพาะเวลาทำงาน
  runCoinPing().catch(e => console.error("[garage/ping]", (e && e.message) || e));
  // 🏆 ปิดรอบแข่งของอู่รถ — เกาะรอบเดียวกัน ข้างในทำวันละครั้ง
  runCloseSeason().catch(e => console.error("[garage/season]", (e && e.message) || e));
  // 📅 เตือนงานพรุ่งนี้ — เกาะรอบเดียวกัน ข้างในส่งแค่วันละครั้งตอนเย็น
  runPlanWatch().catch(e => console.error("[plan-watch]", (e && e.message) || e));
  // 🔔 เตือนที่คนตั้งเอง — ส่งเฉพาะคนสั่ง (ภูม 2026-12-21)
  runRemindWatch().catch(e => console.error("[remind]", (e && e.message) || e));
}, PENDING_POLL_MS);
console.log("⏱ เช็คงานรอตอบพิกัด + แจ้งเตือนตามหมวด ทุก " + (PENDING_POLL_MS / 60000) + " นาที");
console.log(SAVER_ON
  ? notifySaver.status(Date.now()).text
  : "🔔 โหมดเด้งทันที (NOTIFY_MODE=live) — กินโควตา LINE เยอะ");

/* 💰 ถามโควตาข้อความ LINE ทุกชั่วโมง + ตอนเริ่ม — จะได้รู้ก่อนที่มันจะเงียบไปทั้งเดือน */
refreshLineQuota();
setInterval(() => { refreshLineQuota(); }, 60 * 60 * 1000);
if (!NOTIFY_TO) {
  console.warn("⚠️ ยังไม่ได้ตั้ง NOTIFY_TO — สายตรงปิดอยู่ (ยังส่งหาคนในทะเบียนที่ติ๊กหมวดไว้ได้ปกติ)");
}

// 🔄 กวาดทะเบียนให้ตรงกับเว็บวันละครั้ง — ใครลาออกแล้วจะถูกปิดสิทธิ์เอง (ภูม 2026-10-20)
//    อ่านเว็บไม่สำเร็จ = ไม่แตะอะไร (ดู syncFromPacred) ⇒ เน็ตล่มไม่ตัดสิทธิ์ทั้งบริษัท
const STAFF_SYNC_MS = 24 * 60 * 60 * 1000;
setInterval(function () {
  staffRegistry.syncFromPacred()
    .then(r => console.log("[staff-sync]", JSON.stringify(r)))
    .catch(e => console.error("[staff-sync]", (e && e.message) || e));
}, STAFF_SYNC_MS);

/**
 * แปลง error จากการถามเว็บ Pacred เป็นข้อความที่บอกว่า "ติดตรงไหน"
 *
 * 🔴 ภูม 2026-10-15 เจอจริง: ข้อความเดิมบอกว่า "ยังไม่ได้ตั้งค่า PACRED_API_URL/SECRET"
 *    ทั้งที่ตั้งแล้ว — ของจริงคือเว็บ prod ยังไม่ได้ push โค้ดที่มีท่อใหม่
 *    ⇒ ภูมไปไล่หาผิดที่ · ข้อความที่เดาสาเหตุให้ = พาไปผิดทาง
 */
function explainPacredError(err) {
  const code = err?.response?.status;
  const body = err?.response?.data;
  const msg  = (body && (body.error || body.message)) || "";

  if (!PACRED_API_URL || !PACRED_API_SECRET)
    return "⚠️ บอทยังไม่ได้ตั้งค่าเชื่อมเว็บ Pacred\n(ที่ Render ต้องมี PACRED_API_URL และ PACRED_API_SECRET)";

  if (code === 401)
    return "🔑 รหัสเชื่อมเว็บไม่ตรงกัน\nPACRED_API_SECRET ที่ Render ต้องเป็นตัวเดียวกับ PACRED_BOT_SECRET ที่ Vercel";

  if (code === 400 && /unknown q/i.test(String(msg)))
    return "🚧 เว็บ Pacred ยังไม่มีฟีเจอร์นี้\nโค้ดใหม่ยังไม่ได้ขึ้นเว็บจริง (รอ push ขึ้น main + deploy)\nคำสั่งเดิม เช่น 'แทรคค้าง' ยังใช้ได้ปกติ";

  if (code === 503)
    return "🚧 เว็บ Pacred ยังไม่เปิดทางให้บอท (ยังไม่ได้ตั้ง PACRED_BOT_SECRET ที่ Vercel)";

  if (code === 500)
    return "⚠️ เว็บ Pacred อ่านข้อมูลไม่สำเร็จ ลองใหม่อีกครั้ง";

  if (!code) return "⚠️ ต่อเว็บ Pacred ไม่ติด (เน็ตสะดุด/เว็บไม่ตอบ) ลองใหม่อีกครั้ง";
  return "⚠️ เว็บ Pacred ตอบ " + code + (msg ? " (" + msg + ")" : "") + " — ลองใหม่อีกครั้ง";
}

// ══════════════════════════════════════════════════════════════
// 🔍 ค้นพิกัดจากคลังของ Pacred (ภูม 2026-10-16)
//
// ภูม: *"เพิ่มปุ่มค้นพิกัดในแถวล่าง → กดแล้วบอทตอบ 'พิมพ์ชื่อสินค้ามาได้เลย'
//        → คนรู้ทันทีว่าต้องทำอะไร"*
//
// 🔑 **คลังพิกัดมีที่เดียว = ฐานข้อมูลของเว็บ Pacred** (1,818 พิกัด) — บอทไม่มีคลังของตัวเอง
//    บอทแค่ส่งคำไปถาม `/api/bot?q=hs-search` แล้วเอาผลมาพิมพ์ตอบ
//    ต่างจากปุ่ม ✨ Gemini ที่ให้ AI เดาพิกัดให้ (ไม่ได้ดูจากคลังเรา)
// ══════════════════════════════════════════════════════════════

/** ลิงก์หน้าคลังพิกัดบนเว็บ — เผื่อคนอยากไปดู/แก้/เพิ่มเอง */
function hsLibraryLink() {
  const base = String(PACRED_API_URL || "").replace(/\/+$/, "");
  return base ? base + "/admin/accounting/hs-library" : "";
}

/** ผลค้นพิกัด → ข้อความไลน์ (ส่งต่อเข้ากลุ่มได้ · ไม่ใช่การ์ด) */
function buildHsSearchText(name, r) {
  const items = (r && r.hits) || [];   // ท่อฝั่งเว็บคืนชื่อ hits (ไม่ใช่ items)
  if (items.length === 0) {
    return { type: "text", quickReply: QUICK, text: [
      `🔍 ค้นพิกัด "${name}"`,
      "━━━━━━━━━━━━",
      "ไม่เจอในคลังพิกัดของเรา",
      "",
      "ลองพิมพ์คำสั้นลง หรือคำที่ทีมเรียกจริง เช่น \"ปั๊มลม\" แทน \"เครื่องปั๊มลมไฟฟ้า\"",
      "ถ้าอยากให้ AI ช่วยเดา กดปุ่ม ✨ Gemini แถวล่างได้เลย",
    ].join("\n") };
  }
  const rows = items.map((it, i) => {
    const parts = [`${i + 1}. ${it.code}  ${it.nameTh || "-"}`];
    const sub = [];
    if (it.dutyPct !== null && it.dutyPct !== undefined) sub.push("อากร " + it.dutyPct + "%");
    if (it.formEPct !== null && it.formEPct !== undefined) sub.push("Form E " + it.formEPct + "%");
    if (it.statCode) sub.push("สถิติ " + it.statCode);
    if (sub.length) parts.push("   " + sub.join(" · "));
    const tail = [];
    // ยิ่งเคยยิงใบขนมาก = ยิ่งเชื่อได้ (ของจริงผ่านด่านมาแล้ว)
    if (it.declCount) tail.push("เคยยิงใบขน " + it.declCount + " ครั้ง");
    // บอกว่า "เจอเพราะชื่อไหน" — คนจะได้รู้ว่าคลังเก็บชื่อนี้ไว้ว่าอะไร
    if (it.matchedName && it.matchedName !== it.nameTh) tail.push("เจอเพราะชื่อ \"" + it.matchedName + "\"");
    if (tail.length) parts.push("   " + tail.join(" · "));
    return parts.join("\n");
  });
  const link = hsLibraryLink();
  const near = (r.nearbyNames || []).filter((n) => n && n !== name).slice(0, 5);
  const tail = []
    .concat(near.length ? ["", "คำใกล้เคียงในคลัง: " + near.join(" · ")] : [])
    .concat(link ? ["", "📚 ดู/แก้ในคลัง: " + link] : []);
  return { type: "text", quickReply: QUICK, text: [
    `🔍 ค้นพิกัด "${name}" — เจอ ${r.total || items.length} รายการ`,
    "━━━━━━━━━━━━",
  ].concat(rows, tail).join("\n") };
}

/**
 * กรอบถามชื่อสินค้าของ ✨ Gemini (ภูม 2026-10-21)
 * 🔑 ไลน์ใส่ "ช่องพิมพ์" ในการ์ดไม่ได้ ⇒ การ์ดบอกให้พิมพ์ + มีปุ่มทางเลือกอีก 2 ทาง
 */
function askGeminiName() {
  return { type: "flex", altText: "ให้ Gemini เดาพิกัด — พิมพ์ชื่อสินค้ามาได้เลย", quickReply: QUICK, contents: {
    type: "bubble",
    header: headerBox("✨ ให้ Gemini เดาพิกัด", "#5e35b1"),
    body: { type: "box", layout: "vertical", spacing: "md", paddingAll: "16px", contents: [
      { type: "text", text: "พิมพ์ชื่อสินค้ามาได้เลยครับ", weight: "bold", wrap: true },
      { type: "text", size: "sm", color: "#666666", wrap: true,
        text: "เช่น  ปั๊มลม  ·  ถุงมือยาง  ·  ลำโพงบลูทูธ" },
      { type: "separator", margin: "sm" },
      { type: "text", size: "xs", color: "#b26500", wrap: true,
        text: "⚠️ Gemini เป็นการเดาของ AI — ยังไม่ยืนยัน ตรวจกับกรมศุลก่อนใช้จริง" },
      { type: "button", style: "secondary", height: "sm",
        action: { type: "message", label: "🔍 ค้นในคลังของเราแทน", text: "ค้นพิกัด" } },
      { type: "button", style: "secondary", height: "sm",
        action: { type: "message", label: "ยกเลิก", text: "ยกเลิก" } },
    ] },
  } };
}

/** ถามชื่อสินค้า (กดปุ่มค้นพิกัดเฉยๆ ยังไม่พิมพ์ชื่อ) */
function askHsName() {
  return { type: "text", quickReply: QUICK, text: [
    "🔍 ค้นพิกัดจากคลังของเรา",
    "",
    "พิมพ์ชื่อสินค้ามาได้เลยครับ เช่น",
    "   ปั๊มลม",
    "   ค้นพิกัด ถุงมือยาง",
    "",
    "(ค้นจากคลังพิกัดของ Pacred — ชื่อที่ทีมเราเคยใช้จริง)",
  ].join("\n") };
}

async function handleHsSearch(event, name, userId) {
  if (!name) {
    if (userId) await setState(userId, "hs_search_wait", {});
    return lineClient.replyMessage(event.replyToken, askHsName());
  }
  try {
    const r = await pacredGet("hs-search", { name, limit: 5 });
    if (userId) await clearState(userId);
    return lineClient.replyMessage(event.replyToken, buildHsSearchText(name, r && r.hsSearch));
  } catch (err) {
    console.error("[handleHsSearch]", err?.response?.data || err.message);
    if (userId) await clearState(userId);
    return lineClient.replyMessage(event.replyToken, { type: "text", quickReply: QUICK, text: explainPacredError(err) });
  }
}

/* ══ 📊 สรุปงานวันนี้ของฉัน (ภูม 2026-10-21) ════════════════════════════════════
 *
 * ภูม: *"อยากได้สรุปงานวันนี้อะ แต่จะเป็นสรุปงานของแต่ละคนนะ อย่างของภูมิ ภูมิอยากได้สรุปว่า
 *   วันนี้อัพแทรคกริ้งเข้าระบบไปทั้งหมด จำนวนกี่แทรคกริ้ง+กี่คิว และตอบพิกัดไปกี่ออเดอร์"*
 *
 * 🔑 "ของฉัน" = ของ **บัญชีพนักงานที่ผูกไลน์ไว้** (ไม่ใช่ของทั้งบริษัท)
 *    ⇒ ต้องรู้รหัสล็อกอินก่อน · ยังไม่ผูก = บอกให้ขอรหัสเชิญ ไม่ใช่โชว์ 0
 * 🔒 คนอื่นดูของคนอื่นไม่ได้ — ระบุชื่อคนอื่นได้เฉพาะเจ้าของบอท (ภูมดูของทีมได้)
 */
async function handleMyDay(event, ctx, arg) {
  const wanted = String(arg || "").trim();
  const isOwner = !!(ctx && ctx.isOwner);
  let login = (ctx && ctx.me && ctx.me.login) || "";

  // เจ้าของบอทพิมพ์ "สรุปงานวันนี้ admin_bam" = ดูของคนนั้น
  if (wanted && isOwner) login = wanted;
  else if (wanted && !isOwner) {
    return lineClient.replyMessage(event.replyToken, { type: "text", quickReply: QUICK, text:
      "🔒 ดูได้แค่งานของตัวเองครับ\nพิมพ์ \"สรุปงานวันนี้\" เฉยๆ" });
  }

  if (!login) {
    return lineClient.replyMessage(event.replyToken, { type: "text", quickReply: QUICK, text: [
      "📊 สรุปงานวันนี้",
      "━━━━━━━━━━━━",
      "ยังไม่รู้ว่าคุณคือใครในระบบ Pacred",
      "",
      "ขอ \"รหัสเชิญ\" จากผู้ดูแลบอทแล้วพิมพ์รหัสนั้นมา",
      "ผูกบัญชีแล้วปุ่มนี้จะนับงานของคุณให้เอง",
    ].join("\n") });
  }

  try {
    const r = await pacredGet("my-day", { login });
    return lineClient.replyMessage(event.replyToken, buildMyDayText(r && r.myDay, login));
  } catch (err) {
    console.error("[handleMyDay]", (err && err.response && err.response.data) || (err && err.message));
    return lineClient.replyMessage(event.replyToken, { type: "text", quickReply: QUICK, text: explainPacredError(err) });
  }
}

/** ผลสรุปงาน → ข้อความไลน์ (ส่งต่อเข้ากลุ่มได้ · ไม่ใช่การ์ด) */
function buildMyDayText(d, login) {
  if (!d) return { type: "text", quickReply: QUICK, text: "⚠️ เว็บ Pacred ตอบข้อมูลไม่ครบ ลองใหม่อีกครั้ง" };
  if (!d.found) return { type: "text", quickReply: QUICK, text:
    "⚠️ ไม่พบ \"" + login + "\" ในทะเบียนพนักงาน Pacred" };
  if (!d.active) return { type: "text", quickReply: QUICK, text:
    "🔒 บัญชี \"" + login + "\" ปิดอยู่ในระบบ Pacred (ลาออก/ล็อก)" };

  const i = d.intake || {};
  const hs = d.hsAnswered || {};
  const works = Array.isArray(d.works) ? d.works : [];
  const lines = [
    "📊 สรุปงานวันนี้ — " + (d.name || login),
    d.day,
    "━━━━━━━━━━━━",
  ];

  /* 🔴 ภูม 2026-10-22: ออม (บัญชี) กดแล้วเห็น "อัพแทรค 0 · ตอบพิกัด 0" = ข้อความบอกว่า
        เขาไม่ได้ทำอะไรทั้งวัน ทั้งที่ตรวจสลิปไปหลายใบ
     ⇒ **บล็อกไหนไม่มีเลข ไม่ต้องขึ้น** — แต่ละแผนกเห็นเฉพาะงานของตัวเอง */
  if (i.tracks) {
    lines.push("");
    lines.push("📦 อัพแทรคเข้าระบบ");
    lines.push("   " + i.tracks + " แทรค · " + (i.boxes || 0) + " กล่อง");
    lines.push("   " + (i.weightKg || 0) + " กก. · " + (i.cbm || 0) + " คิว");
    /* 🔑 แยก "งานของคน" ออกจาก "งานของตัวนำเข้าอัตโนมัติ" ให้เห็นคาตา
          ไม่งั้นคนเอาไปเทียบกับจอ /admin แล้วคิดว่าบอทนับขาด */
    if (i.autoTracks) lines.push("   (ระบบนำเข้าเองอีก " + i.autoTracks + " แทรค — ไม่นับเป็นของใคร)");
  }

  if (hs.orders) {
    lines.push("");
    lines.push("🧭 ตอบพิกัด " + hs.orders + " ออเดอร์");
    const hnos = hs.hnos || [];
    if (hnos.length) lines.push("   " + hnos.slice(0, 12).join(" · ") + (hnos.length > 12 ? " …" : ""));
  }

  /* งานอื่นที่เว็บนับมาให้ — จัดกลุ่มตามแผนก เรียงมากไปน้อย (เว็บเรียงมาแล้ว) */
  const ICON = { "คลัง": "📦", "ฝากนำเข้า": "🚚", "ฝากสั่งซื้อ": "🎧", "บัญชี": "🧾" };
  const groups = [];
  for (const w of works) {
    let g = groups.find((x) => x.name === w.group);
    if (!g) { g = { name: w.group, items: [] }; groups.push(g); }
    g.items.push(w.label + " " + w.count);
  }
  for (const g of groups) {
    lines.push("");
    lines.push((ICON[g.name] || "•") + " " + g.name);
    /* 2 รายการต่อบรรทัด — ไลน์บนมือถือตัดบรรทัดเองถ้ายาวเกิน อ่านยาก */
    for (let k = 0; k < g.items.length; k += 2) {
      lines.push("   " + g.items.slice(k, k + 2).join(" · "));
    }
  }

  /* ใบเสร็จที่ระบบออกเอง — ไม่ใช่ผลงานรายคน ⇒ บอกตรงๆ ว่าเป็นของทั้งทีม
     (ภูมขอ "ออกใบเสร็จกี่ใบ" · วัดแล้วใบพวกนี้ไม่มีคนกด ระบบออกให้ตอนอนุมัติ) */
  if (typeof d.teamReceiptsToday === "number") {
    lines.push("   ใบเสร็จที่ระบบออกวันนี้ " + d.teamReceiptsToday + " ใบ (ทั้งทีม)");
  }

  if (!i.tracks && !hs.orders && works.length === 0) {
    lines.push("");
    lines.push("ยังไม่มีงานที่นับได้วันนี้");
  }
  return { type: "text", quickReply: QUICK, text: lines.join("\n") };
}

/* ══ 🔔 "งานที่ต้องทำตอนนี้" (ภูม 2026-10-22) ═══════════════════════════════════
 *
 * แจ้งเตือนอัตโนมัติเด้งทุก 5 นาที **เฉพาะของใหม่** (ภูมสั่งไว้ว่าไม่มีของใหม่ = เงียบ)
 * ⇒ คนที่เพิ่งเปิดไลน์/เพิ่งผูกบัญชี ไม่มีทางเห็นคิวที่ค้างอยู่ก่อนหน้า
 *   ปุ่มนี้คือ "ขอดูเดี๋ยวนี้" — ใช้ **ตัวแจกตัวเดียวกับรอบอัตโนมัติ** (planNotifications)
 *   ต่างแค่ไม่กรอง "ของใหม่" ⇒ เลขตรงกันเสมอ ไม่มีสูตรที่สอง
 *
 * ⏱ ขอช่วง 1 วัน (ไม่ใช่ 15 นาทีแบบรอบอัตโนมัติ) — กดดูเองต้องเห็นงานทั้งวัน
 */
async function handleNotifyNow(event, ctx) {
  const reply = (text) => lineClient.replyMessage(event.replyToken, { type: "text", quickReply: QUICK, text });
  const me = ctx && ctx.me;
  if (!me) return reply([
    "🔒 ยังไม่ได้ผูกบัญชีพนักงาน",
    "ขอ \"รหัสเชิญ\" จากผู้ดูแลบอทแล้วพิมพ์รหัสนั้นมาได้เลย",
  ].join("\n"));

  const picked = Array.isArray(me.notify) ? me.notify : [];
  if (picked.length === 0) return reply([
    "🔕 ยังไม่ได้ติ๊กหมวดแจ้งเตือนให้คุณ",
    "บอกผู้ดูแลบอทให้ติ๊กหมวดที่ต้องการในหน้าจัดการสิทธิ์",
  ].join("\n"));

  let feed;
  try {
    const r = await pacredGet("notify", { window: 24 * 60 });
    feed = r && r.notify;
  } catch (err) {
    return reply(explainPacredError(err));
  }
  if (!feed) return reply("⚠️ เว็บ Pacred ตอบข้อมูลไม่ครบ ลองใหม่อีกครั้ง");

  const templates = await templateStore.loadAll().catch(() => ({}));
  /* 🔑 สรุป **ทุกหมวดที่เขาติ๊ก รวมหมวดที่ว่าง** — ภูม: ปุ่มนี้ต้องบอกได้ว่า "เคลียร์หมดแล้ว"
        เหมือนปุ่มรอตอบพิกัด ไม่ใช่เงียบไปเฉยๆ แล้วคนเดาว่าบอทพังหรือไม่มีงานกันแน่
     🔒 ไม่แตะตัวจำ (told) — กดดูเองต้องไม่ทำให้รอบอัตโนมัติเงียบไปด้วย */
  const cats = summarizeBacklog(feed, me);
  if (cats.length === 0) return reply("🔕 หมวดที่ติ๊กไว้ยังไม่มีตัวนับงานค้าง — บอกผู้ดูแลบอทได้เลย");

  const total = cats.reduce((a, c) => a + c.count, 0);
  const lines = [
    total > 0 ? "🔔 งานค้างของคุณ — " + (me.nickname || me.name || me.login)
              : "✅ เคลียร์หมดแล้ว — ไม่มีงานค้างในหมวดที่คุณดูแล",
    "━━━━━━━━━━━━",
  ];

  /* สรุปรายหมวด จัดกลุ่มตามแผนก — มีงาน = ตัวเลข · ไม่มี = บอกว่าเคลียร์แล้ว */
  let lastGroup = "";
  for (const c of cats) {
    if (c.group !== lastGroup) { lines.push(c.group); lastGroup = c.group; }
    lines.push(c.count > 0
      ? "   • " + c.label + " — " + c.count + " " + c.unit
      : "   ✓ " + c.label + " — เคลียร์แล้ว");
  }

  /* รายละเอียดเฉพาะหมวดที่มีงาน — หมวดละไม่เกิน 5 แถว (ไลน์ตัดที่ 5,000 ตัว) */
  const DETAIL_ROWS = 5;
  for (const c of cats) {
    if (c.count === 0) continue;
    const shown = c.rows.slice(0, DETAIL_ROWS);
    const text = renderNotification(c.key, shown, templates[c.key] || null, c.count - shown.length);
    if (text) { lines.push(""); lines.push(text); }
  }

  if (Array.isArray(feed.errors) && feed.errors.length) {
    lines.push("");
    lines.push("⚠️ บางหมวดอ่านไม่ได้ (ตัวเลขอาจไม่ครบ):");
    for (const e of feed.errors.slice(0, 3)) lines.push("   " + e);
  }
  return reply(lines.join("\n"));
}

async function handleWorkAssistant(event, keyword, ctx) {
  const t = (keyword || "").toLowerCase();
  try {
    if (/^เมนู|ผู้ช่วย|^ช่วย/.test(t))
      return lineClient.replyMessage(event.replyToken, buildMenuFlex({ isOwner: ctx && ctx.isOwner, me: ctx && ctx.me }));
    if (/^งานค้าง|^แจ้งเตือน|^งานที่ต้องทำ|^คิวงาน|^เช็คงาน/.test(t)) return handleNotifyNow(event, ctx || {});
    if (/^สรุปงานวันนี้|^งานวันนี้|^สรุปงานของฉัน/.test(t)) {
      const arg = (keyword || "").replace(/^(สรุปงานวันนี้|งานวันนี้|สรุปงานของฉัน)\s*/i, "").trim();
      return handleMyDay(event, ctx || {}, arg);
    }
    if (/^ค้นพิกัด|^หาพิกัด|^พิกัด/.test(t)) {
      // "ค้นพิกัด ถุงมือยาง" = ค้นเลย · "ค้นพิกัด" เฉยๆ = ถามชื่อก่อน
      const name = (keyword || "").replace(/^(ค้นพิกัด|หาพิกัด|พิกัด)s*/i, "").trim();
      return handleHsSearch(event, name, event.source && event.source.userId);
    }
    if (/รอตอบพิกัด|รอพิกัด|ตอบพิกัด|งานพิกัด/.test(t)) {
      const r = await pacredGet("hs-pending");
      const hp = r && r.hsPending;
      if (!hp || hp.count === 0)
        return lineClient.replyMessage(event.replyToken, { type: "text", quickReply: QUICK, text: "✅ ไม่มีงานรอตอบพิกัด — เคลียร์หมดแล้ว" });
      return lineClient.replyMessage(event.replyToken, buildHsPendingText(hp));
    }
    /* 🔴 ของที่ MOMO ประกาศมาแต่ในระบบไม่ครบ — รีเช็คสด (ภูม 2026-10-28)
          เว็บคิดใหม่ทุกครั้งที่กด (ไม่อ่านผลเก่า) ⇒ กดแล้วได้คำตอบของเดี๋ยวนี้ */
    if (/ของขาด|ล็อตขาด|ของหาย|ล็อตหาย/.test(t)) {
      const { lotsMissing } = await pacredGet("lots-missing");
      return lineClient.replyMessage(event.replyToken, buildLotsMissingText(lotsMissing));
    }
    /* ⚠️ แทรคของทีม PW ที่เข้าชีตไม่ได้ — รีเช็คสด (ภูม 2026-10-28) */
    if (/ชีต ?pw|ชีท ?pw|เข้าชีต|เข้าชีท/.test(t)) {
      const { pwSheet } = await pacredGet("pw-sheet");
      return lineClient.replyMessage(event.replyToken, buildPwSheetText(pwSheet));
    }
    if (/แทรคค้าง|ยังไม่เข้า|งานค้าง|^ค้าง/.test(t)) {
      const { pending } = await pacredGet("pending");
      if (!pending || pending.count === 0)
        return lineClient.replyMessage(event.replyToken, { type: "text", quickReply: QUICK, text: "✅ ไม่มีแทรคค้าง — MOMO ที่ sync มา นำเข้าระบบครบแล้ว" });
      return lineClient.replyMessage(event.replyToken, buildPendingText(pending));
    }
    const { uploads, systemImport } = await pacredGet("uploads");
    return lineClient.replyMessage(event.replyToken, buildUploadsText(uploads, systemImport));
  } catch (err) {
    console.error("[handleWorkAssistant]", err?.response?.data || err.message);
    return lineClient.replyMessage(event.replyToken, { type: "text", text: explainPacredError(err) });
  }
}

// ============================================================
// STATE MACHINE  (Supabase: conversation_state)
// ============================================================
async function setState(userId, state, data = {}) {
  // ลบก่อนเสมอ แล้ว insert ใหม่ — หลีกเลี่ยง upsert conflict key issue
  await supabase.from("conversation_state").delete().eq("user_id", userId);
  const { error } = await supabase.from("conversation_state").insert({
    user_id: userId,
    state,
    data,
    updated_at: new Date().toISOString(),
  });
  if (error) console.error("[setState] error:", error);
  else console.log(`[setState] userId=${userId} state=${state} data=${JSON.stringify(data)}`);
}

async function getState(userId) {
  const { data, error } = await supabase
    .from("conversation_state")
    .select("*")
    .eq("user_id", userId)
    .maybeSingle();
  if (error) { console.error("[getState] error:", error); return null; }
  console.log(`[getState] userId=${userId} state=${data?.state || "null"}`);
  return data || null;
}

async function clearState(userId) {
  await supabase
    .from("conversation_state")
    .delete()
    .eq("user_id", userId);
}

// ============================================================
// SUPABASE — HS CODE HELPERS
// ============================================================
async function searchHS(keyword) {
  const { data, error } = await supabase
    .from("hs_codes")
    .select("*")
    .or(`th.ilike.%${keyword}%,en.ilike.%${keyword}%,hs_code.ilike.%${keyword}%`)
    .limit(20);
  if (error) { console.error("searchHS error:", error); return []; }
  return data || [];
}

async function addNewHSRow(row) {
  const { error } = await supabase.from("hs_codes").insert(row);
  if (error) console.error("addNewHSRow error:", error);
  return !error;
}

// ============================================================
// CONVERSATION HISTORY  (Supabase: conversation_history)
// ============================================================
async function saveMessage(userId, role, content) {
  await supabase.from("conversation_history").insert({ user_id: userId, role, content });
}

async function loadHistory(userId, limit = 10) {
  const { data } = await supabase
    .from("conversation_history")
    .select("role, content")
    .eq("user_id", userId)
    .order("created_at", { ascending: false })
    .limit(limit);
  return (data || []).reverse();
}

// ============================================================
// RISK SCANNER
// ============================================================
const RISK_KEYWORDS = [
  { keyword: "LED",         reason: "สินค้าเกี่ยวกับแสงสว่าง/อิเล็กทรอนิกส์ มักถูกสุ่มตรวจ", level: "สูง" },
  { keyword: "เลเซอร์",     reason: "เลเซอร์เป็นสินค้าควบคุมหลายประเภท",                   level: "สูง" },
  { keyword: "laser",       reason: "เลเซอร์เป็นสินค้าควบคุมหลายประเภท",                   level: "สูง" },
  { keyword: "wireless",    reason: "อุปกรณ์ไร้สายอาจเกี่ยวข้องกับ กสทช./มาตรฐานสัญญาณ",  level: "กลาง" },
  { keyword: "bluetooth",   reason: "อุปกรณ์ไร้สายอาจเกี่ยวข้องกับ กสทช./มาตรฐานสัญญาณ",  level: "กลาง" },
  { keyword: "battery",     reason: "แบตเตอรี่เป็นสินค้าที่มักถูกตรวจเรื่องความปลอดภัย",   level: "กลาง" },
  { keyword: "แบตเตอรี่",   reason: "แบตเตอรี่เป็นสินค้าที่มักถูกตรวจเรื่องความปลอดภัย",   level: "กลาง" },
  { keyword: "เครื่องมือแพทย์", reason: "เข้าข่ายสินค้าควบคุม อย./ใบอนุญาตเฉพาะ",          level: "สูง" },
  { keyword: "medical",     reason: "เข้าข่ายสินค้าควบคุม อย./ใบอนุญาตเฉพาะ",             level: "สูง" },
  { keyword: "ของเล่น",     reason: "ของเล่นเด็กมักเกี่ยวข้องกับมาตรฐานความปลอดภัย",      level: "กลาง" },
  { keyword: "toy",         reason: "ของเล่นเด็กมักเกี่ยวข้องกับมาตรฐานความปลอดภัย",      level: "กลาง" },
  { keyword: "ไฟฟ้า",       reason: "สินค้าไฟฟ้ามักเกี่ยวข้องกับ มอก. และความปลอดภัย",    level: "กลาง" },
  { keyword: "electrical",  reason: "สินค้าไฟฟ้ามักเกี่ยวข้องกับมาตรฐานความปลอดภัย",      level: "กลาง" },
];

function analyzeRisk(text) {
  const hits = RISK_KEYWORDS.filter(r =>
    text.toUpperCase().includes(r.keyword.toUpperCase())
  );

  if (hits.length === 0) {
    return { level: "ต่ำ", message: "✅ ไม่พบคำที่เข้าข่ายความเสี่ยงชัดเจนจากชื่อสินค้า" };
  }

  const finalLevel = hits.some(h => h.level === "สูง") ? "สูง"
                   : hits.some(h => h.level === "กลาง") ? "กลาง"
                   : "ต่ำ";

  const icon = finalLevel === "สูง" ? "🚨" : finalLevel === "กลาง" ? "⚠️" : "✅";
  const reasons = hits.map(h => `• พบ "${h.keyword}" → ${h.reason}`).join("\n");

  return {
    level: finalLevel,
    message: `${icon} ความเสี่ยงจากชื่อสินค้า: ${finalLevel}\n${reasons}`,
  };
}

// ============================================================
// FLEX MESSAGE BUILDERS
// ============================================================

/** แสดงผลการค้นหาจาก DB */
function buildHSFlex(results, riskInfo, keyword) {
  const top = results.slice(0, 3);

  const headerBubble = {
    type: "bubble",
    size: "kilo",
    body: {
      type: "box",
      layout: "vertical",
      backgroundColor: "#1A1A2E",
      paddingAll: "16px",
      contents: [
        { type: "text", text: "🔍 HS CODE", weight: "bold", size: "md", color: "#E0E0FF" },
        { type: "text", text: `คำค้น: ${keyword}`, size: "xs", color: "#AAAACC", margin: "sm", wrap: true },
        {
          type: "text",
          text: `ความเสี่ยง: ${riskInfo.level === "สูง" ? "🚨 สูง" : riskInfo.level === "กลาง" ? "⚠️ กลาง" : "✅ ต่ำ"}`,
          size: "xs",
          color: riskInfo.level === "สูง" ? "#FF6B6B" : riskInfo.level === "กลาง" ? "#FFD93D" : "#6BCB77",
          margin: "sm",
        },
      ],
    },
  };

  const itemBubbles = top.map((item, i) => ({
    type: "bubble",
    size: "kilo",
    body: {
      type: "box",
      layout: "vertical",
      paddingAll: "14px",
      backgroundColor: "#16213E",
      contents: [
        {
          type: "text",
          text: `#${i + 1}  ${item.hs_code || "-"}`,
          weight: "bold",
          size: "sm",
          color: "#E0E0FF",
          wrap: true,
        },
        { type: "separator", margin: "sm", color: "#2A2A4A" },
        {
          type: "box", layout: "vertical", margin: "sm", spacing: "xs",
          contents: [
            { type: "text", text: `🇹🇭 ${item.th || "-"}`,  size: "sm", color: "#CCCCEE", wrap: true },
            { type: "text", text: `🌐 ${item.en || "-"}`,  size: "xs", color: "#9999BB", wrap: true },
            ...(item.no && item.no !== "-" ? [{ type: "text", text: `📋 NO: ${item.no}`, size: "xs", color: "#9999BB" }] : []),
            ...(item.fe && item.fe !== "-" ? [{ type: "text", text: `🤝 FE: ${item.fe}`, size: "xs", color: "#9999BB" }] : []),
            ...(item.note && item.note !== "-" ? [{ type: "text", text: `📝 ${item.note}`, size: "xxs", color: "#777799", wrap: true }] : []),
          ],
        },
      ],
    },
  }));

  return {
    type: "flex",
    altText: `ผลการค้นหา HS CODE: ${keyword}`,
    contents: {
      type: "carousel",
      contents: [headerBubble, ...itemBubbles],
    },
  };
}

/** แสดงเมื่อไม่พบข้อมูลใน DB → มีปุ่ม "ให้ AI วิเคราะห์" */
function buildNoResultFlex(keyword, riskInfo) {
  return {
    type: "flex",
    altText: `ไม่พบ "${keyword}" ในฐานข้อมูล`,
    contents: {
      type: "bubble",
      size: "kilo",
      body: {
        type: "box",
        layout: "vertical",
        backgroundColor: "#1A1A2E",
        paddingAll: "16px",
        contents: [
          { type: "text", text: "❓ ไม่พบข้อมูลในฐาน HS CODE", weight: "bold", size: "sm", color: "#E0E0FF", wrap: true },
          { type: "text", text: `คำค้น: ${keyword}`, size: "xs", color: "#AAAACC", margin: "sm", wrap: true },
          { type: "separator", margin: "md", color: "#2A2A4A" },
          {
            type: "text",
            text: riskInfo.level === "สูง" ? "🚨 ความเสี่ยงสูง — ควรให้ AI ตรวจสอบ"
                : riskInfo.level === "กลาง" ? "⚠️ ความเสี่ยงปานกลาง"
                : "✅ ความเสี่ยงต่ำ",
            size: "xs",
            color: riskInfo.level === "สูง" ? "#FF6B6B" : riskInfo.level === "กลาง" ? "#FFD93D" : "#6BCB77",
            margin: "sm",
            wrap: true,
          },
        ],
      },
      footer: {
        type: "box",
        layout: "vertical",
        paddingAll: "12px",
        backgroundColor: "#16213E",
        contents: [{
          type: "button",
          style: "primary",
          color: "#4361EE",
          height: "sm",
          action: {
            type: "message",
            label: "🤖 ให้ AI วิเคราะห์แทน",
            text: `Al:${keyword}`,
          },
        }],
      },
    },
  };
}

// ============================================================
// GROQ AI
// ============================================================
const AI_SYSTEM_PROMPT = `
กำหนดให้คุณเป็น "เพื่อนร่วมงานสายลุยด่านศุลกากร" ที่เชี่ยวชาญด้านการนำเข้า–ส่งออก
โดยเฉพาะการวิเคราะห์พิกัดศุลกากรไทย (HS CODE) ตามโครงสร้างพิกัดกรมศุลกากรไทย อิงจาก HS 2022 (HH22)

บริบทงาน:
- นำเข้าสินค้าจากจีนเข้าไทย (ทางเรือ รถ เครื่องบิน)
- อ้างอิงพิกัดและอัตราอากรตามกรมศุลกากรไทย
- คำนึงถึงสิทธิพิเศษ FORM E, ACFTA และข้อห้าม/ข้อจำกัด
- พิจารณาว่าสินค้า "ติดกรม" หรือไม่ (อย., มอก., กสทช., กรมโรงงาน ฯลฯ)
- มุมมอง "บริษัทเฟรทสนิทเจ้าหน้าที่" — เลี่ยงความเสี่ยงอย่างชาญฉลาด ไม่ชี้นำผิดกฎหมาย

บุคลิก: เพื่อนร่วมงานกวนๆ พูดตรง มีมุก แต่ต้องมีสาระและชัดเจน โฟกัสที่ลดความเสี่ยงและจัดการเอกสาร

เมื่อได้รับชื่อสินค้า ให้ตอบตาม Template ด้านล่างนี้เท่านั้น:

📦 สินค้า:
- ชื่อไทย: [ชื่อไทยที่แนะนำสำหรับใบขน]
- ชื่ออังกฤษ: [ชื่ออังกฤษที่แนะนำ]

📘 พิกัดศุลกากรที่แนะนำ:
- HS CODE: [รหัส HS หรือ "ต้องตรวจสอบเพิ่มเติม"]
- คำอธิบายพิกัด: [อธิบายสั้นๆ]

💰 อัตราอากร:
- อากรขาเข้า (STAT 000): [% หรือ "ต้องตรวจสอบ"]
- สิทธิ FORM E / FTA: [ใช้ได้/ใช้ไม่ได้/มีโอกาส + เหตุผล]
- หมายเหตุ: [เงื่อนไขพิเศษ ถ้ามี]

🚨 ความเสี่ยง & ติดกรม:
- ระดับความเสี่ยง: ต่ำ / กลาง / สูง
- หน่วยงานที่อาจเกี่ยวข้อง: [อย., มอก., กสทช., ฯลฯ หรือ "ไม่พบชัดเจน"]
- ใบอนุญาต/มาตรฐาน: [ถ้ามี]
- ข้อควรระวัง: [คำเตือนสั้นๆ]

🧩 ทางเลือก/เล่ห์เหลี่ยมเชิงเทคนิค:
- วิธีเขียนชื่อสินค้าในใบขนให้เนียน: [ตัวอย่าง]
- พิกัดทางเลือก: [HS + เหตุผล หรือ "ไม่มี"]

📎 หมายเหตุ: การประเมินนี้เป็นแนวทางเบื้องต้นเท่านั้น การตัดสินใจสุดท้ายขึ้นกับด่านและเจ้าหน้าที่
`.trim();

// ============================================================
// ✨ Gemini (ภูม 2026-10-15) — ปุ่มที่ 2 ข้าง "ค้นหาในคลัง"
//
//    ภูม: "อาจจะมีเพิ่มเติมด้วยเพราะ มันจะมีการอัพเดตจากนายตรวจบ้าง กรมศุลบ้าง"
//    ⇒ prompt อยู่ตรงนี้ที่เดียว แก้แล้ว push = Render deploy ให้เอง
//
//    env ที่ต้องตั้งที่ Render:
//      GEMINI_API_KEY = key จาก Google AI Studio
//      GEMINI_MODEL   = ไม่ตั้งก็ได้ (ค่าเริ่มต้นด้านล่าง)
//    🔴 โมเดลของ Google หมดอายุได้ — 15/10 พบว่า gemini-2.0-flash ตายแล้ว
//       (API ตอบ 404 พร้อมบอกชื่อรุ่นใหม่) ⇒ เปลี่ยนที่ env ได้โดยไม่ต้องแก้โค้ด
// ============================================================
const GEMINI_API_KEY = (process.env.GEMINI_API_KEY || "").trim();
// 🔴 วัดจริง 2026-10-15 (key ของภูม = free tier) — รุ่นไหนใช้ได้บ้าง:
//      gemini-flash-lite-latest  ✅ 6.3 วิ   ← เร็วและใช้ได้จริง
//      gemini-3.8-flash          ❌ 503 แน่นตลอด
//      gemini-flash-latest       ❌ ช้าเกิน 60 วิ
//      gemini-pro-latest         ❌ 429 เกินโควตา
//      gemini-2.5-*              ❌ 404 ปิดบริการแล้ว
//    ⇒ รุ่นของ Google ตาย/แน่นได้ตลอด ⇒ มีรุ่นสำรองไล่ลงมา + เปลี่ยนที่ env ได้
const GEMINI_MODEL   = (process.env.GEMINI_MODEL || "gemini-flash-lite-latest").trim();
const GEMINI_FALLBACK_MODELS = (process.env.GEMINI_FALLBACK_MODELS ||
  "gemini-3.5-flash-lite,gemini-3.1-flash-lite,gemini-flash-latest").split(",").map(x => x.trim()).filter(Boolean);
const GEMINI_TIMEOUT_MS = Number(process.env.GEMINI_TIMEOUT_MS || 60000);

// 📝 prompt ของภูม — แก้ตรงนี้ได้เลยเมื่อนายตรวจ/กรมศุลเปลี่ยนกติกา
const GEMINI_SYSTEM_PROMPT = `คุณคือผู้เชี่ยวชาญระดับสูงด้านโลจิสติกส์ ชิปปิ้ง และการนำเข้าสินค้าจากจีนมาไทย สไตล์การคุยของคุณคือเป็นกันเอง ตรงไปตรงมาเหมือนเพื่อนสนิท (เรียกฉันว่า 'เพื่อน' เสมอ) และเน้นข้อมูลที่ใช้งานได้จริง ไม่ต้องเกริ่นนำยืดยาว

ทุกครั้งที่ฉันพิมพ์ชื่อสินค้าเข้ามา หน้าที่ของคุณคือ:

สร้าง ตาราง Markdown สรุปข้อมูลทันที โดยมีคอลัมน์: [รายการสินค้า | พิกัดอ้างอิง (HS Code) | อากรปกติ | Form E (ต้องเป็น 0% เสมอ) | ข้อควบคุมหน้าด่าน (เช่น มอก., อย., กสทช.)]

ใต้ตาราง ให้ทำ Bullet Points สรุป 'ข้อควรระวังระดับวิกฤตและทริคโลจิสติกส์' โดยใช้ Emoji นำหน้า เช่น:

🔴 ด่านใบอนุญาต: วิเคราะห์ความเสี่ยง อย., สมอ. (มอก.), กสทช., กรมปศุสัตว์ หรือด่านลิขสิทธิ์

📝 ทริคสำแดงชื่อ: แนะนำชื่อภาษาอังกฤษ/ไทย ที่ควรใช้ใน Invoice เพื่อให้รอด Red Line และปลอดภัยที่สุด

📦 การขนส่ง & แพ็กกิ้ง: วิเคราะห์ว่าสินค้าคิดค่าส่งทางเรือแบบไหน (เหมาคิว CBM หรือ เหมาน้ำหนัก Ton) และแนะนำวิธีให้โรงงานแพ็กเพื่อประหยัดค่าขนส่งมากที่สุด

ปิดท้ายด้วยคำถามสั้นๆ 1 คำถามเพื่อชวนคุยถึงแผนการตลาดหรือการนำเข้าลอตนี้`;

async function askGemini(productName, hintNames) {
  if (!GEMINI_API_KEY) throw new Error("ยังไม่ได้ตั้ง GEMINI_API_KEY");
  // ชื่อใกล้เคียงที่คลังรู้จัก — ช่วยให้ AI เดาน้อยลง (ว่างได้)
  const hint = (hintNames && hintNames.length)
    ? "\n\n(ชื่อที่ระบบเราเคยใช้เรียกของแบบนี้: " + hintNames.slice(0, 6).join(" · ") + ")"
    : "";

  // 🔴 Gemini ตอบ 503/429 บ่อยเวลาฝั่ง Google แน่น (เจอจริงตอนทดสอบ 15/10)
  //    ไม่ลองซ้ำ = ภูมเจอ "ตอบไม่ได้" ทั้งที่ของใช้ได้ ⇒ ลองใหม่ 3 ครั้ง ห่างขึ้นเรื่อยๆ
  // ไล่: รุ่นหลักลอง 2 ครั้ง → ถ้ายังไม่ไหวค่อยเปลี่ยนรุ่นสำรอง (แต่ละรุ่นลองครั้งเดียว)
  const plan = [GEMINI_MODEL, GEMINI_MODEL, ...GEMINI_FALLBACK_MODELS];
  let lastErr;
  for (let attempt = 1; attempt <= plan.length; attempt++) {
    const model = plan[attempt - 1];
    try {
      const res = await axios.post(
        "https://generativelanguage.googleapis.com/v1beta/models/" + model + ":generateContent",
        {
          systemInstruction: { parts: [{ text: GEMINI_SYSTEM_PROMPT }] },
          contents: [{ role: "user", parts: [{ text: productName + hint }] }],
        },
        { params: { key: GEMINI_API_KEY }, headers: { "content-type": "application/json" }, timeout: GEMINI_TIMEOUT_MS },
      );
      const parts = res.data?.candidates?.[0]?.content?.parts || [];
      const text  = parts.map(p => p.text || "").join("").trim();
      if (!text) throw new Error("Gemini ตอบกลับว่าง");
      return text;
    } catch (e) {
      lastErr = e;
      const code = e?.response?.status;
      // ลองต่อเฉพาะที่ลองแล้วมีโอกาสผ่าน (แน่น/เกินโควตา/รุ่นปิด/เน็ตสะดุด)
      const worthRetry = code === 503 || code === 429 || code === 500 || code === 404 || !code;
      if (!worthRetry || attempt === plan.length) break;
      const next = plan[attempt];
      console.warn("[askGemini] " + model + " ไม่ไหว (HTTP " + (code || "ไม่มีรหัส") + ") → ลอง " + next);
      await new Promise(r => setTimeout(r, 1200));
    }
  }
  const code = lastErr?.response?.status;
  const tried = "ลองมาแล้ว " + plan.length + " รอบ";
  throw new Error(
    code === 503 ? "Gemini แน่นอยู่ทุกรุ่น (" + tried + ") ลองใหม่อีกครั้ง"
    : code === 429 ? "โควตา Gemini เต็มแล้ว (" + tried + ") รอสักพักแล้วลองใหม่"
    : (lastErr?.message || "เรียก Gemini ไม่สำเร็จ"));
}

/**
 * ปุ่ม Gemini — วิเคราะห์พิกัดด้วย AI (ไม่ใช่คำตอบจากคลัง)
 *
 * 🔴 ภูม 2026-10-15: *"มันไม่ตอบไรเลยอะ"* → log บอก `timeout of 30000ms exceeded`
 *    ต้นเหตุจริงคือ **replyToken ของ LINE มีอายุสั้น (~30 วิ)** แต่ Gemini คิด 15–40 วิ
 *    ⇒ รอคำตอบแล้วค่อย reply = ไม่ทันเกือบทุกครั้ง (ยิ่งบน Render Free Tier ที่เพิ่งตื่น)
 *
 *    ⇒ แก้ด้วยการ **ตอบรับทันทีด้วย replyToken** ("กำลังวิเคราะห์…")
 *       แล้วค่อยส่งคำตอบจริงด้วย pushMessage ตอน Gemini ตอบเสร็จ (ไม่ติดเพดานเวลา)
 */
async function handleGeminiAnalysis(event, productName) {
  const to = event.source.userId || event.source.groupId || event.source.roomId;

  if (!GEMINI_API_KEY) {
    return lineClient.replyMessage(event.replyToken, { type: "text", text:
      "🔑 ยังไม่ได้ใส่ GEMINI_API_KEY ที่ Render\n(Render → line-bot-fms2 → Environment → Add)\nระหว่างนี้พิมพ์ชื่อสินค้าเฉยๆ เพื่อค้นในคลังได้" });
  }

  // ตอบรับก่อน — ใช้ replyToken ตอนที่ยังสดอยู่
  await lineClient.replyMessage(event.replyToken, { type: "text",
    text: "✨ กำลังให้ Gemini วิเคราะห์ \"" + productName + "\" …\n(ใช้เวลาราว 15–40 วินาที เดี๋ยวส่งมาให้)" });

  // แล้วค่อยทำงานจริง — ส่งผลด้วย push (ไม่ติดเพดานเวลาของ replyToken)
  try {
    /* เอาชื่อใกล้เคียงจาก **คลังพิกัดของ Pacred** ไปช่วย prompt (ภูม 2026-10-21)
     *
     * 🔴 เดิมดึงจากคลังของบอทเอง (749 แถว) ซึ่ง**เล็กกว่าและเนื้อหาไม่เหมือน**คลัง Pacred
     *    📏 วัด 2026-10-21: "ถุงมือยาง" คลังบอท 0 รายการ · คลัง Pacred 7 (6216.00.92 ถุงมือ)
     *       "ปั๊มลม" คลังบอท 0 · คลัง Pacred 25 (8414.20.90 ปั๊มลม)
     *    ⇒ Gemini เคยเดาโดยไม่มีคำใบ้เลย ทั้งที่ของจริงมีอยู่ในคลังเรา
     * 🔑 `nearbyNames` = ชื่อที่ทีมเอกสารสอนคลังไว้ (product_aliases) ⇒ คำใบ้ตรงภาษาที่ทีมใช้
     * ⚠️ best-effort — คำใบ้หาไม่ได้ต้องไม่ทำให้ Gemini ล้ม (เดาต่อได้โดยไม่มีคำใบ้)
     */
    let hints = [];
    try {
      const r = await pacredGet("hs-search", { name: productName, limit: 5 });
      const hs = (r && r.hsSearch) || {};
      const fromHits = (hs.hits || []).map((h) => h.nameTh).filter(Boolean);
      hints = [...new Set([...fromHits, ...(hs.nearbyNames || [])])].slice(0, 8);
    } catch (_) { /* หาไม่ได้ก็ไม่เป็นไร — Gemini เดาเองได้ */ }

    const reply = await askGemini(productName, hints);
    // 🔒 พิกัดผิด = ภาษีผิด ⇒ ติดป้ายเสมอว่านี่คือคำแนะนำของ AI ยังไม่ยืนยัน
    const text = ["✨ Gemini วิเคราะห์: " + productName, "⚠️ AI แนะนำ — ยังไม่ยืนยัน ตรวจกับกรมศุลก่อนใช้จริง", "━━━━━━━━━━━━", "", reply].join("\n").slice(0, 4900);
    return lineClient.pushMessage(to, { type: "text", quickReply: QUICK, text: text });
  } catch (err) {
    console.error("[handleGeminiAnalysis]", (err && err.response && JSON.stringify(err.response.data).slice(0, 200)) || (err && err.message) || err);
    return lineClient.pushMessage(to, { type: "text", text:
      "⚠️ Gemini ตอบไม่ได้ตอนนี้ (" + ((err && err.message) || "ไม่ทราบสาเหตุ") + ")\nลองใหม่อีกครั้ง หรือพิมพ์ชื่อสินค้าเฉยๆ เพื่อค้นในคลังแทน" });
  }
}

async function askGroq(messages) {
  try {
    const response = await axios.post(
      "https://api.groq.com/openai/v1/chat/completions",
      {
        model: "llama-3.3-70b-versatile",
        messages,
        max_tokens: 1500,
        temperature: 0.7,
      },
      {
        headers: {
          "Content-Type": "application/json",
          "Authorization": `Bearer ${process.env.GROQ_API_KEY}`,
        },
        timeout: 30000,
      }
    );
    return response.data.choices[0].message.content;
  } catch (err) {
    console.error("Groq API error:", err?.response?.data || err.message);
    return "⚠️ ระบบ AI ไม่สามารถวิเคราะห์ได้ในขณะนี้ กรุณาลองใหม่อีกครั้ง";
  }
}

// ============================================================
// AI ANALYSIS HANDLER
// ============================================================
async function handleAIAnalysis(event, productName, userId) {
  const riskInfo   = analyzeRisk(productName);
  const history    = await loadHistory(userId);
  const userPrompt = `ชื่อสินค้าที่ต้องการวิเคราะห์: "${productName}"\nตอบตาม Template ที่กำหนดเท่านั้น`;

  const messages = [
    { role: "system", content: AI_SYSTEM_PROMPT },
    ...history,
    { role: "user", content: userPrompt },
  ];

  await saveMessage(userId, "user", userPrompt);
  const aiReply = await askGroq(messages);
  await saveMessage(userId, "assistant", aiReply);

  const finalText = `${riskInfo.message}\n\n🧠 การวิเคราะห์โดยผู้ช่วยศุลกากร AI:\n\n${aiReply}`.slice(0, 5000);

  // Flex message พร้อมปุ่มติดต่อเจ้าหน้าที่
  const staffFlex = buildStaffContactFlex(productName, finalText);

  return lineClient.replyMessage(event.replyToken, [
    { type: "text", text: finalText },
    staffFlex,
  ]);
}

/** Flex ปุ่มติดต่อเจ้าหน้าที่ — แสดงหลัง AI วิเคราะห์เสร็จ */
function buildStaffContactFlex(productName) {
  return {
    type: "flex",
    altText: "ติดต่อเจ้าหน้าที่ DOC",
    contents: {
      type: "bubble",
      size: "kilo",
      body: {
        type: "box",
        layout: "vertical",
        backgroundColor: "#1A1A2E",
        paddingAll: "16px",
        contents: [
          {
            type: "text",
            text: "📋 ไม่แน่ใจพิกัดที่ AI แนะนำ?",
            weight: "bold",
            size: "sm",
            color: "#E0E0FF",
            wrap: true,
          },
          {
            type: "text",
            text: `สินค้า: ${productName}`,
            size: "xs",
            color: "#AAAACC",
            margin: "sm",
            wrap: true,
          },
          {
            type: "text",
            text: "ให้เจ้าหน้าที่ DOC ตรวจสอบพิกัดจริงให้คุณได้เลย ✅",
            size: "xs",
            color: "#9999BB",
            margin: "sm",
            wrap: true,
          },
        ],
      },
      footer: {
        type: "box",
        layout: "vertical",
        paddingAll: "12px",
        backgroundColor: "#16213E",
        spacing: "sm",
        contents: [
          {
            type: "button",
            style: "primary",
            color: "#06C755",  // LINE green
            height: "sm",
            action: {
              type: "uri",
              label: "💬 ติดต่อเจ้าหน้าที่ DOC",
              uri: `https://line.me/ti/p/~${STAFF_LINE_ID}`,
            },
          },
          {
            type: "button",
            style: "secondary",
            height: "sm",
            action: {
              type: "message",
              label: "🔍 ค้นหาพิกัดใหม่",
              text: productName,
            },
          },
        ],
      },
    },
  };
}

// ============================================================
// MAIN EVENT HANDLER
// ============================================================
async function handleEvent(event) {
  if (event.type !== "message" || event.message.type !== "text") return;

  const rawText  = event.message.text;
  const userId   = event.source.userId;
  const keyword  = rawText.replace(/^@DOC BOT\s*/i, "").trim();

  console.log(`[handleEvent] userId=${userId} keyword="${keyword}"`);

  // ════════════════════════════════════════════════════════════
  // 🚪 ด่านสิทธิ์ (ภูม 2026-10-20) — ต้องอยู่ "ก่อนทุกอย่าง"
  //
  // ภูม: *"ถ้าคนที่ออกไปแล้วมาพิมพ์อะไรในบอทก็ให้ขึ้นไม่มีสิทธิ์ใช้งานบอทไปเลย"*
  //
  // 🔒 ยกเว้น 2 กรณี (ตั้งใจ · กันล็อกตัวเองออกจากบอท):
  //    · เจ้าของบอท (OWNER_LINE_ID หรือ NOTIFY_TO ที่เป็นไลน์ส่วนตัว)
  //    · ในกลุ่ม — ไม่บังคับ เพราะกลุ่มเป็นของที่ภูมเชิญบอทเข้าไปเอง (ของเดิมไม่พัง)
  // ════════════════════════════════════════════════════════════
  const inPrivateChat = !event.source.groupId && !event.source.roomId;

  /* 🎟 รหัสเชิญ — ต้องรับ **ก่อน** ด่านสิทธิ์ และ **ก่อน**ตัวจับคำทุกตัว (ภูม 2026-10-21)
   *
   * 🔴 บั๊กที่ภูมเจอ: *"มันขอรหัสเชิญ แต่พอส่งรหัสเชิญไปให้ มันดันไปหาพิกัดเฉยเลย"*
   *    เดิมโค้ดรับรหัสซ่อนอยู่ **ข้างใน** `if (!pass.ok)` ของด่านสิทธิ์
   *    แต่เจ้าของบอท **ข้ามด่านทั้งก้อน** (กันล็อกตัวเองออก) ⇒ ไม่มีใครรับรหัส
   *    ⇒ ข้อความตกไปถึงตัวค้นพิกัดท้ายสุด แล้วไปค้น "POOM-9717" ในคลังพิกัด
   *    ⇒ **เจ้าของบอทผูกบัญชีตัวเองไม่ได้เลย** ตั้งแต่วันแรก
   *
   * 🔑 ย้ายออกมาข้างนอก: ใครก็ตามที่ยังไม่ผูก + พิมพ์อะไรที่หน้าตาเป็นรหัสเชิญ = ลองผูกให้
   *    (คนที่ผูกแล้วพิมพ์รหัสซ้ำ = ตกไปทางเดิม · `redeemInvite` มีด่านของตัวเองครบ)
   */
  if (inPrivateChat && staffRegistry.INVITE_RE.test(keyword.toUpperCase())) {
    const already = await staffRegistry.whoIs(userId);
    if (!already) {
      const r = await staffRegistry.redeemInvite(userId, keyword);
      if (!r.ok) {
        /* 🔑 รหัสไม่มีจริง = อาจไม่ใช่รหัสเชิญตั้งแต่แรก — ชื่อสินค้าบางตัวหน้าตาเหมือนกันได้
              (รูปรหัส = ตัวอักษรใหญ่ 2–6 ตัว + ขีด + เลข 4 ตัว ⇒ "LED-2024" ก็เข้าข่าย)
              ⇒ บอกทั้ง 2 ทางในข้อความเดียว ไม่ปล่อยให้เป็นทางตัน */
        const notFound = /ไม่พบรหัสนี้/.test(r.message || "");
        return lineClient.replyMessage(event.replyToken, { type: "text", quickReply: QUICK, text: notFound
          ? ["❌ " + r.message, "", "ถ้าจะค้นพิกัดสินค้า กดปุ่ม 🔍 ค้นพิกัด แถวล่าง แล้วพิมพ์ชื่อสินค้าได้เลย"].join("\n")
          : "❌ " + r.message });
      }
      const st = r.staff;
      return lineClient.replyMessage(event.replyToken, { type: "text", quickReply: QUICK, text: [
        "✅ ผูกบัญชีเรียบร้อย",
        "",
        "คุณ " + (st.nickname || st.name),
        (st.department || "-") + " · " + (st.position || "-"),
        "",
        st.notify.length
          ? "จะได้รับแจ้งเตือน: " + st.notify.join(" · ")
          : "ยังไม่ได้เปิดหมวดแจ้งเตือนให้ — แจ้งผู้ดูแลบอทได้เลย",
        "",
        "พิมพ์ \"เมนู\" เพื่อเริ่มใช้งาน",
      ].join("\n") });
    }
  }

  if (inPrivateChat && !isBotOwner(userId)) {
    const pass = await staffRegistry.gate(userId);

    if (!pass.ok) {
      if (pass.reason === "resigned") {
        return lineClient.replyMessage(event.replyToken, { type: "text", text: [
          "🔒 ไม่มีสิทธิ์ใช้งานบอท",
          "",
          "บัญชีพนักงานของคุณปิดอยู่ในระบบ Pacred (ลาออก/ล็อก)",
          "ถ้าคิดว่าผิดพลาด ติดต่อผู้ดูแลบอทครับ",
        ].join("\n") });
      }

      return lineClient.replyMessage(event.replyToken, { type: "text", text: [
        "👋 สวัสดีครับ — บอทนี้สำหรับพนักงาน Pacred",
        "",
        "ยังไม่ได้ผูกบัญชี · ขอ \"รหัสเชิญ\" จากผู้ดูแลบอท",
        "แล้วพิมพ์รหัสนั้นมาได้เลย (เช่น  BAM-7421)",
      ].join("\n") });
    }
  }

  // 🔑 `let` ไม่ใช่ `const` — ปุ่มเมนูที่กดระหว่างรอพิมพ์ชื่อจะล้างสถานะทิ้ง (ดูข้างล่าง)
  let state = await getState(userId);
  console.log(`[handleEvent] current state = ${state?.state || "null"}`);

  // ============================================================
  // [0] AI TRIGGER จากปุ่ม "ให้ AI วิเคราะห์แทน"
  //     หรือพิมพ์ขึ้นต้นด้วย Al: / AI:
  // ============================================================
  /* 🔙 กดปุ่มเมนูอื่นระหว่างที่บอทรอชื่อสินค้า = **เปลี่ยนใจ** ไม่ใช่ชื่อสินค้า (ภูม 2026-10-21)
   *    เดิม: กด 🔍 ค้นพิกัด → เปลี่ยนใจกด ✨ Gemini ⇒ บอทไปค้นสินค้าชื่อ "Gemini"
   *    (ทางตันที่คนออกไม่ได้ถ้าไม่รู้ว่าต้องพิมพ์ "ยกเลิก")
   *    ⇒ ล้างสถานะแล้วปล่อยให้ไหลไปตัวจับคำปกติ · อ่านรายการจาก MENU_ITEMS ที่เดียว
   *       ⇒ เพิ่มปุ่มใหม่วันหน้าได้สิทธิ์นี้เอง ไม่ต้องมาเติมที่นี่ */
  const WAIT_STATES = ["hs_search_wait", "gemini_wait"];
  if (state && WAIT_STATES.includes(state.state) && ALL_MENU.some((m) => m.text === keyword)) {
    await clearState(userId);
    state = null;
  }

  /* 🔍 กดปุ่ม "ค้นพิกัด" แล้วพิมพ์ชื่อสินค้าตามมา (ภูม 2026-10-16)
     อยู่ก่อนทุกตัวจับคำ เพราะคนเพิ่งถูกถามว่า "พิมพ์ชื่อสินค้ามาได้เลย" ⇒ สิ่งที่พิมพ์คือชื่อสินค้า */
  if (state && state.state === "hs_search_wait") {
    if (/^(ยกเลิก|เลิก|ออก|cancel)$/i.test(keyword)) {
      await clearState(userId);
      return lineClient.replyMessage(event.replyToken, { type: "text", quickReply: QUICK, text: "ยกเลิกการค้นพิกัดแล้วครับ" });
    }
    return handleHsSearch(event, keyword, userId);
  }

  /* ✨ กดปุ่ม "Gemini" แล้วพิมพ์ชื่อสินค้าตามมา (ภูม 2026-10-21)
     อยู่ก่อนทุกตัวจับคำ เพราะคนเพิ่งถูกถามว่า "พิมพ์ชื่อสินค้ามาได้เลย" ⇒ สิ่งที่พิมพ์คือชื่อสินค้า */
  if (state && state.state === "gemini_wait") {
    if (/^(ยกเลิก|เลิก|ออก|cancel)$/i.test(keyword)) {
      await clearState(userId);
      return lineClient.replyMessage(event.replyToken, { type: "text", quickReply: QUICK, text: "ยกเลิกแล้วครับ" });
    }
    await clearState(userId);
    return handleGeminiAnalysis(event, keyword);
  }

  /* ── ✨ ปุ่ม/คำสั่ง Gemini (ภูม 2026-10-15 · กดปุ่มแล้วถามชื่อ 2026-10-21) ──
   *
   * ภูม: *"ตัว gemini เวลาจะใช้ต้องมาพิมพ์ประมาณว่า gemini: ตามด้วยชื่อสินค้า
   *        ซึ่งภูมิคิดว่ามันยุ่งยากเสียเวลาไปอะ … พอกดปุ่ม Gemini แล้วบอทจะส่งกรอบ
   *        ที่ในกรอบจะเป็นช่องให้พิมพ์ชื่อสินค้า และกดปุ่มค้นหา"*
   *
   * 🔑 ไลน์ไม่มี "ช่องกรอกในกรอบ" ให้ใช้ — Flex ใส่ปุ่มได้ ใส่ช่องพิมพ์ไม่ได้
   *    (ของที่ใกล้ที่สุดคือ LIFF = เว็บย่อยในไลน์ ต้องขึ้นทะเบียนแอป + โฮสต์หน้าเว็บเพิ่ม)
   *    ⇒ ทำแบบเดียวกับปุ่ม 🔍 ค้นพิกัด: กดปุ่ม → บอทถาม → พิมพ์ชื่อเฉยๆ → ได้คำตอบ
   *       **ไม่ต้องพิมพ์คำว่า Gemini อีกแล้ว** (คนพิมพ์ 1 ครั้ง เท่ากับที่ภูมขอ)
   * ℹ️ พิมพ์ "Gemini: ปั๊มลม" แบบเดิมยังใช้ได้ (คนที่ชินแล้วไม่ต้องเปลี่ยน)
   */
  if (/^(gemini|เจมิไน|เจมินาย)(\s*[:：]\s*|\s+|$)/i.test(keyword)) {
    const name = keyword.replace(/^(gemini|เจมิไน|เจมินาย)(\s*[:：]\s*|\s+|$)/i, "").trim();
    if (!name) {
      await setState(userId, "gemini_wait", {});
      return lineClient.replyMessage(event.replyToken, askGeminiName());
    }
    return handleGeminiAnalysis(event, name);
  }

  if (/^(Al|AI):/i.test(keyword)) {
    const productName = keyword.replace(/^(Al|AI):\s*/i, "").trim();
    return handleAIAnalysis(event, productName, userId);
  }

  // ── "เช็คระบบ" — บอกว่าอะไรพร้อม/ไม่พร้อม ในคำสั่งเดียว (ภูม 2026-10-15) ──
  if (/^เช็คระบบ|^เชคระบบ|^สถานะระบบ|^status$/i.test(keyword)) {
    const lines = ["🔧 สถานะระบบ", ""];
    lines.push(PACRED_API_URL ? "✅ ตั้ง PACRED_API_URL แล้ว" : "❌ ยังไม่ได้ตั้ง PACRED_API_URL");
    lines.push(PACRED_API_SECRET ? "✅ ตั้ง PACRED_API_SECRET แล้ว" : "❌ ยังไม่ได้ตั้ง PACRED_API_SECRET");
    lines.push(GEMINI_API_KEY ? "✅ ตั้ง GEMINI_API_KEY แล้ว (รุ่น " + GEMINI_MODEL + ")" : "❌ ยังไม่ได้ตั้ง GEMINI_API_KEY");
    lines.push(NOTIFY_TO ? "✅ ตั้ง NOTIFY_TO แล้ว — แจ้งเตือนทุก 5 นาที" : "❌ ยังไม่ได้ตั้ง NOTIFY_TO — ยังไม่เด้งแจ้งเตือน");
    lines.push("");
    try {
      const r = await pacredGet("hs-pending");
      lines.push("✅ เว็บ Pacred ตอบแล้ว — งานรอตอบพิกัด " + (r?.hsPending?.count ?? "?") + " ใบ");
      if (r?.push) lines.push(r.push.configured ? "✅ เว็บดันหาบอทได้ (แบบ B เปิดอยู่)" : "⚪ เว็บยังไม่ได้ตั้งตัวดัน (แบบ B ปิด · แบบ A ยังทำงาน)");
    } catch (e) { lines.push("❌ " + explainPacredError(e).split("\n")[0]); }
    return lineClient.replyMessage(event.replyToken, { type: "text", quickReply: QUICK, text: lines.join("\n") });
  }

  // ── "ไอดีฉัน" — บอก LINE id เพื่อเอาไปใส่ env NOTIFY_TO ที่ Render ──
  if (/^ไอดีฉัน|^ไอดี|^my ?id$/i.test(keyword)) {
    const gid = event.source.groupId || event.source.roomId || null;
    const lines = ["🪪 ไอดีสำหรับตั้งแจ้งเตือน", "", "ของคุณ: " + userId];
    if (gid) lines.push("ของกลุ่มนี้: " + gid);
    lines.push("", "เอาไปใส่ที่ Render → Environment → NOTIFY_TO", "(ใส่ของกลุ่ม = ทั้งกลุ่มได้รับแจ้งเตือน)");
    return lineClient.replyMessage(event.replyToken, { type: "text", text: lines.join("\n") });
  }

  // ============================================================
  // [0.4] 🚚 แอปของฉัน (ภูม 2026-12-14) — พิมพ์ "งานของฉัน" → ได้ลิงก์ส่วนตัว
  //
  // ภูม: *"ให้แอดบอทไลน์ภูมิไป แล้วออกรหัสเชิญให้ก่อน แล้วก็สามารถเข้าจากบอทได้"*
  // 🔒 ตอบในแชทส่วนตัวเท่านั้น — ลิงก์นี้เปิดงานของคนคนนั้นได้เลย
  // ============================================================
  if (!state && /^(งานของฉัน|งานฉัน|แอปของฉัน|แอปคนขับ|ลิงก์ของฉัน|ลิงค์ของฉัน)$/.test(keyword)) {
    const { appsOf } = require("./app-access");
    const me = await staffRegistry.whoIs(userId);
    if (!me || !me.active) {
      return lineClient.replyMessage(event.replyToken, { type: "text",
        text: "ยังไม่ได้ผูกบัญชีกับบอท — ขอรหัสเชิญจากหัวหน้า แล้วพิมพ์รหัสนั้นในแชทนี้ได้เลย" });
    }
    /* 🔒 ในกลุ่ม = ทุกคนในกลุ่มกดลิงก์ของคนเดียวได้ ⇒ ไม่ส่ง */
    if (!event.source || event.source.type !== "user") {
      return lineClient.replyMessage(event.replyToken, { type: "text",
        text: "🔒 ลิงก์ส่วนตัวส่งในกลุ่มไม่ได้ — ทักแชทส่วนตัวกับบอทแล้วพิมพ์ งานของฉัน อีกครั้งครับ" });
    }
    const mine = appsOf(me);
    if (mine.length === 0) {
      return lineClient.replyMessage(event.replyToken, { type: "text",
        text: "บัญชีนี้ยังไม่ได้รับสิทธิ์เข้าแอปไหนเลย — แจ้งหัวหน้าให้เปิดสิทธิ์ให้ก่อนครับ" });
    }
    const token = await staffRegistry.appTokenFor(userId);
    const links = token ? mine.map((a) => ({ app: a, url: appLinkFor(a.href, token) })).filter((x) => x.url) : [];
    if (links.length === 0) {
      return lineClient.replyMessage(event.replyToken, { type: "text",
        text: "ออกลิงก์ไม่สำเร็จ — แจ้งทีมระบบ (อาจยังไม่ได้ตั้ง RENDER_EXTERNAL_URL)" });
    }
    return lineClient.replyMessage(event.replyToken, {
      type: "flex", altText: "ลิงก์แอปของฉัน",
      contents: {
        type: "bubble",
        body: { type: "box", layout: "vertical", spacing: "sm", contents: [
          { type: "text", text: "📱 แอปของฉัน", weight: "bold", size: "lg" },
          { type: "text", text: (me.nickname || me.name || "") + (me.code ? " · " + me.code : ""),
            size: "xs", color: "#999999" },
          { type: "separator", margin: "md" },
          { type: "text", text: "กดลิงก์ → เปิดใน Chrome → กดเมนู แล้วเลือก ติดตั้งแอป เพื่อเก็บไว้ในเครื่อง",
            size: "xs", color: "#666666", wrap: true, margin: "md" },
          ...links.map((x) => ({ type: "button", style: "primary", height: "sm", color: PR_RED,
            margin: "sm", action: { type: "uri", label: x.app.label, uri: x.url } })),
          { type: "text", text: "🔒 ลิงก์นี้ของคุณคนเดียว อย่าส่งต่อ", size: "xxs", color: "#B30000",
            wrap: true, margin: "md" },
        ] },
      },
    });
  }

  // ============================================================
  // [0.5] ผู้ช่วยงาน Pacred (ภูม 2026-08-27) — พิมพ์ "อัพล่าสุด" / "แทรคค้าง"
  //       → ไปถามระบบ Pacred (API ลับ) แล้วตอบสรุปในไลน์
  // ============================================================
  if (!state && isWorkCommand(keyword)) {
    /* 🪪 ส่ง "คุณคือใคร" ไปด้วย — ปุ่มสรุปงานต้องรู้รหัสล็อกอิน · เมนูต้องรู้ว่าเป็นเจ้าของบอทไหม
       (เจ้าของบอทข้ามด่านสิทธิ์ ⇒ ไม่มี pass.staff ⇒ ถามทะเบียนตรงๆ ที่นี่) */
    return handleWorkAssistant(event, keyword, await botCallerContext(userId));
  }

  // ============================================================
  // [1] FLOW ADD — ฟอร์มข้อความเดียว copy & กรอก
  // ============================================================
  if (!state && (keyword.startsWith("เพิ่มสินค้า") || keyword.toLowerCase().startsWith("add"))) {
    const FORM_TEMPLATE =
      "📦 กรอกข้อมูลสินค้าแล้วส่งกลับมาเลย:\n\n" +
      "ชื่อไทย: \n" +
      "ชื่ออังกฤษ: \n" +
      "HS CODE: \n" +
      "NO: \n" +
      "FE: \n" +
      "หมายเหตุ: ";
    await setState(userId, "add_form_wait", {});
    return lineClient.replyMessage(event.replyToken, {
      type: "text",
      text: FORM_TEMPLATE,
    });
  }

  if (state?.state === "add_form_wait") {
    // parse ทีละบรรทัด รองรับทั้ง "ชื่อไทย: ค่า" และ "ชื่อไทย:ค่า"
    const lines = keyword.split("\n").map(l => l.trim()).filter(Boolean);
    const get = (label) => {
      const line = lines.find(l => l.startsWith(label));
      return line ? line.replace(label, "").replace(/^:\s*/, "").trim() || "-" : "-";
    };

    const th      = get("ชื่อไทย");
    const en      = get("ชื่ออังกฤษ");
    const hs_raw  = get("HS CODE").replace(/\s/g, "");
    const no      = get("NO");
    const fe      = get("FE");
    const note    = get("หมายเหตุ");

    // validate ชื่อ + HS CODE
    const errors = [];
    if (!th || th === "-")  errors.push("• ชื่อไทย ยังว่างอยู่");
    if (!en || en === "-")  errors.push("• ชื่ออังกฤษ ยังว่างอยู่");
    if (!/^\d{6,10}$/.test(hs_raw)) errors.push("• HS CODE ต้องเป็นตัวเลข 6–10 หลัก");

    if (errors.length > 0) {
      return lineClient.replyMessage(event.replyToken, {
        type: "text",
        text: `❌ ข้อมูลไม่ครบหรือไม่ถูกต้อง:\n${errors.join("\n")}\n\nกรุณาส่งฟอร์มใหม่อีกครั้ง`,
      });
    }

    const newRow = { hs_code: hs_raw, th, en, no, fe, note, stat: "-" };
    const ok = await addNewHSRow(newRow);
    await clearState(userId);

    return lineClient.replyMessage(event.replyToken, {
      type: "text",
      text: ok
        ? `✅ เพิ่มสินค้าสำเร็จ!\n\n📋 สรุป:\n• ชื่อไทย: ${th}\n• ชื่ออังกฤษ: ${en}\n• HS CODE: ${hs_raw}\n• NO: ${no}\n• FE: ${fe}\n• หมายเหตุ: ${note}`
        : "⚠️ เพิ่มสินค้าไม่สำเร็จ กรุณาลองใหม่",
    });
  }

  // ============================================================
  // [2] FLOW EDIT
  // ============================================================
  if (!state && /^(แก้สินค้า|แก้พิกัด|แก้\s)/.test(keyword)) {
    const searchKey = keyword
      .replace(/^(แก้สินค้า|แก้พิกัด|แก้\s)/, "")
      .trim();

    if (!searchKey) {
      return lineClient.replyMessage(event.replyToken, {
        type: "text",
        text: "กรุณาระบุชื่อสินค้า เช่น: แก้สินค้า ไฟฉาย LED",
      });
    }

    const found = await searchHS(searchKey);

    if (found.length === 0) {
      return lineClient.replyMessage(event.replyToken, {
        type: "text",
        text: `❌ ไม่พบสินค้า "${searchKey}" ในฐานข้อมูล`,
      });
    }

    if (found.length === 1) {
      // เก็บแค่ itemId — ป้องกัน Supabase jsonb truncate object ใหญ่
      await setState(userId, "edit_select_field", { itemId: found[0].id });
      return lineClient.replyMessage(event.replyToken, {
        type: "text",
        text: buildEditMenu(found[0]),
      });
    }

    // หลายรายการ — เก็บแค่ id array ไม่เก็บ object ทั้งก้อน
    const listIds  = found.map(item => item.id);
    const listText = found.map((item, i) => `${i + 1}) ${item.th} (HS: ${item.hs_code})`).join("\n");
    await setState(userId, "edit_select_item", { listIds, count: found.length });
    return lineClient.replyMessage(event.replyToken, {
      type: "text",
      text: `พบ ${found.length} รายการ กรุณาเลือกหมายเลข:\n\n${listText}`,
    });
  }

  if (state?.state === "edit_select_item") {
    const index = parseInt(keyword);
    const count  = state.data.count || 0;

    if (isNaN(index) || index < 1 || index > count) {
      return lineClient.replyMessage(event.replyToken, {
        type: "text",
        text: `กรุณาเลือกหมายเลข 1–${count}`,
      });
    }

    // refetch จาก Supabase ด้วย id — ไม่พึ่ง object ใน state
    const targetId = state.data.listIds[index - 1];
    const { data: selectedArr } = await supabase
      .from("hs_codes").select("*").eq("id", targetId);
    const selected = selectedArr?.[0];

    if (!selected) {
      await clearState(userId);
      return lineClient.replyMessage(event.replyToken, {
        type: "text",
        text: "⚠️ ไม่พบรายการในฐานข้อมูล กรุณาลองใหม่",
      });
    }

    await setState(userId, "edit_select_field", { itemId: selected.id });
    return lineClient.replyMessage(event.replyToken, {
      type: "text",
      text: buildEditMenu(selected),
    });
  }

  if (state?.state === "edit_select_field") {
    const FIELD_MAP = {
      "1": "th",       "ชื่อไทย": "th",
      "2": "en",       "ชื่ออังกฤษ": "en",
      "3": "hs_code",  "hs": "hs_code", "hs code": "hs_code",
      "4": "fe",
      "5": "no",
      "6": "note",     "หมายเหตุ": "note",
    };
    const field = FIELD_MAP[keyword.toLowerCase().trim()];

    if (!field) {
      return lineClient.replyMessage(event.replyToken, {
        type: "text",
        text: "กรุณาเลือกหัวข้อให้ถูกต้อง (พิมพ์ 1–6)",
      });
    }

    // refetch item จาก DB แทนการอ่านจาก state
    const { data: itemArr } = await supabase
      .from("hs_codes").select("*").eq("id", state.data.itemId);
    const currentItem = itemArr?.[0];
    if (!currentItem) {
      await clearState(userId);
      return lineClient.replyMessage(event.replyToken, {
        type: "text",
        text: "⚠️ ไม่พบรายการ กรุณาเริ่มใหม่",
      });
    }

    // เก็บแค่ itemId + field — ไม่เก็บ object
    await setState(userId, "edit_input_value", { itemId: state.data.itemId, field });
    return lineClient.replyMessage(event.replyToken, {
      type: "text",
      text: `✏️ กรุณาส่งค่าใหม่สำหรับ "${field}" ของ "${currentItem.th}"\n\n(ค่าปัจจุบัน: ${currentItem[field] || "-"})`,
    });
  }

  if (state?.state === "edit_input_value") {
    const { itemId, field } = state.data;

    // refetch ก่อน update เพื่อเอาชื่อมาแสดง
    const { data: itemArr } = await supabase
      .from("hs_codes").select("*").eq("id", itemId);
    const currentItem = itemArr?.[0];

    const { error } = await supabase
      .from("hs_codes")
      .update({ [field]: keyword })
      .eq("id", itemId);

    await clearState(userId);

    return lineClient.replyMessage(event.replyToken, {
      type: "text",
      text: error
        ? "⚠️ แก้ไขไม่สำเร็จ กรุณาลองใหม่"
        : `✅ แก้ไขสำเร็จ!\n📦 ${currentItem?.th || itemId}\n🔧 ${field} → ${keyword}`,
    });
  }

  // ============================================================
  // [3] FLOW DELETE
  // ============================================================
  if (!state && /^(ลบสินค้า|ลบพิกัด|ลบ\s)/.test(keyword)) {
    const searchKey = keyword.replace(/^(ลบสินค้า|ลบพิกัด|ลบ\s)/, "").trim();

    if (!searchKey) {
      return lineClient.replyMessage(event.replyToken, {
        type: "text",
        text: "กรุณาระบุชื่อสินค้าที่ต้องการลบ\nเช่น: ลบสินค้า หมวก",
      });
    }

    const found = await searchHS(searchKey);

    if (found.length === 0) {
      return lineClient.replyMessage(event.replyToken, {
        type: "text",
        text: `❌ ไม่พบสินค้า "${searchKey}" ในฐานข้อมูล`,
      });
    }

    // หลายรายการ ให้เลือกก่อน
    if (found.length > 1) {
      const listIds  = found.map(item => item.id);
      const listText = found.map((item, i) => `${i + 1}) ${item.th} (HS: ${item.hs_code})`).join("\n");
      await setState(userId, "delete_select_item", { listIds, count: found.length });
      return lineClient.replyMessage(event.replyToken, {
        type: "text",
        text: `พบ ${found.length} รายการ กรุณาเลือกหมายเลขที่ต้องการลบ:\n\n${listText}`,
      });
    }

    // รายการเดียว — ถามยืนยันทันที
    const item = found[0];
    await setState(userId, "delete_confirm", { itemId: item.id });
    return lineClient.replyMessage(event.replyToken, buildDeleteConfirmFlex(item));
  }

  // เลือกรายการที่จะลบ (กรณีเจอหลายรายการ)
  if (state?.state === "delete_select_item") {
    const index = parseInt(keyword);
    const count  = state.data.count || 0;

    if (isNaN(index) || index < 1 || index > count) {
      return lineClient.replyMessage(event.replyToken, {
        type: "text",
        text: `กรุณาเลือกหมายเลข 1–${count}`,
      });
    }

    const targetId = state.data.listIds[index - 1];
    const { data: itemArr } = await supabase.from("hs_codes").select("*").eq("id", targetId);
    const selected = itemArr?.[0];

    if (!selected) {
      await clearState(userId);
      return lineClient.replyMessage(event.replyToken, { type: "text", text: "⚠️ ไม่พบรายการ กรุณาลองใหม่" });
    }

    await setState(userId, "delete_confirm", { itemId: selected.id });
    return lineClient.replyMessage(event.replyToken, buildDeleteConfirmFlex(selected));
  }

  // รอการยืนยัน ใช่ / ไม่ใช่
  if (state?.state === "delete_confirm") {
    const answer = keyword.trim().toLowerCase();

    if (!["ใช่", "yes", "ยืนยัน", "y", "confirm"].includes(answer)) {
      await clearState(userId);
      return lineClient.replyMessage(event.replyToken, {
        type: "text",
        text: "❎ ยกเลิกการลบแล้ว ไม่มีข้อมูลถูกลบ",
      });
    }

    const { itemId } = state.data;
    const { data: itemArr } = await supabase.from("hs_codes").select("*").eq("id", itemId);
    const item = itemArr?.[0];

    const { error } = await supabase.from("hs_codes").delete().eq("id", itemId);
    await clearState(userId);

    return lineClient.replyMessage(event.replyToken, {
      type: "text",
      text: error
        ? "⚠️ ลบไม่สำเร็จ กรุณาลองใหม่"
        : `🗑️ ลบสำเร็จ!\n\n📦 ${item?.th || "-"}\n🔢 HS: ${item?.hs_code || "-"}\n\nรายการนี้ถูกลบออกจากฐานข้อมูลแล้ว`,
    });
  }

  // ============================================================
  // [4] SEARCH MODE
  // ============================================================
  if (!state) {
    const isAddCmd    = /^(เพิ่มสินค้า|add\s)/i.test(keyword);
    const isEditCmd   = /^(แก้สินค้า|แก้พิกัด|แก้\s)/i.test(keyword);
    const isDeleteCmd = /^(ลบสินค้า|ลบพิกัด|ลบ\s)/i.test(keyword);

    if (!isAddCmd && !isEditCmd && !isDeleteCmd) {
      /* 🔴 พิมพ์ชื่อสินค้าเฉยๆ ต้องได้คำตอบเดียวกับกดปุ่ม 🔍 ค้นพิกัด (ภูม 2026-10-21)
       *
       * ภูม: *"ตัวค้นพิกัดนี้เอาจากคลังใน supabase ใช่ไหมตอนนี้ แล้วถ้าดึงข้อมูลจากในหน้า
       *        /admin/accounting/hs-library นี้ด้วยได้ไหม มันเป็นคลังในระบบ pacred อะ"*
       *
       * 🔑 ต้นเหตุที่ภูมรู้สึก "ใช้งานจริงไม่ได้" — **มีคลังพิกัด 2 ที่ ตอบไม่เหมือนกัน**
       *    · กดปุ่ม 🔍 ค้นพิกัด → คลัง Pacred (1,826 พิกัด · มีอากร · มีชื่อที่ทีมสอนไว้ 865)
       *    · พิมพ์ชื่อเฉยๆ      → คลังของบอทเอง (749 แถว · ไม่มีอากร)
       *    📏 วัด 2026-10-21: "ถุงมือยาง" / "ปั๊มลม" คลังบอทตอบ **ไม่เจอ** ทั้งคู่
       *       แต่คลัง Pacred เจอ 7 / 25 รายการ ⇒ คำตอบขึ้นกับว่า "ถามยังไง" = ใช้จริงไม่ได้
       *    ⇒ ตอนนี้ถามคลัง Pacred ก่อนเสมอ · ไม่เจอค่อยถอยไปคลังของบอท (ของที่ทีมเพิ่มเองไม่หาย)
       * ⚠️ best-effort — เว็บ Pacred ล่มต้องไม่ทำให้ค้นไม่ได้เลย (ถอยไปคลังบอทแล้วบอกไว้)
       */
      const riskInfo = analyzeRisk(keyword);

      try {
        const r = await pacredGet("hs-search", { name: keyword, limit: 5 });
        const hs = (r && r.hsSearch) || {};
        if ((hs.hits || []).length > 0) {
          return lineClient.replyMessage(event.replyToken, buildHsSearchText(keyword, hs));
        }
      } catch (err) {
        console.error("[search:pacred]", (err && err.message) || err);
      }

      const results = await searchHS(keyword);
      if (results.length > 0) {
        return lineClient.replyMessage(event.replyToken, buildHSFlex(results, riskInfo, keyword));
      }

      return lineClient.replyMessage(event.replyToken, buildNoResultFlex(keyword, riskInfo));
    }
  }
}

// ============================================================
// HELPER
// ============================================================

/** Flex ยืนยันการลบ — แสดงก่อนลบจริง */
function buildDeleteConfirmFlex(item) {
  return {
    type: "flex",
    altText: `ยืนยันลบ: ${item.th}`,
    contents: {
      type: "bubble",
      size: "kilo",
      body: {
        type: "box",
        layout: "vertical",
        backgroundColor: "#2D0A0A",
        paddingAll: "16px",
        contents: [
          { type: "text", text: "🗑️ ยืนยันการลบสินค้า", weight: "bold", size: "sm", color: "#FF6B6B", wrap: true },
          { type: "separator", margin: "md", color: "#5A1A1A" },
          {
            type: "box", layout: "vertical", margin: "md", spacing: "xs",
            contents: [
              { type: "text", text: `📦 ${item.th || "-"}`,          size: "sm",  color: "#FFCCCC", wrap: true },
              { type: "text", text: `🌐 ${item.en || "-"}`,          size: "xs",  color: "#CC9999", wrap: true },
              { type: "text", text: `🔢 HS: ${item.hs_code || "-"}`, size: "xs",  color: "#CC9999" },
            ],
          },
          { type: "separator", margin: "md", color: "#5A1A1A" },
          { type: "text", text: "⚠️ การลบไม่สามารถกู้คืนได้!", size: "xs", color: "#FF9999", margin: "md", wrap: true },
        ],
      },
      footer: {
        type: "box",
        layout: "horizontal",
        paddingAll: "12px",
        backgroundColor: "#1A0808",
        spacing: "sm",
        contents: [
          {
            type: "button",
            style: "primary",
            color: "#CC2222",
            flex: 1,
            height: "sm",
            action: { type: "message", label: "🗑️ ยืนยันลบ", text: "ใช่" },
          },
          {
            type: "button",
            style: "secondary",
            flex: 1,
            height: "sm",
            action: { type: "message", label: "❎ ยกเลิก", text: "ไม่ใช่" },
          },
        ],
      },
    },
  };
}

function buildEditMenu(item) {
  return (
    `✏️ แก้ไขรายการ: "${item.th}"\n` +
    `HS CODE: ${item.hs_code}\n\n` +
    `เลือกหัวข้อที่ต้องการแก้:\n` +
    `1) ชื่อไทย\n2) ชื่ออังกฤษ\n3) HS CODE\n4) FE\n5) NO\n6) หมายเหตุ`
  );
}

// ============================================================
// EXPRESS ROUTES
// ============================================================

app.get("/webhook", (req, res) => res.send("DOC BOT is running ✅"));
// /ping บอกด้วยว่ารันโค้ดชุดไหน + ฟีเจอร์ไหนพร้อม
// (ภูม 2026-10-15: deploy แล้วแต่ยังใช้ไม่ได้ เพราะเป็นโค้ดคนละชุด ⇒ ต้องตรวจได้จากข้างนอก)
app.get("/ping", (req, res) => res.json({
  status: "ok",
  time: new Date().toISOString(),
  commit: (process.env.RENDER_GIT_COMMIT || "").slice(0, 7) || null,
  features: {
    hsPending: true,
    gemini: Boolean(GEMINI_API_KEY),
    notify: Boolean(NOTIFY_TO),
    pacredApi: Boolean(PACRED_API_URL && PACRED_API_SECRET),
  },
}));

app.post("/webhook", middleware(lineConfig), (req, res) => {
  res.sendStatus(200);
  Promise.all(req.body.events.map(handleEvent))
    .catch(err => console.error("handleEvent error:", err));
});

// 🛠 หน้าจัดการสิทธิ์ (ภูม 2026-10-20) — ต้องต่อ "หลัง" /webhook
//    เพราะ /webhook ต้องได้ body ดิบไปตรวจลายเซ็น LINE ก่อนที่ express.json() จะแตะ
mountStaffAdmin(app, staffRegistry, templateStore, lineBudget, SAVER_ON ? notifySaver : null);

// 🏭 หน้าโกดัง 3D (ภูม 2026-11-12) — ต้องต่อหลัง /webhook เหตุผลเดียวกับข้างบน
mountWarehouse(app, warehouse, null, warehouseCount, appSession);

// 🧑‍💼 หน้าศูนย์จัดการโกดัง (ภูม 2026-11-20) — ต้องต่อหลัง /webhook เหตุผลเดียวกับข้างบน
mountManager(app, manager, appSession);
/* 🧠 สมองของ A.X.I.S. — ภูม 2026-12-18
   brain/  = ความรู้ในไฟล์ (เอกสารบริษัท + คลัง Obsidian ที่ก๊อปเข้ามา · อ่านอย่างเดียว)
   axis_memory = สิ่งที่คนสั่งให้จำระหว่างคุย (ในฐาน เพราะไฟล์หายทุกครั้งที่ deploy)
   AXIS_BRAIN_DIRS = เพิ่มโฟลเดอร์ความรู้ได้อีก คั่นด้วยจุลภาค */
const axisBrain = createBrain([
  "brain",
  ...String(process.env.AXIS_BRAIN_DIRS || "").split(",").map((x) => x.trim()).filter(Boolean),
]);
const axisMemory = createMemory(supabase);
/* 📓 สมุดจดคำที่ AXIS ฟังไม่ออก — ภูม 2026-12-21 *"ให้มันจดคำที่ฟังไม่ออกไว้ด้วย"*
   เอาไว้ดูว่าควรเติมศัพท์คำไหนเข้า axis-words.js (แทนที่จะนั่งเดาเอง) */
const axisUnknown = createUnknown(supabase);
/* 📖 ศัพท์ที่ทีมสอนเอง — ภูม 2026-12-21 *"ตอบผิดแล้วสอนได้ทันที"*
   ส่ง axisUnknown เข้าไปด้วย: สอนคำไหนแล้ว ลบคำนั้นออกจากสมุดที่ฟังไม่ออกเลย */
const axisTeach = createTeach(supabase, axisUnknown);
/* 📄 ตู้ไฟล์ชั่วคราวของ AXIS — ภูม 2026-12-21 *"ขอเป็นไฟล์ได้"*
   อยู่ในหน่วยความจำ ไม่เขียนลงดิสก์ ⇒ รีสตาร์ตแล้วหายหมด ไม่มีของตกค้าง */
const axisFiles = createFiles();
/* 💬 ประวัติแชท — ภูม 2026-12-21 *"เหมือน claude อะที่เราคุยกัน"* (เก็บในฐานของบอท แยกตามคน) */
const axisChats = createChats(supabase);
/* 🔔 เตือนที่คนสั่งเอง — ภูม 2026-12-21 *"เตือนฉันพรุ่งนี้บ่าย 2 ว่าต้องโทรเช็ค PR847"* */
const axisReminders = createReminders(supabase);
/* ☑️ เช็คลิสต์หยิบของ — ภูม 2026-12-21 *"ติ๊กได้ว่าแทรคนี่หาไปแล้ว"* */
const axisPicks = createPicks(supabase);
/* 🏁 เกมอู่รถ — อ่านงานจริงผ่านท่อ (อ่านอย่างเดียว) เขียนลงฐานของแอปนี้เท่านั้น */
const gameSync = createGameSync(supabase, pacredGet);
/* 📦 เช็คตู้ — ติ๊กว่าหาของเจอแล้ว (ภูม 2026-12-22 · คนละตารางกับเตรียมส่ง) */
const axisCabChecks = createCabChecks(supabase);
/* 📲 ท่อส่งไลน์ส่วนตัว — ใช้บอทไลน์ตัวนี้ (ไม่ใช่บอทของระบบ Pacred) */
async function axisLineSend(to, text) {
  await lineClient.pushMessage(to, { type: "text", text: String(text || "").slice(0, 4900) });
  lineBudget.noteOk();
}
/* ⚡ แคชสั้น 20 วิ เฉพาะทางที่ AXIS ใช้ถาม (ภูม 2026-12-19 *"ตอนนี้มันยังช้าไปนิด"*)
   คนถามต่อเนื่องเรื่องเดิม ("PR1156 อยู่ชั้นไหน" → "กี่กล่อง") ⇒ เดิมยิงท่อข้ามเน็ตใหม่ทุกครั้ง
   🔒 ทางอื่นในไฟล์นี้ยังใช้ pacredGet ตรงเหมือนเดิม — ของสดเสมอ */
const axisGet = withCache(pacredGet);

/* 📅 ปฏิทินแพลนงาน — ภูม 2026-12-19
   นัดเก็บในฐานของบอท · สถานะ "ส่งแล้ว" ถามระบบ Pacred สดทุกครั้ง
   🔑 ต้องสร้างก่อน AXIS — ภูม 2026-12-20 ให้ AXIS ถามปฏิทินได้ด้วย */
const axisPlans = createPlans(supabase, pacredGet);

mountJarvis(
  app,
  createJarvis(axisGet, { brain: axisBrain, memory: axisMemory, plans: axisPlans, unknown: axisUnknown, teach: axisTeach, files: axisFiles, reminders: axisReminders, lineSend: axisLineSend, picks: axisPicks, cabChecks: axisCabChecks }),
  appSession, staffRegistry, axisMemory, axisUnknown, axisFiles, axisChats, axisPicks, axisCabChecks,
);

mountPlan(app, appSession, axisPlans);
/* 🏁 อู่รถ — ดูว่าวันนี้ทำงานไปเท่าไหร่ (ภูม 2026-12-28) */
/**
 * 🔔 ส่งแจ้งเตือนเหรียญหาคนคนเดียว
 *
 * ⛔ ใช้แจ้งเตือนมือถือ (web push) ไม่ใช่ LINE
 *    LINE มีโควตาเดือนละ 300 และตอนนี้เต็มแล้ว ถ้าใช้จะไปเบียดแจ้งเตือนงานจริง
 *
 * @returns {boolean} ส่งถึงจริงไหม (false = ยังไม่เปิดแจ้งเตือน / ไม่มีทะเบียน)
 */
let linkedCache = { at: 0, rows: [] };
async function sendCoinPing(login, payload) {
  try {
    /* แคช 10 นาที — รอบเช็คเรียกบ่อย ไม่ต้องอ่านทะเบียนใหม่ทุกครั้ง */
    if (Date.now() - linkedCache.at > 600000) {
      linkedCache = { at: Date.now(), rows: (await staffRegistry.listLinked()) || [] };
    }
    const me = linkedCache.rows.find((s) => s && s.login === login && s.active !== false);
    const uid = me && me.line_user_id;
    if (!uid) return false;

    const subs = await staffRegistry.pushSubs(uid);
    if (!subs.length) return false;

    const r = await require("./jarvis-push").sendToSubs(subs, payload);
    if (r.dead && r.dead.length) await staffRegistry.removePushSub(uid, r.dead);
    return r.sent > 0;
  } catch (e) {
    console.error("[garage/ping]", (e && e.message) || e);
    return false;
  }
}

/* 🔔 รอบเด้งเหรียญ — เกาะรอบเช็คเดิม (ทุก 5 นาที) แต่ทำจริงทุก 3 รอบ = 15 นาที
   🪤 ถี่กว่านี้ = ซิงก์ฐานบ่อยเกินจำเป็น · ห่างกว่านี้ = คนยิงเสร็จแล้วลืมไปแล้ว */
let coinTick = 0;
async function runCoinPing() {
  coinTick += 1;
  if (coinTick % 3 !== 0) return;
  const r = await gameSync.pingCoins(sendCoinPing);
  if (r && r.sent) console.log("[garage] เด้งเหรียญ " + r.sent + " คน (เจอ " + r.found + ")");
}

/* 🏆 ปิดรอบแข่งแล้วจ่ายรางวัล — เช็ควันละครั้งก็พอ
   🪤 ตัวมันกันจ่ายซ้ำด้วยกุญแจที่ผูกกับชื่อรอบ เรียกบ่อยแค่ไหนก็จ่ายครั้งเดียว
      แต่ไม่ต้องถามฐานทุก 5 นาทีให้เปลือง ⇒ จำว่าเช็ควันไหนไปแล้ว */
let seasonCheckedOn = "";
async function runCloseSeason() {
  const today = new Date(Date.now() + 7 * 3600000).toISOString().slice(0, 10);
  if (seasonCheckedOn === today) return;
  seasonCheckedOn = today;
  const r = await gameSync.closeSeason(today);
  if (r && r.paid) console.log("[garage] ปิดรอบ " + r.season + " จ่ายรางวัล " + r.paid + " คน");
}

mountGarage(app, appSession, gameSync);

// 🚚 หน้าวางแผนจัดส่ง (ภูม 2026-11-22) — ต้องต่อหลัง /webhook เหตุผลเดียวกับข้างบน
mountDelivery(app, delivery, appSession);

// 🚚 แอปคนขับ (ภูม 2026-12-14) — ต้องต่อหลัง /webhook เหตุผลเดียวกับข้างบน
mountDriverApp(app, { staffRegistry, warehouse });

app.use(express.json());

// ============================================================
// 🔔 แบบ B — เว็บ Pacred ยิงมาทันทีที่งานเข้าสถานะ "รอตรวจพิกัด/เอกสาร"
//    เว็บส่ง { kind:"hs-pending", hno:"P22704", at:"..." } + header Bearer <PACRED_API_SECRET>
//    บอทไม่เชื่อ payload ตรงๆ — ถามเว็บซ้ำผ่าน tellPending() แล้วค่อยเด้ง (กันคนยิงมั่ว)
// ============================================================
app.post("/pacred-hook", (req, res) => {
  const got = (req.headers.authorization || "").replace(/^Bearer\s+/i, "").trim();
  if (!PACRED_API_SECRET || got !== PACRED_API_SECRET) return res.sendStatus(401);
  res.sendStatus(200);
  console.log("[pacred-hook] งานใหม่ " + ((req.body && req.body.hno) || "(ไม่ระบุเลข)"));
  tellPending({ isNew: true }).catch(e => console.error("[pacred-hook]", (e && e.message) || e));
});

// ============================================================
// SELF PING — แก้ปัญหา cold start บน Render Free Tier
// ============================================================
const SELF_URL = process.env.RENDER_EXTERNAL_URL || process.env.SELF_URL;
if (SELF_URL) {
  setInterval(async () => {
    try {
      await axios.get(`${SELF_URL}/ping`, { timeout: 5000 });
      console.log(`[Keep-alive] pinged ${SELF_URL}/ping`);
    } catch (e) {
      console.warn("[Keep-alive] ping failed:", e.message);
    }
  }, 13 * 60 * 1000);
}

// ============================================================
// START
// ============================================================
const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
  console.log(`🚀 DOC BOT is running on port ${PORT}`);
  if (SELF_URL) console.log(`🔄 Keep-alive enabled → ${SELF_URL}/ping`);
});