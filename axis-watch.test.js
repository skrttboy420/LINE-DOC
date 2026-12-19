// ยามตัวเฝ้า — ต้องไม่ปลุกตอนดึก ไม่เตือนซ้ำ และท่อล่มต้องไม่กลายเป็น "ไม่มีของค้าง"
const assert = require("node:assert/strict");

let pass = 0, fail = 0;
async function it(name, fn) {
  try { await fn(); pass += 1; console.log("  ✓ " + name); }
  catch (e) { fail += 1; console.error("  ✗ " + name + "\n    " + (e && e.message)); }
}
const W = require("./axis-watch");

console.log("🔔 ตัวเฝ้า A.X.I.S. (axis-watch)");

async function main() {
  await it("เตือนเฉพาะเวลาทำงาน ไม่ปลุกตอนดึก", () => {
    for (const h of [8, 12, 19]) assert.equal(W.inWorkHours(h), true, String(h));
    for (const h of [0, 3, 7, 20, 23, -1, 99, null, "เก้า"]) assert.equal(W.inWorkHours(h), false, String(h));
  });

  await it("เตือนห่างกันอย่างน้อยครึ่งชั่วโมง", () => {
    const now = Date.parse("2026-12-18T10:00:00Z");
    assert.equal(W.dueNow(null, now), true, "ไม่เคยเตือน = เตือนได้");
    assert.equal(W.dueNow("ขยะ", now), true, "เวลาอ่านไม่ออก = เตือนได้");
    assert.equal(W.dueNow("2026-12-18T09:00:00Z", now), true, "ผ่านมา 1 ชม.");
    assert.equal(W.dueNow("2026-12-18T09:50:00Z", now), false, "เพิ่งเตือนไป 10 นาที");
  });

  await it("อ่านเลขแทรคได้ทุกชื่อช่องที่ท่อใช้", () => {
    assert.equal(W.keyOf({ track: "A1" }), "A1");
    assert.equal(W.keyOf({ ftracking: " B2 " }), "B2");
    assert.equal(W.keyOf("C3"), "C3");
    assert.equal(W.keyOf({ อะไรไม่รู้: 1 }), "");
    /* 🚨 ท่อ stuck ส่ง key มาเอง — ต้องชนะช่องอื่น ไม่งั้นใบเดียวกันที่ค้าง 2 แบบจะทับกัน */
    assert.equal(W.keyOf({ key: "no-shelf:A1", tracking: "A1" }), "no-shelf:A1");
    assert.equal(W.keyOf({ key: "partial:A1 @ C1", tracking: "A1" }), "partial:A1 @ C1");
    assert.equal(W.keyOf(null), "");
  });

  await it("🔴 ของที่เตือนไปแล้ว ต้องไม่เตือนซ้ำ", () => {
    const rows = [{ track: "A1" }, { track: "A2" }, { track: "A3" }];
    assert.deepEqual(W.freshKeys(rows, ["A1"]), ["A2", "A3"]);
    assert.deepEqual(W.freshKeys(rows, ["A1", "A2", "A3"]), [], "เตือนครบแล้ว = เงียบ");
    assert.deepEqual(W.freshKeys([{ track: "A1" }, { track: "A1" }], []), ["A1"], "ซ้ำในรอบเดียวกันก็นับครั้งเดียว");
  });

  await it("รายการที่จำไว้ต้องไม่โตไม่จำกัด", () => {
    const many = Array.from({ length: W.MAX_SEEN + 50 }, (_, i) => "T" + i);
    const kept = W.trimSeen([], many);
    assert.equal(kept.length, W.MAX_SEEN);
    assert.equal(kept[kept.length - 1], many[many.length - 1], "ของใหม่ต้องอยู่ ของเก่าถูกตัด");
  });

  await it("ไม่มีของใหม่ = ไม่มีข้อความ (ไม่ส่งแจ้งเตือนเปล่า)", () => {
    assert.equal(W.alertText([]), "");
    assert.equal(W.alertText([{ label: "x", keys: [] }]), "");
    assert.equal(W.alertText([{ label: "x", keys: [] }, { label: "y", keys: [] }]), "");
  });

  await it("🔴 ต้องสรุปสั้น ห้ามเทเลขแทรคลงในข้อความ", () => {
    /* ภูม: *"สรุปออกมา ไม่ใช่มันพูดยาวตามข้อมูลเลย"*
       เลขแทรคยาว 15 หลัก ใส่ไปไม่กี่ตัวก็ล้นจอ แถมอ่านออกเสียงแล้วสะกดทีละตัว */
    const keys = Array.from({ length: 47 }, (_, i) => "ZY20247152251" + i);
    const t = W.alertText([{ label: "ของขาดจาก MOMO", keys }]);
    assert.ok(t.includes("47 รายการ"), "ต้องบอกจำนวนจริง: " + t);
    assert.ok(!/ZY2024/.test(t), "ห้ามมีเลขแทรคอยู่ในข้อความ: " + t);
    assert.ok(t.length < 60, "ข้อความต้องสั้นพอขึ้นจอมือถือได้: " + t.length + " ตัวอักษร");
  });

  await it("หลายเรื่องรวมเป็นบรรทัดเดียว อ่านรู้เรื่องทั้งตาและหู", () => {
    const t = W.alertText([
      { label: "ของขาดจาก MOMO", keys: ["A1", "A2", "A3"] },
      { label: "แทรคเสี่ยง", keys: ["B1", "B2"] },
    ]);
    assert.ok(t.includes("3 รายการ") && t.includes("2 รายการ"), t);
    assert.ok(!t.includes("\n"), "ต้องอยู่บรรทัดเดียว: " + t);
    assert.ok(t.length < 70, "ยาวเกินไป: " + t.length);
  });

  await it("นอกเวลาทำงาน = ไม่แตะฐาน ไม่แตะเว็บเลย", async () => {
    let touched = 0;
    const r = await W.runWatch({
      staffReg: { listLinked: async () => { touched += 1; return []; } },
      pacredGet: async () => { touched += 1; return {}; },
      push: { pushReady: () => true },
      hourNow: 3, nowMs: Date.now(),
    });
    assert.equal(touched, 0);
    assert.ok(r.skipped);
  });

  await it("ไม่มีใครเปิดแจ้งเตือน = ไม่ไปกวนเว็บ Pacred", async () => {
    let asked = 0;
    const r = await W.runWatch({
      staffReg: { listLinked: async () => [{ line_user_id: "U1", jarvis_prefs: { push: false }, push_subs: [] }] },
      pacredGet: async () => { asked += 1; return {}; },
      push: { pushReady: () => true },
      hourNow: 10, nowMs: Date.now(),
    });
    assert.equal(asked, 0);
    assert.equal(r.sent, 0);
  });

  await it("🔴 ท่อล่มทุกตัว = ไม่ส่งอะไรเลย (ห้ามแปลว่าไม่มีของค้าง)", async () => {
    let sentCount = 0;
    const r = await W.runWatch({
      staffReg: {
        listLinked: async () => [{ line_user_id: "U1", jarvis_prefs: { push: true }, push_subs: [{ endpoint: "e" }] }],
        setJarvisPrefs: async () => ({}),
      },
      pacredGet: async () => { throw new Error("ท่อปิด"); },
      push: { pushReady: () => true, sendToSubs: async () => { sentCount += 1; return { sent: 1, dead: [] }; } },
      hourNow: 10, nowMs: Date.now(), log: () => {},
    });
    assert.equal(sentCount, 0, "ห้ามส่งข้อความใดๆ ตอนอ่านข้อมูลไม่ได้");
    assert.ok(r.skipped);
  });

  await it("เจอของใหม่ = ส่ง 1 ครั้ง แล้วจดไว้ว่าเตือนแล้ว", async () => {
    const saved = [];
    let payload = null;
    const r = await W.runWatch({
      staffReg: {
        listLinked: async () => [{ line_user_id: "U1", jarvis_prefs: { push: true }, push_subs: [{ endpoint: "e" }] }],
        setJarvisPrefs: async (id, patch) => { saved.push(patch); return {}; },
      },
      pacredGet: async (q) => (q === "lots-missing" ? { rows: [{ track: "A1" }] } : { rows: [] }),
      push: { pushReady: () => true, sendToSubs: async (s, p) => { payload = p; return { sent: 1, dead: [] }; } },
      hourNow: 10, nowMs: Date.parse("2026-12-18T10:00:00Z"), log: () => {},
    });
    assert.equal(r.sent, 1);
    assert.ok(payload.body.includes("1 รายการ"), "บอกจำนวน: " + payload.body);
    assert.ok(!payload.body.includes("A1"), "ห้ามมีเลขแทรคในข้อความ: " + payload.body);
    assert.equal(payload.keep, true, "เรื่องนี้ต้องค้างบนจอจนกด");
    assert.ok(saved[0].watchAt, "ต้องจดเวลาที่เตือน");
    assert.deepEqual(saved[0].watchSeen["lots-missing"], ["A1"], "ต้องจดว่าเตือนเลขไหนแล้ว");
  });

  await it("ของเดิมที่เคยเตือนแล้ว = เงียบ แต่ยังจดเวลารอบไว้", async () => {
    const saved = [];
    let sentCount = 0;
    const r = await W.runWatch({
      staffReg: {
        listLinked: async () => [{
          line_user_id: "U1", push_subs: [{ endpoint: "e" }],
          jarvis_prefs: { push: true, watchSeen: { "lots-missing": ["A1"] } },
        }],
        setJarvisPrefs: async (id, patch) => { saved.push(patch); return {}; },
      },
      pacredGet: async (q) => (q === "lots-missing" ? { rows: [{ track: "A1" }] } : { rows: [] }),
      push: { pushReady: () => true, sendToSubs: async () => { sentCount += 1; return { sent: 1, dead: [] }; } },
      hourNow: 10, nowMs: Date.now(), log: () => {},
    });
    assert.equal(sentCount, 0, "ของเดิมห้ามเตือนซ้ำ");
    assert.equal(r.sent, 0);
    assert.ok(saved.length, "ยังต้องจดรอบไว้ ไม่งั้นรอบหน้าเตือนย้อนทั้งกอง");
  });

  await it("เครื่องที่ถอนแจ้งเตือนไปแล้ว ต้องถูกถอดออกจากทะเบียน", async () => {
    const removed = [];
    await W.runWatch({
      staffReg: {
        listLinked: async () => [{ line_user_id: "U1", jarvis_prefs: { push: true }, push_subs: [{ endpoint: "dead" }] }],
        setJarvisPrefs: async () => ({}),
        removePushSub: async (id, eps) => { removed.push(...eps); },
      },
      pacredGet: async (q) => (q === "lots-missing" ? { rows: [{ track: "A9" }] } : { rows: [] }),
      push: { pushReady: () => true, sendToSubs: async () => ({ sent: 0, dead: ["dead"] }) },
      hourNow: 10, nowMs: Date.now(), log: () => {},
    });
    assert.deepEqual(removed, ["dead"]);
  });

  console.log(`\n${fail ? "❌" : "✅"} ${pass} ผ่าน · ${fail} ตก`);
  if (fail) process.exit(1);
}
void main();
