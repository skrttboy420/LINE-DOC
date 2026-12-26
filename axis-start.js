/**
 * 🚪 PACRED OS — หน้าแรกของแอป เลือกว่าจะเข้าระบบไหน (ภูม 2026-12-26)
 *
 * ภูม: *"ทำหน้า login ด้วยได้ไหมอะ ไม่ต้องให้กรอกรหัส แต่แค่ทำเป็นปุ่ม กดเข้าสู่ระบบ Axis
 *        กับ อีกปุ่ม เป็นกดเข้าไปหน้า /admin/me/hr … หน้านี้จะสแกนหน้าเข้างานด้วยได้"*
 *      + ส่งแบบมาให้ (การ์ดกลางจอ · โลโก้ PR สามมิติ · แถวไอคอน · ปุ่มใหญ่ด้านล่าง)
 *        *"ถ้ามันใส่ฟังชั่นอะไรหน้าล็อคอินให้ดูตอบโจทย์ได้ก็ดีเลย"*
 *
 * 🔑 ทำไมต้องอยู่ใต้ `/jarvis/` — PWA ของแอปนี้ตั้ง `scope: "/jarvis/"` ไว้
 *    หน้าไหนอยู่นอกขอบเขตนี้ พอกดจากไอคอนแอปจะเด้งออกไปเปิดในเบราว์เซอร์ปกติแทน
 *    (เสียความเป็นแอปเต็มจอ + แจ้งเตือนไม่ผูกกับหน้า) ⇒ วางไว้ที่ `/jarvis/start`
 *
 * 🔓 ไม่มีด่านคีย์ที่ตัวหน้า — มีแค่ปุ่ม ไม่มีข้อมูลงานสักอย่าง ด่านจริงอยู่ที่ปลายทางทุกทาง
 *    ชื่อคนใช้ดึงจาก `/jarvis/api/me` (ซึ่งมีด่าน) — ไม่ได้ก็แค่ไม่โชว์ชื่อ ปุ่มยังกดได้
 *
 * 🪤 ภาพโลโก้ทำด้วย CSS ล้วน ไม่ใช้ไฟล์รูป — หน้านี้เปิดบ่อยที่สุดในแอป
 *    และคนเปิดคือพนักงานในโกดังที่เน็ตไม่ดี ทุกไฟล์ที่ตัดได้คือเปิดเร็วขึ้น
 */

const PACRED_HR_URL = "https://pacred.co.th/admin/me/hr";

/** ทางลัดแถวไอคอน — ปลายทางจริงในระบบนี้ทั้งหมด ไม่ใช่ไอคอนประดับ */
function shortcuts() {
  return [
    { icon: "🙋", label: "สแกนหน้า\nเข้างาน", href: PACRED_HR_URL, tone: "red" },
    { icon: "🏭", label: "ศูนย์จัดการ\nโกดัง", href: "/manager", tone: "gold" },
    { icon: "🚚", label: "งานส่งของ\nวันนี้", href: "/delivery", tone: "gold" },
  ];
}

function page(opt) {
  const o = opt || {};
  const base = o.base || "/jarvis";
  const axisUrl = o.axisUrl || base + "?go=1";
  const list = o.shortcuts || shortcuts();
  const cells = list.map((s) =>
    `<a class="cell ${s.tone}" href="${s.href}">
       <span class="ci">${s.icon}</span>
       <span class="cl">${s.label.replace(/\n/g, "<br>")}</span>
     </a>`).join("");

  return `<!doctype html>
<html lang="th"><head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<title>PACRED OS</title>
<style>
  *{box-sizing:border-box;-webkit-tap-highlight-color:transparent}
  :root{--gold:#f0a84a;--gold2:#ffd089;--red:#d62a2a;--ink:#f6efe6;--muted:#9a8f82}
  html,body{margin:0;min-height:100%}
  body{background:#0a0806;color:var(--ink);
    font-family:"Noto Sans Thai",system-ui,-apple-system,"Segoe UI",sans-serif;
    display:flex;flex-direction:column;align-items:center;min-height:100dvh;
    padding:max(16px,env(safe-area-inset-top)) 16px max(18px,env(safe-area-inset-bottom))}
  /* แสงจากมุมบน-ซ้ายแดง / บน-ขวาทอง เหมือนแบบที่ภูมส่งมา */
  .glow{position:fixed;inset:0;pointer-events:none;
    background:
      radial-gradient(60vw 40vh at 12% 4%,rgba(214,42,42,.20),transparent 62%),
      radial-gradient(60vw 40vh at 88% 6%,rgba(240,168,74,.18),transparent 62%)}

  .card{position:relative;width:100%;max-width:400px;margin:auto 0;
    border-radius:26px;padding:20px 18px 22px;
    background:linear-gradient(170deg,rgba(26,20,14,.96),rgba(12,9,7,.96));
    border:1px solid rgba(240,168,74,.22);
    box-shadow:0 22px 60px rgba(0,0,0,.6),inset 0 1px 0 rgba(255,255,255,.05)}

  .brow{display:flex;align-items:center;justify-content:center;gap:8px}
  .brow b{font-size:13px;letter-spacing:.16em;font-weight:700;
    background:linear-gradient(95deg,var(--red),var(--gold2));
    -webkit-background-clip:text;background-clip:text;color:transparent}
  .dot{width:7px;height:7px;border-radius:50%;background:#49403a;transition:background .25s}
  .dot.on{background:#34d399;box-shadow:0 0 9px #34d399}
  .qe{text-align:center;font-size:10.5px;letter-spacing:.3em;color:var(--muted);margin-top:3px}

  /* โลโก้ PR — ตัวอักษรไล่สีแดง→ทอง + เงาซ้อนให้ดูนูน (CSS ล้วน ไม่ใช้รูป) */
  .logo{height:148px;display:grid;place-items:center;position:relative;margin:4px 0 2px}
  .logo .ring{position:absolute;width:140px;height:140px;border-radius:50%;
    background:radial-gradient(circle,rgba(240,168,74,.16),transparent 66%)}
  .logo .pr{position:relative;font-size:84px;font-weight:900;letter-spacing:-.04em;
    font-family:system-ui,-apple-system,"Segoe UI",sans-serif;
    background:linear-gradient(142deg,#ff5a5a 6%,var(--red) 34%,#c98a2e 62%,var(--gold2) 96%);
    -webkit-background-clip:text;background-clip:text;color:transparent;
    filter:drop-shadow(0 5px 14px rgba(214,42,42,.42)) drop-shadow(0 -2px 9px rgba(240,168,74,.3))}
  .logo .spark{position:absolute;width:13px;height:13px;border-radius:50%;
    background:radial-gradient(circle,#fff6e0,rgba(255,208,137,.08) 68%,transparent);
    animation:pulse 2.6s ease-in-out infinite}
  @keyframes pulse{0%,100%{transform:scale(1);opacity:.95}50%{transform:scale(1.45);opacity:.6}}
  @media (prefers-reduced-motion:reduce){.logo .spark{animation:none}}

  .ttl{margin:0;text-align:center;font-size:23px;font-weight:800;letter-spacing:.07em;
    background:linear-gradient(95deg,#ff6b6b,var(--gold2));
    -webkit-background-clip:text;background-clip:text;color:transparent}
  .tag{text-align:center;font-size:12.5px;color:var(--muted);margin:7px 0 0}
  .who{text-align:center;font-size:12px;color:var(--gold);min-height:17px;margin:5px 0 13px}

  .cells{display:grid;grid-template-columns:repeat(3,1fr);gap:9px;margin-bottom:15px}
  a.cell{display:flex;flex-direction:column;align-items:center;gap:7px;text-decoration:none;
    color:var(--ink);padding:13px 5px 11px;border-radius:15px;
    border:1px solid rgba(240,168,74,.2);background:rgba(240,168,74,.05);
    transition:transform .12s,border-color .12s,background .12s}
  a.cell.red{border-color:rgba(214,42,42,.3);background:rgba(214,42,42,.07)}
  a.cell:active{transform:scale(.95);border-color:rgba(240,168,74,.6);background:rgba(240,168,74,.11)}
  a.cell.red:active{border-color:rgba(214,42,42,.65)}
  .ci{font-size:23px;line-height:1}
  .cl{font-size:10.5px;line-height:1.35;text-align:center;color:#c3b6a8}

  a.go{display:flex;align-items:center;justify-content:center;gap:11px;text-decoration:none;
    padding:17px;border-radius:17px;border:1px solid rgba(255,208,137,.5);
    background:linear-gradient(95deg,#8c1f1f,#b9772a 52%,#e0a44e);
    color:#fff6e8;font-size:17px;font-weight:800;letter-spacing:.04em;
    box-shadow:0 10px 26px rgba(214,42,42,.3);transition:transform .12s,filter .12s}
  a.go:active{transform:scale(.975);filter:brightness(1.12)}
  .go .chev{display:grid;place-items:center;width:25px;height:25px;border-radius:50%;
    background:rgba(255,255,255,.18);font-size:15px;line-height:1}

  .foot{text-align:center;font-size:10.5px;color:#6b6258;margin-top:14px;line-height:1.6}
</style></head>
<body>
  <div class="glow"></div>

  <div class="card">
    <div class="brow"><span class="dot" id="dot"></span><b>PACRED OS</b></div>
    <div class="qe">Q U I C K &nbsp; E N T R Y</div>

    <div class="logo">
      <span class="ring"></span>
      <span class="pr">PR</span>
      <span class="spark"></span>
    </div>

    <p class="ttl">PACRED OS</p>
    <p class="tag">แตะเพื่อเข้าระบบงาน — ไม่ต้องกรอกรหัสซ้ำ</p>
    <p class="who" id="who">กำลังตรวจสอบสิทธิ์…</p>

    <div class="cells">${cells}</div>

    <a class="go" href="${axisUrl}">
      <span>เข้าสู่ระบบ AXIS</span>
      <span class="chev">›</span>
    </a>

    <p class="foot">PACRED OS · เข้าใช้งานเฉพาะพนักงานที่มีสิทธิ์<br>ถ้าเข้าไม่ได้ให้แจ้งภูมิ</p>
  </div>

<script>
/* 🔎 ตรวจสิทธิ์เงียบๆ — ขึ้นชื่อคนที่ล็อกอินอยู่ + ไฟเขียวว่าระบบพร้อม
   ล้มเมื่อไหร่ก็แค่ไม่โชว์ชื่อ ปุ่มทุกปุ่มยังกดได้ตามปกติ (ด่านจริงอยู่ปลายทาง) */
(function () {
  var who = document.getElementById("who"), dot = document.getElementById("dot");
  var done = false;
  function fall(msg) { if (done) return; done = true; who.textContent = msg; }
  setTimeout(function () { fall("แตะปุ่มเพื่อเข้าระบบได้เลย"); }, 4000);
  fetch("${base}/api/me", { credentials: "same-origin" })
    .then(function (r) { return r.ok ? r.json() : null; })
    .then(function (j) {
      if (done) return;
      done = true;
      if (j && j.name) { who.textContent = "สวัสดีครับ " + j.name; dot.classList.add("on"); }
      else who.textContent = "แตะปุ่มเพื่อเข้าระบบได้เลย";
    })
    .catch(function () { fall("แตะปุ่มเพื่อเข้าระบบได้เลย"); });
})();
</` + `script>
</body></html>`;
}

/**
 * ติดหน้าเลือกระบบไว้ที่ `<base>/start`
 * @param {object} app   express app
 * @param {object} opt   { base = "/jarvis" }
 */
function mountAxisStart(app, opt) {
  const o = opt || {};
  const base = String(o.base || "/jarvis").replace(/\/+$/, "");
  app.get(base + "/start", (req, res) => {
    /* ❗ ห้ามให้มือถือเก็บหน้านี้ไว้ — แก้ปุ่มแล้วต้องเห็นทันที */
    res.set("cache-control", "no-cache, no-store, must-revalidate");
    /* `go=1` = ข้ามหน้าต้อนรับของเบราว์เซอร์ในแอป (ดู jarvis-page.js) */
    res.type("html").send(page({ base, axisUrl: base + "?go=1" }));
  });
}

module.exports = { mountAxisStart, PACRED_HR_URL, page, shortcuts };
