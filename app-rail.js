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
/**
 * 🎨 ไอคอนของแต่ละแอป — ชื่อ/ลิงก์/ลำดับอยู่ใน app-access.js ที่เดียว
 *    (เดิมทะเบียนอยู่ 2 ที่ ⇒ วันไหนเพิ่มแอป จะมีที่ที่ลืมแก้ · ภูม 2026-12-14)
 */
const ICONS = {
  /* 🧑‍✈️ คนหลังพวงมาลัย — งานของคนขับเอง (ต่างจาก delivery ที่เป็นมุมหัวหน้า) */
  driver: '<circle cx="12" cy="7.2" r="2.6"/><path d="M5.5 20.5a6.5 6.5 0 0 1 13 0"/><path d="M8.2 13.4a9 9 0 0 1 7.6 0" opacity=".55"/>',
  /* 🚚 รถ */
  delivery: '<path d="M3 16V6h11v10M14 9h4l3 3v4h-7"/><circle cx="7" cy="18" r="2"/><circle cx="17" cy="18" r="2"/>',
  /* 📦 ชั้นวางของ */
  warehouse3d: '<path d="M3 7h18v4H3zM3 13h18v4H3zM7 7V5h10v2M7 17v2h10v-2"/>',
  /* 🪐 ลูกแก้ว + วงโคจร (ผู้ช่วยพูดได้) */
  jarvis: '<circle cx="12" cy="12" r="4.2"/><ellipse cx="12" cy="12" rx="9" ry="3.6"/><ellipse cx="12" cy="12" rx="9" ry="3.6" transform="rotate(60 12 12)"/>',
  /* 🧑‍💼 คนในกรอบ */
  manager: '<rect x="6" y="4.5" width="12" height="16" rx="2"/><path d="M9 4.5a3 3 0 0 1 6 0M9.5 10h5M9.5 13.5h5M9.5 17h3"/>',
  /* 🏁 ธงตาหมากรุกบนเสา — อู่รถ */
  garage: '<path d="M6 21V4M6 4.5h12l-2.2 3.5L18 11.5H6z"/><path d="M6 4.5h3v3.5H6zM12 4.5h3v3.5h-3zM9 8h3v3.5H9zM15 8h3v3.5h-3z" fill="currentColor" stroke="none" opacity=".55"/>',
  /* 📅 ปฏิทิน — กรอบ + เส้นหัว + จุดวันนัด */
  plan: '<path d="M4 6.5A1.5 1.5 0 0 1 5.5 5h13A1.5 1.5 0 0 1 20 6.5v12A1.5 1.5 0 0 1 18.5 20h-13A1.5 1.5 0 0 1 4 18.5zM4 9.5h16M8.5 3.5v3M15.5 3.5v3M8 13.5h2M14 13.5h2M8 16.5h2M14 16.5h2"/>',
};

/** แอปที่ขึ้นแถบ — ยกทะเบียนจาก app-access มาเติมไอคอน */
const APPS = require("./app-access").APP_LIST
  .filter((a) => a.rail)
  .map((a) => ({ id: a.id, href: a.href, label: a.label, title: a.desc, icon: ICONS[a.id] || "" }));

const MARK = "<!--__APP_RAIL__-->";

/** กว้างของแถบ (px) — ใช้ทั้งใน CSS ของแถบและระยะเยื้องของหน้า */
/* 🔝 ต้องสูงกว่า z-index ทุกตัวของหน้าที่ฝัง — หน้าวางแผนจัดส่งขึ้นไปถึง 3000
   🪤 ที่เจอจริงตอนเปิดดูบนจอ (ภูม 2026-12-07): แผงซ้ายของหน้าวางแผน (z-index 1100)
      ตอน "ปิด" คือเลื่อนออกทางซ้าย -102% ⇒ ขอบขวาของมันมาจอดที่ x≈48px = ทับแถบพอดี
      แถบอยู่ต่ำกว่า ⇒ เห็นตัวหนังสือของแผงโผล่ซ้อนแถบ
   เพิ่ม z-index ใหม่ในหน้าไหนเกินค่านี้ = ยาม zMax ใน app-rail.test.js ฟ้อง */
const Z = 4000;
/* 🎨 ภูม 2026-12-11: *"sidebar ด้านซ้ายทำมาดูแย่มาก จัดให้มันดูเหมือนในระบบ pacred ก็ได้"*
   ⇒ ทรงเดียวกับ admin-sidebar.tsx ของ pacred: แถวเต็มความกว้าง ไอคอน+ชื่อบรรทัดเดียว
      (เดิม 54px บีบให้ชื่อตกบรรทัดที่ 9px — เพิ่มแอปที่ 3 เมื่อไหร่ก็อ่านไม่ออก)
   W     = กางเต็ม (จอ ≥ 900px)
   W_MD  = ย่อเหลือไอคอน (จอแคบ — ทรงเดิมเป๊ะ ไม่มีตัวหนังสือให้ตก)
   W_SM  = จอจิ๋ว */
const W = 196;
const W_MD = 54;
const W_SM = 46;

function esc(s) {
  return String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}

/** CSS ของแถบ + ระยะเยื้องของหน้า
 *
 *  🔑 **--arail-w** = ความกว้างแถบตอนนั้น (เปลี่ยนตามขนาดจอ · พับแถบ = 0)
 *     มีไว้ให้ของที่ `position:fixed` ใช้ — ของพวกนั้น**ไม่สน body padding**
 *     จึงไปนอนใต้แถบเมนู เนื้อหาฝั่งซ้ายโดนบัง (ภูมเจอจริง 2026-12-12 แผ่น "จัดรถให้แล้ว")
 *     ⇒ ของลอยที่คลุมเต็มจอต้องเขียน `left:var(--arail-w,0)` แทน `left:0`
    🪤 ยามใน app-rail.test.js: ตัวเลือก CSS ทุกตัว**ต้องขึ้นต้นด้วย .arail** ยกเว้น body กับ .nav
       (ตัวอื่นจะไปชนสไตล์เดิมของ 2 หน้าที่ฝังแถบนี้) */
function railCss() {
  return (
    "<style>" +
    /* เยื้องตัวหน้าให้พ้นแถบ — ทั้ง 2 หน้าตั้ง *{box-sizing:border-box} ไว้แล้ว */
    "body{padding-left:" + W + "px;--arail-w:" + W + "px}" +
    /* แถบล่างของศูนย์จัดการ (fixed left:0 right:0 แล้ว margin auto) ⇒ ขยับขอบซ้ายตามแถบ */
    ".nav{left:" + W + "px !important}" +
    ".arail{position:fixed;top:0;left:0;bottom:0;width:" + W + "px;z-index:" + Z + ";background:var(--card,#fff);" +
    "border-right:1px solid var(--line,#eceef2);display:flex;flex-direction:column;align-items:stretch;" +
    "overflow-y:auto;overscroll-behavior:contain;" +
    "padding-bottom:calc(env(safe-area-inset-bottom,0px) + 8px)}" +

    /* ── หัวแถบ (ที่ pacred เป็นรูปคนใช้ — บอทใช้กุญแจใบเดียวทั้งทีม ไม่มีชื่อคนให้แสดง
          ⇒ ใส่ชื่อระบบแทน ไม่เดาชื่อคน) ── */
    ".arail .arail-brand{display:flex;align-items:center;gap:10px;padding:11px 12px;" +
    "border-bottom:1px solid var(--line,#eceef2);margin-bottom:4px}" +
    ".arail .arail-mark{width:34px;height:34px;border-radius:9px;flex:0 0 auto;color:#fff;" +
    "background:var(--red,#B30000);display:flex;align-items:center;justify-content:center}" +
    ".arail .arail-mark svg{width:19px;height:19px;fill:none;stroke:currentColor;stroke-width:2;" +
    "stroke-linecap:round;stroke-linejoin:round}" +
    ".arail .arail-bt{min-width:0}" +
    ".arail .arail-b1{font-size:12.5px;font-weight:700;line-height:1.3;color:var(--ink,#1f2430);" +
    "white-space:nowrap;overflow:hidden;text-overflow:ellipsis}" +
    ".arail .arail-b2{font-size:10.5px;line-height:1.35;color:var(--muted,#6b7280);" +
    "white-space:nowrap;overflow:hidden;text-overflow:ellipsis}" +

    /* ── หัวข้อกลุ่ม ── */
    ".arail .arail-grp{font-size:10.5px;font-weight:700;letter-spacing:.3px;" +
    "color:var(--faint,#9aa1ad);padding:8px 14px 4px}" +

    /* ── แถวเมนู: ไอคอน + ชื่อ บรรทัดเดียว (ทรง pacred: สูง 36px · 13.5px) ── */
    ".arail a{position:relative;text-decoration:none;color:var(--ink,#374151);display:flex;" +
    "flex-direction:row;align-items:center;gap:10px;height:36px;padding:0 12px 0 14px;" +
    "font:400 13.5px/1.3 inherit}" +
    ".arail a:hover{background:var(--bg,#f7f8fa)}" +
    ".arail a:focus-visible{outline:2px solid var(--red,#B30000);outline-offset:-2px;border-radius:9px}" +
    ".arail .arail-i{width:18px;height:18px;display:block;flex:0 0 auto;fill:none;stroke:currentColor;" +
    "stroke-width:1.9;stroke-linecap:round;stroke-linejoin:round}" +
    ".arail .arail-l{min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}" +
    ".arail a.on{color:var(--red,#B30000);background:var(--red-soft,#fdecec);font-weight:600}" +
    /* ขีดแดงขอบซ้ายบอกว่าอยู่แอปไหน */
    ".arail a.on:before{content:'';position:absolute;left:0;top:5px;bottom:5px;width:3px;" +
    "border-radius:0 3px 3px 0;background:var(--red,#B30000)}" +

    /* ── แถวปุ่มของหน้านั้นๆ (ไม่ใช่ลิงก์ข้ามแอป) ──
       ภูม 2026-12-12: *"ให้เอาตั้งค่ามาไว้ sidebar ที่มีศูนย์จัดการ กับ วางแผนจัดส่งไง
       แกเอาไปไว้หน้าต่างนั้นมันก็ยิ่งแน่นอะดิ"* ⇒ ของที่ตั้งครั้งเดียวใช้ยาว ย้ายออกจากแถวแท็บ
       ทรงต้องเท่าแถวลิงก์ทุกค่า ไม่งั้นแถบดูเป็น 2 มาตรฐาน */
    ".arail button.arail-act{position:relative;text-decoration:none;color:var(--ink,#374151);" +
    "display:flex;flex-direction:row;align-items:center;gap:10px;height:36px;width:100%;" +
    "padding:0 12px 0 14px;border:0;background:transparent;cursor:pointer;text-align:left;" +
    "font:400 13.5px/1.3 inherit}" +
    ".arail button.arail-act:hover{background:var(--bg,#f7f8fa)}" +
    ".arail button.arail-act:focus-visible{outline:2px solid var(--red,#B30000);outline-offset:-2px;" +
    "border-radius:9px}" +
    ".arail button.arail-act.on{color:var(--red,#B30000);background:var(--red-soft,#fdecec);font-weight:600}" +
    ".arail button.arail-act.on:before{content:'';position:absolute;left:0;top:5px;bottom:5px;width:3px;" +
    "border-radius:0 3px 3px 0;background:var(--red,#B30000)}" +

    /* ── จอแคบ: ย่อเหลือไอคอนล้วน (= ทรงเดิมก่อน 11/12 · ชื่ออยู่ที่ title ชี้เมาส์แล้วขึ้น) ── */
    "@media(max-width:899px){body{padding-left:" + W_MD + "px;--arail-w:" + W_MD + "px}.nav{left:" + W_MD + "px !important}" +
    ".arail{width:" + W_MD + "px;align-items:center;padding-top:6px}" +
    ".arail .arail-brand{padding:2px 0 8px;justify-content:center;width:100%}" +
    ".arail .arail-bt{display:none}" +
    ".arail .arail-grp{display:none}" +
    ".arail a,.arail button.arail-act{width:40px;height:40px;padding:0;gap:0;justify-content:center;" +
    "border-radius:9px}" +
    ".arail .arail-l{display:none}" +
    ".arail a.on:before,.arail button.arail-act.on:before{display:none}}" +
    "@media(max-width:359px){body{padding-left:" + W_SM + "px;--arail-w:" + W_SM + "px}.nav{left:" + W_SM + "px !important}" +
    ".arail{width:" + W_SM + "px}.arail a,.arail button.arail-act{width:36px;height:36px}" +
    ".arail .arail-mark{width:30px;height:30px}}" +

    /* ── ปุ่มพับแถบ (ภูม 2026-12-12: *"sidebar ทำให้มันพับหุบไปด้วยได้ไหม เพราะถ้าเปิดใน
          มือถือมันจะกินพื้นที่หน้าจอ ทำให้ดูแมพยาก"*) ──
       พับแล้ว = แถบหายไปเลย เหลือปุ่มกลมลอยมุมซ้ายบนไว้กดเปิดกลับ (ไม่ใช่ย่อเป็นไอคอน
       เพราะบนมือถือ 46px ก็ยังกินพื้นที่แผนที่) · จำสถานะไว้ในเครื่อง */
    ".arail .arail-x{position:absolute;top:13px;right:8px;width:28px;height:28px;border:0;padding:0;" +
    "border-radius:8px;background:transparent;color:var(--muted,#6b7280);cursor:pointer;display:flex;" +
    "align-items:center;justify-content:center;font:inherit}" +
    ".arail .arail-x:hover{background:var(--bg,#f7f8fa);color:var(--ink,#1f2430)}" +
    ".arail .arail-x svg{width:18px;height:18px;fill:none;stroke:currentColor;stroke-width:2;" +
    "stroke-linecap:round;stroke-linejoin:round}" +
    /* ปุ่มเปิดกลับ — ลอยอยู่นอกแถบ แต่ยังเป็นลูกของ .arail (ยามบังคับให้ทุกตัวเลือกขึ้นต้นด้วย .arail) */
    /* 🪤 เคยวางไว้มุมซ้ายบน (top:8 left:8) — ไปทับหัวข้อของทั้ง 2 หน้าพอดี (เห็นตอนกดจริง)
       ⇒ ย้ายมาเป็นลิ้นชักเล็กๆ ติดขอบซ้ายกลางจอ: ไม่ทับอะไร นิ้วโป้งเอื้อมถึงบนมือถือ */
    ".arail .arail-open{position:fixed;top:50%;left:0;transform:translateY(-50%);width:26px;height:56px;" +
    "border:1px solid var(--line,#eceef2);border-left:0;border-radius:0 10px 10px 0;" +
    "background:var(--card,#fff);color:var(--red,#B30000);box-shadow:2px 0 10px rgba(0,0,0,.16);" +
    "cursor:pointer;display:none;align-items:center;justify-content:center;z-index:" + (Z + 1) + ";" +
    "padding:0;font:inherit}" +
    ".arail .arail-open:hover{background:var(--red-soft,#fdecec);width:30px}" +
    ".arail .arail-open svg{width:19px;height:19px;fill:none;stroke:currentColor;stroke-width:2;" +
    "stroke-linecap:round;stroke-linejoin:round}" +
    /* โหมดพับ — body คุมทั้งหน้า (ยามยอม selector ที่ขึ้นต้นด้วย body) */
    "body.arail-off{padding-left:0;--arail-w:0px}" +
    "body.arail-off .nav{left:0 !important}" +
    "body.arail-off .arail{width:0;border-right:0;overflow:visible;padding:0}" +
    "body.arail-off .arail>*{display:none}" +
    "body.arail-off .arail .arail-open{display:flex}" +

    /* พิมพ์กระดาษ (ศูนย์จัดการมีปุ่มบันทึกเป็นรูป/พิมพ์) — ไม่ต้องมีแถบติดไป */
    "@media print{.arail{display:none}body{padding-left:0;--arail-w:0px}}" +
    "</style>"
  );
}

/** markup ของแถบ
 *  currentId = แอปที่กำลังเปิด (ขึ้นสีแดง)
 *  pageItems = รายการของหน้านั้นเอง (ไม่ใช่ลิงก์ข้ามแอป) — [{id,label,title,icon}]
 *    กดแล้วยิง window event "arail:action" {detail:{id}} ให้หน้าไปเปิดของมันเอง
 *    🪤 ไม่ทำเป็นลิงก์ เพราะของพวกนี้อยู่ในหน้าเดียวกัน (เปิดลิ้นชักทับ ไม่โหลดหน้าใหม่)
 *    🔒 หน้าอื่นไม่ส่ง = ไม่มีกลุ่มนี้เลย (ศูนย์จัดการไม่ขึ้นปุ่มที่กดไม่ได้)
 */
function railHtml(currentId, pageItems, allowIds) {
  const brand =
    '<div class="arail-brand">' +
    '<span class="arail-mark"><svg viewBox="0 0 24 24">' +
    '<path d="M3 7.5 12 3l9 4.5v9L12 21l-9-4.5zM3 7.5 12 12m0 0 9-4.5M12 12v9"/>' +
    "</svg></span>" +
    '<span class="arail-bt"><span class="arail-b1">Pacred</span>' +
    '<span class="arail-b2">Logistic</span></span>' +
    '<button type="button" class="arail-x" id="arailX" title="พับแถบเมนู" aria-label="พับแถบเมนู">' +
    '<svg viewBox="0 0 24 24"><path d="M15 6l-6 6 6 6"/></svg></button></div>' +
    '<div class="arail-grp">แอป</div>';
  /* 🚪 เห็นเฉพาะแอปที่ตัวเองมีสิทธิ์ — ไม่ส่งมา = เห็นครบ (ของเดิมที่ยังไม่ต่อสิทธิ์) */
  const visible = Array.isArray(allowIds) ? APPS.filter((a) => allowIds.includes(a.id)) : APPS;
  const items = visible.map((a) => {
    const on = a.id === currentId ? ' class="on" aria-current="page"' : "";
    return (
      '<a href="' + esc(a.href) + '"' + on + ' title="' + esc(a.title) + '">' +
      '<svg class="arail-i" viewBox="0 0 24 24">' + a.icon + "</svg>" +
      '<span class="arail-l">' + esc(a.label) + "</span></a>"
    );
  }).join("");
  const acts = Array.isArray(pageItems) && pageItems.length
    ? '<div class="arail-grp">หน้านี้</div>' +
      pageItems.map((it) =>
        '<button type="button" class="arail-act" data-rail-act="' + esc(it.id) + '"' +
        ' title="' + esc(it.title || it.label) + '">' +
        '<svg class="arail-i" viewBox="0 0 24 24">' + it.icon + "</svg>" +
        '<span class="arail-l">' + esc(it.label) + "</span></button>"
      ).join("")
    : "";
  /* ปุ่มเปิดกลับ + ตัวจำสถานะ — ไม่มี framework ในหน้านี้ ใส่สคริปต์สั้นๆ ไปกับแถบเลย */
  const openBtn =
    '<button type="button" class="arail-open" id="arailOpen" title="เปิดแถบเมนู" aria-label="เปิดแถบเมนู">' +
    '<svg viewBox="0 0 24 24"><path d="M4 6h16M4 12h16M4 18h16"/></svg></button>';
  const js =
    /* 🪤 เครื่องมือ/เทสบางตัวรันสคริปต์ในหน้าแบบไม่มี DOM — เช็คก่อน ไม่งั้นล้มทั้งก้อน */
    "<script>(function(){if(typeof document==='undefined')return;var K='arail_off';" +
    "function paint(off){document.body.classList.toggle('arail-off',off);}" +
    "function set(off){try{localStorage.setItem(K,off?'1':'0')}catch(e){}paint(off);" +
    /* 🪤 แผนที่ Leaflet ต้องรู้ว่ากรอบเปลี่ยนขนาด ไม่งั้นครึ่งจอเป็นสีเทา (เจอตอนย่อแผงซ้าย) */
    "setTimeout(function(){window.dispatchEvent(new Event('resize'));" +
    "if(window.DP_MAP&&window.DP_MAP.invalidateSize)window.DP_MAP.invalidateSize();},260);}" +
    "function boot(){try{paint(localStorage.getItem(K)==='1')}catch(e){}" +
    "var x=document.getElementById('arailX'),o=document.getElementById('arailOpen');" +
    "if(x)x.addEventListener('click',function(){set(true)});" +
    "if(o)o.addEventListener('click',function(){set(false)});" +
    /* ปุ่มของหน้า — แถบไม่รู้ว่าปุ่มทำอะไร แค่ป่าวประกาศ หน้าที่ฝังไปรับเอง */
    "Array.prototype.forEach.call(document.querySelectorAll('[data-rail-act]'),function(el){" +
    "el.addEventListener('click',function(){" +
    "window.dispatchEvent(new CustomEvent('arail:action',{detail:{id:el.getAttribute('data-rail-act')}}));" +
    "});});}" +
    "if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',boot);else boot();" +
    "})();<\/script>";
  return railCss() + '<nav class="arail" aria-label="สลับแอป">' + brand + items + acts + openBtn + "</nav>" + js;
}

/**
 * ฝังแถบลงหน้าเว็บตรงเครื่องหมาย <!--__APP_RAIL__-->
 * 🪤 หาเครื่องหมายไม่เจอ = โยน error ทันที (ไม่ปล่อยให้หน้าเสิร์ฟออกไปแบบไม่มีแถบเงียบๆ
 *    แล้วภูมงงว่าทำไมเมนูหาย) — แบบเดียวกับตัวฝังเช็คลิสต์ใน manager-page.js
 */
function injectRail(html, currentId, fileLabel, pageItems, allowIds) {
  if (!APPS.some((a) => a.id === currentId)) {
    throw new Error("app-rail: ไม่รู้จักแอป '" + currentId + "' — ดูทะเบียน APPS ใน app-rail.js");
  }
  if (html.indexOf(MARK) < 0) {
    throw new Error((fileLabel || "หน้าเว็บ") + ": หาเครื่องหมาย __APP_RAIL__ ไม่เจอ — แถบสลับแอปจะไม่ขึ้น");
  }
  return html.split(MARK).join(railHtml(currentId, pageItems, allowIds));
}

module.exports = { APPS, MARK, W, W_MD, W_SM, railHtml, injectRail };
