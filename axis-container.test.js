/* เทสตัวจับเลขตู้ — เน้นเคสเสียงพูดเพี้ยน (ภูม 2026-12-21) */
const assert = require("node:assert/strict");
const {
  cleanContainer, looksLikeContainer, containerMatches,
  routeOfContainer, summarizeContainer, listContainers,
} = require("./axis-container.js");

let pass = 0;
const t = (name, fn) => { fn(); pass++; console.log("  ✓ " + name); };

console.log("📦 axis-container");

/* ── ล้างเลขตู้ ───────────────────────────────── */
t("รูปเต็มผ่านตรงๆ", () => {
  assert.equal(cleanContainer("GZE261214-1"), "GZE261214-1");
  assert.equal(cleanContainer("GZS261202-1"), "GZS261202-1");
});

t("ตัวเล็กก็ได้", () => {
  assert.equal(cleanContainer("gze261214-1"), "GZE261214-1");
});

t("🔴 เสียงแทรกช่องว่าง — GZE 261214 1", () => {
  assert.equal(cleanContainer("GZE 261214 1"), "GZE261214-1");
  assert.equal(cleanContainer("gze 261214"), "GZE261214");
});

t("🔴 เสียงไทยอ่านคำนำหน้า — จีแซดอี", () => {
  assert.equal(cleanContainer("จีแซดอี 261214-1"), "GZE261214-1");
  assert.equal(cleanContainer("จี แซด อี 261214 1"), "GZE261214-1");
  assert.equal(cleanContainer("จีแซดเอส 261202-1"), "GZS261202-1");
});

t("🔴 คำนำหน้าแยกทีละตัว — G Z E", () => {
  assert.equal(cleanContainer("G Z E 261214-1"), "GZE261214-1");
});

t("มีขีดคั่นเกิน", () => {
  assert.equal(cleanContainer("GZE-261214-1"), "GZE261214-1");
});

t("ไม่มีคำนำหน้า (พูดแค่วันที่)", () => {
  assert.equal(cleanContainer("261214-1"), "261214-1");
  assert.equal(cleanContainer("261214"), "261214");
});

t("ลำดับมีอักษรต่อท้าย — YWS261212-9T", () => {
  assert.equal(cleanContainer("YWS261212-9T"), "YWS261212-9T");
  assert.equal(cleanContainer("วายดับเบิ้ลยูเอส 261212 9T"), "YWS261212-9T");
});

t("เลขไทย", () => {
  assert.equal(cleanContainer("GZE๒๖๑๒๑๔-๑"), "GZE261214-1");
});

t("🪤 เลขแทรคไม่ใช่เลขตู้ — ต้องไม่จับ", () => {
  assert.equal(cleanContainer("1796953112"), "");
  assert.equal(cleanContainer("SF1586650891809-2/2"), "");
  assert.equal(cleanContainer("465788273675466"), "");
});

t("🪤 รหัสลูกค้าไม่ใช่เลขตู้", () => {
  assert.equal(cleanContainer("PR1358"), "");
  assert.equal(cleanContainer("PW1234"), "");
});

t("ว่าง/ขยะ = ไม่ใช่", () => {
  assert.equal(cleanContainer(""), "");
  assert.equal(cleanContainer(null), "");
  assert.equal(cleanContainer("อยู่ชั้นไหน"), "");
});

t("looksLikeContainer", () => {
  assert.equal(looksLikeContainer("GZE261214-1"), true);
  assert.equal(looksLikeContainer("PR1358"), false);
});

/* ── เทียบเลขตู้ ───────────────────────────────── */
t("ถามเต็ม เจอเต็ม", () => {
  assert.equal(containerMatches("GZE261214-1", "GZE261214-1"), true);
});

t("ถามสั้น (ไม่มีลำดับ) เจอทุกลำดับ", () => {
  assert.equal(containerMatches("GZE261214", "GZE261214-1"), true);
  assert.equal(containerMatches("GZE261214", "GZE261214-2"), true);
});

t("ถามแค่วันที่ เจอทุกคำนำหน้า", () => {
  assert.equal(containerMatches("261214", "GZE261214-1"), true);
  assert.equal(containerMatches("261214-1", "GZS261214-1"), true);
});

t("🪤 ถามเต็ม ลำดับต่าง = ไม่ใช่", () => {
  assert.equal(containerMatches("GZE261214-1", "GZE261214-2"), false);
});

t("🪤 คำนำหน้าต่าง = ไม่ใช่", () => {
  assert.equal(containerMatches("GZE261214-1", "GZS261214-1"), false);
});

t("🪤 วันต่าง = ไม่ใช่", () => {
  assert.equal(containerMatches("GZE261214-1", "GZE261211-1"), false);
});

/* ── ทางที่มา ───────────────────────────────── */
t("เดาทางจากคำนำหน้า", () => {
  assert.equal(routeOfContainer("GZE261214-1"), "ทางรถ");
  assert.equal(routeOfContainer("GZS261202-1"), "ทางเรือ");
  assert.equal(routeOfContainer("YWS261212-9T"), "อี้อู");
  assert.equal(routeOfContainer("261214"), "");
});

/* ── สรุปทั้งตู้ ───────────────────────────────── */
const ROWS = [
  { container: "GZE261214-1", tracking: "AAA1", memberCode: "PR100", location: "A0501", arrivedAt: "2026-12-18", boxes: 2, weight: 10 },
  { container: "GZE261214-1", tracking: "AAA2", memberCode: "PR100", location: "A0501", arrivedAt: "2026-12-18", boxes: 1, weight: 5 },
  { container: "GZE261214-1", tracking: "AAA3", memberCode: "PR200", location: "TEMP",  arrivedAt: "2026-12-18", boxes: 1, weight: 4 },
  { container: "GZE261214-1", tracking: "AAA4", memberCode: "PR300", location: "",      arrivedAt: "",           boxes: 3, weight: 12 },
  { container: "GZS261202-1", tracking: "BBB1", memberCode: "PR999", location: "B0101", arrivedAt: "2026-12-10", boxes: 1, weight: 7 },
];

t("สรุปตู้ — นับใบ/กล่อง/ลูกค้า", () => {
  const r = summarizeContainer(ROWS, "GZE261214-1");
  assert.equal(r["ของในตู้"], "4 ใบ");
  assert.equal(r["กล่องรวม"], 7);
  assert.equal(r["น้ำหนักรวม"], 31);
  assert.equal(r["ลูกค้า"], "3 ราย");
});

t("สรุปตู้ — ยิงรับ/ขึ้นชั้น", () => {
  const r = summarizeContainer(ROWS, "GZE261214-1");
  assert.equal(r["ยิงรับเข้าแล้ว"], "3 จาก 4 ใบ");
  assert.equal(r["ครบไหม"], "ยังไม่ครบ");
  assert.equal(r["ขึ้นชั้นแล้ว"], "2 จาก 4 ใบ");   // TEMP ไม่นับว่าขึ้นชั้น
  assert.equal(r["ยังไม่มีชั้น"], 2);
});

t("สรุปตู้ — รวมชั้นเป็นรายชั้น ไม่ไล่ทีละใบ", () => {
  const r = summarizeContainer(ROWS, "GZE261214-1");
  assert.deepEqual(r["ชั้นที่อยู่"], ["A0501 (2 ใบ)"]);
});

t("🔴 ถามสั้น (แค่วันที่) ก็เจอ", () => {
  const r = summarizeContainer(ROWS, "261214");
  assert.equal(r["ของในตู้"], "4 ใบ");
  assert.equal(r["เลขตู้"], "GZE261214-1");  // บอกเลขเต็มที่เจอจริง
});

t("🔴 ถามด้วยเสียงเพี้ยนก็เจอ", () => {
  const r = summarizeContainer(ROWS, "จีแซดอี 261214 1");
  assert.equal(r["ของในตู้"], "4 ใบ");
});

t("ไม่เจอตู้ = บอกตรงๆ ไม่เดา", () => {
  const r = summarizeContainer(ROWS, "GZE999999-1");
  assert.equal(r.found, 0);
  assert.ok(String(r.note).includes("ไม่เจอ"));
});

t("ไม่ใช่เลขตู้ = บอกว่าไม่ใช่", () => {
  const r = summarizeContainer(ROWS, "PR1358");
  assert.ok(r.error);
});

t("ตู้ไม่มีของเลย = ไม่พัง", () => {
  const r = summarizeContainer([], "GZE261214-1");
  assert.equal(r.found, 0);
});

/* ── รายชื่อตู้ ───────────────────────────────── */
t("ไล่ตู้ทั้งหมด เรียงตามของเยอะ", () => {
  const r = listContainers(ROWS);
  assert.equal(r["ตู้ที่มีของอยู่"], 2);
  assert.equal(r["รายตู้"][0]["เลขตู้"], "GZE261214-1");
  assert.equal(r["รายตู้"][0]["ใบ"], 4);
  assert.equal(r["รายตู้"][0]["ทาง"], "ทางรถ");
  assert.equal(r["รายตู้"][1]["เลขตู้"], "GZS261202-1");
});

t("แถวไม่มีเลขตู้ = ข้าม ไม่พัง", () => {
  const r = listContainers([{ tracking: "X" }, ...ROWS]);
  assert.equal(r["ตู้ที่มีของอยู่"], 2);
});

t("ไม่มีข้อมูล = ไม่พัง", () => {
  assert.equal(listContainers(null)["ตู้ที่มีของอยู่"], 0);
});

console.log("\n✅ ผ่าน " + pass + " ข้อ");
