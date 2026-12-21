// 📅 ยามตัวเตือนล่วงหน้า — ส่งวันละครั้ง · ไม่มีนัดไม่กวน · อ่านไม่ได้ต้องเงียบ ไม่ใช่บอกว่าไม่มี
const assert = require("node:assert/strict");

let pass = 0, fail = 0;
function it(name, fn) {
  try { fn(); pass += 1; console.log("  ✓ " + name); }
  catch (e) { fail += 1; console.error("  ✗ " + name + "\n    " + (e && e.message)); }
}
async function ok(name, fn) {
  try { await fn(); pass += 1; console.log("  ✓ " + name); }
  catch (e) { fail += 1; console.error("  ✗ " + name + "\n    " + (e && e.message)); }
}

const W = require("./plan-watch");

console.log("\n📅 เตือนงานพรุ่งนี้ (plan-watch)");

it("ส่งเฉพาะชั่วโมงที่ตั้งไว้", () => {
  assert.equal(W.timeToSend(W.SEND_HOUR), true);
  assert.equal(W.timeToSend(W.SEND_HOUR - 1), false);
  assert.equal(W.timeToSend(9), false);
});

it("ส่งไปแล้ววันนี้ = ไม่ส่งซ้ำ", () => {
  const now = Date.now();
  assert.equal(W.alreadySent(new Date(now - 60 * 1000).toISOString(), now), true);
  assert.equal(W.alreadySent(new Date(now - 20 * 60 * 60 * 1000).toISOString(), now), false);
  assert.equal(W.alreadySent(null, now), false);
  assert.equal(W.alreadySent("ค่าพัง", now), false);   /* อ่านไม่ออก = ถือว่ายังไม่เคยส่ง */
});

it("ข้อความสั้น ไม่ไล่ PR ทีละตัว", () => {
  const t = W.alertText([
    { pr: "PR847", at_time: "08:00" }, { pr: "PR1139", at_time: "13:30" }, { pr: "PR479", at_time: null },
  ]);
  assert.equal(t, "พรุ่งนี้มีนัด 3 งาน เริ่ม 08:00");
  assert.ok(t.length < 60, "ข้อความยาวเกินจอแจ้งเตือน");
  assert.ok(!/PR847/.test(t), "ไม่ควรมีเลข PR ในข้อความสรุป");
});

it("ไม่มีนัด = ไม่มีข้อความ (ไม่กวน)", () => {
  assert.equal(W.alertText([]), "");
  assert.equal(W.alertText(null), "");
});

/* ── เดินรอบจริง ────────────────────────────────────────── */

function staffOf(over) {
  return {
    line_user_id: "U1", active: true,
    jarvis_prefs: { push: true }, push_subs: [{ endpoint: "x" }],
    ...over,
  };
}
function deps(over) {
  const saved = [];
  const sent = [];
  return {
    saved, sent,
    d: {
      staffReg: {
        listLinked: async () => [staffOf()],
        setJarvisPrefs: async (id, p) => { saved.push(p); return p; },
      },
      plans: { dueTomorrow: async () => [{ pr: "PR847", at_time: "08:00" }] },
      push: { sendToSubs: async (subs, msg) => { sent.push(msg); return { sent: 1 }; } },
      hourNow: W.SEND_HOUR, nowMs: Date.now(), log: () => {},
      ...over,
    },
  };
}

(async () => {
  await ok("ถึงเวลา + มีนัด = ส่ง และจดรอบไว้", async () => {
    const x = deps();
    const r = await W.runPlanWatch(x.d);
    assert.equal(r.sent, 1);
    assert.equal(x.sent.length, 1);
    assert.match(x.sent[0].body, /พรุ่งนี้มีนัด 1 งาน/);
    assert.equal(x.sent[0].url, "/plan");
    assert.ok(x.saved[0].planAt, "ไม่ได้จดรอบ");
  });

  await ok("ยังไม่ถึงเวลา = ไม่ส่ง ไม่กวนฐาน", async () => {
    const x = deps({ hourNow: 9 });
    const r = await W.runPlanWatch(x.d);
    assert.equal(r.sent, 0);
    assert.equal(x.saved.length, 0);
  });

  await ok("พรุ่งนี้ไม่มีนัด = ไม่ส่ง แต่ยังจดรอบ (ไม่งั้นวนถามทุกนาที)", async () => {
    const x = deps({ plans: { dueTomorrow: async () => [] } });
    const r = await W.runPlanWatch(x.d);
    assert.equal(x.sent.length, 0);
    assert.equal(x.saved.length, 1);
    assert.equal(r.found, 0);
  });

  await ok("🔴 อ่านปฏิทินไม่ได้ = เงียบ ไม่ใช่บอกว่าพรุ่งนี้ว่าง", async () => {
    const x = deps({ plans: { dueTomorrow: async () => { throw new Error("ฐานล่ม"); } } });
    const r = await W.runPlanWatch(x.d);
    assert.equal(x.sent.length, 0);
    assert.equal(r.skipped, "อ่านปฏิทินไม่ได้");
    assert.equal(x.saved.length, 0, "อ่านไม่ได้ไม่ควรจดรอบ — รอบหน้าต้องลองใหม่");
  });

  await ok("คนที่ปิดแจ้งเตือน = ไม่ส่งให้", async () => {
    const x = deps({
      staffReg: {
        listLinked: async () => [staffOf({ jarvis_prefs: { push: false } })],
        setJarvisPrefs: async () => {},
      },
    });
    const r = await W.runPlanWatch(x.d);
    assert.equal(x.sent.length, 0);
    assert.equal(r.sent, 0);
  });

  await ok("ส่งไปแล้ววันนี้ = ข้าม", async () => {
    const now = Date.now();
    const x = deps({
      nowMs: now,
      staffReg: {
        listLinked: async () => [staffOf({ jarvis_prefs: { push: true, planAt: new Date(now - 60000).toISOString() } })],
        setJarvisPrefs: async () => {},
      },
    });
    const r = await W.runPlanWatch(x.d);
    assert.equal(x.sent.length, 0);
    assert.equal(r.skipped, "ส่งไปแล้ววันนี้");
  });

  await ok("ส่งไม่ผ่าน = ยังจดรอบไว้ ไม่วนส่งซ้ำ", async () => {
    const x = deps({ push: { sendToSubs: async () => { throw new Error("เครื่องตาย"); } } });
    const r = await W.runPlanWatch(x.d);
    assert.equal(r.sent, 0);
    assert.ok(x.saved[0].planAt, "ส่งไม่ผ่านแล้วไม่จด = วนส่งทุกนาที");
  });

  
console.log("\n🚨 เตือนแบบรู้เรื่อง (ภูม 2026-12-21)");

const risk = (level, why) => ({ level, why, day: "2026-12-22", pr: "PR1156" });

it("มีเรื่องน่าห่วง = บอกเรื่องนั้นก่อน ไม่ใช่นับจำนวนนัด", () => {
  const plans = [{ at_time: "08:00" }, { at_time: "10:00" }];
  const r = [risk("red", "ลูกค้า A นัดพรุ่งนี้ 08:00 แต่ยังไม่มีของในระบบเลย")];
  assert.ok(W.alertText(plans, r).includes("ยังไม่มีของในระบบ"));
  /* ต้องไม่ใช่ข้อความนับนัดแบบเดิม */
  assert.ok(!W.alertText(plans, r).includes("มีนัด 2 งาน"));
});

it("ไม่มีเรื่องน่าห่วง = สรุปงานพรุ่งนี้ตามเดิม", () => {
  const plans = [{ at_time: "08:00" }, { at_time: "10:00" }];
  assert.equal(W.alertText(plans, []), "พรุ่งนี้มีนัด 2 งาน เริ่ม 08:00");
  assert.equal(W.alertText(plans, null), "พรุ่งนี้มีนัด 2 งาน เริ่ม 08:00");
});

it("ไม่มีนัดและไม่มีเรื่องน่าห่วง = ไม่ส่ง", () => {
  assert.equal(W.alertText([], []), "");
  assert.equal(W.alertText(null, null), "");
});

it("🔑 หัวข้อบอกได้ตั้งแต่ยังไม่กดอ่าน", () => {
  assert.equal(W.alertTitle([]), "📅 เตรียมงานพรุ่งนี้");
  assert.equal(W.alertTitle([risk("red", "x")]), "🔴 นัดนี้จะไม่ทัน");
  assert.equal(W.alertTitle([risk("orange", "x")]), "🟠 นัดที่ต้องเช็ค");
  assert.equal(W.alertTitle([risk("yellow", "x")]), "🟠 นัดที่ต้องเช็ค");
  assert.equal(W.alertTitle(null), "📅 เตรียมงานพรุ่งนี้");
});

console.log("\n" + (fail ? "❌ " : "✅ ") + pass + " ผ่าน · " + fail + " ตก\n");
  process.exitCode = fail ? 1 : 0;
})();
