// ============================================================
// 🚪 ใครเข้าแอปไหนได้บ้าง — ตัวตัดสินตัวเดียวของทั้งระบบ (ภูม 2026-12-14)
//
// ภูม: *"ถ้าภูมิให้ลิงค์พนักงานไป พนักงานจะเห็นแทปศูนย์จัดการที่ควรเป็นภูมิเห็น
//        แค่คนเดียวอะ ซึ่งมันไม่ได้"* + *"เดี๋ยวจัดการสิทธิ์เอาก็ได้ว่าให้ใครเข้าถึง
//        หน้าวางแผนจัดส่งได้บ้าง"*
//
// 🔴 ปัญหาเดิม: กุญแจมีใบเดียว (MANAGER_KEY) ⇒ ใครถือ = เห็นทุกหน้า
//    รวมศูนย์จัดการโกดังที่เก็บ **คะแนนประเมินพนักงาน**
//
// ✅ ที่แก้: ทะเบียนพนักงาน (bot_staff) บอกเป็นรายคนว่าเข้าแอปไหนได้
//    ⇒ ลิงก์ของใครของมัน · เห็นเฉพาะเมนูที่ตัวเองมีสิทธิ์
//
// 🔑 เพิ่มแอปใหม่ = แก้ไฟล์นี้ไฟล์เดียว (แถบ sidebar · หน้าตั้งสิทธิ์ · ด่านทุกเส้น
//    อ่านจากทะเบียนเดียวกัน) — ก๊อปรายชื่อไว้ 2 ที่ = วันไหนเพิ่มแอป จะมีที่ที่ลืมแก้
// ============================================================

/**
 * 📱 ทะเบียนแอป — เรียงตามลำดับที่อยากให้เห็นในแถบ
 *
 * rail:false = ไม่ขึ้นแถบ sidebar
 *   🔁 2026-12-29 แอปคนขับกลับเข้าแถบแล้ว (ภูม: *"ของคนขับรถถึงไม่มี sidebar เลย"*)
 *      เดิมเป็นจอเดี่ยวเพราะไม่มีที่อื่นให้ไป · ตอนนี้มีอู่รถแล้ว คนขับจึงต้องสลับไปมาได้
 *
 * always:true = ทุกคนที่มีทะเบียนได้เลย ไม่ต้องติ๊ก
 *   ใช้กับแอปที่เห็นแต่ของตัวเอง ไม่มีข้อมูลคนอื่นและไม่มีปุ่มที่กระทบงานจริง
 *   🪤 ถ้าต้องติ๊กทีละคน แอปแบบนี้จะไม่มีใครได้ใช้ เพราะคนที่ผูกไลน์ไปแล้ว
 *      ไม่มีชื่อแอปใหม่ในทะเบียนของตัวเอง (ภูมเองก็ไม่เห็นเมนูด้วยเหตุนี้)
 */
const APP_LIST = [
  {
    id: "driver",
    label: "งานคนขับ",
    emoji: "🚚",
    desc: "งานส่งของวันนี้ของตัวเอง (ติดตั้งลงมือถือได้)",
    href: "/delivery/me",
    rail: true,
  },
  {
    id: "delivery",
    label: "วางแผนจัดส่ง",
    emoji: "🚚",
    desc: "จัดเที่ยวส่ง · มอบหมายคนขับ · ดูแผนที่ลูกค้า",
    href: "/delivery",
    rail: true,
  },
  {
    id: "warehouse3d",
    label: "โกดัง 3D",
    emoji: "🏭",
    desc: "ผังโกดัง · ช่องเก็บของ",
    href: "/warehouse",
    rail: true,
  },
  {
    id: "plan",
    label: "ปฏิทินแพลนงาน",
    emoji: "📅",
    desc: "นัดรับ–ส่งที่ CS กับเซลแจ้งไว้ · โกดังเช็คก่อนจัดของ (ติดตั้งลงมือถือได้)",
    href: "/plan",
    rail: true,
  },
  {
    id: "jarvis",
    label: "AXIS",
    emoji: "🪐",
    desc: "คู่หูอัจฉริยะ · ถามงาน ส่งรูป อัดเสียง ขอลิงก์หน้า (ติดตั้งลงมือถือได้)",
    href: "/jarvis",
    rail: true,
  },
  {
    id: "garage",
    label: "อู่รถ",
    emoji: "🏁",
    desc: "ดูว่าวันนี้ทำงานไปเท่าไหร่ · แต่งรถด้วยผลงานตัวเอง (ติดตั้งลงมือถือได้)",
    href: "/garage",
    rail: true,
    always: true,
  },
  {
    id: "manager",
    label: "ศูนย์จัดการ",
    emoji: "🧭",
    desc: "คะแนนประเมินพนักงาน · เช็คลิสต์ (เฉพาะหัวหน้า)",
    href: "/manager",
    rail: true,
  },
];

const APP_IDS = APP_LIST.map((a) => a.id);

/** แอปที่ทุกคนที่มีทะเบียนได้เลย ไม่ต้องติ๊ก */
const ALWAYS_IDS = APP_LIST.filter((a) => a.always).map((a) => a.id);

/**
 * 🔒 นี่คือทะเบียนจริงของคนจริงไหม
 *
 * 🪤 แอปที่ทุกคนได้ ข้ามด่าน "ติ๊กไว้ไหม" ⇒ ต้องมีด่านอื่นแทน
 *    ไม่งั้นค่าที่ไม่ใช่ทะเบียน เช่น object เปล่า ก็เข้าได้
 *    (ของเดิมไม่มีปัญหานี้ เพราะไม่ติ๊ก = ไม่ได้อยู่แล้ว)
 */
function isRealStaff(staff) {
  if (!staff || typeof staff !== "object" || staff.active === false) return false;
  return !!(String(staff.login || "").trim() || String(staff.line_user_id || "").trim());
}

/** แอปตาม id · null = ไม่มีแอปนี้ */
function appById(id) {
  return APP_LIST.find((a) => a.id === String(id || "")) || null;
}

/**
 * 🧹 กรองรายชื่อแอปที่คนตั้งสิทธิ์ส่งมา ให้เหลือเฉพาะชื่อที่มีจริง
 * (ชื่อแอปที่ถูกถอดออกไปแล้วค้างในฐาน = ด่านอ่านแล้วงง · ตัดทิ้งที่นี่ที่เดียว)
 */
function cleanApps(list) {
  const seen = new Set();
  for (const raw of Array.isArray(list) ? list : []) {
    const id = String(raw || "").trim();
    if (APP_IDS.includes(id)) seen.add(id);
  }
  /* เรียงตามทะเบียน ไม่ใช่ตามที่ส่งมา — จะได้เทียบ/โชว์เหมือนกันทุกที่ */
  return APP_IDS.filter((id) => seen.has(id));
}

/**
 * 🚪 คนนี้เข้าแอปนี้ได้ไหม
 *
 * 🔒 ไม่มีทะเบียน / ลาออก (active=false) = ไม่ได้ทุกแอป — ไม่ว่าจะติ๊กสิทธิ์ไว้ยังไง
 *    (คนลาออกแล้วลิงก์ยังอยู่ในมือถือ = ต้องปิดทันทีที่ HR กดลาออก)
 */
function canUse(staff, appId) {
  if (!staff || staff.active === false) return false;
  const id = String(appId || "");
  if (!APP_IDS.includes(id)) return false;
  if (ALWAYS_IDS.includes(id)) return isRealStaff(staff);
  return cleanApps(staff.apps).includes(id);
}

/** แอปที่คนนี้เข้าได้ (เรียงตามทะเบียน) */
function appsOf(staff) {
  if (!staff || staff.active === false) return [];
  const mine = new Set(cleanApps(staff.apps));
  if (isRealStaff(staff)) for (const id of ALWAYS_IDS) mine.add(id);
  return APP_IDS.filter((id) => mine.has(id)).map(appById).filter(Boolean);
}

/** แอปที่ขึ้นแถบ sidebar ของคนนี้ — แอปคนขับไม่ขึ้น (rail:false) */
function railAppsOf(staff) {
  return appsOf(staff).filter((a) => a.rail);
}

/**
 * 🎁 สิทธิ์ตั้งต้นตอนผูกไลน์ครั้งแรก — เดาจากตำแหน่ง/แผนกในผังองค์กร
 *    ภูมติ๊กทับได้ที่หน้าจัดการสิทธิ์ (เหมือนหมวดแจ้งเตือน)
 *
 * 🪤 เดาผิดทางไหนเจ็บกว่ากัน: เดาให้เกิน = คนเห็นคะแนนประเมินของเพื่อน
 *    ⇒ เดาแบบ "ขาดไว้ก่อน" — ไม่เข้าข่ายชัดเจน = ไม่ให้สักแอป (ภูมติ๊กเพิ่มเอง)
 */
function defaultAppsFor(department, position) {
  const dep = String(department || "").trim().toUpperCase();
  const pos = String(position || "").trim();

  /* 🚚 คนขับรถ — ได้แอปคนขับอย่างเดียว ไม่เห็นแผนของคนอื่น
     (อู่รถได้อยู่แล้วเพราะเป็นแอปที่ทุกคนได้ — คนขับหาเหรียญได้เยอะสุด) */
  if (/คนขับ|ขับรถ|driver/i.test(pos)) return ["driver"];

  /* 🧰 ทีมระบบ (ITDT) — ได้ครบ เพราะเป็นคนดูแล/แก้ปัญหาให้คนอื่น */
  if (dep === "ITDT") return ["delivery", "warehouse3d", "manager"];

  /* 🏭 โกดัง — จัดแผนส่ง + ผังโกดัง · ไม่รวมศูนย์จัดการ (มีคะแนนประเมิน) */
  if (dep === "WAREHOUSE" || dep === "โกดัง" || /โกดัง|คลัง|warehouse/i.test(pos))
    return ["delivery", "warehouse3d"];

  return [];
}

module.exports = { APP_LIST, APP_IDS, ALWAYS_IDS, isRealStaff, appById, cleanApps, canUse, appsOf, railAppsOf, defaultAppsFor };
