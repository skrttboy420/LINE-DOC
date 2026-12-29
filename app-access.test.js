// ยามสิทธิ์เข้าแอป — คนลาออกต้องเข้าไม่ได้ · ไม่ติ๊ก = ไม่ได้ · คนขับห้ามเห็นศูนย์จัดการ
const assert = require("node:assert/strict");

let pass = 0, fail = 0;
function it(name, fn) {
  try { fn(); pass += 1; console.log("  ✓ " + name); }
  catch (e) { fail += 1; console.error("  ✗ " + name + "\n    " + (e && e.message)); }
}
const ac = require("./app-access");

console.log("🚪 สิทธิ์เข้าแอป (app-access)");

it("ทะเบียนครบ 7 แอป · id/ลิงก์ไม่ซ้ำ · มีคำอธิบายทุกตัว", () => {
  /* 🪐 +jarvis — ผู้ช่วยพูดได้ (ภูม 2026-12-15)
     📅 +plan — ปฏิทินแพลนงาน (ภูม 2026-12-19)
     🏁 +garage — อู่รถ ดูผลงานตัวเองรายวัน (ภูม 2026-12-28) */
  assert.deepEqual(ac.APP_IDS, ["driver", "delivery", "warehouse3d", "plan", "jarvis", "garage", "manager"]);
  assert.equal(new Set(ac.APP_LIST.map((a) => a.href)).size, ac.APP_LIST.length);
  for (const a of ac.APP_LIST) assert.ok(a.label && a.desc && a.href, a.id + ": ต้องมี label/desc/href");
});

it("ไม่ติ๊กสิทธิ์ = เข้าไม่ได้ ยกเว้นแอปที่ทุกคนได้ (ตั้งต้นต้องปิด ไม่ใช่เปิด)", () => {
  /* 🏁 2026-12-28 อู่รถเป็นแอปแรกที่ทุกคนได้เลย เพราะเห็นแต่ของตัวเอง
     และถ้าต้องติ๊กทีละคน คนที่ผูกไลน์ไปแล้วจะไม่มีใครได้ใช้
     ⇒ แอปที่เหลือยังต้องติ๊กเหมือนเดิมทุกตัว */
  const s = { active: true, login: "admin_nin", apps: [] };
  for (const id of ac.APP_IDS) {
    if (ac.ALWAYS_IDS.includes(id)) continue;
    assert.equal(ac.canUse(s, id), false, id);
  }
  assert.deepEqual(ac.appsOf(s).map((a) => a.id), ac.ALWAYS_IDS);
});

it("🔴 ลาออกแล้ว = เข้าไม่ได้ แม้ติ๊กสิทธิ์ไว้ครบ", () => {
  const out = { active: false, apps: ["driver", "delivery", "manager", "warehouse3d"] };
  for (const id of ac.APP_IDS) assert.equal(ac.canUse(out, id), false, id);
  assert.deepEqual(ac.appsOf(out), []);
  assert.deepEqual(ac.railAppsOf(out), []);
});

it("🔴 คนขับเห็นแค่แอปตัวเอง — ไม่มีศูนย์จัดการ/วางแผน (คะแนนประเมินอยู่ในนั้น)", () => {
  const drv = { active: true, login: "admin_tuu", apps: ac.defaultAppsFor("WAREHOUSE", "พนักงานขับรถ") };
  assert.equal(ac.canUse(drv, "driver"), true);
  assert.equal(ac.canUse(drv, "manager"), false);
  assert.equal(ac.canUse(drv, "delivery"), false);
  assert.equal(ac.canUse(drv, "warehouse3d"), false);
  /* 🔁 2026-12-29 แอปคนขับขึ้นแถบแล้ว ⇒ คนขับมี 2 ปุ่ม: กลับหน้างาน + อู่รถ
     สิ่งที่ยังต้องกันเหมือนเดิมคือแอปของหัวหน้า (ตรวจไว้ข้างบนแล้ว) */
  assert.deepEqual(ac.railAppsOf(drv).map((a) => a.id), ["driver", "garage"]);
});

it("โกดังได้วางแผน + โกดัง 3D แต่ไม่ได้ศูนย์จัดการ", () => {
  const wh = { active: true, login: "admin_nin", apps: ac.defaultAppsFor("โกดัง", "พนักงานคลังสินค้า") };
  assert.equal(ac.canUse(wh, "delivery"), true);
  assert.equal(ac.canUse(wh, "warehouse3d"), true);
  assert.equal(ac.canUse(wh, "manager"), false);
  assert.deepEqual(ac.railAppsOf(wh).map((a) => a.id), ["delivery", "warehouse3d", "garage"]);
});

it("ชื่อแอปมั่ว/ซ้ำ/ช่องว่าง ถูกตัดทิ้ง · เรียงตามทะเบียนเสมอ", () => {
  assert.deepEqual(ac.cleanApps(["manager", "ไม่มีจริง", "driver", "driver", " ", null]), ["driver", "manager"]);
  assert.deepEqual(ac.cleanApps(null), []);
  assert.deepEqual(ac.cleanApps("delivery"), []);           // ส่งสตริงเดี่ยว ไม่ใช่รายการ
  assert.equal(ac.canUse({ active: true, apps: ["driver"] }, "ไม่มีจริง"), false);
});

it("ไม่มีทะเบียน (ยังไม่ผูกไลน์) = เข้าไม่ได้", () => {
  assert.equal(ac.canUse(null, "driver"), false);
  assert.deepEqual(ac.appsOf(undefined), []);
});

it("เดาสิทธิ์ตั้งต้นแบบขาดไว้ก่อน — แผนกที่ไม่เข้าข่ายได้ศูนย์", () => {
  assert.deepEqual(ac.defaultAppsFor("ACCOUNT", "บัญชี"), []);
  assert.deepEqual(ac.defaultAppsFor(null, null), []);
  assert.deepEqual(ac.defaultAppsFor("ITDT", "โปรแกรมเมอร์"), ["delivery", "warehouse3d", "manager"]);
  /* ไม่มีแผนกใดได้ driver ติดมาด้วยโดยไม่ตั้งใจ (คนขับต้องเป็นตำแหน่งคนขับเท่านั้น) */
  for (const d of ["ITDT", "WAREHOUSE", "โกดัง", "ACCOUNT"])
    assert.ok(!ac.defaultAppsFor(d, "พนักงานทั่วไป").includes("driver"), d);
});


/* ══ 🏁 แอปที่ทุกคนได้ ══════════════════════════════════════ */

it("อู่รถเป็นแอปที่ทุกคนได้ ไม่ต้องติ๊ก", () => {
  assert.deepEqual(ac.ALWAYS_IDS, ["garage"]);
});

it("🔑 คนที่ผูกไลน์ไปก่อนหน้านี้ก็เห็นอู่รถ (ไม่มีในทะเบียนของตัวเอง)", () => {
  /* 🪤 นี่คือเหตุที่ภูมเปิดแล้วไม่เห็นเมนู — ทะเบียนของคนเก่าไม่มีชื่อแอปใหม่
        ถ้าต้องติ๊กทีละคน แอปใหม่จะไม่มีใครได้ใช้ */
  const เก่า = { active: true, login: "admin_poom", apps: ["delivery", "warehouse3d"] };
  assert.ok(ac.appsOf(เก่า).map((x) => x.id).includes("garage"));
  assert.equal(ac.canUse(เก่า, "garage"), true);
});

it("🔑 คนขับก็ได้ — เขาหาเหรียญได้เยอะสุด", () => {
  const คนขับ = { active: true, login: "admin_tuu", apps: ["driver"] };
  assert.equal(ac.canUse(คนขับ, "garage"), true);
  /* คนขับมีทางเข้าอู่รถจากแถบ และมีทางกลับหน้างานของตัวเอง */
  assert.deepEqual(ac.railAppsOf(คนขับ).map((x) => x.id), ["driver", "garage"]);
});

it("คนที่ยังไม่มีสิทธิ์อะไรเลย ก็ยังได้อู่รถ", () => {
  assert.equal(ac.canUse({ active: true, login: "admin_nin", apps: [] }, "garage"), true);
  assert.equal(ac.canUse({ active: true, line_user_id: "U123" }, "garage"), true);
});

it("🔴 ลาออกแล้ว = ไม่ได้ แม้แต่อู่รถ", () => {
  const ลาออก = { active: false, login: "admin_old", apps: ["delivery"] };
  assert.equal(ac.canUse(ลาออก, "garage"), false);
  assert.deepEqual(ac.appsOf(ลาออก), []);
  assert.deepEqual(ac.railAppsOf(ลาออก), []);
});

it("🔴 ไม่มีทะเบียน = ไม่ได้ แม้แต่แอปที่ทุกคนได้", () => {
  /* 🪤 แอปที่ทุกคนได้ข้ามด่าน "ติ๊กไว้ไหม" ⇒ ค่าที่ไม่ใช่ทะเบียนต้องไม่หลุดเข้ามา */
  for (const no of [null, undefined, {}, "", 0, [], { active: true }, { login: "" }])
    assert.equal(ac.canUse(no, "garage"), false, "หลุด: " + JSON.stringify(no));
});

it("🔴 แอปที่ทุกคนได้ ไม่ทำให้แอปอื่นหลุดตาม", () => {
  const คนขับ = { active: true, login: "admin_tuu", apps: ["driver"] };
  for (const app of ["manager", "delivery", "warehouse3d", "plan", "jarvis"])
    assert.equal(ac.canUse(คนขับ, app), false, "หลุด: " + app);
});

it("🔴 ศูนย์จัดการยังต้องติ๊กเหมือนเดิม (มีคะแนนประเมิน)", () => {
  assert.equal(ac.appById("manager").always, undefined);
  assert.equal(ac.canUse({ active: true, login: "admin_nin", apps: [] }, "manager"), false);
});

console.log(`\n${fail === 0 ? "✅" : "❌"} ${pass} ผ่าน · ${fail} ตก`);
process.exit(fail === 0 ? 0 : 1);
