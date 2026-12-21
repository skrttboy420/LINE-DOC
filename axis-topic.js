/**
 * 🧵 จำว่ากำลังคุยเรื่องอะไรอยู่ — ภูม 2026-12-19
 *
 * ภูม: *"อยากให้มันเป็นผู้ช่วยที่ใครใช้ก็ใช้งานได้ง่าย เหมือนคุยกับคน"*
 *
 * ปัญหา: ถาม "PR1156 อยู่ชั้นไหน" แล้วถามต่อ "กี่กล่อง"
 *        ⇒ สมองเห็นประวัติก็จริง แต่ตอนเรียกเครื่องมือมันต้องกรอก pr เอง
 *           ไม่กรอก = ได้ทั้งโกดัง · กรอกมั่ว = ตอบผิด
 *
 * 🔑 ทางแก้: ดึง "รหัสลูกค้า/เลขแทรคที่คุยล่าสุด" ออกมาบอกสมองตรงๆ
 *    ไม่ต้องให้มันเดาเอง · ล่าสุดชนะเสมอ (คนเปลี่ยนเรื่องแล้วต้องตามทัน)
 */

const PR_RE = /\b(PR|PW)[A-Z0-9]{1,12}\b/gi;
/* เลขแทรค: ตัวเลขติดกัน 6+ ตัว (มี/ไม่มีตัวอักษรนำ) — เกณฑ์เดียวกับ axis-label */
const TRACK_RE = /\b[A-Z]{0,4}\d{6,}[A-Z0-9]*\b/gi;
/* 📦 เลขตู้ (ภูม 2026-12-21) — ต้องจับก่อนแทรค เพราะ GZE261214-1 เข้าเงื่อนไขแทรคพอดี */
const CNT_RE = /\b(?:GZE|GZS|YWS)-?\d{6}(?:-\d{1,3}[A-Z]{0,2})?\b/gi;

/** คำที่แปลว่า "เรื่องเดิม" — ไม่ได้บอกรหัสใหม่ แต่ถามต่อ */
const FOLLOW_UP = /^(แล้ว|ส่วน|อัน|มัน|นั่น|นี่|เอา|ขอ|แบบ|ถ้า|ที่เหลือ|อีก)/;

/**
 * หาว่าบทสนทนานี้กำลังคุยเรื่องอะไร
 * @param {Array<{role:string,content:string}>} history ประวัติ (เก่า → ใหม่)
 * @param {string} [current] คำถามล่าสุดที่ยังไม่อยู่ใน history
 * @returns {{pr: string|null, track: string|null}}
 */
function topicOf(history, current) {
  const turns = (Array.isArray(history) ? history : [])
    .filter((m) => m && typeof m.content === "string")
    .map((m) => m.content);
  if (current) turns.push(String(current));

  let pr = null;
  let track = null;
  let cnt = null;
  /* ไล่จากใหม่ → เก่า · เจอตัวแรกคือล่าสุด */
  for (let i = turns.length - 1; i >= 0; i -= 1) {
    /* 🔴 ภูม 2026-12-21 — คนพิมพ์/พูดแยกตัวอักษรได้ ("g z e 261214") ⇒ ยุบก่อนจับ
          ไม่งั้นเลขตู้ตกไปเป็นเลขแทรค แล้วจำเรื่องผิด */
    const t = turns[i].toUpperCase()
      .replace(/\b([A-Z])\s+([A-Z])\s+([A-Z])\b/g, "$1$2$3")
      .replace(/\b(GZE|GZS|YWS)\s+(\d)/g, "$1$2");
    if (!pr) {
      const m = t.match(PR_RE);
      if (m) pr = m[m.length - 1].toUpperCase();
    }
    if (!cnt) {
      const m = t.match(CNT_RE);
      if (m) cnt = m[m.length - 1].toUpperCase().replace(/\s+/g, "").replace(/^([A-Z]+)-/, "$1");
    }
    if (!track) {
      const m = t.match(TRACK_RE);
      if (m) {
        /* รหัสลูกค้าไม่ใช่เลขแทรค */
        const cand = m.filter((x) => !/^(PR|PW)/i.test(x) && !CNT_RE.test(x));
        CNT_RE.lastIndex = 0;   /* 🪤 regex มี /g ⇒ ต้องรีเซ็ต ไม่งั้นรอบหน้าเริ่มกลางสาย */
        if (cand.length) track = cand[cand.length - 1].toUpperCase();
      }
    }
    if (pr && track && cnt) break;
  }
  return { pr, track, cnt };
}

/**
 * ข้อความบอกสมองว่าคุยเรื่องอะไรอยู่ — ต่อท้ายคำสั่งสอน
 * คืน "" เมื่อไม่มีบริบท (จะได้ไม่เปลืองคำสั่งโดยเปล่าประโยชน์)
 */
function topicHint(topic, question) {
  const t = topic || {};
  if (!t.pr && !t.track && !t.cnt) return "";
  /* คำถามล่าสุดบอกรหัสมาเองแล้ว = ไม่ต้องย้ำ */
  const q = String(question || "").toUpperCase();
  const saidPr = t.pr && q.includes(t.pr);
  const saidTrack = t.track && q.includes(t.track);
  const saidCnt = t.cnt && q.includes(t.cnt);
  if (saidPr || saidTrack || saidCnt) return "";

  const bits = [];
  if (t.pr) bits.push("รหัสลูกค้า " + t.pr);
  if (t.track) bits.push("เลขแทรค " + t.track);
  if (t.cnt) bits.push("เลขตู้ " + t.cnt);
  return (
    "\n\n🧵 เรื่องที่คุยอยู่: " + bits.join(" · ") +
    "\nถ้าคำถามนี้ไม่ได้บอกรหัสใหม่ ให้ถือว่าถามถึงอันนี้ และกรอกลงเครื่องมือให้ด้วย " +
    "(ถ้าเขาบอกรหัสใหม่มา ใช้ของใหม่)"
  );
}

/** คำถามนี้ดูเหมือนถามต่อเรื่องเดิมไหม (ใช้ตัดสินตอนไม่มีรหัสในคำถาม) */
function looksFollowUp(question) {
  const q = String(question || "").trim();
  if (!q) return false;
  if (PR_RE.test(q) || /\d{6,}/.test(q)) return false;   /* บอกรหัสมาเอง = เรื่องใหม่ */
  return FOLLOW_UP.test(q) || q.length <= 20;             /* สั้นๆ มักถามต่อ */
}

module.exports = { topicOf, topicHint, looksFollowUp };
