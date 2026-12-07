// ============================================================
// 🧭 แถบแอป (sidebar) ที่ใช้ร่วมกันทุกหน้า — ภูม 2026-12-07
//   *"มีหน้าไหนรวมกันได้บ้างอะ … ทำเป็น sidebar แยกเมนูในหน้าเดียวไปเลยไรงี้"*
//
// 🔑 ทะเบียนแอปอยู่ที่นี่ที่เดียว (APPS) — เพิ่มแอปใหม่แก้ไฟล์นี้ไฟล์เดียว
//    ทุกหน้าที่มีเครื่องหมาย <!--__APP_RAIL__--> จะได้แถบชุดเดียวกันเป๊ะ
//    (ก๊อปแถบไว้ 2 หน้า = วันไหนเพิ่มแอป จะมีหน้าที่เมนูไม่ครบ แล้วไม่มีใครรู้)
//
// 🔒 ฝังเฉพาะหน้าที่ "คนในถือกุญแจ" เปิด (/manager · /delivery) —
//    ❌ ห้ามฝังใน driver.html (คนขับข้างนอกเปิดด้วยโทเคนของเที่ยว)
//    ❌ ห้ามฝังในหน้าแชร์ /manager/r/:token (เจ้านาย/ใครก็ถือลิงก์ได้)
//    เพราะแถบนี้ = ทางเข้าแอปของหัวหน้า ไม่ใช่ของคนนอก
//
// 🪤 ลิงก์ในแถบ **ไม่พากุญแจไปใน URL** — ทั้ง 2 หน้าใช้คุกกี้ใบเดียวกัน (manager-auth.js)
//    ถ้าวันไหนมีคนเติม ?key= กลับเข้าไป = กุญแจไปโผล่ในประวัติเบราว์เซอร์อีก (ภูมถอดออกไปแล้ว 20/11)
// ============================================================

/** ทะเบียนแอปในแถบ — เรียงตามลำดับที่อยากให้เห็น */
const APPS = [
  {
    id: "manager",
    href: "/manager",
    label: "ศูนย์จัดการ",
    title: "ศูนย์จัดการโกดัง",
    // 🧑‍💼 คนในกรอบ
    icon:
      '<rect x="6" y="4.5" width="12" height="16" rx="2"/><path d="M9 4.5a3 3 0 0 1 6 0M9.5 10h5M9.5 13.5h5M9.5 17h3"/>',
  },
  {
    id: "delivery",
    href: "/delivery",
    label: "วางแผนจัดส่ง",
    title: "วางแผนจัดส่ง",
    // 🚚 รถ
    icon: '<path d="M3 16V6h11v10M14 9h4l3 3v4h-7"/><circle cx="7" cy="18" r="2"/><circle cx="17" cy="18" r="2"/>',
  },
];

const MARK = "<!--__APP_RAIL__-->";

/** กว้างของแถบ (px) — ใช้ทั้งใน CSS ของแถบและระยะเยื้องของหน้า */
/* 🔝 ต้องสูงกว่า z-index ทุกตัวของหน้าที่ฝัง — หน้าวางแผนจัดส่งขึ้นไปถึง 3000
   🪤 ที่เจอจริงตอนเปิดดูบนจอ (ภูม 2026-12-07): แผงซ้ายของหน้าวางแผน (z-index 1100)
      ตอน "ปิด" คือเลื่อนออกทางซ้าย -102% ⇒ ขอบขวาของมันมาจอดที่ x≈48px = ทับแถบพอดี
      แถบอยู่ต่ำกว่า ⇒ เห็นตัวหนังสือของแผงโผล่ซ้อนแถบ
   เพิ่ม z-index ใหม่ในหน้าไหนเกินค่านี้ = ยาม zMax ใน app-rail.test.js ฟ้อง */
const Z = 4000;
const W = 54;
const W_SM = 46;

function esc(s) {
  return String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}

/** CSS ของแถบ + ระยะเยื้องของหน้า (คลาสขึ้นต้น arail- ทั้งหมด ⇒ ไม่ชนคลาสเดิมของ 2 หน้า) */
function railCss() {
  return (
    "<style>" +
    /* เยื้องตัวหน้าให้พ้นแถบ — ทั้ง 2 หน้าตั้ง *{box-sizing:border-box} ไว้แล้ว */
    "body{padding-left:" + W + "px}" +
    /* แถบล่างของศูนย์จัดการ (fixed left:0 right:0 แล้ว margin auto) ⇒ ขยับขอบซ้ายตามแถบ */
    ".nav{left:" + W + "px !important}" +
    ".arail{position:fixed;top:0;left:0;bottom:0;width:" + W + "px;z-index:" + Z + ";background:var(--card,#fff);" +
    "border-right:1px solid var(--line,#eceef2);display:flex;flex-direction:column;align-items:stretch;" +
    "padding:8px 0;gap:2px;overflow-y:auto;overscroll-behavior:contain;" +
    "padding-bottom:calc(env(safe-area-inset-bottom,0px) + 8px)}" +
    ".arail a{position:relative;text-decoration:none;color:var(--faint,#9aa1ad);display:flex;flex-direction:column;" +
    "align-items:center;justify-content:center;gap:3px;padding:9px 2px;font:700 9px/1.25 inherit;text-align:center}" +
    ".arail a:focus-visible{outline:2px solid var(--red,#B30000);outline-offset:-2px;border-radius:9px}" +
    ".arail .arail-i{width:24px;height:24px;display:block;fill:none;stroke:currentColor;stroke-width:1.9;" +
    "stroke-linecap:round;stroke-linejoin:round}" +
    ".arail a.on{color:var(--red,#B30000);background:var(--red-soft,#fdecec)}" +
    /* ขีดแดงขอบซ้ายบอกว่าอยู่แอปไหน */
    ".arail a.on:before{content:'';position:absolute;left:0;top:6px;bottom:6px;width:3px;border-radius:0 3px 3px 0;" +
    "background:var(--red,#B30000)}" +
    "@media(max-width:359px){body{padding-left:" + W_SM + "px}.nav{left:" + W_SM + "px !important}" +
    ".arail{width:" + W_SM + "px}.arail a{font-size:8px;padding:8px 1px}.arail .arail-i{width:21px;height:21px}}" +
    /* พิมพ์กระดาษ (ศูนย์จัดการมีปุ่มบันทึกเป็นรูป/พิมพ์) — ไม่ต้องมีแถบติดไป */
    "@media print{.arail{display:none}body{padding-left:0}}" +
    "</style>"
  );
}

/** markup ของแถบ — currentId = แอปที่กำลังเปิด (ขึ้นสีแดง) */
function railHtml(currentId) {
  const items = APPS.map((a) => {
    const on = a.id === currentId ? ' class="on" aria-current="page"' : "";
    return (
      '<a href="' + esc(a.href) + '"' + on + ' title="' + esc(a.title) + '">' +
      '<svg class="arail-i" viewBox="0 0 24 24">' + a.icon + "</svg>" +
      "<span>" + esc(a.label) + "</span></a>"
    );
  }).join("");
  return railCss() + '<nav class="arail" aria-label="สลับแอป">' + items + "</nav>";
}

/**
 * ฝังแถบลงหน้าเว็บตรงเครื่องหมาย <!--__APP_RAIL__-->
 * 🪤 หาเครื่องหมายไม่เจอ = โยน error ทันที (ไม่ปล่อยให้หน้าเสิร์ฟออกไปแบบไม่มีแถบเงียบๆ
 *    แล้วภูมงงว่าทำไมเมนูหาย) — แบบเดียวกับตัวฝังเช็คลิสต์ใน manager-page.js
 */
function injectRail(html, currentId, fileLabel) {
  if (!APPS.some((a) => a.id === currentId)) {
    throw new Error("app-rail: ไม่รู้จักแอป '" + currentId + "' — ดูทะเบียน APPS ใน app-rail.js");
  }
  if (html.indexOf(MARK) < 0) {
    throw new Error((fileLabel || "หน้าเว็บ") + ": หาเครื่องหมาย __APP_RAIL__ ไม่เจอ — แถบสลับแอปจะไม่ขึ้น");
  }
  return html.split(MARK).join(railHtml(currentId));
}

module.exports = { APPS, MARK, W, railHtml, injectRail };
