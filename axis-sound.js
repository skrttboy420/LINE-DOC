/**
 * 🔊 เสียงของแอป — เสียงจิ้มเมนู + เสียงตอนเปิดระบบ (ภูม 2026-12-26)
 *
 * ภูม: *"อยากได้เสียงตอนกดเข้าระบบด้วยอะ กับเสียงตอนจิ้มเข้าเมนูไรงี้อะ
 *        แต่สามารถไปกดปิดเสียงจิ้ม เสียงแอพ ในตั้งค่าได้ไรงี้อะ …
 *        อยากให้มีเสียงเหมือน ปัญญาประดิษฐ์กำลังเปิดระบบตัวเองไรงี้"*
 *
 * ┌─ เสียง 2 แบบ มาจากคนละทาง และตั้งใจให้ต่างกัน ────────────────────────┐
 * │ จิ้ม  = ไฟล์ `app-sounds/tap.mp3` ที่ภูมหามาเอง (11 KB · โหลดครั้งเดียว) │
 * │ เปิดระบบ = **สังเคราะห์สดในเครื่อง** ไม่มีไฟล์ ไม่กินเน็ตสักไบต์         │
 * └────────────────────────────────────────────────────────────────────────┘
 *
 * 🪤 ทำไมเสียงเปิดระบบถึงไม่ใช้ไฟล์ — เสียงแบบ "AI กำลังบูต" ที่ฟังดูดีจะยาว 2-3 วินาที
 *    = ไฟล์ 40-60 KB ที่ต้องโหลดก่อนได้ยิน พนักงานในโกดังเน็ตไม่ดีจะกดแล้วเงียบ
 *    แล้วเสียงค่อยมาทีหลังตอนเปลี่ยนหน้าไปแล้ว ⇒ สังเคราะห์เองดังทันทีเสมอ
 *    และแก้โทนได้ด้วยการแก้ตัวเลข ไม่ต้องไปหาไฟล์ใหม่
 *
 * 🔇 ปิดได้ — เก็บที่เครื่องคนใช้ (`localStorage`) ไม่ใช่ที่เซิร์ฟเวอร์
 *    เพราะคนคนเดียวอาจใช้ทั้งมือถือในโกดัง (อยากได้เสียง) และคอมในออฟฟิศ (ไม่อยากให้ดัง)
 *
 * 🔓 ไม่มีด่านคีย์ — เป็นไฟล์หน้าตาเหมือนไอคอนแอป ไม่มีข้อมูลงาน
 *    และเบราว์เซอร์ขอไฟล์พวกนี้ตอนยังไม่มีคุกกี้
 */

const fs = require("fs");
const path = require("path");

const SOUND_DIR = "app-sounds";
let tapCache = null;

/** ตัวจัดการเสียงฝั่งหน้าเว็บ — เสิร์ฟเป็น `<base>/snd.js` */
function clientSource(base) {
  const b = String(base || "").replace(/\/+$/, "");
  return `/* 🔊 เสียงของแอป Pacred — ดูที่มาใน axis-sound.js */
(function (w) {
  var KEY = "axis.sound";          /* "0" = ปิด · อย่างอื่น/ไม่มี = เปิด */
  var tapUrl = ${JSON.stringify(b + "/snd/tap.mp3")};
  var pool = [], POOL = 4, idx = 0, ctx = null, warmed = false;

  function on() { try { return w.localStorage.getItem(KEY) !== "0"; } catch (e) { return true; } }
  function setOn(v) { try { w.localStorage.setItem(KEY, v ? "1" : "0"); } catch (e) {} }

  /* 🪤 เบราว์เซอร์ห้ามเล่นเสียงก่อนคนแตะจอครั้งแรก — ปลุกตอนแตะครั้งแรกเสมอ
     ไม่งั้นเสียงแรกที่ควรดัง (ตอนกดเข้าระบบ) จะเงียบ แล้วเสียงถัดไปถึงดัง */
  function wake() {
    if (warmed) return;
    warmed = true;
    try {
      var AC = w.AudioContext || w.webkitAudioContext;
      if (AC) { ctx = ctx || new AC(); if (ctx.state === "suspended") ctx.resume(); }
    } catch (e) {}
  }
  w.addEventListener("pointerdown", wake, { once: true, capture: true });
  w.addEventListener("keydown", wake, { once: true, capture: true });

  /* เสียงจิ้ม — เตรียมไว้หลายตัวเพราะคนรัวเมนูได้ ตัวเดียวจะตัดเสียงตัวเองทิ้ง */
  function tap() {
    if (!on()) return;
    try {
      if (!pool.length) {
        for (var i = 0; i < POOL; i++) { var a = new Audio(tapUrl); a.volume = 0.42; a.preload = "auto"; pool.push(a); }
      }
      var el = pool[idx++ % POOL];
      el.currentTime = 0;
      var p = el.play();
      if (p && p.catch) p.catch(function () {});   /* กดก่อนแตะจอ = เงียบไป ไม่ต้องฟ้อง */
    } catch (e) {}
  }

  /* 🤖 เสียง "ระบบกำลังเปิดตัวเอง" — สังเคราะห์สด 3 ชั้นซ้อน:
       ① เสียงกวาดความถี่ขึ้น (จาก 180 → 900 Hz) = ระบบกำลังไต่ขึ้นมา
       ② คอร์ด 3 เสียง (A4 · C#5 · E5) เข้าทีละตัว = ส่วนประกอบทยอยพร้อม
       ③ เสียงลมจางๆ ท้ายสุด = ระบบพร้อมแล้ว
     ปรับโทนได้ที่ตัวเลขพวกนี้ตรงๆ ไม่ต้องไปหาไฟล์ใหม่ */
  function boot() {
    if (!on()) return;
    try {
      wake();
      var AC = w.AudioContext || w.webkitAudioContext;
      if (!AC) return;
      ctx = ctx || new AC();
      if (ctx.state === "suspended") ctx.resume();
      var t = ctx.currentTime, out = ctx.createGain();
      out.gain.value = 0.3;
      out.connect(ctx.destination);

      /* ① กวาดขึ้น */
      var s = ctx.createOscillator(), sg = ctx.createGain();
      s.type = "sawtooth";
      s.frequency.setValueAtTime(180, t);
      s.frequency.exponentialRampToValueAtTime(900, t + 0.52);
      var lp = ctx.createBiquadFilter();
      lp.type = "lowpass";
      lp.frequency.setValueAtTime(600, t);
      lp.frequency.exponentialRampToValueAtTime(5200, t + 0.52);
      sg.gain.setValueAtTime(0.0001, t);
      sg.gain.exponentialRampToValueAtTime(0.26, t + 0.14);
      sg.gain.exponentialRampToValueAtTime(0.0001, t + 0.62);
      s.connect(lp); lp.connect(sg); sg.connect(out);
      s.start(t); s.stop(t + 0.66);

      /* ② คอร์ดเข้าทีละตัว */
      [[440, 0.30], [554.37, 0.40], [659.25, 0.50]].forEach(function (n) {
        var o = ctx.createOscillator(), g = ctx.createGain();
        o.type = "triangle";
        o.frequency.value = n[0];
        var a = t + n[1];
        g.gain.setValueAtTime(0.0001, a);
        g.gain.exponentialRampToValueAtTime(0.14, a + 0.05);
        g.gain.exponentialRampToValueAtTime(0.0001, a + 0.85);
        o.connect(g); g.connect(out);
        o.start(a); o.stop(a + 0.9);
      });

      /* ③ ลมจางท้ายสุด */
      var len = Math.floor(ctx.sampleRate * 0.5);
      var buf = ctx.createBuffer(1, len, ctx.sampleRate), d = buf.getChannelData(0);
      for (var i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len);
      var ns = ctx.createBufferSource(), ng = ctx.createGain(), bp = ctx.createBiquadFilter();
      ns.buffer = buf;
      bp.type = "bandpass"; bp.frequency.value = 2400; bp.Q.value = 0.9;
      ng.gain.setValueAtTime(0.0001, t + 0.42);
      ng.gain.exponentialRampToValueAtTime(0.07, t + 0.52);
      ng.gain.exponentialRampToValueAtTime(0.0001, t + 1.05);
      ns.connect(bp); bp.connect(ng); ng.connect(out);
      ns.start(t + 0.42);
    } catch (e) {}
  }

  w.AxisSound = { tap: tap, boot: boot, on: on, setOn: setOn };
})(window);
`;
}

/**
 * ติดไฟล์เสียง + ตัวจัดการไว้ที่ `<base>/snd.js` และ `<base>/snd/tap.mp3`
 * @param {object} app   express app
 * @param {object} opt   { base = "/jarvis" }
 */
function mountAxisSound(app, opt) {
  const o = opt || {};
  const base = String(o.base || "/jarvis").replace(/\/+$/, "");

  app.get(base + "/snd.js", (req, res) => {
    res.set("cache-control", "no-cache, no-store, must-revalidate");
    res.type("application/javascript").send(clientSource(base));
  });

  app.get(base + "/snd/tap.mp3", (req, res) => {
    try {
      if (!tapCache) tapCache = fs.readFileSync(path.join(__dirname, SOUND_DIR, "tap.mp3"));
      res.set("cache-control", "public, max-age=604800");   /* เสียงไม่เปลี่ยน เก็บไว้ได้ 7 วัน */
      res.type("audio/mpeg").send(tapCache);
    } catch (e) {
      res.status(404).end();
    }
  });
}

module.exports = { mountAxisSound, clientSource };
