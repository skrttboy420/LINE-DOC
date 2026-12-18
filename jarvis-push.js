/**
 * jarvis-push.js — แจ้งเตือนบนมือถือแบบแอปจริง (Web Push)
 *
 * ภูม 2026-12-17: *"แจ้งเตือนมือถือ แบบ android ก็ทำให้แจ้งเตือนแบบแอพจริงไปเลย"*
 *
 * 🔑 ทำไมถึงเด้งได้ทั้งที่ปิดแอปอยู่
 *    เบราว์เซอร์ (Chrome บน Android) มีสายต่อกับ Google ค้างไว้ตลอด
 *    เรายิงไปที่ "ที่อยู่กล่องจดหมาย" ของเครื่องนั้น (endpoint) → Google ปลุก
 *    ตัวช่วยของแอป (service worker) ขึ้นมาแสดงแจ้งเตือน — แม้แอปปิดอยู่
 *
 * 🔒 ต้องมีกุญแจ VAPID 2 ดอก (ตั้งที่ Render):
 *      VAPID_PUBLIC_KEY   — ส่งให้หน้าเว็บได้ (ไม่ลับ)
 *      VAPID_PRIVATE_KEY  — **ห้ามหลุด** ใครได้ไปยิงแจ้งเตือนในนามเราได้
 *    ไม่ได้ตั้ง = ระบบปิดตัวเองเงียบๆ (หน้าเว็บจะไม่ขึ้นปุ่มให้เปิด)
 *
 * 🪤 endpoint ตายได้ตลอด (ถอนแอป · ล้างข้อมูลเบราว์เซอร์ · เบราว์เซอร์ต่ออายุใหม่)
 *    Google ตอบ 404/410 ⇒ **ต้องลบทิ้งทันที** ไม่งั้นสะสมขยะและยิงช้าลงเรื่อยๆ
 */

const webpush = require("web-push");

const PUBLIC = (process.env.VAPID_PUBLIC_KEY || "").trim();
const PRIVATE = (process.env.VAPID_PRIVATE_KEY || "").trim();
/* 📧 ที่อยู่ติดต่อกลับ — มาตรฐานบังคับให้มี เผื่อ Google ต้องแจ้งปัญหา */
const CONTACT = (process.env.VAPID_CONTACT || "mailto:it@pacred.co").trim();

let configured = false;
if (PUBLIC && PRIVATE) {
  try { webpush.setVapidDetails(CONTACT, PUBLIC, PRIVATE); configured = true; }
  catch (e) { console.error("[jarvis-push] กุญแจ VAPID ใช้ไม่ได้:", (e && e.message) || e); }
}

/** ตั้งกุญแจครบแล้วหรือยัง — ยังไม่ครบ = ไม่ต้องโชว์ปุ่มเปิดแจ้งเตือนบนหน้าเว็บ */
function pushReady() { return configured; }
/** กุญแจฝั่งเปิด — หน้าเว็บต้องใช้ตอนขอสมัครรับแจ้งเตือน */
function publicKey() { return PUBLIC; }

/* ── ตัวจัดการรายชื่อเครื่อง (ตัวตัดสินล้วน · เทสได้ · ไม่แตะฐาน) ────────── */

/** subscription ที่ใช้ได้จริงไหม — ขาดอะไรไปก็ยิงไม่ได้ */
function validSub(s) {
  return !!(s && typeof s === "object" && typeof s.endpoint === "string" &&
    /^https?:\/\//.test(s.endpoint) && s.keys && typeof s.keys === "object" &&
    typeof s.keys.p256dh === "string" && s.keys.p256dh &&
    typeof s.keys.auth === "string" && s.keys.auth);
}

/** เก็บเฉพาะช่องที่ต้องใช้ — ไม่เก็บอะไรเกินจากที่เบราว์เซอร์ส่งมา */
function cleanSub(s, ua, at) {
  return {
    endpoint: s.endpoint,
    keys: { p256dh: s.keys.p256dh, auth: s.keys.auth },
    ua: String(ua || "").slice(0, 160) || null,
    added_at: at || new Date().toISOString(),
  };
}

/**
 * เพิ่มเครื่องเข้ารายชื่อ — endpoint เดิมทับของเก่า (ไม่ซ้ำ)
 * 🔒 เพดาน 8 เครื่องต่อคน · เกินแล้วตัดตัวเก่าสุดทิ้ง (กันรายชื่อบวมไม่รู้จบ)
 */
function addSub(list, sub, ua, at) {
  const cur = Array.isArray(list) ? list.filter(validSub) : [];
  if (!validSub(sub)) return cur;
  const kept = cur.filter((x) => x.endpoint !== sub.endpoint);
  kept.push(cleanSub(sub, ua, at));
  return kept.slice(-8);
}

/** ถอนเครื่องออก (คนกดปิด หรือ endpoint ตาย) */
function removeSubs(list, endpoints) {
  const dead = new Set((Array.isArray(endpoints) ? endpoints : [endpoints]).filter(Boolean));
  return (Array.isArray(list) ? list.filter(validSub) : []).filter((x) => !dead.has(x.endpoint));
}

/** เครื่องที่ตายแล้วแน่ๆ — 404 ไม่มีกล่องนี้ · 410 กล่องถูกปิด */
function isDeadPushError(e) {
  const code = e && (e.statusCode || e.status);
  return code === 404 || code === 410;
}

/* ── ตัวส่งจริง ────────────────────────────────────────────────────────── */

/**
 * ยิงแจ้งเตือนไปทุกเครื่องของคนคนเดียว
 * @returns {Promise<{sent:number, dead:string[], failed:number}>}
 *          dead = endpoint ที่ต้องลบออกจากฐาน (ตัวเรียกเป็นคนลบ)
 */
async function sendToSubs(subs, payload) {
  if (!configured) return { sent: 0, dead: [], failed: 0, off: true };
  const list = (Array.isArray(subs) ? subs : []).filter(validSub);
  if (!list.length) return { sent: 0, dead: [], failed: 0 };

  const body = JSON.stringify({
    title: String((payload && payload.title) || "Pacred").slice(0, 80),
    body: String((payload && payload.body) || "").slice(0, 300),
    url: (payload && payload.url) || "/jarvis",
    tag: (payload && payload.tag) || null,
    /* ค้างบนจอจนกด — เรื่องด่วนเท่านั้น ไม่งั้นรำคาญ (ตัวเฝ้าใช้) */
    keep: !!(payload && payload.keep),
  });

  let sent = 0, failed = 0;
  const dead = [];
  await Promise.all(list.map(async (s) => {
    try {
      await webpush.sendNotification(s, body, { TTL: 3600 });
      sent += 1;
    } catch (e) {
      if (isDeadPushError(e)) { dead.push(s.endpoint); return; }
      failed += 1;
      console.error("[jarvis-push] ส่งไม่ได้:", (e && e.statusCode) || "", (e && e.message) || e);
    }
  }));
  return { sent, dead, failed };
}

module.exports = {
  pushReady, publicKey, sendToSubs,
  validSub, cleanSub, addSub, removeSubs, isDeadPushError,
};
