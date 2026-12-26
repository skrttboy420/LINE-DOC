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
const { clientSource: bootSource } = require("./axis-boot");

const SOUND_DIR = "app-sounds";
const ALLOW = ["tap", "boot"];   /* tap = จิ้มเมนู · boot = ตอนเข้าระบบ */
const cache = {};

/** ตัวจัดการเสียงฝั่งหน้าเว็บ — เสิร์ฟเป็น `<base>/snd.js` */
function clientSource(base) {
  const b = String(base || "").replace(/\/+$/, "");
  return `/* 🔊 เสียงของแอป Pacred — ดูที่มาใน axis-sound.js */
(function (w) {
  var KEY = "axis.sound";          /* "0" = ปิด · อย่างอื่น/ไม่มี = เปิด */
  var tapUrl = ${JSON.stringify(b + "/snd/tap.mp3")};
  var bootUrl = ${JSON.stringify(b + "/snd/boot.mp3")};
  var pool = [], POOL = 4, idx = 0, ctx = null, warmed = false, bootEl = null;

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

  /* 🤖 เสียงเปิดระบบ — ไฟล์ที่ภูมหามาเอง (ภูม 2026-12-26: *"เสียงเข้าสู่ระบบที่แกใส่มา
     น่ารักเกินนน เอาตามไฟล์ที่ภูมิส่งให้"*) เดิมผมสังเคราะห์เองเพราะกลัวไฟล์ใหญ่
     แต่ไฟล์นี้ 50 KB โหลดล่วงหน้าไว้ตั้งแต่เปิดหน้าได้สบาย */
  function preload() {
    if (bootEl) return bootEl;
    bootEl = new Audio(bootUrl);
    bootEl.volume = 0.6;
    bootEl.preload = "auto";
    return bootEl;
  }
  function boot() {
    if (!on()) return;
    try {
      var el = preload();
      el.currentTime = 0;
      var p = el.play();
      if (p && p.catch) p.catch(function () {});
    } catch (e) {}
  }
  /* เตรียมเสียงไว้ตั้งแต่คนแตะจอครั้งแรก — กดปุ่มแล้วต้องดังทันที ไม่ใช่รอโหลด */
  w.addEventListener("pointerdown", function () { try { preload().load(); } catch (e) {} },
    { once: true, capture: true });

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
    /* ส่งทั้งตัวเสียงและหน้าจอบูตในไฟล์เดียว — มือถือในโกดังยิ่งโหลดน้อยไฟล์ยิ่งดี */
    res.type("application/javascript").send(clientSource(base) + "\n" + bootSource());
  });

  app.get(base + "/snd/:name.mp3", (req, res) => {
    /* 🔒 รับเฉพาะชื่อที่รู้จัก — กันคนลองไต่โฟลเดอร์ด้วยชื่อแปลกๆ */
    const name = String(req.params.name || "");
    if (!ALLOW.includes(name)) return res.status(404).end();
    try {
      if (!cache[name]) cache[name] = fs.readFileSync(path.join(__dirname, SOUND_DIR, name + ".mp3"));
      res.set("cache-control", "public, max-age=604800");   /* เสียงไม่เปลี่ยน เก็บไว้ได้ 7 วัน */
      res.type("audio/mpeg").send(cache[name]);
    } catch (e) {
      res.status(404).end();
    }
  });
}

module.exports = { mountAxisSound, clientSource };
