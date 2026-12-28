/**
 * 🤝 แข่งเป็นทีม — โกดัง vs คนขับ (ภูม 2026-12-28)
 *
 * ทำไมต้องมี: กระดานอันดับเดี่ยวได้ผลกับคนเก่งไม่กี่คน
 *   คนที่รู้ว่าตัวเองไม่มีทางที่หนึ่ง จะเลิกสนใจตั้งแต่ต้นสัปดาห์
 *   แข่งเป็นทีมทำให้ "คนอันดับ 12" ยังมีผลต่อผลแพ้ชนะ
 *
 * 🪤 ความยากคือ "ความยุติธรรม" — สองทีมคนไม่เท่ากัน
 *    วัดด้วยยอดรวมทีม = ทีมคนเยอะชนะตลอด แล้วไม่มีใครอยากอยู่ทีมเล็ก
 *    ⇒ วัดด้วย "เฉลี่ยต่อคนที่ทำงานจริง" แทน
 */

"use strict";

const TEAMS = [
  { key: "warehouse", name: "ทีมโกดัง", icon: "🏭", kinds: ["scan", "shelf", "pit"] },
  { key: "driver",    name: "ทีมขนส่ง", icon: "🚚", kinds: ["run_done", "stop", "photo", "no_return"] },
];

/** งานชนิดนี้เป็นของทีมไหน */
function teamOfKind(kind) {
  const k = String(kind || "");
  for (const t of TEAMS) if (t.kinds.includes(k)) return t.key;
  return null;
}

/**
 * คนนี้อยู่ทีมไหน — ดูจากงานที่ทำจริง ไม่ใช่ตำแหน่งที่ตั้งไว้
 *
 * 🪤 คนขับที่มาช่วยยิงของตอนเช้าก็มี ⇒ ตัดสินจาก "ทำงานฝั่งไหนมากกว่า"
 *    เสมอกัน = โกดัง (คนส่วนใหญ่อยู่ฝั่งนี้)
 */
function teamOfPerson(earns) {
  const score = { warehouse: 0, driver: 0 };
  for (const e of earns || []) {
    if ((Number(e && e.amount) || 0) <= 0) continue;
    const t = teamOfKind(e && e.kind);
    if (t) score[t] += Number(e.amount) || 0;
  }
  if (!score.warehouse && !score.driver) return null;
  return score.driver > score.warehouse ? "driver" : "warehouse";
}

/**
 * ผลแข่งของสัปดาห์
 *
 * @param {Array} earns  บรรทัดเหรียญของทุกคนในช่วงที่แข่ง
 * @returns {{teams:Array, winner:string|null, tie:boolean}}
 *          teams เรียงจากเฉลี่ยมากไปน้อย
 */
function matchOf(earns) {
  /* รวมเหรียญรายคนก่อน แล้วค่อยจัดคนเข้าทีม */
  const byPerson = new Map();
  for (const e of earns || []) {
    const login = String((e && e.login) || "");
    if (!login) continue;
    if (!byPerson.has(login)) byPerson.set(login, []);
    byPerson.get(login).push(e);
  }

  /* 🪤 เหรียญเข้าทีมตาม "ชนิดงาน" ไม่ใช่ตามตัวคน
     คนขับที่มาช่วยยิงของตอนเช้า เหรียญก้อนนั้นเป็นของทีมโกดัง
     ไม่งั้นทีมหนึ่งจะได้คะแนนจากงานที่อีกทีมทำ */
  const bucket = { warehouse: [], driver: [] };
  for (const [login, rows] of byPerson) {
    for (const e of rows) {
      const v = Number(e && e.amount) || 0;
      if (v <= 0) continue;
      const t = teamOfKind(e && e.kind);
      if (t) bucket[t].push({ login, amount: v });
    }
  }

  const teams = TEAMS.map((t) => {
    const rows = bucket[t.key];
    const per = new Map();
    for (const r of rows) per.set(r.login, round2((per.get(r.login) || 0) + r.amount));
    const people = [...per.entries()].map(([login, coins]) => ({ login, coins }))
      .sort((a, b) => b.coins - a.coins);
    const total = round2(people.reduce((s, p) => s + p.coins, 0));
    return {
      key: t.key, name: t.name, icon: t.icon,
      total, people: people.length,
      avg: people.length ? round2(total / people.length) : 0,
      top: people.slice(0, 3),
    };
  }).sort((a, b) => b.avg - a.avg);

  const [a, b] = teams;
  /* ต่างกันไม่ถึง 1 เหรียญ = เสมอ (ไม่ให้ชนะกันด้วยเศษสตางค์) */
  const tie = !a || !b || Math.abs(a.avg - b.avg) < 1 || (!a.people && !b.people);
  return { teams, winner: tie ? null : a.key, tie };
}

/** ข้อความสรุปผล — สั้น อ่านบนการ์ดได้ */
function matchText(m) {
  const t = (m && m.teams) || [];
  if (!t.length || t.every((x) => !x.people)) return "สัปดาห์นี้ยังไม่มีใครลงงาน";
  if (m.tie) return "สูสีมาก ยังไม่รู้ผล";
  const w = t.find((x) => x.key === m.winner);
  const l = t.find((x) => x.key !== m.winner);
  const gap = round2(w.avg - (l ? l.avg : 0));
  return w.icon + " " + w.name + " นำอยู่ " + gap + " เหรียญต่อคน";
}

function round2(n) { return Math.round((Number(n) || 0) * 100) / 100; }

module.exports = { TEAMS, teamOfKind, teamOfPerson, matchOf, matchText };
