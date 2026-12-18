/* 📱 เทสตัวทำแอปติดตั้งลงมือถือ — ภูม 2026-12-12
   🔑 ของที่ต้องพิสูจน์: ติดตั้งได้จริง (ครบเงื่อนไขของมือถือ) · ไม่แคชหน้า ·
      ไฟล์ของแอปต้องไม่ติดด่านคีย์ · ข้อมูลจริงต้องยังติดด่านเหมือนเดิม */
const assert = require("assert");
const fs = require("fs");
const PWA = require("./pwa");

let pass = 0, fail = 0;
async function ok(name, fn) {
  try { await fn(); pass += 1; console.log("  ✓ " + name); }
  catch (e) { fail += 1; console.log("  ✗ " + name + "\n    " + (e && e.message)); }
}

/** express ปลอม — จำว่ามีเส้นอะไรบ้าง แล้วเรียกได้ */
function fakeApp() {
  const routes = {};
  return {
    routes,
    get: (p, h) => { routes["GET " + p] = h; },
    call(method, p, req) {
      const h = routes[method + " " + p];
      if (!h) throw new Error("ไม่มีเส้น " + method + " " + p);
      let out = { status: 200, type: null, body: null, headers: {} };
      const res = {
        type(t) { out.type = t; return res; },
        send(b) { out.body = b; return res; },
        status(c) { out.status = c; return res; },
        set(k, v) { if (typeof k === "object") Object.assign(out.headers, k); else out.headers[k] = v; return res; },
        end() { return res; },
      };
      h(req || { query: {}, get: () => "" }, res);
      return out;
    },
  };
}

(async () => {
  console.log("\n📱 pwa");

  // ── ไฟล์ครบ ──────────────────────────────────────────────
  await ok("ไอคอนทุกขนาดมีจริงและเป็น PNG ถูกขนาด", () => {
    for (const [key, name] of Object.entries(PWA.ICONS)) {
      /* คีย์ "512m" = ตัวที่เผื่อขอบให้แอนดรอยด์ครอป — กว้างเท่า 512 เหมือนกัน */
      const size = Number(String(key).replace(/[^0-9]/g, ""));
      const b = fs.readFileSync(__dirname + "/" + PWA.ICON_DIR + "/" + name);
      assert.equal(b.slice(0, 8).toString("hex"), "89504e470d0a1a0a", name + " ไม่ใช่ PNG");
      assert.equal(b.readUInt32BE(16), size, name + " กว้างไม่ตรงชื่อ");
      assert.equal(b.readUInt32BE(20), Number(size), name + " สูงไม่ตรงชื่อ");
    }
  });

  await ok("ขึ้นทะเบียนครบ 5 เส้น (manifest · ตัวช่วย · ไอคอน 3)", () => {
    const app = fakeApp();
    PWA.mountPwa(app, { base: "/delivery", name: "x", short: "y" });
    const want = ["GET /delivery/app.webmanifest", "GET /delivery/app-sw.js",
      "GET /delivery/app-icon-180.png", "GET /delivery/app-icon-192.png", "GET /delivery/app-icon-512.png"];
    for (const w of want) assert.ok(app.routes[w], "ขาดเส้น " + w);
  });

  await ok("ไม่บอก base = ไม่ยอมขึ้นทะเบียน (กันเส้นหลงไปอยู่ราก)", () => {
    assert.throws(() => PWA.mountPwa(fakeApp(), {}), /base/);
  });

  // ── manifest = ของที่มือถืออ่านตอนติดตั้ง ─────────────────
  await ok("🔑 manifest ครบเงื่อนไขที่มือถือบังคับ", () => {
    const app = fakeApp();
    PWA.mountPwa(app, { base: "/delivery", name: "วางแผนจัดส่ง · Pacred", short: "จัดส่ง" });
    const m = JSON.parse(app.call("GET", "/delivery/app.webmanifest").body);
    assert.ok(m.name && m.short_name, "ต้องมีชื่อเต็มและชื่อสั้น");
    assert.equal(m.display, "standalone", "ต้องเปิดเต็มจอ ไม่มีแถบที่อยู่เว็บ");
    assert.equal(m.start_url, "/delivery");
    assert.equal(m.scope, "/delivery/");
    const sizes = m.icons.map((i) => i.sizes);
    assert.ok(sizes.includes("192x192"), "ต้องมีไอคอน 192");
    assert.ok(sizes.includes("512x512"), "ต้องมีไอคอน 512");
    assert.ok(m.icons.some((i) => i.purpose === "maskable"), "ต้องมีแบบ maskable (ไอคอนไม่โดนตัดมุมบน Android)");
    assert.equal(m.theme_color, PWA.BRAND);
  });

  await ok("ชื่อสั้นไม่ยาวเกินใต้ไอคอน (มือถือตัดทิ้งที่ ~12 ตัว)", () => {
    const app = fakeApp();
    PWA.mountPwa(app, { base: "/delivery", name: "วางแผนจัดส่ง · Pacred", short: "จัดส่ง" });
    const m = JSON.parse(app.call("GET", "/delivery/app.webmanifest").body);
    assert.ok(m.short_name.length <= 12, "ชื่อใต้ไอคอนยาวไป: " + m.short_name);
  });

  await ok("ชนิดไฟล์ manifest ถูก (ผิด = มือถือไม่อ่าน)", () => {
    const app = fakeApp();
    PWA.mountPwa(app, { base: "/x", name: "a" });
    assert.equal(app.call("GET", "/x/app.webmanifest").type, "application/manifest+json");
  });

  // ── 🪤 ตัวช่วยต้องไม่แคชหน้า ─────────────────────────────
  await ok("🔴 ตัวช่วยต้องไม่เก็บหน้าไว้เลย (จอนี้ดูของสด)", () => {
    const src = PWA.swSource();
    assert.ok(!/caches\.(open|match|put)/.test(src), "ห้ามใช้ cache — เปิดมาได้ของเก่าคือหลอกตา");
    assert.ok(!/cache\.addAll/.test(src));
    assert.ok(/fetch\(e\.request\)/.test(src), "ต้องยิงเน็ตตรงๆ ทุกครั้ง");
  });

  await ok("ตัวช่วยไวยากรณ์ผ่าน (พังแล้วติดตั้งแอปไม่ได้เลย)", () => {
    new Function(PWA.swSource());
  });

  await ok("🔑 ตัวช่วยมีตัวรับ fetch (มือถือบังคับ ไม่มี = ติดตั้งไม่ได้)", () => {
    assert.ok(/addEventListener\('fetch'/.test(PWA.swSource()));
  });

  await ok("เน็ตล่ม = บอกว่าออฟไลน์เฉพาะตอนเปิดหน้า ไม่กลืน error ของ API", () => {
    const src = PWA.swSource();
    assert.ok(/mode !== 'navigate'/.test(src), "คำขอข้อมูลต้องปล่อยให้ล้มตามจริง");
    assert.ok(/ไม่มีสัญญาณอินเทอร์เน็ต/.test(src));
  });

  await ok("🪤 ตัวช่วยต้องห้ามแคช (ไม่งั้นแก้แล้วมือถือใช้ตัวเก่าเป็นวันๆ)", () => {
    const app = fakeApp();
    PWA.mountPwa(app, { base: "/x", name: "a" });
    const r = app.call("GET", "/x/app-sw.js");
    assert.match(String(r.headers["cache-control"] || ""), /no-store/);
  });

  // ── ฝังในหน้า ────────────────────────────────────────────
  await ok("ฝัง meta ครบ (รวมของ iOS ที่ไม่อ่าน manifest)", () => {
    const out = PWA.injectPwa("<html><head><title>x</title></head><body>y</body></html>", "/delivery");
    assert.ok(/<link rel="manifest" href="\/delivery\/app\.webmanifest">/.test(out));
    assert.ok(/apple-touch-icon/.test(out), "iOS ต้องมีไอคอนของตัวเอง");
    assert.ok(/apple-mobile-web-app-capable/.test(out), "iOS ต้องสั่งเต็มจอเอง");
    assert.ok(/theme-color/.test(out));
    assert.ok(/serviceWorker/.test(out));
  });

  await ok("ฝังไว้ก่อนปิด head (ไม่ไปโผล่ท้ายไฟล์)", () => {
    const out = PWA.injectPwa("<html><head><title>x</title></head><body>y</body></html>", "/d");
    assert.ok(out.indexOf("app.webmanifest") < out.indexOf("</head>"));
  });

  await ok("หน้าไม่มี head ก็ยังฝังได้ ไม่พัง", () => {
    const out = PWA.injectPwa("<div>x</div>", "/d");
    assert.ok(/app\.webmanifest/.test(out));
  });

  await ok("🪤 ลงทะเบียนตัวช่วยล้ม ต้องไม่ทำหน้าพัง", () => {
    const out = PWA.injectPwa("<html><head></head></html>", "/d");
    assert.ok(/\.catch\(function\(\)\{\}\)/.test(out), "ต้องมี catch — เบราว์เซอร์บางตัวลงไม่ได้");
  });

  await ok("แต่ละหน้าได้แอปของตัวเอง (จัดส่ง / คนขับ ไม่ทับกัน)", () => {
    const a = PWA.injectPwa("<html><head></head></html>", "/delivery");
    const b = PWA.injectPwa("<html><head></head></html>", "/delivery/driver");
    assert.ok(a.includes("/delivery/app.webmanifest"));
    assert.ok(b.includes("/delivery/driver/app.webmanifest"));
    assert.ok(!b.includes('href="/delivery/app.webmanifest"'));
  });

  await ok("base ที่มี / ท้าย ไม่ทำให้เส้นเป็น //", () => {
    const out = PWA.injectPwa("<html><head></head></html>", "/delivery/");
    assert.ok(!/\/\/app\.webmanifest/.test(out));
  });

  // ── 🔒 ด่าน ──────────────────────────────────────────────
  await ok("🔑 ไฟล์ของแอปต้องไม่ติดด่านคีย์ (ติด = ติดตั้งไม่ได้เลย)", () => {
    const src = fs.readFileSync(__dirname + "/delivery-page.js", "utf8");
    const i = src.indexOf("mountPwa(app");
    const g = src.indexOf("function guard(req, res)");
    assert.ok(i > 0 && g > 0, "หาไม่เจอ");
    assert.ok(i < g, "mountPwa ต้องมาก่อน guard");
    /* ตัว mountPwa เองต้องไม่เรียก checkKey */
    assert.ok(!/checkKey/.test(fs.readFileSync(__dirname + "/pwa.js", "utf8")),
      "ไฟล์หน้าตาล้วน ห้ามมีด่าน — มือถือขอตอนยังไม่มีคุกกี้");
  });

  await ok("🔒 แต่ข้อมูลจริงต้องยังติดด่านเหมือนเดิมทุกเส้น", () => {
    const src = fs.readFileSync(__dirname + "/delivery-page.js", "utf8");
    const api = src.match(/const api = \([\s\S]*?\n    \}\);/);
    assert.ok(api, "หาตัวห่อ api ไม่เจอ");
    /* 🔑 ด่านเป็น async ตั้งแต่ 2026-12-14 (รับลิงก์ส่วนตัวของพนักงานด้วย) ⇒ รับได้ทั้ง 2 รูป */
    assert.ok(/if \(!\(?await guard\(req, res\)\)?\) return;/.test(api[0]), "ทุกท่อข้อมูลต้องผ่าน guard");
  });

  await ok("หน้าจัดส่งกับหน้าคนขับฝังของแอปแล้วทั้งคู่", () => {
    const src = fs.readFileSync(__dirname + "/delivery-page.js", "utf8");
    assert.ok(/injectPwa\(\s*injectRail/.test(src), "หน้าจัดส่งยังไม่ได้ฝัง");
    assert.ok(/injectPwa\(readFileCached\("driver\.html"\), "\/delivery\/driver"\)/.test(src),
      "หน้าคนขับยังไม่ได้ฝัง");
  });

  console.log("\n" + (fail ? "❌" : "✅") + " pwa: " + pass + " pass, " + fail + " fail\n");
  process.exit(fail ? 1 : 0);
})();
