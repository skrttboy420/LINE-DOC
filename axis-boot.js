/**
 * 🖥 หน้าจอบูต — แถบโหลด + แผง HUD ตอนกดเข้าระบบ (ภูม 2026-12-26)
 *
 * ภูม: *"เวลากดเข้าสู่ระบบ อยากให้มีแทบโหลดแบบรูปที่ 1"* (SYNCHRONIZING · 84% READY)
 *      + *"อันนี้มันเป็นแบบขยับได้ … ชอบมากเลยอยากได้มาใส่ด้วย"* (แผง HUD กรอบมุม ·
 *        รายการ COMPLETED/LOADING · วงโลก · คลื่นเสียง)
 *
 * 🎨 ทรงตามรูปที่ภูมส่ง แต่เปลี่ยนจากฟ้าเป็นทอง-แดงให้เข้าชุดกับหน้า PACRED OS
 *    อยากได้ฟ้าตามรูปเป๊ะ แก้แค่ตัวแปร --c1/--c2 ข้างล่าง
 *
 * 🪤 ของแบบนี้พนักงานเห็นวันละหลายรอบ สวยวันแรก รำคาญวันที่สาม ⇒ กติกา 3 ข้อ:
 *    ① จบใน ~1.7 วินาที (เท่าไฟล์เสียง) ไม่ยืดกว่านี้
 *    ② แตะที่ไหนก็ข้ามได้ทันที
 *    ③ ปิดเสียงอยู่ = ย่อเหลือ 0.9 วินาที (คนที่ปิดเสียงมักรีบ)
 *
 * 🔇 เคารพ prefers-reduced-motion — เครื่องที่ตั้งลดการเคลื่อนไหวจะข้ามไปเลย
 */

/** โค้ดฝั่งหน้าเว็บ — เสิร์ฟรวมไปกับ snd.js เพื่อไม่ต้องโหลดไฟล์เพิ่ม */
function clientSource() {
  return `/* 🖥 หน้าจอบูตของ PACRED OS — ดูที่มาใน axis-boot.js */
(function (w, d) {
  /* ⏱ 1700 = ยาวเท่าไฟล์เสียงที่ภูมหามา (1.59 วิ) บวกหางนิดหน่อย
     ตั้งยาวกว่านี้ = เสียงจบแล้วแถบยังวิ่ง ดูเหมือนค้าง · สั้นกว่า = ตัดเสียงกลางคัน */
  var FULL = 1700, SHORT = 900;   /* มีเสียง / ปิดเสียง (ms) */

  var CSS = [
    '#axboot{position:fixed;inset:0;z-index:9999;background:#060504;color:#f6efe6;',
    '  font-family:"Noto Sans Thai",system-ui,-apple-system,sans-serif;',
    '  display:flex;flex-direction:column;justify-content:center;gap:14px;',
    '  padding:26px 20px;opacity:0;transition:opacity .18s;',
    '  --c1:#f0a84a;--c2:#ffd089;--c3:#d62a2a}',
    '#axboot.in{opacity:1}',
    /* กริดจุดจางๆ เป็นพื้นหลัง เหมือนในรูปที่ภูมส่ง */
    '#axboot:before{content:"";position:absolute;inset:0;pointer-events:none;opacity:.5;',
    '  background-image:radial-gradient(rgba(240,168,74,.17) 1px,transparent 1px);',
    '  background-size:17px 17px}',
    '#axboot .wrap{position:relative;width:100%;max-width:420px;margin:0 auto}',
    /* กรอบมุมแบบ HUD */
    '#axboot .hud{position:relative;border-radius:14px;padding:15px 14px;',
    '  background:rgba(14,10,7,.86);border:1px solid rgba(240,168,74,.16)}',
    '#axboot .hud:before,#axboot .hud:after{content:"";position:absolute;width:26px;height:26px;',
    '  border:2px solid var(--c1)}',
    '#axboot .hud:before{top:-1px;left:-1px;border-right:0;border-bottom:0;border-radius:13px 0 0 0}',
    '#axboot .hud:after{bottom:-1px;right:-1px;border-left:0;border-top:0;border-radius:0 0 13px 0}',
    '#axboot .ttl{display:flex;align-items:center;gap:8px;font-size:11px;letter-spacing:.22em;',
    '  color:var(--c1);font-weight:700;margin-bottom:12px}',
    '#axboot .ttl i{flex:1;height:1px;background:linear-gradient(90deg,var(--c1),transparent);font-style:normal}',
    /* รายการขั้นตอน */
    '#axboot .step{display:flex;align-items:center;gap:9px;margin:7px 0;font-size:11.5px;',
    '  letter-spacing:.08em;opacity:.28;transition:opacity .22s}',
    '#axboot .step.on{opacity:1}',
    '#axboot .step b{flex:0 0 118px;font-weight:600;padding:3px 8px;border-radius:5px;',
    '  background:rgba(240,168,74,.12);color:var(--c2);font-size:10.5px}',
    '#axboot .step.on b{background:rgba(240,168,74,.26)}',
    '#axboot .step s{text-decoration:none;color:#8d8276;font-size:10.5px}',
    '#axboot .step.on s{color:#34d399}',
    /* แถบโหลด (รูปที่ 1) */
    '#axboot .bar{margin-top:14px}',
    '#axboot .blab{display:flex;justify-content:space-between;align-items:baseline;',
    '  font-size:10.5px;letter-spacing:.2em;color:#9a8f82;margin-bottom:6px}',
    '#axboot .blab u{text-decoration:none;color:var(--c2);font-weight:700;letter-spacing:.08em}',
    '#axboot .btr{height:13px;border-radius:7px;border:1px solid rgba(240,168,74,.34);',
    '  background:rgba(0,0,0,.42);padding:2px;overflow:hidden}',
    '#axboot .bfl{height:100%;width:0;border-radius:5px;transition:width .16s linear;',
    '  background:linear-gradient(90deg,var(--c3),#e8893a 48%,var(--c2));',
    '  box-shadow:0 0 14px rgba(240,168,74,.5)}',
    /* วงโลก + คลื่นเสียง */
    '#axboot .btm{display:flex;align-items:center;gap:14px;margin-top:14px}',
    '#axboot .globe{flex:0 0 54px;height:54px;position:relative}',
    '#axboot .globe svg{width:54px;height:54px}',
    '#axboot .globe .spin{transform-origin:50% 50%;animation:axspin 2.4s linear infinite}',
    '@keyframes axspin{to{transform:rotate(360deg)}}',
    '#axboot .wave{flex:1;display:flex;align-items:center;gap:3px;height:38px}',
    '#axboot .wave i{flex:1;background:linear-gradient(180deg,var(--c2),var(--c1));',
    '  border-radius:2px;height:12%;animation:axwave 1.05s ease-in-out infinite}',
    '@keyframes axwave{0%,100%{height:12%;opacity:.5}50%{height:92%;opacity:1}}',
    '#axboot .skip{text-align:center;font-size:10.5px;color:#6b6258;margin-top:15px}',
    '@media (prefers-reduced-motion:reduce){#axboot .globe .spin,#axboot .wave i{animation:none}}',
  ].join("");

  var STEPS = [
    ["AUTH_7741", "ยืนยันตัวตน"],
    ["WAREHOUSE_CORE", "ต่อระบบโกดัง"],
    ["AXIS_BRAIN", "ปลุกผู้ช่วย"],
  ];

  function build() {
    var st = d.createElement("style"); st.textContent = CSS; d.head.appendChild(st);
    var box = d.createElement("div"); box.id = "axboot";
    var bars = "";
    for (var i = 0; i < 22; i++) bars += '<i style="animation-delay:' + (i * 0.045).toFixed(2) + 's"></i>';
    var steps = STEPS.map(function (s, i) {
      return '<div class="step" data-i="' + i + '"><b>' + s[0] + '</b><s>' + s[1] + '</s></div>';
    }).join("");
    box.innerHTML =
      '<div class="wrap"><div class="hud">' +
        '<div class="ttl"><span>PACRED OS</span><i></i><span>SYSTEM BOOT</span></div>' +
        steps +
        '<div class="bar"><div class="blab"><span>SYNCHRONIZING</span>' +
          '<span><u id="axpc">0%</u> READY</span></div>' +
          '<div class="btr"><div class="bfl" id="axfl"></div></div></div>' +
        '<div class="btm">' +
          '<div class="globe"><svg viewBox="0 0 54 54" fill="none" stroke="currentColor">' +
            '<circle cx="27" cy="27" r="19" stroke="rgba(240,168,74,.22)" stroke-width="1"/>' +
            '<ellipse cx="27" cy="27" rx="9" ry="19" stroke="rgba(240,168,74,.22)" stroke-width="1"/>' +
            '<path d="M8 27h38M11 18h32M11 36h32" stroke="rgba(240,168,74,.18)" stroke-width="1"/>' +
            '<circle class="spin" cx="27" cy="27" r="23" stroke="#ffd089" stroke-width="2"' +
              ' stroke-linecap="round" stroke-dasharray="34 110"/>' +
          '</svg></div>' +
          '<div class="wave">' + bars + '</div>' +
        '</div>' +
      '</div><div class="skip">แตะที่ไหนก็ได้เพื่อข้าม</div></div>';
    d.body.appendChild(box);
    return box;
  }

  /**
   * เล่นหน้าจอบูตแล้วค่อยไปต่อ
   * @param {string} href ปลายทาง · @param {boolean} withSound มีเสียงไหม
   */
  function run(href, withSound) {
    var reduce = false;
    try { reduce = matchMedia("(prefers-reduced-motion: reduce)").matches; } catch (e) {}
    if (reduce) { location.href = href; return; }

    var ms = withSound ? FULL : SHORT;
    var box = build(), fl = d.getElementById("axfl"), pc = d.getElementById("axpc");
    var steps = box.querySelectorAll(".step");
    requestAnimationFrame(function () { box.classList.add("in"); });

    var t0 = performance.now(), done = false;
    function go() {
      if (done) return;
      done = true;
      location.href = href;
    }
    box.addEventListener("pointerdown", go);           /* ② แตะข้ามได้ */

    (function tick() {
      if (done) return;
      var p = Math.min(1, (performance.now() - t0) / ms);
      /* ไต่เร็วตอนต้น ช้าตอนปลาย — ให้รู้สึกเหมือนระบบจริงกำลังทำงาน ไม่ใช่แถบปลอมวิ่งเท่าๆ กัน */
      var shown = Math.round((1 - Math.pow(1 - p, 2.1)) * 100);
      fl.style.width = shown + "%";
      pc.textContent = shown + "%";
      for (var i = 0; i < steps.length; i++) {
        if (p >= (i + 0.7) / steps.length) steps[i].classList.add("on");
      }
      if (p >= 1) { go(); return; }
      requestAnimationFrame(tick);
    })();
  }

  w.AxisBoot = { run: run };
})(window, document);
`;
}

module.exports = { clientSource };
