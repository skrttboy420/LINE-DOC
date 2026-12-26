// ============================================================
// 📱 ทำหน้าเว็บให้ติดตั้งลงมือถือเป็นแอปได้ — ภูม 2026-12-12
//   *"ถ้าจะขึ้นทำเป็นแอพลงมือถือ ทำยังไงได้บ้างอะ เอาไว้ใช้แค่ในบริษัท"*
//   → *"ต่อไปทำเป็นแอพให้หน่อยได้ไหมครับ"*
//
// 🔑 เป็น PWA — ไม่ต้องขึ้น App Store / Play Store ไม่ต้องเสียค่าบัญชีนักพัฒนา
//    กดจากเบราว์เซอร์ "เพิ่มลงหน้าจอโฮม" แล้วได้ไอคอนบนมือถือ เปิดมาเต็มจอ
//    ไม่มีแถบที่อยู่เว็บ · เหมือนแอปทั่วไป · อัปเดตเองทุกครั้งที่เรา deploy
//
// 📦 มี 3 ชิ้นเท่านั้น:
//    ① manifest  — บอกมือถือว่าแอปชื่ออะไร ไอคอนไหน เปิดหน้าไหน สีอะไร
//    ② ตัวช่วย (service worker) — มือถือบังคับว่าต้องมี ถึงจะยอมให้ติดตั้ง
//    ③ meta ในหน้า — ไอคอนของ iOS + สีแถบบน + บอกว่าเปิดแบบเต็มจอ
//
// 🪤 **ตัวช่วยต้องไม่แคชหน้าเว็บ** — งานนี้ดูของสด (ตำแหน่งรถ · งานพร้อมส่ง)
//    ถ้าแคชไว้แล้วคนเปิดได้ของเก่า = หลอกตาหนักกว่าไม่มีแอป
//    ⇒ ตัวช่วยนี้ "ยิงเน็ตก่อนเสมอ" · เน็ตล่มถึงบอกว่าออฟไลน์ · ไม่เก็บอะไรเลย
// ============================================================

const fs = require("fs");
const path = require("path");

/** สีแบรนด์ Pacred — ใช้เป็นสีแถบบนของแอปกับพื้นตอนเปิด */
const BRAND = "#B30000";

/** ไอคอนที่มี — โลโก้กล่อง 3D ตัว P แดง R ทอง (ภูม 2026-12-18)
 *  🪤 แอนดรอยด์ครอปไอคอนเป็นวงกลม/สี่เหลี่ยมมนตามเครื่อง ⇒ ต้องมีตัว maskable
 *     ที่เผื่อขอบไว้ 17% รอบด้าน ไม่งั้นมุมโลโก้โดนกินหายไป */
const ICON_DIR = "app-icons";
const ICONS = {
  180: "icon-180.png", 192: "icon-192.png", 512: "icon-512.png",
  "512m": "icon-512-maskable.png",
};

let iconCache = {};
function readIcon(size) {
  const key = size === "512-maskable" ? "512m" : size;
  if (!ICONS[key]) throw new Error("ไม่มีไอคอนขนาดนี้");
  if (!iconCache[key]) iconCache[key] = fs.readFileSync(path.join(__dirname, ICON_DIR, ICONS[key]));
  return iconCache[key];
}

/**
 * ตัวช่วยของแอป — **ยิงเน็ตก่อนเสมอ ไม่เก็บหน้าไว้เลย**
 * มีไว้เพราะมือถือไม่ยอมให้ติดตั้งแอปที่ไม่มีไฟล์นี้ (กติกาของเบราว์เซอร์)
 */
function swSource() {
  return [
    "/* ตัวช่วยของแอป Pacred — ไม่แคชอะไรทั้งนั้น (หน้านี้ดูของสด)",
    "   มีไว้ให้มือถือยอมติดตั้งเป็นแอปเท่านั้น */",
    "self.addEventListener('install', (e) => self.skipWaiting());",
    "self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()));",
    "",
    "/* 📱 แจ้งเตือนเด้งบนเครื่อง แม้ปิดแอปอยู่ — ภูม 2026-12-17",
    "   *\"แจ้งเตือนมือถือ แบบ android ก็ทำให้แจ้งเตือนแบบแอพจริงไปเลย\"*",
    "   เบราว์เซอร์ปลุกไฟล์นี้ขึ้นมาทำงานเอง เราแค่สั่งให้แสดงกล่องแจ้งเตือน */",
    "self.addEventListener('push', (e) => {",
    "  let d = {};",
    "  try { d = e.data ? e.data.json() : {}; } catch (err) { d = { body: e.data ? e.data.text() : '' }; }",
    "  const title = d.title || 'Pacred';",
    "  e.waitUntil(self.registration.showNotification(title, {",
    "    body: d.body || '',",
    "    icon: '/app-icons/icon-192.png',",
    "    badge: '/app-icons/icon-192.png',",
    "    /* tag เดียวกัน = ทับของเดิม ไม่กองเป็นตั้ง (เช่นยอดของเข้าที่อัปเดตเรื่อยๆ) */",
    "    tag: d.tag || undefined,",
    "    /* 🗣 พาข้อความไปกับลิงก์ด้วย — กดแจ้งเตือนแล้วแอปจะอ่านให้ฟังเลย (ภูม 2026-12-18) */",
    "    data: { url: d.url || '/jarvis', say: d.body || '' },",
    "    /* สั่นสั้นๆ ให้รู้ตัวตอนอยู่ในกระเป๋า */",
    "    vibrate: [90, 50, 90],",
    "    /* 🔔 ภูม 2026-12-18 *\"ทำให้เตือนแบบมีเสียงด้วยเลยได้หรือป่าว แอนดรอย\"*",
    "       silent:false = ใช้เสียงของเครื่องตามปกติ (แอนดรอยด์บางรุ่นเงียบถ้าไม่บอก)",
    "       renotify ต้องมากับ tag — เรื่องเดิมที่อัปเดตจะเตือนซ้ำ ไม่ใช่เปลี่ยนเงียบๆ",
    "       requireInteraction = ค้างบนจอจนกด ไม่หายไปเองใน 5 วิ (เรื่องด่วนเท่านั้น) */",
    "    silent: false,",
    "    renotify: d.tag ? true : undefined,",
    "    requireInteraction: !!d.keep,",
    "  }));",
    "});",
    "",
    "/* 👆 กดแจ้งเตือน = เปิดหน้าที่เกี่ยวข้อง",
    "   เปิดแอปค้างอยู่แล้วให้สลับไปแท็บเดิม ไม่เปิดซ้อนใหม่ */",
    "self.addEventListener('notificationclick', (e) => {",
    "  e.notification.close();",
    "  const d = e.notification.data || {};",
    "  let url = d.url || '/jarvis';",
    "  /* พาข้อความไปด้วย แอปจะได้อ่านออกเสียงให้ทันทีที่เปิด */",
    "  if (d.say) url += (url.includes('?') ? '&' : '?') + 'say=' + encodeURIComponent(String(d.say).slice(0, 400));",
    "  e.waitUntil((async () => {",
    "    const all = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });",
    "    for (const c of all) {",
    "      if (c.url.includes(url) && 'focus' in c) return c.focus();",
    "    }",
    "    if (self.clients.openWindow) return self.clients.openWindow(url);",
    "  })());",
    "});",
    "",
    "self.addEventListener('fetch', (e) => {",
    "  /* ยิงเน็ตตรงๆ · ล้มแล้วค่อยบอกว่าออฟไลน์ (เฉพาะการเปิดหน้า) */",
    "  e.respondWith(fetch(e.request).catch(() => {",
    "    if (e.request.mode !== 'navigate') throw new Error('offline');",
    "    return new Response(",
    "      '<!doctype html><meta charset=\"utf-8\">' +",
    "      '<meta name=\"viewport\" content=\"width=device-width,initial-scale=1\">' +",
    "      '<style>body{font-family:system-ui;padding:40px 24px;text-align:center;color:#334}" +
    "h1{font-size:19px;margin:0 0 8px}p{font-size:14px;color:#667;line-height:1.6}" +
    "button{margin-top:18px;padding:11px 22px;border:0;border-radius:10px;background:" + BRAND + ";" +
    "color:#fff;font:inherit;font-weight:700}</style>' +",
    "      '<h1>ไม่มีสัญญาณอินเทอร์เน็ต</h1>' +",
    "      '<p>แอปนี้ต้องต่อเน็ตเพื่อดูงานกับตำแหน่งรถล่าสุด<br>ต่อเน็ตแล้วกดลองใหม่ได้เลย</p>' +",
    "      '<button onclick=\"location.reload()\">ลองใหม่</button>',",
    "      { headers: { 'content-type': 'text/html; charset=utf-8' } });",
    "  }));",
    "});",
  ].join("\n");
}

/**
 * ฝังของที่หน้าเว็บต้องมี เพื่อให้มือถือรู้ว่าติดตั้งเป็นแอปได้
 *
 * @param {string} html  หน้าเว็บ
 * @param {string} base  เส้นทางของแอปนั้น เช่น "/delivery" (manifest/sw อยู่ใต้เส้นนี้)
 * @returns {string} หน้าเว็บที่ฝังแล้ว
 */
function injectPwa(html, base) {
  const b = String(base || "").replace(/\/+$/, "");
  const head = [
    '<link rel="manifest" href="' + b + '/app.webmanifest">',
    '<meta name="theme-color" content="' + BRAND + '">',
    /* iOS ไม่อ่าน manifest — ต้องบอกด้วย meta ของตัวเอง */
    '<meta name="apple-mobile-web-app-capable" content="yes">',
    '<meta name="mobile-web-app-capable" content="yes">',
    '<meta name="apple-mobile-web-app-status-bar-style" content="black-translucent">',
    '<link rel="apple-touch-icon" href="' + b + '/app-icon-180.png">',
    '<link rel="icon" type="image/png" href="' + b + '/app-icon-192.png">',
    "<script>",
    "if('serviceWorker' in navigator){",
    "  window.addEventListener('load',function(){",
    "    navigator.serviceWorker.register(" + JSON.stringify(b + "/app-sw.js") +
      ",{scope:" + JSON.stringify(b + "/") + "}).catch(function(){});",
    "  });",
    "}",
    "<\/script>",
  ].join("\n");

  /* วางก่อนปิด </head> · ไม่มี head ก็แปะหัวไฟล์ไปเลย (ยังทำงานได้) */
  if (/<\/head>/i.test(html)) return html.replace(/<\/head>/i, head + "\n</head>");
  return head + "\n" + html;
}

/**
 * ขึ้นทะเบียนเส้นทางของแอปหนึ่งตัว
 *
 * @param {object} app   express
 * @param {object} opt   { base, name, short, desc }
 *   base  = "/delivery" · name = ชื่อเต็มตอนติดตั้ง · short = ชื่อใต้ไอคอน (สั้น ไม่เกิน ~12 ตัว)
 *
 * 🔓 **ไม่มีด่านคีย์** — ทั้ง 3 ไฟล์เป็นของหน้าตา (ชื่อแอป · ไอคอน · ตัวช่วย)
 *    ไม่มีข้อมูลงานสักอย่าง · และมือถือขอไฟล์พวกนี้ตอนที่ยังไม่มีคุกกี้
 *    ⇒ ถ้าใส่ด่าน จะติดตั้งเป็นแอปไม่ได้เลย (ข้อมูลจริงยังมีด่านเหมือนเดิมทุกเส้น)
 */
function mountPwa(app, opt) {
  const o = opt || {};
  const base = String(o.base || "").replace(/\/+$/, "");
  if (!base) throw new Error("mountPwa: ต้องบอก base เช่น /delivery");
  /* 🔑 หน้าแรกต้องอยู่ใต้ `scope` ของแอป ไม่งั้นกดไอคอนแล้วเด้งออกไปเบราว์เซอร์ปกติ */
  const startUrl = String(o.startUrl || base).replace(/\/+$/, "") || base;
  if (startUrl !== base && !startUrl.startsWith(base + "/")) {
    throw new Error("mountPwa: startUrl ต้องอยู่ใต้ " + base + " (ได้ " + startUrl + ")");
  }

  app.get(base + "/app.webmanifest", (req, res) => {
    res.type("application/manifest+json").send(JSON.stringify({
      name: o.name || "Pacred",
      short_name: o.short || o.name || "Pacred",
      description: o.desc || "",
      /* 🪤 เดิมเขียน `start_url: base` ตายตัว — ค่า startUrl ที่คนเรียกส่งมาถูกทิ้งเงียบๆ
         (AXIS ส่ง startUrl · themeColor · bgColor มาตั้งแต่แรกแต่ไม่เคยมีผล) */
      start_url: startUrl,
      scope: base + "/",
      display: "standalone",          /* เต็มจอ ไม่มีแถบที่อยู่เว็บ */
      orientation: "portrait-primary",
      background_color: o.bgColor || "#ffffff",
      theme_color: o.themeColor || BRAND,
      lang: "th",
      icons: [
        { src: base + "/app-icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
        { src: base + "/app-icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
        { src: base + "/app-icon-512-maskable.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
      ],
    }, null, 2));
  });

  app.get(base + "/app-sw.js", (req, res) => {
    /* 🪤 ตัวช่วยต้องไม่ถูกแคชเอง — ไม่งั้นแก้แล้วมือถือยังใช้ตัวเก่าเป็นวันๆ */
    res.set("cache-control", "no-cache, no-store, must-revalidate");
    res.type("application/javascript").send(swSource());
  });

  for (const size of [180, 192, 512, "512-maskable"]) {
    app.get(base + "/app-icon-" + size + ".png", (req, res) => {
      try {
        res.set("cache-control", "public, max-age=86400");
        res.type("image/png").send(readIcon(size));
      } catch (e) { res.status(404).end(); }
    });
  }
}

module.exports = { injectPwa, mountPwa, swSource, BRAND, ICONS, ICON_DIR };
