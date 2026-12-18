/**
 * axis-brain.js — คลังความรู้ของ A.X.I.S. (อ่านไฟล์ .md แล้วค้นได้)
 *
 * ภูม 2026-12-18: *"ก็เดี๋ยวเราจะทำสมอง javis อยู่แล้วหนิ ก็เก็บเป็นที่ของ javis ไปเลยสิ"*
 *                 *"อย่างภูมิเคยใช้ obsidian เราสามารถเอามาทำเป็นสมองให้ javis เพิ่มเติมได้หรือป่าว"*
 *
 * 🔑 ทำไมเป็น "ค้นหา" ไม่ใช่ "ยัดเข้าไปทั้งคลัง"
 *    คลัง Obsidian ของภูมมี 213 ไฟล์ 5.2 MB — ยัดเข้าคำถามทุกครั้ง = ช้า แพง และ AI จมข้อมูล
 *    ⇒ ค้นเฉพาะที่เกี่ยวกับคำถามนั้น แล้วส่งไปแค่ 2-3 ชิ้น
 *
 * 🪤 Render ลบไฟล์ที่เขียนใหม่ทุกครั้งที่ deploy
 *    ⇒ ที่นี่เป็น **อ่านอย่างเดียว** (ความรู้ที่อยู่ใน git)
 *       ของที่สั่งให้จำตอนใช้งานอยู่ในฐาน — ดู axis-memory.js
 */

const fs = require("node:fs");
const path = require("node:path");

/** อ่านไฟล์เดียวไม่เกินเท่านี้ — กันไฟล์ยักษ์กินแรมทั้งเครื่อง */
const MAX_FILE = 24 * 1024;
/** ทั้งคลังรวมกันไม่เกินเท่านี้ */
const MAX_TOTAL = 24 * 1024 * 1024;

const norm = (s) => String(s || "").toLowerCase().replace(/[\s\-_.]+/g, " ").trim();

/** เดินเก็บไฟล์ .md ทุกชั้นในโฟลเดอร์ */
function walkMd(dir, out, budget) {
  let items;
  try { items = fs.readdirSync(dir, { withFileTypes: true }); }
  catch { return budget; }
  for (const it of items) {
    if (budget <= 0) return 0;
    const full = path.join(dir, it.name);
    /* ข้ามของที่ไม่ใช่ความรู้ — โฟลเดอร์ซ่อน · ของ Obsidian เอง · ไฟล์แนบ */
    if (it.name.startsWith(".") || /^(node_modules|_attachments|attachments|assets)$/i.test(it.name)) continue;
    if (it.isDirectory()) { budget = walkMd(full, out, budget); continue; }
    if (!/\.md$/i.test(it.name)) continue;
    let text;
    try { text = fs.readFileSync(full, "utf8").slice(0, MAX_FILE); } catch { continue; }
    budget -= text.length;
    out.push({
      file: full,
      name: it.name.replace(/\.md$/i, ""),
      title: (text.match(/^#\s+(.+)$/m) || [])[1] || it.name.replace(/\.md$/i, ""),
      text,
    });
  }
  return budget;
}

/**
 * สร้างคลังความรู้
 * @param {string[]} dirs โฟลเดอร์ที่เก็บ .md (ไม่มีจริงก็ข้ามไป ไม่ล้ม)
 */
function createBrain(dirs) {
  const roots = (Array.isArray(dirs) ? dirs : [dirs])
    .map((d) => String(d || "").trim()).filter(Boolean)
    .map((d) => (path.isAbsolute(d) ? d : path.join(__dirname, d)))
    .filter((d) => { try { return fs.statSync(d).isDirectory(); } catch { return false; } });

  let docs = [];
  let loadedAt = 0;

  function load() {
    const out = [];
    let budget = MAX_TOTAL;
    for (const r of roots) budget = walkMd(r, out, budget);
    docs = out;
    loadedAt = Date.now();
    return docs.length;
  }

  /** โหลดครั้งแรกตอนถูกถาม · โหลดซ้ำทุก 10 นาที (เผื่อมีคนแก้ไฟล์) */
  function ready() {
    if (!loadedAt || Date.now() - loadedAt > 600000) load();
    return docs;
  }

  /**
   * ค้นความรู้ที่เกี่ยวกับคำถาม
   * ให้คะแนน: ชื่อ/หัวข้อตรง 40 ต่อคำ · เนื้อมีคำนั้น 6 ต่อคำ (นับได้สูงสุด 3 ครั้ง)
   * 🪤 คำสั้น (≤2 ตัว) ข้าม — "ที่" "ของ" เจอทุกไฟล์ ไม่ช่วยจัดอันดับ
   */
  function search(q, limit = 3) {
    const all = ready();
    const words = norm(q).split(" ").filter((w) => w.length > 2);
    if (!words.length || !all.length) return [];

    const scored = [];
    for (const d of all) {
      const hay = norm(d.name + " " + d.title);
      const body = norm(d.text);
      let score = 0;
      for (const w of words) {
        if (hay.includes(w)) score += 40;
        const hits = body.split(w).length - 1;
        if (hits > 0) score += Math.min(hits, 3) * 6;
      }
      if (score > 0) scored.push({ ...d, score });
    }
    scored.sort((a, b) => b.score - a.score);
    return scored.slice(0, Math.max(1, limit));
  }

  /** ตัดเนื้อให้พอส่งเข้า AI — เอาช่วงที่มีคำค้นอยู่ ไม่ใช่หัวไฟล์เสมอไป */
  function excerpt(doc, q, max = 1200) {
    const text = String(doc.text || "");
    if (text.length <= max) return text;
    const words = norm(q).split(" ").filter((w) => w.length > 2);
    const low = text.toLowerCase();
    let at = -1;
    for (const w of words) { const i = low.indexOf(w); if (i >= 0) { at = i; break; } }
    if (at < 0) return text.slice(0, max) + "\n…";
    const from = Math.max(0, at - Math.floor(max / 3));
    return (from > 0 ? "…" : "") + text.slice(from, from + max) + "…";
  }

  function stats() {
    const all = ready();
    return {
      โฟลเดอร์: roots.length,
      ไฟล์: all.length,
      ขนาดรวมKB: Math.round(all.reduce((s, d) => s + d.text.length, 0) / 1024),
    };
  }

  return { search, excerpt, stats, reload: load, roots };
}

module.exports = { createBrain, walkMd, MAX_FILE };
