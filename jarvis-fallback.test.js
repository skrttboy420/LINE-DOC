// ยามสมองสำรอง — ตอนสลับเจ้า ประวัติต้องแปลงได้ และห้ามมีฟองเปล่า
const assert = require("node:assert/strict");

let pass = 0, fail = 0;
function it(name, fn) {
  try { fn(); pass += 1; console.log("  ✓ " + name); }
  catch (e) { fail += 1; console.error("  ✗ " + name + "\n    " + (e && e.message)); }
}
const { plainifyTools } = require("./jarvis-brain");

console.log("🔋 สมองสำรอง (jarvis-brain)");

const HISTORY = [
  { role: "system", content: "คุณคือผู้ช่วย" },
  { role: "user", content: "มีของขาดกี่รายการ" },
  { role: "assistant", content: null, tool_calls: [{ id: "c1", type: "function",
    function: { name: "work_board", arguments: '{"what":"lots"}' } }] },
  { role: "tool", tool_call_id: "c1", content: '{"rows":[{"track":"A1"}]}' },
];

it("🔴 ต้องไม่เหลือการเรียกเครื่องมือเลย (สมองสำรองปฏิเสธด้วย 400)", () => {
  const out = plainifyTools(HISTORY);
  for (const m of out) {
    assert.ok(!m.tool_calls, "เหลือ tool_calls: " + JSON.stringify(m).slice(0, 60));
    assert.notEqual(m.role, "tool", "เหลือ role tool");
    assert.ok(!m.tool_call_id, "เหลือ tool_call_id");
  }
});

it("🔴 ชื่อเครื่องมือต้องไม่หลุดไปเป็นคำตอบ", () => {
  const out = plainifyTools(HISTORY);
  const all = out.map((m) => String(m.content || "")).join(" ");
  assert.ok(!/work_board|ขอดูข้อมูลจาก/.test(all), "ชื่อเครื่องมือหลุด: " + all.slice(0, 120));
});

it("ข้อมูลที่ค้นมาได้ต้องยังอยู่ครบ", () => {
  const out = plainifyTools(HISTORY);
  const all = out.map((m) => String(m.content || "")).join(" ");
  assert.ok(all.includes("A1"), "ข้อมูลหาย");
});

it("ข้อมูลต้องอยู่ท้ายสุด พร้อมบอกว่าให้ทำอะไรกับมัน", () => {
  const out = plainifyTools(HISTORY);
  const last = out[out.length - 1];
  assert.equal(last.role, "user");
  assert.ok(last.content.includes("ตอบคำถามล่าสุด"), last.content.slice(0, 80));
});

it("คำถามกับคำสั่งพื้นต้องไม่ถูกแตะ", () => {
  const out = plainifyTools(HISTORY);
  assert.equal(out[0].role, "system");
  assert.equal(out[0].content, "คุณคือผู้ช่วย");
  assert.ok(out.some((m) => m.role === "user" && m.content === "มีของขาดกี่รายการ"));
});

it("เรียกเครื่องมือหลายชิ้นในตาเดียว ต้องรวมผลให้ครบ", () => {
  const out = plainifyTools([
    { role: "user", content: "ถาม" },
    { role: "assistant", tool_calls: [{ id: "a", function: { name: "x" } }, { id: "b", function: { name: "y" } }] },
    { role: "tool", tool_call_id: "a", content: "ผลหนึ่ง" },
    { role: "tool", tool_call_id: "b", content: "ผลสอง" },
  ]);
  const all = out.map((m) => m.content).join(" ");
  assert.ok(all.includes("ผลหนึ่ง") && all.includes("ผลสอง"));
});

it("คำพูดที่ผู้ช่วยพูดจริงพร้อมเรียกเครื่องมือ ต้องเก็บไว้", () => {
  const out = plainifyTools([
    { role: "user", content: "ถาม" },
    { role: "assistant", content: "ขอดูให้ก่อนนะครับ", tool_calls: [{ id: "a", function: { name: "x" } }] },
    { role: "tool", tool_call_id: "a", content: "ผล" },
  ]);
  assert.ok(out.some((m) => m.role === "assistant" && m.content === "ขอดูให้ก่อนนะครับ"));
});

it("ของที่ไม่ใช่ข้อความ ต้องไม่ทำให้ล้ม", () => {
  assert.doesNotThrow(() => plainifyTools([null, undefined, "ไม่ใช่ออบเจกต์", 5, { role: "user", content: "ok" }]));
  assert.deepEqual(plainifyTools(null), []);
  assert.deepEqual(plainifyTools(undefined), []);
});

it("ไม่มีเครื่องมือเลย = ส่งผ่านเหมือนเดิมทุกตัว", () => {
  const plain = [{ role: "system", content: "a" }, { role: "user", content: "b" }, { role: "assistant", content: "c" }];
  assert.deepEqual(plainifyTools(plain), plain);
});

console.log(`\n${fail ? "❌" : "✅"} ${pass} ผ่าน · ${fail} ตก`);
if (fail) process.exit(1);
