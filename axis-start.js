/**
 * 🚪 หน้าแรกของแอป — เลือกว่าจะเข้า AXIS หรือเข้าระบบ Pacred (ภูม 2026-12-26)
 *
 * ภูม: *"ตอนนี้เข้าแอพมามันเปิดมาเป็นหน้า axis เลย … ทำหน้า login ด้วยได้ไหม
 *        ไม่ต้องให้กรอกรหัส แต่แค่ทำเป็นปุ่ม กดเข้าสู่ระบบ Axis กับ อีกปุ่ม
 *        เป็นกดเข้าไปหน้า /admin/me/hr … เพราะถ้าแบบมือถือ หน้านี้จะสแกนหน้าเข้างานด้วยได้"*
 *
 * 🔑 ทำไมต้องอยู่ใต้ `/jarvis/` — PWA ของแอปนี้ตั้ง `scope: "/jarvis/"` ไว้
 *    หน้าไหนอยู่นอกขอบเขตนี้ พอกดจากไอคอนแอปจะเด้งออกไปเปิดในเบราว์เซอร์ปกติแทน
 *    (เสียความเป็นแอปเต็มจอ + แจ้งเตือนไม่ผูกกับหน้า) ⇒ วางไว้ที่ `/jarvis/start`
 *
 * 🔓 ไม่มีด่านคีย์ — หน้านี้มีแค่ปุ่ม 2 ปุ่ม ไม่มีข้อมูลงานสักอย่าง
 *    ด่านจริงอยู่ที่ปลายทางทั้งสองทางเหมือนเดิมทุกประการ
 */

const PACRED_HR_URL = "https://pacred.co.th/admin/me/hr";

function page(opt) {
  const o = opt || {};
  const axisUrl = o.axisUrl || "/jarvis?go=1";
  const hrUrl = o.hrUrl || PACRED_HR_URL;
  return `<!doctype html>
<html lang="th"><head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<title>Pacred — เลือกระบบ</title>
<style>
  *{box-sizing:border-box;-webkit-tap-highlight-color:transparent}
  :root{--gold:#f0a84a;--ink:#f6efe6;--muted:#9a8f82}
  html,body{margin:0;height:100%}
  body{background:#0a0806;color:var(--ink);
    font-family:"Noto Sans Thai",system-ui,-apple-system,"Segoe UI",sans-serif;
    display:flex;flex-direction:column;min-height:100dvh;
    padding:max(28px,env(safe-area-inset-top)) 22px max(28px,env(safe-area-inset-bottom))}
  /* วงโคจรจางๆ ให้เข้าชุดกับจอ AXIS — ไม่ใช้รูป ไม่กินเน็ต */
  .halo{position:fixed;left:50%;top:46%;width:116vw;height:116vw;transform:translate(-50%,-50%);
    border-radius:50%;pointer-events:none;
    background:radial-gradient(circle,rgba(240,168,74,.11) 0%,rgba(240,168,74,.04) 42%,transparent 68%)}
  .top{position:relative;text-align:center;padding-top:6vh}
  .mark{font-size:25px;font-weight:700;letter-spacing:.22em;color:var(--gold);margin:0}
  .sub{margin:9px 0 0;font-size:13.5px;color:var(--muted)}
  .mid{position:relative;flex:1;display:flex;flex-direction:column;justify-content:center;gap:14px;
    max-width:420px;width:100%;margin:0 auto}
  a.btn{display:flex;align-items:center;gap:14px;text-decoration:none;color:inherit;
    padding:17px 18px;border-radius:16px;border:1px solid rgba(240,168,74,.26);
    background:rgba(18,13,9,.92);transition:transform .12s,border-color .12s}
  a.btn:active{transform:scale(.985);border-color:rgba(240,168,74,.55)}
  a.btn.red{border-color:rgba(214,42,42,.34);background:rgba(26,10,10,.92)}
  .ico{width:46px;height:46px;flex:0 0 46px;border-radius:13px;display:grid;place-items:center;
    font-size:23px;background:rgba(240,168,74,.12)}
  a.btn.red .ico{background:rgba(214,42,42,.16)}
  .tx b{display:block;font-size:16.5px;font-weight:600;line-height:1.3}
  .tx span{display:block;font-size:12.5px;color:var(--muted);margin-top:3px;line-height:1.45}
  .arrow{margin-left:auto;color:var(--muted);font-size:19px}
  .foot{position:relative;text-align:center;font-size:11.5px;color:#6b6258;padding-top:18px}
</style></head>
<body>
  <div class="halo"></div>

  <div class="top">
    <p class="mark">P A C R E D</p>
    <p class="sub">เลือกระบบที่จะเข้าใช้งาน</p>
  </div>

  <div class="mid">
    <a class="btn" href="${axisUrl}">
      <span class="ico">🪐</span>
      <span class="tx"><b>เข้าสู่ระบบ Axis</b><span>ถามงานโกดัง · เช็คตู้ · เตรียมส่ง</span></span>
      <span class="arrow">›</span>
    </a>

    <a class="btn red" href="${hrUrl}">
      <span class="ico">🙋</span>
      <span class="tx"><b>เข้าระบบ Pacred</b><span>ลงเวลาเข้างานด้วยการสแกนใบหน้า · ลา</span></span>
      <span class="arrow">›</span>
    </a>
  </div>

  <div class="foot">กดปุ่มใดปุ่มหนึ่งเพื่อเข้าใช้งาน — ไม่ต้องกรอกรหัสผ่านซ้ำ</div>
</body></html>`;
}

/**
 * ติดหน้าเลือกระบบไว้ที่ `<base>/start`
 * @param {object} app   express app
 * @param {object} opt   { base = "/jarvis", hrUrl }
 */
function mountAxisStart(app, opt) {
  const o = opt || {};
  const base = String(o.base || "/jarvis").replace(/\/+$/, "");
  app.get(base + "/start", (req, res) => {
    /* ❗ ห้ามให้มือถือเก็บหน้านี้ไว้ — แก้ปุ่มแล้วต้องเห็นทันที */
    res.set("cache-control", "no-cache, no-store, must-revalidate");
    res.type("html").send(page({
      /* `go=1` = ข้ามหน้าต้อนรับของเบราว์เซอร์ในแอป (ดู jarvis-page.js) */
      axisUrl: base + "?go=1",
      hrUrl: o.hrUrl || PACRED_HR_URL,
    }));
  });
}

module.exports = { mountAxisStart, PACRED_HR_URL, page };
