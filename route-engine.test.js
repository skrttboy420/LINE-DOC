/* 🛣 เทสตัวหาเส้นทางตามถนนจริง — ภูม 2026-12-12
   🔑 ไม่ยิงเน็ตจริงในเทส (CI ไม่มีเน็ต/ช้า) ⇒ สวม fetch ปลอมแทน
      ของที่ต้องพิสูจน์: ลำดับเจ้า · แคช · การคัดจุดเพี้ยน · ล้มแล้วไม่โยน error */
const assert = require("assert");
const RE = require("./route-engine");

let pass = 0, fail = 0;
async function ok(name, fn) {
  try { await fn(); pass += 1; console.log("  ✓ " + name); }
  catch (e) { fail += 1; console.log("  ✗ " + name + "\n    " + (e && e.message)); }
}

/* คำตอบปลอมทรงเดียวกับของจริง (OSRM/Mapbox ใช้รูปเดียวกัน) */
function fakeRoute(distance, duration) {
  return { routes: [{ distance: distance, duration: duration,
    geometry: { coordinates: [[100.1, 13.1], [100.2, 13.2], [100.3, 13.3]] } }] };
}

/** สวม fetch — คืนรายการ url ที่ถูกเรียก (ไว้พิสูจน์ลำดับเจ้า) */
function stubFetch(handler) {
  const calls = [];
  const orig = global.fetch;
  global.fetch = async (url) => {
    calls.push(String(url));
    const r = await handler(String(url), calls.length);
    if (r instanceof Error) throw r;
    return { ok: true, status: 200, json: async () => r };
  };
  return { calls: calls, restore: () => { global.fetch = orig; } };
}

(async () => {
  console.log("\n🛣 route-engine");

  // ── คัดจุดก่อนยิง ─────────────────────────────────────────
  await ok("คัดจุดเพี้ยน: (0,0) · ค่าว่าง · นอกโลก", () => {
    const r = RE.cleanPoints([
      { lat: 0, lng: 0 },
      { lat: 13.7, lng: 100.3 },
      { lat: null, lng: 100.4 },
      { lat: 999, lng: 100.5 },
      { lat: 13.8, lng: 100.6 },
    ]);
    assert.deepEqual(r, [{ lat: 13.7, lng: 100.3 }, { lat: 13.8, lng: 100.6 }]);
  });

  await ok("จุดซ้ำติดกันถูกยุบ (บางเจ้าตอบ error ถ้าส่งจุดซ้ำ)", () => {
    const r = RE.cleanPoints([
      { lat: 13.7, lng: 100.3 }, { lat: 13.7, lng: 100.3 }, { lat: 13.8, lng: 100.4 },
    ]);
    assert.equal(r.length, 2);
  });

  await ok("เพดานจุดต่อคำขอ", () => {
    const many = Array.from({ length: 60 }, (_, i) => ({ lat: 13 + i / 1000, lng: 100 + i / 1000 }));
    assert.equal(RE.cleanPoints(many).length, RE.MAX_POINTS);
  });

  await ok("จุดเดียว = ไม่ยิงเลย · บอกเหตุ", async () => {
    RE.clearCache();
    const f = stubFetch(() => fakeRoute(1000, 100));
    try {
      const r = await RE.routePath([{ lat: 13.7, lng: 100.3 }]);
      assert.equal(r.ok, false);
      assert.match(r.error, /2 จุด/);
      assert.equal(f.calls.length, 0, "ห้ามยิงเน็ตเมื่อจุดไม่พอ");
    } finally { f.restore(); }
  });

  // ── ลำดับเจ้า ─────────────────────────────────────────────
  await ok("ทางปกติ = OSRM เท่านั้น (ไม่แตะ Mapbox = ไม่กินโควต้า)", async () => {
    RE.clearCache();
    const f = stubFetch(() => fakeRoute(25673, 2046));
    try {
      const r = await RE.routePath([{ lat: 13.71, lng: 100.32 }, { lat: 13.75, lng: 100.52 }],
        { token: "TOKEN-TEST" });
      assert.equal(r.ok, true);
      assert.equal(r.via, "osrm");
      assert.equal(r.distanceKm, 25.7);
      assert.equal(r.durationMin, 34);
      assert.equal(f.calls.length, 1);
      assert.ok(f.calls[0].includes("project-osrm.org"), "ต้องยิง OSRM");
      assert.ok(!f.calls.some((u) => u.includes("mapbox")), "ห้ามแตะ Mapbox ตอน OSRM ได้");
    } finally { f.restore(); }
  });

  await ok("OSRM ล่ม + มีคีย์ = ไปต่อที่ Mapbox", async () => {
    RE.clearCache();
    const f = stubFetch((url) => url.includes("osrm") ? new Error("HTTP 503") : fakeRoute(30000, 3000));
    try {
      const r = await RE.routePath([{ lat: 13.71, lng: 100.32 }, { lat: 13.75, lng: 100.52 }],
        { token: "TOKEN-TEST" });
      assert.equal(r.ok, true);
      assert.equal(r.via, "mapbox");
      assert.equal(f.calls.length, 2);
    } finally { f.restore(); }
  });

  await ok("OSRM ล่ม + ไม่มีคีย์ = ok:false **ไม่โยน error** (จอวาดเส้นปะต่อได้)", async () => {
    RE.clearCache();
    const f = stubFetch(() => new Error("HTTP 503"));
    try {
      const r = await RE.routePath([{ lat: 13.71, lng: 100.32 }, { lat: 13.75, lng: 100.52 }]);
      assert.equal(r.ok, false);
      assert.match(r.error, /osrm/);
      assert.equal(f.calls.length, 1, "ไม่มีคีย์ = ห้ามยิง Mapbox");
    } finally { f.restore(); }
  });

  await ok("อยากได้เวลารวมรถติด = Mapbox มาก่อน (OSRM ไม่มีข้อมูลนี้)", async () => {
    RE.clearCache();
    const f = stubFetch(() => fakeRoute(28000, 4200));
    try {
      const r = await RE.routePath([{ lat: 13.71, lng: 100.32 }, { lat: 13.75, lng: 100.52 }],
        { token: "TOKEN-TEST", traffic: true });
      assert.equal(r.via, "mapbox-traffic");
      assert.equal(f.calls.length, 1);
      assert.ok(f.calls[0].includes("driving-traffic"), "ต้องใช้ profile ที่รู้รถติด");
    } finally { f.restore(); }
  });

  await ok("ขอรถติดแต่ไม่มีคีย์ = ตกไป OSRM เงียบๆ ไม่ล้ม", async () => {
    RE.clearCache();
    const f = stubFetch(() => fakeRoute(25000, 2000));
    try {
      const r = await RE.routePath([{ lat: 13.71, lng: 100.32 }, { lat: 13.75, lng: 100.52 }],
        { traffic: true });
      assert.equal(r.via, "osrm");
      assert.ok(!f.calls.some((u) => u.includes("mapbox")));
    } finally { f.restore(); }
  });

  await ok("Mapbox ล้มด้วย = รวมเหตุทั้ง 2 เจ้าไว้ในข้อความเดียว", async () => {
    RE.clearCache();
    const f = stubFetch(() => new Error("พัง"));
    try {
      const r = await RE.routePath([{ lat: 13.71, lng: 100.32 }, { lat: 13.75, lng: 100.52 }],
        { token: "TOKEN-TEST" });
      assert.equal(r.ok, false);
      assert.match(r.error, /osrm/);
      assert.match(r.error, /mapbox/);
    } finally { f.restore(); }
  });

  // ── แคช = หัวใจของ "ฟรีแต่ดี" ─────────────────────────────
  await ok("🔑 ยิงซ้ำชุดจุดเดิม = เอาจากแคช ไม่ยิงเน็ต", async () => {
    RE.clearCache();
    const f = stubFetch(() => fakeRoute(25000, 2000));
    try {
      const p = [{ lat: 13.71, lng: 100.32 }, { lat: 13.75, lng: 100.52 }];
      await RE.routePath(p);
      const r2 = await RE.routePath(p);
      assert.equal(f.calls.length, 1, "ครั้งที่ 2 ต้องไม่ยิง");
      assert.equal(r2.cached, true);
      assert.equal(r2.distanceKm, 25);
    } finally { f.restore(); }
  });

  await ok("จุดขยับไม่ถึงเมตร = ใช้แคชเดิม (หมุดสั่นไม่กินโควต้า)", async () => {
    RE.clearCache();
    const f = stubFetch(() => fakeRoute(25000, 2000));
    try {
      await RE.routePath([{ lat: 13.710001, lng: 100.320001 }, { lat: 13.75, lng: 100.52 }]);
      await RE.routePath([{ lat: 13.7100012, lng: 100.3200014 }, { lat: 13.75, lng: 100.52 }]);
      assert.equal(f.calls.length, 1);
    } finally { f.restore(); }
  });

  await ok("สลับลำดับจุด = เส้นทางคนละเส้น ต้องยิงใหม่", async () => {
    RE.clearCache();
    const f = stubFetch(() => fakeRoute(25000, 2000));
    try {
      await RE.routePath([{ lat: 13.71, lng: 100.32 }, { lat: 13.75, lng: 100.52 }]);
      await RE.routePath([{ lat: 13.75, lng: 100.52 }, { lat: 13.71, lng: 100.32 }]);
      assert.equal(f.calls.length, 2);
    } finally { f.restore(); }
  });

  await ok("แคชของ 'รวมรถติด' แยกจากของธรรมดา (เวลาไม่เท่ากัน)", async () => {
    RE.clearCache();
    const f = stubFetch((url) => url.includes("traffic") ? fakeRoute(28000, 4200) : fakeRoute(25000, 2000));
    try {
      const p = [{ lat: 13.71, lng: 100.32 }, { lat: 13.75, lng: 100.52 }];
      const a = await RE.routePath(p, { token: "T" });
      const b = await RE.routePath(p, { token: "T", traffic: true });
      assert.equal(a.durationMin, 33);
      assert.equal(b.durationMin, 70, "ของที่รวมรถติดต้องไม่ถูกแคชทับ");
      assert.equal(f.calls.length, 2);
    } finally { f.restore(); }
  });

  await ok("noCache = ยิงใหม่ทุกครั้ง (ไว้กดรีเฟรชเอาเวลารถติดสดๆ)", async () => {
    RE.clearCache();
    const f = stubFetch(() => fakeRoute(25000, 2000));
    try {
      const p = [{ lat: 13.71, lng: 100.32 }, { lat: 13.75, lng: 100.52 }];
      await RE.routePath(p);
      await RE.routePath(p, { noCache: true });
      assert.equal(f.calls.length, 2);
    } finally { f.restore(); }
  });

  await ok("แคชไม่โตเกินเพดาน (กันหน่วยความจำบวม)", async () => {
    RE.clearCache();
    const f = stubFetch(() => fakeRoute(1000, 100));
    try {
      for (let i = 0; i < RE.CACHE_MAX + 20; i += 1) {
        await RE.routePath([{ lat: 13 + i / 10000, lng: 100 }, { lat: 14, lng: 101 }]);
      }
      /* พิสูจน์ด้วยพฤติกรรม: ชุดแรกสุดต้องหลุดแคชแล้ว ⇒ ยิงใหม่ */
      const before = f.calls.length;
      await RE.routePath([{ lat: 13, lng: 100 }, { lat: 14, lng: 101 }]);
      assert.equal(f.calls.length, before + 1, "ตัวเก่าสุดต้องหลุดแคชไปแล้ว");
    } finally { f.restore(); }
  });

  // ── อ่านคำตอบ ─────────────────────────────────────────────
  await ok("คำตอบไม่มีเส้นทาง = ไม่เอา (ไม่วาดเส้นเปล่า)", () => {
    assert.equal(RE.readRoute({ routes: [] }, "osrm"), null);
    assert.equal(RE.readRoute({ routes: [{ distance: 1, duration: 1, geometry: { coordinates: [[1, 2]] } }] }, "osrm"), null);
    assert.equal(RE.readRoute(null, "osrm"), null);
  });

  await ok("🔑 พิกัดถูกสลับเป็น [lat,lng] ให้ Leaflet วาดได้เลย", () => {
    const r = RE.readRoute(fakeRoute(1000, 60), "osrm");
    assert.deepEqual(r.line[0], [13.1, 100.1], "ต้นทางเป็น lng,lat — ถ้าไม่สลับ เส้นจะไปโผล่กลางมหาสมุทร");
  });

  await ok("ปัดเลขให้คนอ่าน: กม. ทศนิยม 1 · นาทีเต็ม", () => {
    const r = RE.readRoute(fakeRoute(25673.3, 2045.9), "osrm");
    assert.equal(r.distanceKm, 25.7);
    assert.equal(r.durationMin, 34);
  });

  // ── ยามกันพลาดซ้ำ ─────────────────────────────────────────
  await ok("🪤 คีย์ Mapbox ต้องถูก encode ใส่ URL (คีย์มีอักขระแปลกได้)", () => {
    const src = require("fs").readFileSync(__dirname + "/route-engine.js", "utf8");
    assert.ok(/encodeURIComponent\(token\)/.test(src), "ต้อง encodeURIComponent ตัวคีย์");
  });

  await ok("🪤 ทุกเส้นมีเพดานเวลา (ไม่ค้างรอจนจอแข็ง)", () => {
    const src = require("fs").readFileSync(__dirname + "/route-engine.js", "utf8");
    assert.ok(/OSRM_TIMEOUT_MS/.test(src) && /MAPBOX_TIMEOUT_MS/.test(src));
    assert.ok(/AbortController/.test(src), "ต้องตัดคำขอเองได้");
  });

  await ok("🪤 routePath ไม่โยน error ออกมาสักทาง (จอพึ่ง .then เดียว)", async () => {
    RE.clearCache();
    const f = stubFetch(() => { throw new Error("เน็ตพัง"); });
    try {
      for (const opt of [undefined, { token: "T" }, { token: "T", traffic: true }]) {
        const r = await RE.routePath([{ lat: 13.7, lng: 100.3 }, { lat: 13.8, lng: 100.4 }], opt);
        assert.equal(r.ok, false);
      }
    } finally { f.restore(); }
  });

  await ok("🪤 ท่อ /route ของหน้าต้องส่งคีย์ Mapbox จาก env ไม่ใช่ฝังในโค้ด", () => {
    const src = require("fs").readFileSync(__dirname + "/delivery-page.js", "utf8");
    assert.ok(/\/delivery\/api\/route/.test(src), "ต้องมีท่อ /route");
    assert.ok(/process\.env\.MAPBOX_TOKEN/.test(src), "คีย์ต้องมาจาก env");
    assert.ok(!/pk\.ey/.test(src), "ห้ามฝังคีย์จริงในโค้ด");
  });

  await ok("🪤 จอต้องวาดเส้นปะก่อนแล้วทับด้วยเส้นจริง (ล้มแล้วยังเห็นอะไร)", () => {
    const src = require("fs").readFileSync(__dirname + "/delivery.html", "utf8");
    assert.ok(/function drawRoad\(/.test(src));
    assert.ok(/dashArray:"7,7"/.test(src), "เส้นปะเดิมต้องยังอยู่");
    const fn = src.match(/function renderRoute\(\)\{[\s\S]*?\n  \}/);
    assert.ok(fn, "หา renderRoute ไม่เจอ");
    const dash = fn[0].indexOf('dashArray:"7,7"');
    const road = fn[0].indexOf("drawRoad()");
    assert.ok(dash >= 0 && road > dash, "เส้นปะต้องวาดก่อน drawRoad");
  });

  await ok("🪤 กดรัวๆ ต้องเอาคำตอบครั้งล่าสุด (กันเส้นเก่าทับเส้นใหม่)", () => {
    const src = require("fs").readFileSync(__dirname + "/delivery.html", "utf8");
    assert.ok(/roadSeq/.test(src), "ต้องมีตัวนับรอบ");
    assert.ok(/seq!==roadSeq/.test(src), "ต้องทิ้งคำตอบของรอบเก่า");
  });


  // ── 🔴 เส้นต้องมองเห็นจริง (ภูม 2026-12-12 — เจอบนเว็บจริงว่าโดนกลบ) ──
  //
  // รอบแรกสั่ง bringToBack() ⇒ เส้นถนนจริงไปอยู่ใต้ป้ายเขต 249 เขต
  // วัดบนเว็บจริง: เส้น "มีอยู่" 55 จุด ตำแหน่งถูกเป๊ะ แต่มองไม่เห็นเลยสักนิด
  // bringToFront() ก็ไม่พอ — กดเปิด/เลือกเขตทีไร ของใหม่ก็วาดทับอีก
  // ⇒ แยกชั้น (pane) ถาวร: เส้นถนน 450 · ป้ายเขต 400 · หมุด 600

  await ok("🔴 เส้นถนนต้องอยู่ชั้นของตัวเอง ไม่ปนกับป้ายเขต", () => {
    const src = require("fs").readFileSync(__dirname + "/delivery.html", "utf8");
    assert.ok(/createPane\("roadPane"\)/.test(src), "ต้องสร้างชั้นแยก");
    assert.ok(/getPane\("roadPane"\)\.style\.zIndex=450/.test(src), "ต้องอยู่ที่ 450 (เหนือรูปทรง 400 · ใต้หมุด 600)");
    assert.ok(/pane:"roadPane"/.test(src), "เส้นถนนต้องวาดลงชั้นนั้น");
  });

  await ok("🪤 ห้ามกลับไปสั่ง bringToBack กับเส้นถนนอีก", () => {
    const src = require("fs").readFileSync(__dirname + "/delivery.html", "utf8");
    const fn = src.match(/function drawRoad\(\)\{[\s\S]*?\n  \}/);
    assert.ok(fn, "หา drawRoad ไม่เจอ");
    assert.ok(!/bringToBack/.test(fn[0]), "สั่งแล้วเส้นจะไปอยู่ใต้ป้ายเขต มองไม่เห็น");
  });

  await ok("🪤 เส้นถนนต้องไม่ขวางการกดหมุด/เขต", () => {
    const src = require("fs").readFileSync(__dirname + "/delivery.html", "utf8");
    assert.ok(/getPane\("roadPane"\)\.style\.pointerEvents="none"/.test(src),
      "ชั้นเส้นอยู่เหนือเขต ⇒ ถ้ารับคลิกด้วยจะไปบังปุ่มของเขต");
  });

  await ok("จอขอเวลาที่รวมรถติด (ภูมใส่คีย์ Mapbox แล้ว 12-12)", () => {
    const src = require("fs").readFileSync(__dirname + "/delivery.html", "utf8");
    assert.ok(/api\("\/route",\{points:pts,traffic:true\}\)/.test(src),
      "เส้นตรงต่ำกว่าความจริง ~40% ⇒ ต้องขอเวลาที่รวมรถติด");
  });

  // ── 🔴 เส้นขากลับ (ภูม 2026-12-12) ────────────────────────────
  //
  // *"มันมีทั้งเส้นขาไป เส้นขากลับเลยอะ แบบนี้มันจะงงเอานะเห็นมั้ย"*
  // ขากลับวิ่งทับขาไปเกือบทั้งเส้น ⇒ แยกไม่ออกว่าเส้นไหนลำดับไหน
  // ⇒ วาดแค่ขาส่ง · แต่ยังบอกเลขขากลับ เพราะเลข "~NN กม." ในแผงนับไป-กลับอยู่แล้ว

  await ok("🔴 ไม่ลากเส้นกลับโกดัง (ทั้งเส้นถนนจริงและเส้นปะ)", () => {
    const src = require("fs").readFileSync(__dirname + "/delivery.html", "utf8");
    const draw = src.match(/function drawRoad\(\)\{[\s\S]*?\n  \}/);
    assert.ok(draw, "หา drawRoad ไม่เจอ");
    /* จุดที่ส่งไปวาด = โกดัง + จุดส่ง เท่านั้น ห้าม push โกดังซ้ำท้าย */
    const pushes = (draw[0].match(/pts\.push\(/g) || []).length;
    assert.equal(pushes, 2, "ต้อง push แค่ 2 ที่ (โกดังต้นทาง + วนจุดส่ง)");

    const rr = src.match(/function renderRoute\(\)\{[\s\S]*?\n  \}/);
    assert.ok(rr, "หา renderRoute ไม่เจอ");
    const originPush = (rr[0].match(/line\.push\(\[origin\.lat,origin\.lng\]\)/g) || []).length;
    assert.equal(originPush, 1, "เส้นปะก็ต้องมีโกดังแค่ต้นทาง ไม่ลากกลับ");
  });

  await ok("🔑 ยังบอกเลขขากลับ (เลขในแผงนับไป-กลับ ⇒ ต้องเทียบกันได้)", () => {
    const src = require("fs").readFileSync(__dirname + "/delivery.html", "utf8");
    const draw = src.match(/function drawRoad\(\)\{[\s\S]*?\n  \}/);
    assert.ok(/var back=\[pts\[pts\.length-1\],\{lat:origin\.lat,lng:origin\.lng\}\]/.test(draw[0]),
      "ต้องคิดขากลับจากจุดสุดท้าย → โกดัง");
    assert.ok(/กลับโกดังอีก/.test(draw[0]), "ต้องขึ้นเลขขากลับให้เห็น");
    assert.ok(/ขาส่งตามถนนจริง/.test(draw[0]), "ต้องบอกชัดว่าเส้นที่วาดคือขาส่ง");
  });

  await ok("🪤 ขากลับล้ม = ยังบอกขาส่งได้ ไม่พังทั้งบรรทัด", () => {
    const src = require("fs").readFileSync(__dirname + "/delivery.html", "utf8");
    const draw = src.match(/function drawRoad\(\)\{[\s\S]*?\n  \}/);
    assert.ok(/\.catch\(function\(\)\{return null\}\)/.test(draw[0]),
      "ท่อขากลับต้องมี catch ของตัวเอง");
    assert.ok(/if\(rb&&rb\.ok\)/.test(draw[0]), "ไม่มีขากลับก็ต้องข้ามไปเฉยๆ");
  });
  console.log("\n" + (fail ? "❌" : "✅") + " route-engine: " + pass + " pass, " + fail + " fail\n");
  process.exit(fail ? 1 : 0);
})();
