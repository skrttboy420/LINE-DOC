/**
 * 🏅 ภารกิจประจำสัปดาห์ (ภูม 2026-12-28)
 *
 * ภูม: *"อยากได้แบบรู้เลยว่าทำได้เท่าไหร่แล้ว แล้วต้องทำอีกเท่าไหร่ถึงจะกดรับรางวัลได้"*
 *   ⇒ ทุกภารกิจบอก 3 อย่างเสมอ — ทำได้เท่าไหร่ · เป้าเท่าไหร่ · เหลืออีกเท่าไหร่
 *
 * 🔑 นี่คือทางที่ "ของพิเศษ" ถูกแจกจริง — ซื้อด้วยเหรียญไม่ได้ ต้องทำงานให้ได้ตามเป้า
 *    (ของพิเศษไม่ติดเพดานแรงม้า ⇒ คนที่ทำงานเนี้ยบจึงแซงคนที่มีเหรียญเยอะได้เสมอ)
 *
 * ⛔ ภารกิจต้องนับจาก "งานจริงที่ทำไปแล้ว" เท่านั้น ไม่มีทางลัดด้วยเหรียญ
 */

"use strict";

/**
 * รายการภารกิจ
 *
 * kind  = ชนิดบรรทัดเหรียญที่นับ (ตรงกับ game-coins)
 * count = นับจำนวนครั้ง · sum = รวมยอดในช่อง detail
 * 🪤 เป้าตั้งจากงานจริง 8 วันที่วัดมา — ไม่ใช่เลขสวยๆ ที่ไม่มีใครทำได้
 */
const QUESTS = [
  {
    key: "boxes", name: "ยิงรับเข้าให้ได้ 300 กล่อง",
    how: "ยิงรับเข้าโกดังสะสมทั้งสัปดาห์", kind: "scan", mode: "count-amount",
    goal: 300, unit: "กล่อง", reward: "belt", rewardName: "สายพานลำเลียง",
  },
  {
    key: "photos", name: "แนบรูปครบ 5 รอบ",
    how: "ปิดจุดส่งแล้วแนบรูปครบทุกจุดในรอบนั้น", kind: "photo", mode: "count",
    goal: 5, unit: "รอบ", reward: "forklift", rewardName: "โฟล์คลิฟต์",
  },
  {
    key: "runs", name: "ปิดงานครบ 8 รอบ",
    how: "รอบส่งที่ปิดจุดครบทุกจุด", kind: "run_done", mode: "count",
    goal: 8, unit: "รอบ", reward: "wms", rewardName: "ระบบจัดเก็บอัตโนมัติ",
  },
  {
    key: "pit", name: "ช่วยจัดของขึ้นรถ 10 รอบ",
    how: "จัดของให้รอบส่งที่ปิดงานครบ", kind: "pit", mode: "count",
    goal: 10, unit: "รอบ", reward: "crew", rewardName: "ทีมช่วยจัดของ",
  },
];

const BY_KEY = new Map(QUESTS.map((q) => [q.key, q]));

/** วันไทยย้อนหลัง n วัน (รวมวันนี้) — ใช้เป็นช่วงของสัปดาห์ */
function weekDays(today, n) {
  const days = [];
  const base = new Date(String(today) + "T00:00:00Z");
  if (Number.isNaN(base.getTime())) return days;
  for (let i = (n || 7) - 1; i >= 0; i--) {
    const d = new Date(base.getTime() - i * 86400000);
    days.push(d.toISOString().slice(0, 10));
  }
  return days;
}

/**
 * ดึงจำนวนกล่องจากข้อความบรรทัด เช่น "ยิงรับเข้า 26 กล่อง"
 *
 * 🪤 ไม่ใช้ยอดเหรียญมาหารอัตรา เพราะวันไหนอัตราเปลี่ยน ตัวเลขจะเพี้ยนย้อนหลังทั้งหมด
 */
function amountIn(detail) {
  const m = String(detail || "").match(/(\d[\d,]*)/);
  return m ? Number(m[1].replace(/,/g, "")) : 0;
}

/**
 * คิดความคืบหน้าของทุกภารกิจ
 *
 * @param {object[]} earns แถว game_earn ในช่วงสัปดาห์ (login เดียว)
 * @param {string[]} claimed รหัสภารกิจที่รับรางวัลไปแล้ว
 * @param {string[]} items ของที่มีอยู่แล้ว
 */
function progressOf(earns, claimed, items) {
  const rows = Array.isArray(earns) ? earns : [];
  const got = new Set(Array.isArray(claimed) ? claimed : []);
  const own = new Set(Array.isArray(items) ? items : []);

  return QUESTS.map((q) => {
    let now = 0;
    for (const r of rows) {
      if (!r || r.kind !== q.kind) continue;
      /* 🪤 บรรทัดติดลบคือการซื้อของ ไม่ใช่ผลงาน — ห้ามนับ */
      if (Number(r.amount) < 0) continue;
      now += q.mode === "count-amount" ? amountIn(r.detail) : 1;
    }

    const done = now >= q.goal;
    const taken = got.has(q.key) || own.has(q.reward);
    return {
      key: q.key, name: q.name, how: q.how, unit: q.unit,
      reward: q.reward, rewardName: q.rewardName,
      now, goal: q.goal,
      left: Math.max(0, q.goal - now),
      percent: Math.min(100, Math.round((now / q.goal) * 100)),
      done, taken,
      canClaim: done && !taken,
    };
  });
}

/** ตรวจก่อนกดรับรางวัล */
function canClaim(key, list) {
  const q = (Array.isArray(list) ? list : []).find((x) => x.key === String(key || ""));
  if (!q) return { error: "ไม่มีภารกิจนี้" };
  if (q.taken) return { error: "รับรางวัลนี้ไปแล้ว" };
  if (!q.done) return { error: `ยังไม่ครบ ทำอีก ${q.left} ${q.unit}` };
  return { ok: true, quest: q };
}

module.exports = { QUESTS, BY_KEY, progressOf, canClaim, weekDays, amountIn };
