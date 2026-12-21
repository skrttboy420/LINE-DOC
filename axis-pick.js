/**
 * ☑️ axis-pick.js — รายการเตรียมส่ง ติ๊กว่าหาเจอแล้ว (ภูม 2026-12-21)
 *
 * ภูม: *"ช่วยแสดงรายการเตรียมส่งของ PR622 ให้หน่อย ... ติ๊กเพื่อเวลาอยู่หน้างาน
 *        หาของเตรียมของจะส่ง จะได้ติ๊กได้ว่าแทรคนี่หาไปแล้ว"*
 *
 * 🔑 เรียงตาม **ช่องวาง** ไม่ใช่ตามเลขแทรค
 *    คนหน้างานเดินไล่ชั้น A01 → A02 → … ทีเดียวจบ ไม่ต้องวิ่งไปมา
 *    ของที่ยังไม่เข้าชั้น (TEMP) ไปอยู่ท้ายสุด เพราะต้องรื้อหาในกองพัก
 *
 * 🔑 ติ๊กเก็บในฐาน ไม่ใช่ในเครื่อง — หลายคนช่วยกันหาต้องเห็นตรงกัน
 *    ไม่งั้นสองคนเดินไปหยิบใบเดียวกัน
 *
 * 🔒 ไม่เขียนอะไรกลับระบบ Pacred — เป็นแค่กระดาษโน้ตของทีมโกดัง
 */

const TABLE = "axis_pick";
const MAX_ROWS = 300;

/** TEMP = กองพัก ยังไม่เข้าชั้น — นับเป็น "ยังไม่มีชั้น" */
function slotOf(r) {
  const v = String((r && (r.location || r.shelf || r.slot)) || "").trim().toUpperCase();
  return v && v !== "TEMP" ? v : null;
}

/** 6 ตัวท้าย — หน้างานอ่านแค่นี้ก็จับคู่ได้ */
function tail6(t) {
  const s = String(t || "").replace(/[^0-9A-Za-z]/g, "");
  return s.length > 6 ? s.slice(-6) : s;
}

/** "1797065380-9/9" → "9/9" (ใบที่เท่าไหร่ของชุด) */
function pieceOf(t) {
  const m = String(t || "").match(/-(\d{1,3})\/(\d{1,3})\s*$/);
  return m ? m[1] + "/" + m[2] : null;
}

/**
 * จัดรายการให้พร้อมเดินเก็บ
 * @param {Array} rows แถวจากท่อ q=warehouse
 * @param {string} pr รหัสลูกค้าที่ถาม
 * @param {Set<string>} picked เลขแทรคที่ติ๊กไปแล้ว
 */
function buildList(rows, pr, picked) {
  const want = String(pr || "").trim().toUpperCase();
  const done = picked instanceof Set ? picked : new Set(picked || []);

  const mine = (rows || []).filter((r) =>
    String(r.memberCode || r.pr || r.userid || "").toUpperCase() === want);

  const items = mine.map((r) => {
    const t = String(r.tracking || "").trim();
    return {
      tracking: t,
      ท้าย6: tail6(t),
      ใบที่: pieceOf(t),
      ชั้น: slotOf(r),
      กล่อง: r.boxes ?? null,
      น้ำหนัก: r.weightKg ?? r.weight ?? null,
      ตู้: String(r.container || "").trim() || null,
      ติ๊กแล้ว: done.has(t),
    };
  }).filter((x) => x.tracking);

  /* 🔑 เรียงตามช่องวาง — เดินไล่ชั้นทีเดียวจบ · ไม่มีชั้นไปท้ายสุด */
  items.sort((a, b) => {
    if (!a.ชั้น && b.ชั้น) return 1;
    if (a.ชั้น && !b.ชั้น) return -1;
    if (a.ชั้น && b.ชั้น && a.ชั้น !== b.ชั้น) return a.ชั้น < b.ชั้น ? -1 : 1;
    return a.tracking < b.tracking ? -1 : 1;
  });

  const cut = items.slice(0, MAX_ROWS);
  const doneCount = cut.filter((x) => x.ติ๊กแล้ว).length;
  return {
    pr: want,
    ทั้งหมด: items.length,
    ติ๊กแล้ว: doneCount,
    เหลือ: cut.length - doneCount,
    อยู่บนชั้น: cut.filter((x) => x.ชั้น).length,
    ยังไม่เข้าชั้น: cut.filter((x) => !x.ชั้น).length,
    รายการ: cut,
    เกินที่แสดง: items.length > MAX_ROWS ? items.length - MAX_ROWS : 0,
  };
}

function createPicks(supabase) {
  /** เลขแทรคที่ติ๊กไว้แล้วของรายนี้ */
  async function pickedOf(pr) {
    const { data, error } = await supabase.from(TABLE)
      .select("tracking").eq("pr", String(pr || "").toUpperCase()).limit(MAX_ROWS + 50);
    if (error) return new Set();
    return new Set((data || []).map((r) => r.tracking));
  }

  /** ติ๊ก / ถอนติ๊ก — คืนสถานะใหม่ */
  async function toggle(tracking, pr, by, on) {
    const t = String(tracking || "").trim();
    if (!t) return { error: "ไม่รู้ว่าแทรคไหน" };
    if (on === false) {
      const { error } = await supabase.from(TABLE).delete().eq("tracking", t);
      return error ? { error: "ถอนติ๊กไม่สำเร็จ" } : { ok: true, ติ๊กแล้ว: false };
    }
    /* 🪤 สองคนกดพร้อมกัน = แถวซ้ำ ⇒ upsert ไม่ใช่ insert */
    const { error } = await supabase.from(TABLE).upsert({
      tracking: t,
      pr: String(pr || "").toUpperCase() || null,
      picked_by: String(by || "").slice(0, 60) || null,
      picked_at: new Date().toISOString(),
    }, { onConflict: "tracking" });
    return error ? { error: "ติ๊กไม่สำเร็จ" } : { ok: true, ติ๊กแล้ว: true };
  }

  /** ล้างติ๊กทั้งรายการของ PR นี้ — เริ่มรอบใหม่ */
  async function clear(pr) {
    const code = String(pr || "").toUpperCase();
    if (!code) return { error: "ไม่รู้ว่าจะล้างของรายไหน" };
    const { error } = await supabase.from(TABLE).delete().eq("pr", code);
    return error ? { error: "ล้างไม่สำเร็จ" } : { ok: true };
  }

  return { pickedOf, toggle, clear, TABLE };
}

module.exports = { createPicks, buildList, slotOf, tail6, pieceOf, MAX_ROWS };
