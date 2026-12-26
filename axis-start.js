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

/* 🎨 ไอคอนวาดเป็นเส้น (SVG) ไม่ใช้อิโมจิ — ภูม 2026-12-26 *"ใส่ไอคอนอิโมจิมาเลย มันไม่สวยเลย"*
      อิโมจิหน้าตาเปลี่ยนไปตามเครื่อง (Android/iOS/Windows คนละแบบ) และสีไม่เข้ากับธีมแดง-ทอง
      เส้น SVG คุมสีได้ด้วย currentColor ⇒ เข้าชุดกับการ์ดเสมอ และคมทุกความละเอียดจอ */
const SVG = {
  /* ใบหน้าในกรอบสแกน — ลงเวลาเข้างานด้วยการสแกนหน้า */
  face: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M3 8V5.5A2.5 2.5 0 0 1 5.5 3H8M16 3h2.5A2.5 2.5 0 0 1 21 5.5V8M21 16v2.5a2.5 2.5 0 0 1-2.5 2.5H16M8 21H5.5A2.5 2.5 0 0 1 3 18.5V16"/><circle cx="12" cy="10.4" r="2.4"/><path d="M7.9 17c.5-1.9 2.2-3.1 4.1-3.1s3.6 1.2 4.1 3.1"/></svg>',
  /* อาคารโกดังหลังคาจั่ว + ประตู — ศูนย์จัดการโกดัง */
  hub: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M3 20V9.6L12 4l9 5.6V20"/><path d="M3 20h18"/><path d="M9.2 20v-5.2h5.6V20"/><path d="M9.2 11.1h5.6"/></svg>',
  /* รถบรรทุกหัวลาก — งานส่งของ */
  truck: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M2.6 7.2h10.6v9H2.6z"/><path d="M13.2 10.4h3.9l2.8 3v2.8h-6.7z"/><circle cx="6.6" cy="18.2" r="1.9"/><circle cx="16.6" cy="18.2" r="1.9"/><path d="M8.5 18.2h6.2"/></svg>',
};

/** ทางลัดแถวไอคอน — ปลายทางจริงในระบบนี้ทั้งหมด ไม่ใช่ไอคอนประดับ */
function shortcuts() {
  return [
    { svg: SVG.face, label: "สแกนหน้า\nเข้างาน", href: PACRED_HR_URL, tone: "red" },
    { svg: SVG.hub, label: "ศูนย์จัดการ\nโกดัง", href: "/manager", tone: "gold" },
    { svg: SVG.truck, label: "งานส่งของ\nวันนี้", href: "/delivery", tone: "gold" },
  ];
}

function page(opt) {
  const o = opt || {};
  const base = o.base || "/jarvis";
  const axisUrl = o.axisUrl || base + "?go=1";
  const list = o.shortcuts || shortcuts();
  const cells = list.map((s) =>
    `<a class="cell ${s.tone}" href="${s.href}" data-snd="tap">
       <span class="ci">${s.svg}</span>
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

  /* 🔇 ปิดเสียงได้ตรงนี้เลย — ภูม: *"สามารถไปกดปิดเสียงจิ้ม เสียงแอพ ในตั้งค่าได้"*
     ค่าเก็บที่เครื่อง ไม่ใช่ที่เซิร์ฟเวอร์ เพราะคนเดียวกันอาจอยากให้มือถือดังแต่คอมเงียบ */
  .mute{position:absolute;top:14px;right:14px;width:32px;height:32px;padding:0;
    border-radius:50%;border:1px solid rgba(240,168,74,.22);background:rgba(240,168,74,.06);
    color:var(--muted);font-size:14px;line-height:1;cursor:pointer;display:grid;place-items:center}
  .mute:active{transform:scale(.92)}
  .mute.on{color:var(--gold);border-color:rgba(240,168,74,.45)}

  .brow{display:flex;align-items:center;justify-content:center;gap:8px}
  .brow b{font-size:13px;letter-spacing:.16em;font-weight:700;
    background:linear-gradient(95deg,var(--red),var(--gold2));
    -webkit-background-clip:text;background-clip:text;color:transparent}
  .dot{width:7px;height:7px;border-radius:50%;background:#49403a;transition:background .25s}
  .dot.on{background:#34d399;box-shadow:0 0 9px #34d399}
  .qe{text-align:center;font-size:10.5px;letter-spacing:.3em;color:var(--muted);margin-top:3px}

  /* โลโก้ = ไอคอนแอปตัวจริง (ภูม 2026-12-26: *"โลโก้ของแอพก็มีแล้วหนิ เอาโลโก้แอพสิ"*)
     ไฟล์เดียวกับที่ขึ้นบนหน้าจอโฮมตอนติดตั้งแอป ⇒ เปิดมาแล้วรู้ทันทีว่าแอปไหน */
  .logo{height:156px;display:grid;place-items:center;position:relative;margin:6px 0 2px}
  .logo .ring{position:absolute;width:150px;height:150px;border-radius:50%;
    background:radial-gradient(circle,rgba(240,168,74,.2),transparent 66%);
    animation:breathe 3.4s ease-in-out infinite}
  /* 🪤 ไฟล์ไอคอนมีพื้นหลังเทาติดมาด้วย (ทำไว้ให้ขึ้นบนหน้าจอโฮม) ⇒ ใส่กรอบมนให้ดูเป็นไอคอนลอย
     เคยลอง mix-blend-mode ให้พื้นกลืน แต่วงแสงด้านหลังบังไว้ เลยไม่ได้ผล */
  .logo .mark{position:relative;width:142px;height:142px;border-radius:31px;
    box-shadow:0 10px 30px rgba(214,42,42,.26),0 -3px 18px rgba(240,168,74,.16),
      inset 0 0 0 1px rgba(240,168,74,.14)}
  @keyframes breathe{0%,100%{transform:scale(1);opacity:.9}50%{transform:scale(1.1);opacity:.55}}
  @media (prefers-reduced-motion:reduce){.logo .ring{animation:none}}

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
  .ci{display:grid;place-items:center;width:25px;height:25px;color:var(--gold)}
  .ci svg{width:25px;height:25px}
  a.cell.red .ci{color:#ff7a7a}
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
    <button class="mute" id="mute" type="button" aria-label="เปิด/ปิดเสียงในแอป"></button>
    <div class="brow"><span class="dot" id="dot"></span><b>PACRED OS</b></div>
    <div class="qe">Q U I C K &nbsp; E N T R Y</div>

    <div class="logo">
      <span class="ring"></span>
      <img class="mark" src="${base}/app-icon-512.png" alt="Pacred" width="140" height="140" decoding="async">
    </div>

    <p class="ttl">PACRED OS</p>
    <p class="tag">แตะเพื่อเข้าระบบงาน — ไม่ต้องกรอกรหัสซ้ำ</p>
    <p class="who" id="who">กำลังตรวจสอบสิทธิ์…</p>

    <div class="cells">${cells}</div>

    <a class="go" href="${axisUrl}" id="go" data-snd="boot">
      <span>เข้าสู่ระบบ AXIS</span>
      <span class="chev">›</span>
    </a>

    <p class="foot">PACRED OS · เข้าใช้งานเฉพาะพนักงานที่มีสิทธิ์<br>ถ้าเข้าไม่ได้ให้แจ้งภูมิ</p>
  </div>

<script src="${base}/snd.js"></script>
<script>
/* 🔊 เสียง — จิ้มเมนู + เสียงเปิดระบบตอนกดปุ่มใหญ่ (ภูม 2026-12-26)
   🪤 กดปุ่มแล้วหน้าเปลี่ยนทันที เสียงจะถูกตัดกลางคัน ⇒ หน่วงเปลี่ยนหน้า 420 ms
      ให้เสียงได้ดังก่อน (สั้นพอที่จะไม่รู้สึกว่าแอปอืด) · ปิดเสียงอยู่ = ไปทันทีไม่หน่วง */
(function () {
  var S = window.AxisSound;
  var mute = document.getElementById("mute");
  function paint() { if (!S) return; mute.textContent = S.on() ? "🔊" : "🔇"; mute.classList.toggle("on", S.on()); }
  if (S) {
    paint();
    mute.onclick = function () { S.setOn(!S.on()); paint(); if (S.on()) S.tap(); };
    document.querySelectorAll('[data-snd="tap"]').forEach(function (el) {
      el.addEventListener("click", function () { S.tap(); });
    });
    /* 🖥 กดเข้าระบบ = ขึ้นหน้าจอบูต (แถบโหลด + แผง HUD) พร้อมเสียง แล้วค่อยเข้า AXIS
       ภูม 2026-12-26: *"อยากให้มีแทบโหลดแบบรูปที่ 1"* + *"แผง HUD ชอบมากเลยอยากได้มาใส่ด้วย"*
       แตะที่ไหนก็ข้ามได้ · ปิดเสียงอยู่ = ย่อเวลาลงครึ่งหนึ่ง (คนที่ปิดเสียงมักรีบ) */
    var go = document.getElementById("go");
    go.addEventListener("click", function (e) {
      if (!window.AxisBoot) return;              /* โหลดตัวบูตไม่ได้ = เข้าตรงเหมือนเดิม */
      e.preventDefault();
      S.boot();
      window.AxisBoot.run(go.getAttribute("href"), S.on());
    });
  } else {
    mute.style.display = "none";
  }
})();
</script>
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
