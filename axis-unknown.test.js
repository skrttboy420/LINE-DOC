/* เทสสมุดจดคำที่ฟังไม่ออก — ภูม 2026-12-21 *"ให้มันจดคำที่ฟังไม่ออกไว้ด้วย"* */
const assert = require("node:assert/strict");
const { cleanAsk, askKey, isChitchat, hasKnownCode, judgeAsk, topUnknown, createUnknown } = require("./axis-unknown.js");

/* 🪤 มีเทส async ด้วย — runner ที่เรียก fn() เฉยๆ ปล่อยข้อที่ตกหลุดเป็น unhandled rejection
      แล้วรายงานว่าผ่าน ⇒ เก็บไว้ก่อนแล้ว await ทีละข้อ */
const tests = [];
const t = (name, fn) => tests.push([name, fn]);
/* ย่อ: ถามตอนต่อระบบ ไม่ได้เรียกเครื่องมือ */
const ask = (q, tools) => judgeAsk(q, { pacredOn: true, usedTools: tools || [] });

console.log("📓 axis-unknown");

/* ── ล้างคำถาม ───────────────────────────────── */
t("กลบเบอร์โทรก่อนจด", () => {
  assert.equal(cleanAsk("โทรหา 0812345678 ยัง"), "โทรหา [เบอร์] ยัง");
  assert.equal(cleanAsk("เบอร์ 081-234-5678"), "เบอร์ 081-234-5678");  /* มีขีด = ไม่ใช่รูปที่กลบ */
});

t("ยุบช่องว่าง + ตัดยาว", () => {
  assert.equal(cleanAsk("  ตู้   นี้    มากี่คิว "), "ตู้ นี้ มากี่คิว");
  assert.ok(cleanAsk("ก".repeat(400)).length <= 200);
  assert.equal(cleanAsk(null), "");
});

/* ── คีย์ยุบเรื่องเดียวกัน ─────────────────────── */
t("คำถามเดียวกันคนละตู้ = คีย์เดียวกัน", () => {
  assert.equal(askKey("ตู้ 261214-1 มากี่คิว"), askKey("ตู้ 261202-9 มากี่คิว"));
});

t("คนละคำถาม = คนละคีย์", () => {
  assert.notEqual(askKey("ตู้นี้มากี่คิว"), askKey("ตู้นี้หนักเท่าไหร่"));
});

t("คีย์ไม่พังกับคำว่าง", () => {
  assert.equal(askKey(""), "");
  assert.equal(askKey("12345"), "");
});

t("ถอดคำเติม — ประโยคเดียวกันแต่พูดต่างสำนวน = คีย์เดียวกัน", () => {
  assert.equal(askKey("ของมันเข้าแร็คยัง"), askKey("ของพวกนี้เข้าแร็คยัง"));
  assert.equal(askKey("ตู้นี้มากี่คิวครับ"), askKey("ตู้มากี่คิว"));
  assert.equal(askKey("วางผิดโซนนะ"), askKey("วางผิดโซน"));
});

t("🔴 ห้ามตัดคำบอกสถานะ — ยัง ≠ แล้ว (คนละคำถาม)", () => {
  assert.notEqual(askKey("ตู้มาถึงยัง"), askKey("ตู้มาถึงแล้ว"));
  assert.notEqual(askKey("ยิงครบไหม"), askKey("ยิงครบแล้ว"));
});

t("🪤 ตัดคำเติมแล้วต้องไม่กินคำอื่น", () => {
  assert.equal(askKey("ส่งไปขอนแก่น"), "ส่งไปขอนแก่น");   /* "ขอ" ห้ามกิน "ขอนแก่น" */
  assert.equal(askKey("ยิงทีละใบ"), "ยิงทีละใบ");          /* "ที" ห้ามกิน "ทีละ" */
  assert.equal(askKey("ดูคะแนนพนักงาน"), "ดูคะแนนพนักงาน");  /* "คะ" ห้ามกิน "คะแนน" */
  assert.equal(askKey("มีกี่ใบคะ"), "มีกี่ใบ");                /* แต่ท้ายประโยคยังตัดได้ */
});

t("คำเติมล้วน = คีย์ว่าง (ไม่จด)", () => {
  assert.equal(askKey("ครับ"), "");
  assert.equal(askKey("นี้นะครับ"), "");
});

/* ── คุยเล่น ─────────────────────────────────── */
t("คำทักทาย/คุยเล่น = ไม่นับ", () => {
  for (const q of ["สวัสดีครับ", "ขอบคุณมาก", "เก่งมากเลย", "โอเคครับ",
                   "เป็นไงบ้าง", "แกคือใคร", "ทดสอบหน่อย", "hello"])
    assert.ok(isChitchat(q), q);
});

t("คำถามงานจริง ≠ คุยเล่น", () => {
  for (const q of ["ตู้นี้มากี่คิว", "ของพี่สมชายมายัง"])
    assert.ok(!isChitchat(q), q);
});

/* ── มีเลขให้จับไหม ──────────────────────────── */
t("รหัสลูกค้า / เลขตู้ / เลขแทรค = มีที่จับ", () => {
  for (const q of ["PR1156 อยู่ไหน", "ตู้ GZE261214-1", "แทรค 1796953112"])
    assert.ok(hasKnownCode(q), q);
});

t("ไม่มีเลขอะไรเลย", () => {
  assert.ok(!hasKnownCode("ของล็อตนี้มากี่คิว"));
  assert.ok(!hasKnownCode("ตู้ที่ 3"));   /* เลขหลักเดียว ไม่ใช่รหัส */
});

/* ── ตัวตัดสินหลัก ───────────────────────────── */
t("🎯 ศัพท์ที่ไม่มีในคลัง + ไม่มีเลข + ไม่เรียกเครื่องมือ = จด", () => {
  const r = ask("ล็อตนี้วางผิดโซน");
  assert.equal(r.unknown, true);
});

t("ติดคลังศัพท์แล้ว = ไม่จด", () => {
  assert.equal(ask("ตู้นี้ยิงรับครบยัง").unknown, false);
  assert.equal(ask("ตู้รถมาถึงยัง").unknown, false);
});

t("มีเลขให้จับ = ไม่จด", () => {
  assert.equal(ask("PR1156 อยู่ไหน").unknown, false);
});

t("🪤 เรียกเครื่องมือได้ = เข้าใจแล้ว ไม่จด", () => {
  assert.equal(ask("ล็อตนี้วางผิดโซน", ["container_find"]).unknown, false);
});

t("ไม่ได้ต่อระบบ = ไม่จด (ถามความรู้ทั่วไป)", () => {
  assert.equal(judgeAsk("วันนี้อากาศเป็นไง", { pacredOn: false }).unknown, false);
});

t("สั้นเกิน / ว่าง = ไม่จด", () => {
  assert.equal(ask("อืม").unknown, false);
  assert.equal(ask("").unknown, false);
  assert.equal(ask(null).unknown, false);
});

t("บอกเหตุผลเสมอ (ไว้ดูย้อนหลัง)", () => {
  assert.ok(ask("ตู้นี้ยิงรับครบยัง").why.length > 0);
  assert.ok(ask("ล็อตนี้วางผิดโซน").why.length > 0);
});

/* ── สรุปรายการ ─────────────────────────────── */
t("เรียงเจอบ่อยสุดก่อน + จำกัดจำนวน", () => {
  const rows = [
    { ask: "น้อย", hits: 1 }, { ask: "เยอะ", hits: 9 }, { ask: "กลาง", hits: 5 },
  ];
  const out = topUnknown(rows, 2);
  assert.equal(out.length, 2);
  assert.equal(out[0]["ตัวอย่างที่คนถาม"], "เยอะ");
  assert.equal(out[0]["เจอกี่ครั้ง"], 9);
  assert.equal(out[1]["ตัวอย่างที่คนถาม"], "กลาง");
});

t("ไม่มีข้อมูล = คืนลิสต์ว่าง ไม่พัง", () => {
  assert.deepEqual(topUnknown(null), []);
  assert.deepEqual(topUnknown([]), []);
});

t("🔴 ไม่แก้ของเดิม — ส่ง rows มาแล้วต้นฉบับไม่ถูกเรียงใหม่", () => {
  const rows = [{ ask: "a", hits: 1 }, { ask: "b", hits: 9 }];
  topUnknown(rows);
  assert.equal(rows[0].ask, "a");
});


/* ── ลบออกจากสมุดเมื่อสอนศัพท์แล้ว (บั๊กที่ภูมเจอตอนลองรวม 12-21) ── */
function fakeDb() {
  const rows = [];
  let seq = 1;
  function table() {
    const q = { f: null, op: null, val: null, like: null };
    const run = () => {
      let hit = rows.slice();
      if (q.f) hit = hit.filter((r) => r[q.f.k] === q.f.v);
      if (q.like) hit = hit.filter((r) => String(r[q.like.k] || "").includes(q.like.v));
      if (q.op === "update") hit.forEach((r) => Object.assign(r, q.val));
      if (q.op === "delete") for (const r of hit) rows.splice(rows.indexOf(r), 1);
      return { data: hit };
    };
    const api = {
      select() { q.op = "select"; return api; },
      insert(o) { rows.push({ id: seq++, ...o }); return Promise.resolve({}); },
      update(o) { q.op = "update"; q.val = o; return api; },
      delete() { q.op = "delete"; return api; },
      eq(k, v) { q.f = { k, v }; return (q.op === "update" || q.op === "delete") ? Promise.resolve(run()) : api; },
      ilike(k, v) { q.like = { k, v: String(v).replace(/%/g, "") }; return Promise.resolve(run()); },
      order() { return api; },
      limit() { return Promise.resolve(run()); },
    };
    return api;
  }
  return { from: () => table(), _rows: rows };
}

t("🔴 สอนศัพท์แล้วต้องลบ**ทั้งประโยค**ที่มีคำนั้น ไม่ใช่แค่แถวที่ตรงเป๊ะ", async () => {
  const db = fakeDb();
  const u = createUnknown(db);
  const opt = { pacredOn: true, usedTools: [], by: "โกดัง" };
  await u.note("ของล็อตนี้ลงเฌอยัง", opt);
  await u.note("ของลงเฌอหรือยัง", opt);
  await u.note("ตู้นี้วางผิดโซน", opt);
  assert.equal((await u.list(10)).length, 3);

  await u.forget("ลงเฌอ");                 /* สอนคำนี้แล้ว */
  const left = await u.list(10);
  assert.equal(left.length, 1);            /* 2 ประโยคที่มี "ลงเฌอ" หายไป */
  assert.ok(left[0]["ตัวอย่างที่คนถาม"].includes("โซน"));  /* คำอื่นยังอยู่ */
});

t("🔒 คำสั้น (น้อยกว่า 3 ตัว) ลบแบบตรงเป๊ะ ไม่กวาดแถวอื่น", async () => {
  const db = fakeDb();
  const u = createUnknown(db);
  await u.note("ของเข้าแร็คยัง", { pacredOn: true, usedTools: [], by: "x" });
  await u.forget("ขา");                    /* 2 ตัวอักษร */
  assert.equal((await u.list(10)).length, 1);
});

(async () => {
  let pass = 0, fail = 0;
  for (const [name, fn] of tests) {
    try { await fn(); pass++; console.log("  ✓ " + name); }
    catch (e) { fail++; console.error("  ✗ " + name + "\n    " + ((e && e.message) || e)); }
  }
  console.log("\n" + (fail ? "❌ " : "✅ ") + "ผ่าน " + pass + " ข้อ" + (fail ? " · ตก " + fail : ""));
  process.exitCode = fail ? 1 : 0;
})();
