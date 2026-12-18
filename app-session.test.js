// ยามด่านเข้าแอป — "เป็นใคร" ต้องไม่หายไปเพราะมากับกุญแจเจ้าของ
const assert = require("node:assert/strict");

let pass = 0, fail = 0;
async function it(name, fn) {
  try { await fn(); pass += 1; console.log("  ✓ " + name); }
  catch (e) { fail += 1; console.error("  ✗ " + name + "\n    " + (e && e.message)); }
}
const { createAppSession, COOKIE } = require("./app-session");

console.log("🚪 ด่านเข้าแอป (app-session)");

const ME = { line_user_id: "U1", login: "admin_poom", nickname: "ภูม", code: "AD008", apps: ["jarvis"], active: true };
function reg(byToken) {
  return { byAppToken: async (t) => (t === "tok" ? byToken : null) };
}
function req(cookie) {
  return { headers: cookie ? { cookie: COOKIE + "=" + cookie } : {}, query: {}, path: "/jarvis", get() { return ""; } };
}
const keyOk = { checkKey: () => "ok", cameWithKey: () => false, setSession() {} };
const keyNo = { checkKey: () => "no", cameWithKey: () => false, setSession() {} };

async function main() {
  await it("🔴 มากับกุญแจเจ้าของ + มีลิงก์ส่วนตัว = รู้ว่าเป็นใครด้วย", async () => {
    const s = createAppSession(reg(ME), keyOk);
    const who = await s.whoOpened(req("tok"));
    assert.equal(who.kind, "owner", "สิทธิ์ยังเป็นเจ้าของบอท");
    assert.ok(who.staff, "ต้องรู้ว่าเป็นใคร ไม่งั้นทักชื่อไม่ได้ + บันทึกตั้งค่าไม่ลง");
    assert.equal(who.staff.nickname, "ภูม");
  });

  await it("มากับกุญแจ แต่ไม่มีลิงก์ส่วนตัว = ยังเข้าได้ แค่ไม่รู้ชื่อ", async () => {
    const s = createAppSession(reg(ME), keyOk);
    const who = await s.whoOpened(req(null));
    assert.equal(who.kind, "owner");
    assert.equal(who.staff, null);
    assert.equal(s.allows(who, "jarvis"), true, "ยังต้องเข้าได้ทุกแอป");
  });

  await it("🔒 ลิงก์ส่วนตัวหมดอายุ + มีกุญแจ = ยังเข้าได้ แต่ไม่สวมชื่อใคร", async () => {
    const s = createAppSession(reg(null), keyOk);   /* ฐานคืน null = โทเคนใช้ไม่ได้แล้ว */
    const who = await s.whoOpened(req("tok"));
    assert.equal(who.kind, "owner");
    assert.equal(who.staff, null, "ห้ามเดาชื่อจากกุญแจ เพราะกุญแจใช้ร่วมกันหลายคนได้");
  });

  await it("ไม่มีกุญแจ แต่มีลิงก์ส่วนตัว = เป็นพนักงานคนนั้น", async () => {
    const s = createAppSession(reg(ME), keyNo);
    const who = await s.whoOpened(req("tok"));
    assert.equal(who.kind, "staff");
    assert.equal(who.staff.code, "AD008");
  });

  await it("ไม่มีอะไรเลย = เข้าไม่ได้", async () => {
    const s = createAppSession(reg(ME), keyNo);
    const who = await s.whoOpened(req(null));
    assert.equal(who.kind, "none");
    assert.equal(s.allows(who, "jarvis"), false);
  });

  await it("ฐานล่มตอนอ่านลิงก์ส่วนตัว ต้องไม่ทำให้เจ้าของบอทเข้าไม่ได้", async () => {
    const s = createAppSession({ byAppToken: async () => { throw new Error("ฐานล่ม"); } }, keyOk);
    const who = await s.whoOpened(req("tok")).catch((e) => ({ err: e }));
    /* ยอมให้โยน error ได้ แต่ห้ามกลายเป็น "ไม่มีสิทธิ์" เงียบๆ */
    if (who.err) { assert.ok(/ฐานล่ม/.test(who.err.message)); return; }
    assert.equal(who.kind, "owner");
  });

  console.log(`\n${fail ? "❌" : "✅"} ${pass} ผ่าน · ${fail} ตก`);
  if (fail) process.exit(1);
}
void main();
