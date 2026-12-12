// ยามแถบสลับแอป — เมนูต้องครบทุกหน้าที่ควรมี · ห้ามโผล่ในหน้าของคนนอก · ห้ามพากุญแจไปใน URL
const assert = require("node:assert/strict");
const fs = require("node:fs");

let pass = 0, fail = 0;
function it(name, fn) {
  try { fn(); pass += 1; console.log("  ✓ " + name); }
  catch (e) { fail += 1; console.error("  ✗ " + name + "\n    " + (e && e.message)); }
}
const read = (f) => fs.readFileSync(f, "utf8");
const rail = require("./app-rail");

console.log("🧭 แถบสลับแอป (app-rail)");

it("ทะเบียนมี 2 แอป และชื่อ/ลิงก์ไม่ซ้ำ", () => {
  assert.deepEqual(rail.APPS.map((a) => a.id), ["manager", "delivery"]);
  assert.equal(new Set(rail.APPS.map((a) => a.href)).size, rail.APPS.length);
  for (const a of rail.APPS) {
    assert.ok(a.label && a.title && a.icon, a.id + ": ต้องมี label/title/icon");
  }
});

it("แถบมีลิงก์ของทุกแอปในทะเบียน", () => {
  const html = rail.railHtml("manager");
  for (const a of rail.APPS) {
    assert.ok(html.includes('href="' + a.href + '"'), "ไม่มีลิงก์ไป " + a.href);
    assert.ok(html.includes(a.label), "ไม่มีชื่อ " + a.label);
  }
});

it("แอปที่กำลังเปิดขึ้นสีเดียว (aria-current ใบเดียว)", () => {
  for (const cur of rail.APPS) {
    const html = rail.railHtml(cur.id);
    assert.equal((html.match(/aria-current="page"/g) || []).length, 1);
    const at = html.indexOf('href="' + cur.href + '"');
    assert.ok(html.slice(at, at + 60).includes('class="on"'), cur.id + ": ต้องเป็นตัวที่ขึ้นสี");
  }
});

it("🔒 ลิงก์ในแถบห้ามพากุญแจไปใน URL (คุกกี้พาไปแล้ว)", () => {
  const html = rail.railHtml("delivery");
  assert.ok(!/key=/.test(html), "เจอ key= ในแถบ — กุญแจจะไปโผล่ในประวัติเบราว์เซอร์อีก");
});

it("ตัวเลือก CSS นอกวง arail มีแค่ body กับ .nav (ที่จงใจเยื้องให้)", () => {
  const css = rail.railHtml("manager").match(/<style>([\s\S]*?)<\/style>/)[1];
  const sels = css
    .replace(/@media[^{]*\{/g, "")
    .split("}")
    .map((b) => b.split("{")[0].trim())
    .filter(Boolean);
  /* ยอมได้ 3 แบบ (ที่เหลือ = ไปชนสไตล์เดิมของหน้าที่ฝังแถบ):
       1. มี .arail อยู่ในตัวเลือก (วงของแถบเอง)
       2. body / .nav เปล่าๆ — 2 ตัวที่จงใจเยื้องให้พ้นแถบ
       3. body.arail-xxx … — โหมดของแถบเอง (เช่นพับแถบ) ที่ต้องคุมทั้งหน้า
          คลาสนี้แถบเป็นคนตั้ง ไม่มีหน้าไหนใช้ ⇒ ชนไม่ได้ · ส่วนที่ตามหลังต้องเป็น .nav หรือ .arail เท่านั้น */
  const okSel = (sl) =>
    /(^|[\s,])\.arail/.test(sl) ||
    sl === "body" || sl === ".nav" ||
    /^body\.arail-[\w-]+( +(\.nav|\.arail[\w-]*))?$/.test(sl);
  const outside = sels.filter((sl) => !okSel(sl));
  assert.deepEqual(outside, [], "ตัวเลือกนอกวง arail จะไปชนสไตล์เดิมของหน้า: " + outside.join(" · "));
});

it("🔝 แถบต้องอยู่เหนือทุกชั้นของหน้าที่ฝัง (ไม่งั้นแผงที่ปิดอยู่โผล่ทับ)", () => {
  const zOf = (text) =>
    text.split("z-index:").slice(1)
      .map((s) => parseInt(s.trim(), 10))
      .filter((n) => Number.isFinite(n));
  const railZ = zOf(rail.railHtml("manager"))[0];
  assert.ok(railZ > 0, "แถบไม่ได้ตั้ง z-index");
  for (const f of ["manager.html", "delivery.html"]) {
    const max = Math.max(0, ...zOf(read(f)));
    assert.ok(railZ > max, f + ": มี z-index " + max + " สูงกว่าแถบ (" + railZ + ") ⇒ จะมีของโผล่ทับแถบ");
  }
});

it("🪤 หาเครื่องหมายไม่เจอ = พังเสียงดัง (ไม่เสิร์ฟหน้าที่เมนูหายเงียบๆ)", () => {
  assert.throws(() => rail.injectRail("<body>ไม่มีเครื่องหมาย</body>", "manager", "ไฟล์ทดสอบ"), /__APP_RAIL__/);
});

it("🪤 ชื่อแอปที่ไม่มีในทะเบียน = พังเสียงดัง", () => {
  assert.throws(() => rail.injectRail("x" + rail.MARK + "y", "ไม่มีจริง", "ไฟล์ทดสอบ"), /ไม่รู้จักแอป/);
});

it("ฝังแล้วเครื่องหมายหายไป ไม่เหลือค้างในหน้า", () => {
  const out = rail.injectRail("<body>" + rail.MARK + "</body>", "manager", "ไฟล์ทดสอบ");
  assert.ok(!out.includes(rail.MARK));
  assert.ok(out.includes('class="arail"'));
});

// ── พับแถบ (ภูม 2026-12-12: *"sidebar ทำให้มันพับหุบไปด้วยได้ไหม ... ถ้าเปิดในมือถือมันจะกินพื้นที่"*) ──

it("มีทั้งปุ่มพับและปุ่มเปิดกลับ (ไม่งั้นพับแล้วเปิดคืนไม่ได้)", () => {
  const html = rail.railHtml("delivery");
  assert.ok(/id="arailX"/.test(html), "ต้องมีปุ่มพับบนหัวแถบ");
  assert.ok(/id="arailOpen"/.test(html), "ต้องมีปุ่มเปิดกลับ ไม่งั้นพับแล้วติดเลย");
  assert.ok(/arail-open/.test(html), "ปุ่มเปิดกลับต้องมีคลาสของตัวเอง");
});

it("โหมดพับซ่อนทั้งแถบ แต่ยังปล่อยปุ่มเปิดกลับไว้", () => {
  const css = rail.railHtml("delivery").match(/<style>([\s\S]*?)<\/style>/)[1];
  assert.ok(/body\.arail-off\s*\{[^}]*padding-left:0/.test(css), "พับแล้วหน้าต้องเลื่อนมาชิดซ้าย");
  assert.ok(/body\.arail-off \.arail\s*\{[^}]*width:0/.test(css), "พับแล้วแถบต้องกว้าง 0");
  assert.ok(/body\.arail-off \.arail>\*\s*\{[^}]*display:none/.test(css), "พับแล้วต้องซ่อนเนื้อในแถบ");
  assert.ok(/body\.arail-off \.arail \.arail-open\s*\{[^}]*display:flex/.test(css), "ปุ่มเปิดกลับต้องโผล่ตอนพับ");
});

it("🪤 ปุ่มเปิดกลับต้องไม่ไปจอดมุมซ้ายบน (ทับหัวข้อของหน้า — เจอตอนกดจริง)", () => {
  const css = rail.railHtml("delivery").match(/<style>([\s\S]*?)<\/style>/)[1];
  const blk = css.match(/\.arail \.arail-open\{([^}]*)\}/);
  assert.ok(blk, "หาบล็อกปุ่มเปิดกลับไม่เจอ");
  assert.ok(!/top:\s*([0-9]|1[0-5])px/.test(blk[1]), "ชิดบนเกินไป = ทับหัวข้อ/ปุ่มเมนูของหน้า");
});

it("จำสถานะพับไว้ในเครื่อง (รีหน้าแล้วไม่เด้งกลับ)", () => {
  const html = rail.railHtml("delivery");
  assert.ok(/localStorage/.test(html), "ต้องจำสถานะพับไว้");
  assert.ok(/arail_off/.test(html), "คีย์ที่จำต้องเป็นของแถบเอง ไม่ไปชนคีย์ของหน้า");
});

// ── ปุ่มของหน้าในแถบ (ภูม 2026-12-12: *"ให้เอาตั้งค่ามาไว้ sidebar"*) ──

it("หน้าที่ส่งรายการมา ได้ปุ่มของตัวเองในแถบ", () => {
  const html = rail.railHtml("delivery", [
    { id: "set", label: "ตั้งค่า", title: "ตั้งค่า", icon: '<circle cx="12" cy="12" r="3"/>' },
  ]);
  assert.ok(/data-rail-act="set"/.test(html), "ต้องมีปุ่มของหน้า");
  assert.ok(/arail-act/.test(html), "ปุ่มต้องมีคลาสของตัวเอง");
  assert.ok(/arail:action/.test(html), "กดแล้วต้องป่าวประกาศให้หน้าไปรับ");
});

it("🔒 หน้าที่ไม่ส่งรายการ ต้องไม่มีปุ่มที่กดแล้วไม่เกิดอะไร", () => {
  const html = rail.railHtml("manager");
  /* 🪤 ห้ามจับแค่ "data-rail-act" เปล่าๆ — สคริปต์ของแถบมี '[data-rail-act]' อยู่ในตัวมันเอง
     ทุกหน้า ⇒ ยามจะฟ้องหลอก ต้องดู **แอตทริบิวต์จริง** ที่มี =" ตามหลัง */
  assert.ok(!/data-rail-act="/.test(html), "ศูนย์จัดการไม่ควรมีปุ่มของหน้าอื่น");
  assert.ok(!/หน้านี้/.test(html), "ไม่ควรมีหัวข้อกลุ่มที่ว่างเปล่า");
});

it("ปุ่มของหน้าต้องทรงเดียวกับแถวลิงก์ (ไม่งั้นแถบดูเป็น 2 มาตรฐาน)", () => {
  const css = rail.railHtml("delivery", [{ id: "x", label: "x", icon: "" }])
    .match(/<style>([\s\S]*?)<\/style>/)[1];
  const blk = css.match(/\.arail button\.arail-act\{([^}]*)\}/);
  assert.ok(blk, "หาบล็อกปุ่มไม่เจอ");
  assert.ok(/height:36px/.test(blk[1]), "สูงต้องเท่าแถวลิงก์");
  assert.ok(/font:400 13\.5px/.test(blk[1]), "ฟอนต์ต้องเท่าแถวลิงก์");
});

console.log("📄 หน้าเว็บจริง");

it("manager.html + delivery.html มีเครื่องหมายแถบ", () => {
  for (const f of ["manager.html", "delivery.html"]) {
    assert.ok(read(f).includes(rail.MARK), f + ": ไม่มีเครื่องหมาย __APP_RAIL__ ⇒ แถบจะไม่ขึ้น");
  }
});

it("🔒 หน้าของคนนอกห้ามมีแถบ (คนขับ)", () => {
  assert.ok(!read("driver.html").includes(rail.MARK), "driver.html มีแถบ — คนขับจะเห็นทางเข้าแอปหัวหน้า");
});

it("🔒 หน้าแชร์ให้เจ้านายไม่ได้ใช้ manager.html (จึงไม่มีแถบ)", () => {
  assert.ok(!read("manager-share.js").includes("manager.html"));
  assert.ok(!read("manager-share.js").includes("__APP_RAIL__"));
});

it("ตัวเสิร์ฟทั้ง 2 หน้าเรียก injectRail จริง", () => {
  assert.ok(/injectRail\([\s\S]{0,120}"manager"/.test(read("manager-page.js")));
  assert.ok(/injectRail\([\s\S]{0,120}"delivery"/.test(read("delivery-page.js")));
});

console.log("🔐 ทางเข้าร่วม (คีย์ไม่ค้างใน URL)");

it("หน้าวางแผนจัดส่งใช้ด่านร่วมของศูนย์จัดการ ไม่มีด่านของตัวเองซ้อน", () => {
  const d = read("delivery-page.js");
  assert.ok(d.includes('require("./manager-auth")'), "ยังไม่ได้ใช้ด่านร่วม");
  assert.ok(!/const keyOf = \(name\) =>/.test(d), "ยังมีด่านของตัวเองค้าง = 2 สูตร");
  assert.ok(d.includes("setSession(res)") && d.includes('redirect(302, "/delivery")'), "ยังไม่แลกคีย์เป็นคุกกี้");
});

it("ด่านร่วมรับหัวคำขอของทั้ง 2 หน้า", () => {
  const a = read("manager-auth.js");
  assert.ok(a.includes('"x-manager-key"') && a.includes('"x-delivery-key"'));
});

it("🔴 หน้าวางแผนจัดส่งไม่มีกับดัก if(!KEY) return (หน้าตายเงียบ)", () => {
  const h = read("delivery.html").replace(/\/\*[\s\S]*?\*\//g, "").replace(/^\s*\/\/.*$/gm, "");
  assert.ok(!/if\(!KEY\)/.test(h), "ยังมีด่าน if(!KEY) — คุกกี้มาแล้วหน้าจะโหลดเปล่า");
});

it("api() ส่งหัวคีย์เฉพาะตอนมีคีย์ + ส่งคุกกี้ไปด้วย", () => {
  const h = read("delivery.html");
  assert.ok(h.includes('credentials:"same-origin"'), "ไม่ส่งคุกกี้ไปกับ fetch");
  assert.ok(/if\(KEY\) opt\.headers\["x-delivery-key"\]=KEY;/.test(h), "ยังส่งหัวคีย์เป็นค่าว่างได้");
});

/* ── ของจริง: ยกเซิร์ฟเวอร์ขึ้นจริงแล้วยิงดู (ไม่ต่อฐาน — ตัวข้อมูลเป็นตัวหลอก) ──
   เทสนี้คุม "ทางเข้าร่วม" ซึ่งเป็นเรื่องความปลอดภัย ⇒ ดูที่พฤติกรรมจริง ไม่ใช่ดูว่าโค้ดเขียนว่าอะไร */
async function live() {
  process.env.ADMIN_KEY = "เทส-คีย์-abc123";
  delete process.env.MANAGER_KEY;
  for (const m of ["./manager-auth", "./manager-page", "./delivery-page", "./app-rail"]) {
    delete require.cache[require.resolve(m)];
  }
  const express = require("express");
  const app = express();
  const stub = new Proxy({}, { get: () => async () => { throw new Error("เทสไม่ต่อฐาน"); } });
  require("./manager-page").mountManager(app, stub);
  require("./delivery-page").mountDelivery(app, stub);
  const srv = await new Promise((ok) => { const s = app.listen(0, () => ok(s)); });
  const base = "http://127.0.0.1:" + srv.address().port;
  const form = (next) =>
    fetch(base + "/manager/login", {
      method: "POST",
      headers: { "content-type": "application/x-www-form-urlencoded" },
      body: "key=" + encodeURIComponent(process.env.ADMIN_KEY) + "&next=" + encodeURIComponent(next),
      redirect: "manual",
    });
  try {
    const t1 = await (await fetch(base + "/delivery")).text();
    it("ไม่มีคีย์ที่หน้าวางแผน = หน้ากรอกคีย์ของหน้านั้นเอง (ไม่ใช่ชื่อศูนย์จัดการ)", () => {
      assert.ok(t1.includes("<title>วางแผนจัดส่ง</title>"), "ชื่อหน้าไม่ใช่ของหน้าวางแผน");
      assert.ok(t1.includes("value='/delivery'"), "ไม่มีช่องพากลับมาที่ /delivery");
    });

    const good = await form("/delivery");
    it("ใส่คีย์จากหน้าวางแผน = กลับมาที่หน้าวางแผน", () => {
      assert.equal(good.headers.get("location"), "/delivery");
    });

    const bads = ["https://evil.example.com", "//evil.example.com", "/delivery/driver", "/manager/r/abc"];
    const res = [];
    for (const b of bads) res.push([b, (await form(b)).headers.get("location")]);
    it("🔒 พาไปที่อื่นไม่ได้ — นอกทะเบียนแอปตกไป /manager หมด", () => {
      for (const [b, loc] of res) assert.equal(loc, "/manager", b + " พาไป " + loc);
    });

    const drv = await fetch(base + "/delivery/driver?trip=x&t=y");
    const drvText = await drv.text();
    it("🔒 หน้าคนขับเปิดได้โดยไม่ต้องมีคีย์ และไม่มีแถบสลับแอป", () => {
      assert.equal(drv.status, 200);
      assert.ok(!drvText.includes("arail"), "หน้าคนขับมีแถบ — คนนอกจะเห็นทางเข้าแอปหัวหน้า");
    });
  } finally {
    /* ปิดให้เรียบร้อยก่อนจบ — ปิดแล้ว process.exit ทันทีจะทำให้ libuv บนวินโดวส์ assert */
    await new Promise((ok) => srv.close(ok));
  }
}

live()
  .catch((e) => { fail += 1; console.error("  ✗ ยกเซิร์ฟเวอร์ทดสอบไม่ขึ้น — " + (e && e.message)); })
  .then(() => {
    console.log(fail === 0 ? "\n✅ ผ่านครบ " + pass + " ข้อ" : "\n❌ ไม่ผ่าน " + fail + " ข้อ (ผ่าน " + pass + ")");
    process.exitCode = fail === 0 ? 0 : 1;
  });
