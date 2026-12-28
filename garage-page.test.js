/**
 * เทสด่านชื่อไฟล์รูปของอู่รถ
 *
 * 🪤 ถ้าด่านนี้รั่ว คนที่เข้าแอปได้จะดูดไฟล์อื่นในเครื่องได้หมด
 *    .env (กุญแจทุกดอก) · โค้ดทั้งโปรเจกต์ · ไฟล์ของระบบ
 */
"use strict";
const assert = require("assert");
const fs = require("node:fs");
const path = require("node:path");
const { artPathOf, ART_KINDS } = require("./garage-page");

let n = 0;
function ok(name, fn) { fn(); n++; console.log("  ✓ " + name); }

ok("รูปปกติผ่าน", () => {
  assert.equal(artPathOf("truck", "tier1.png"), "truck/tier1.png");
  assert.equal(artPathOf("truck", "tier4-back.png"), "truck/tier4-back.png");
  assert.equal(artPathOf("bg", "garage.jpg"), "bg/garage.jpg");
});

ok("🔴 ../ ดูดไฟล์อื่นไม่ได้", () => {
  for (const bad of [
    "../package.json", "../../.env", "..\\..\\.env",
    "./../../index.js", "a/../../.env",
  ]) assert.equal(artPathOf("truck", bad), null, "หลุด: " + bad);
});

ok("🔴 ชื่อที่ถอดรหัสแล้วกลายเป็น ../ ก็ไม่ผ่าน", () => {
  /* Express ถอด %2F ให้ก่อนถึงมือเรา ⇒ ต้องกันค่าที่ถอดแล้วด้วย */
  assert.equal(artPathOf("truck", decodeURIComponent("..%2F..%2Fpackage.json")), null);
  assert.equal(artPathOf("truck", decodeURIComponent("%2e%2e%2f.env")), null);
});

ok("🔴 นามสกุลที่ไม่ได้เปิดไว้ = ไม่ผ่าน", () => {
  for (const bad of ["index.js", "x.env", "a.sql", "b.html", "c.json", "d.png.js", "e.exe", "f.sh"])
    assert.equal(artPathOf("truck", bad), null, "หลุด: " + bad);
});

ok("เสียงกับเอฟเฟกต์เปิดให้โหลดได้", () => {
  assert.equal(artPathOf("snd", "start.wav"), "snd/start.wav");
  assert.equal(artPathOf("snd", "coin.mp3"), "snd/coin.mp3");
  assert.equal(artPathOf("fx", "flame.png"), "fx/flame.png");
});

ok("🔊 ไฟล์เสียงที่หน้าวิ่งเรียกใช้ มีครบ", () => {
  const dir = path.join(__dirname, "game-art", "snd");
  for (const f of ["start.wav", "rev.wav", "beep.wav", "coin.mp3"])
    assert.ok(fs.existsSync(path.join(dir, f)), "ไม่มีเสียง: " + f);
  /* 🪤 เสียงใหญ่เกิน = คนเปิดด้วยเน็ตมือถือจะรอนาน หรือเสียงมาไม่ทันจังหวะ */
  for (const f of fs.readdirSync(dir)) {
    const kb = fs.statSync(path.join(dir, f)).size / 1024;
    assert.ok(kb <= 200, f + " ใหญ่ " + kb.toFixed(0) + " KB");
  }
});

ok("🎆 เอฟเฟกต์ที่หน้าวิ่งเรียกใช้ มีครบ", () => {
  const dir = path.join(__dirname, "game-art", "fx");
  for (const f of ["flame.png", "smoke.png", "spark.png"])
    assert.ok(fs.existsSync(path.join(dir, f)), "ไม่มีเอฟเฟกต์: " + f);
  assert.ok(fs.existsSync(path.join(__dirname, "game-art", "bg", "track.jpg")), "ไม่มีฉากสนาม");
});

ok("🔴 ชนิดที่ไม่ได้ลงทะเบียน = ไม่ผ่าน", () => {
  for (const k of ["", "..", "node_modules", "src", "TRUCK", "truck2"])
    assert.equal(artPathOf(k, "tier1.png"), null, "หลุด: " + k);
});

ok("ค่าว่าง/เพี้ยน = ไม่ผ่าน ไม่พัง", () => {
  for (const [k, f] of [[null, null], [undefined, "a.png"], ["truck", ""], ["truck", null], [{}, []]])
    assert.equal(artPathOf(k, f), null);
});

ok("ชนิดที่ลงทะเบียนไว้ครบและไม่มีอันแปลกปลอม", () => {
  assert.deepEqual(ART_KINDS, ["truck", "bg", "parts", "ui", "fx", "snd", "char"]);
});

ok("🚚 รูปรถครบ 4 ระดับ ทั้งมุมอู่และมุมท้ายตรง + ฉากอู่", () => {
  /* 🔑 ไฟล์เปล่า = มุมเฉียงใช้ในอู่ · -rear = มุมตรงจากหลัง ใช้ในฉากวิ่ง
     (-rear ต้องสมมาตร เพราะรถล็อกกลางเลน) ขาดไฟล์ไหนจอนั้นรูปแตก */
  const dir = path.join(__dirname, "game-art");
  for (const t of ["tier1", "tier2", "tier3", "tier4"]) {
    for (const s of ["", "-rear"]) {
      const p = path.join(dir, "truck", t + s + ".png");
      assert.ok(fs.existsSync(p), "ไม่มีรูป: " + t + s + ".png");
    }
  }
  assert.ok(fs.existsSync(path.join(dir, "bg", "garage.jpg")), "ไม่มีฉากอู่");
});

ok("🪤 รูปรถทุกคันต้องพื้นใสจริง ไม่ใช่พื้นขาวทึบ", () => {
  /* วางบนฉากอู่สีเข้ม ถ้าพื้นไม่ใสจะเห็นเป็นสี่เหลี่ยมขาวรอบรถทันที
     หัวไฟล์ PNG: byte 25 = color type — 6 = RGBA · 4 = เทา+alpha
     · 3 = palette ซึ่งโปร่งใสได้ถ้ามีก้อน tRNS (sharp บีบมาแบบนี้) */
  const dir = path.join(__dirname, "game-art", "truck");
  for (const f of fs.readdirSync(dir)) {
    const buf = fs.readFileSync(path.join(dir, f));
    assert.equal(buf.subarray(1, 4).toString(), "PNG", f + " ไม่ใช่ PNG");
    const type = buf[25];
    const clear = type === 6 || type === 4 || (type === 3 && buf.includes(Buffer.from("tRNS")));
    assert.ok(clear, f + " พื้นไม่ใส (color type " + type + ")");
  }
});

ok("รูปไม่ใหญ่เกินจนมือถือโหลดช้า (ไฟล์ละ ≤ 150 KB)", () => {
  const dir = path.join(__dirname, "game-art", "truck");
  for (const f of fs.readdirSync(dir)) {
    const kb = fs.statSync(path.join(dir, f)).size / 1024;
    assert.ok(kb <= 150, f + " ใหญ่ " + kb.toFixed(0) + " KB");
  }
});

console.log(`\n✅ garage-page: ${n} ข้อผ่าน`);
