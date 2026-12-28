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

it("ไม่ติ๊กสิทธิ์ = เข้าไม่ได้สักแอป (ตั้งต้นต้องปิด ไม่ใช่เปิด)", () => {
  const s = { active: true, apps: [] };
  for (const id of ac.APP_IDS) assert.equal(ac.canUse(s, id), false, id);
  assert.deepEqual(ac.appsOf(s), []);
});

it("🔴 ลาออกแล้ว = เข้าไม่ได้ แม้ติ๊กสิทธิ์ไว้ครบ", () => {
  const out = { active: false, apps: ["driver", "delivery", "manager", "warehouse3d"] };
  for (const id of ac.APP_IDS) assert.equal(ac.canUse(out, id), false, id);
  assert.deepEqual(ac.appsOf(out), []);
  assert.deepEqual(ac.railAppsOf(out), []);
});

it("🔴 คนขับเห็นแค่แอปตัวเอง — ไม่มีศูนย์จัดการ/วางแผน (คะแนนประเมินอยู่ในนั้น)", () => {
  const drv = { active: true, apps: ac.defaultAppsFor("WAREHOUSE", "พนักงานขับรถ") };
  assert.equal(ac.canUse(drv, "driver"), true);
  assert.equal(ac.canUse(drv, "manager"), false);
  assert.equal(ac.canUse(drv, "delivery"), false);
  assert.equal(ac.canUse(drv, "warehouse3d"), false);
  /* แอปคนขับไม่ขึ้นแถบ sidebar ⇒ คนขับไม่มีแถบเลย */
  assert.deepEqual(ac.railAppsOf(drv), []);
});

it("โกดังได้วางแผน + โกดัง 3D แต่ไม่ได้ศูนย์จัดการ", () => {
  const wh = { active: true, apps: ac.defaultAppsFor("โกดัง", "พนักงานคลังสินค้า") };
  assert.equal(ac.canUse(wh, "delivery"), true);
  assert.equal(ac.canUse(wh, "warehouse3d"), true);
  assert.equal(ac.canUse(wh, "manager"), false);
  assert.deepEqual(ac.railAppsOf(wh).map((a) => a.id), ["delivery", "warehouse3d"]);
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

console.log(`\n${fail === 0 ? "✅" : "❌"} ${pass} ผ่าน · ${fail} ตก`);
process.exit(fail === 0 ? 0 : 1);
