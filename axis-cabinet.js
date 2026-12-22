/**
 * 📦 axis-cabinet.js — เช็คตู้: ตู้ไหนยังขาดของ · ในตู้นั้นแทรคไหนยังไม่ได้ยิง (ภูม 2026-12-22)
 *
 * ภูม: *"อยากเพิ่มเช็คตู้ เหมือนของหน้า /admin/warehouse/cabinet-check นี้ด้วยได้มั้ย
 *        แต่ทำให้สามารถถาม axis ได้อะ"*
 *
 * 🧱 **ไม่คิดเลขเอง** — ยอดขาด/ยิงแล้ว/ป้ายคำ มาจากท่อ `q=cabinet-check` ซึ่งเรียก
 *    ตัวตัดสินเดิมของหน้าเว็บ ⇒ AXIS กับหน้าเว็บพูดเลขตรงกันเสมอ
 *    ไฟล์นี้ทำแค่ 2 อย่าง: ผสม "ติ๊กว่าหาเจอแล้ว" เข้าไป + จัดกลุ่มตามชั้นให้อ่านง่าย
 *
 * 🔴 ติ๊กที่นี่ = **"หาเจอแล้ว" เท่านั้น ไม่ใช่การยิงรับเข้า** (ภูมเคาะเอง 12-22)
 *    ของต้องไปยิงที่หน้ายิงรับเข้าตามระบบ — เหมือนที่ภูมสั่งไว้ตอนทำหน้าเว็บ:
 *    *"ไม่ใช่ให้ยิงจากหน้านี้ได้เลยนะ มันต้องไปยิงรับเข้าหน้าที่มันควรยิงสิ"*
 *
 * 🪤 ทำไมไม่ใช้ตาราง `axis_pick` ร่วมกับเช็คลิสต์เตรียมส่ง
 *    คนละงานคนละเวลา — เตรียมส่ง = หาของเพื่อ**ส่งออกให้ลูกค้า** · เช็คตู้ = หาของเพื่อ
 *    **ยิงรับเข้า** ตอนตู้เพิ่งมาถึง ถ้าใช้ตารางเดียวกัน ติ๊กของงานหนึ่งจะไปโผล่อีกงาน
 *    (ยิงรับเข้าแล้ว → ขึ้นว่าเตรียมส่งแล้ว ทั้งที่ยังไม่ได้แตะ)
 *
 * 🔒 ไม่เขียนอะไรกลับระบบ Pacred — ติ๊กเก็บในฐานของบอทเท่านั้น
 */

const TABLE = "axis_cabcheck";
const MAX_ROWS = 300;

/** ชั้นแรกที่ใช้จัดกลุ่มได้ — ไม่มี = null (ท่อกรอง TEMP ออกให้แล้ว) */
function slotOf(item) {
  const list = (item && item.ชั้น) || [];
  const hit = list.map((x) => String(x || "").trim().toUpperCase()).filter(Boolean).sort();
  return hit[0] || null;
}

/**
 * ผสมผลจากท่อกับติ๊ก แล้วจัดให้พร้อมเดินหา
 *
 * @param {object} detail  ก้อน `cabinetCheck` จากท่อ (โหมดรายตู้)
 * @param {Set<string>} ticked เลขแทรคที่ติ๊กว่าหาเจอแล้ว
 */
function buildCabinetList(detail, ticked) {
  const d = (detail && detail.cabinetCheck) || detail || {};
  if (d.error) return { error: d.error };
  if (!d.ตู้) return { error: "ไม่รู้ว่าตู้ไหน" };

  const done = ticked instanceof Set ? ticked : new Set(ticked || []);
  const rows = Array.isArray(d.รายการ) ? d.รายการ : [];

  const items = rows.map((r) => ({
    tracking: String(r.แทรค || "").trim(),
    ท้าย6: r.ท้าย6 || "",
    ลูกค้า: r.ลูกค้า || null,
    สถานะ: r.สถานะ || "",
    ขาด: Number(r.ขาด) || 0,
    ยิงแล้ว: r.ยิงแล้ว || "",
    ชั้น: slotOf(r),
    หาเจอแล้ว: done.has(String(r.แทรค || "").trim()),
  })).filter((x) => x.tracking);

  const cut = items.slice(0, MAX_ROWS);
  const foundCount = cut.filter((x) => x.หาเจอแล้ว).length;

  return {
    /* 🏷 บอกการ์ดบนจอว่านี่คือเช็คตู้ ไม่ใช่เช็คลิสต์เตรียมส่ง (การ์ดเดียวใช้ 2 งาน) */
    โหมด: "ตู้",
    ตู้: d.ตู้,
    ทาง: d.ทาง || "",
    โกดังจีน: d.โกดังจีน || "",
    สถานะตู้: d.สถานะตู้ || "",
    ขาดกี่กล่อง: Number(d.ขาดกี่กล่อง) || 0,
    ยิงแล้ว: d.ยิงแล้ว || "",
    ทั้งหมด: items.length,
    หาเจอแล้ว: foundCount,
    เหลือ: cut.length - foundCount,
    อยู่บนชั้น: cut.filter((x) => x.ชั้น).length,
    ยังไม่มีชั้น: cut.filter((x) => !x.ชั้น).length,
    รายการ: cut,
    เกินที่แสดง: items.length > MAX_ROWS ? items.length - MAX_ROWS : 0,
    /* 🪤 ท่อตัดมาแล้วชั้นหนึ่ง — ต้องบอกต่อ ไม่งั้นคนนึกว่าตู้ขาดแค่นี้ */
    ท่อตัดไป: Number(d.เกินที่แสดง) || 0,
  };
}

/** ย่อรายการตู้ให้พูดสั้น — ภาพรวม "ตู้ไหนยังขาดบ้าง" */
function briefCabinets(out) {
  const d = (out && out.cabinetCheck) || out || {};
  if (d.error) return { error: d.error };
  const rows = Array.isArray(d.รายการ) ? d.รายการ : [];
  if (!rows.length) {
    return {
      สรุป: "ไม่มีตู้ที่ยังขาดของเลยครับ",
      ตู้ที่ส่งครบแล้ว: d.ตู้ที่ส่งครบแล้ว ?? 0,
      ตู้ที่ยังไม่เข้าโกดังไทย: d.ตู้ที่ยังไม่เข้าโกดังไทย ?? 0,
    };
  }
  return {
    ตู้ที่ยังขาด: d.ตู้ที่ยังขาด ?? rows.length,
    รายการ: rows,
    เกินที่แสดง: d.เกินที่แสดง ?? 0,
    ตู้ที่ส่งครบแล้ว: d.ตู้ที่ส่งครบแล้ว ?? 0,
    ตู้ที่ยังไม่เข้าโกดังไทย: d.ตู้ที่ยังไม่เข้าโกดังไทย ?? 0,
    วิธีตอบ:
      "พูด: บอกจำนวนตู้ที่ขาด แล้วไล่ 3 ตู้แรกว่าขาดกี่กล่อง · " +
      "เขียนในแชท: แจงครบทุกตู้ · บอกด้วยว่าถามรายตู้ต่อได้",
  };
}

function createCabChecks(supabase) {
  /** เลขแทรคที่ติ๊กว่าหาเจอแล้วของตู้นี้ */
  async function tickedOf(cabinet) {
    const cab = String(cabinet || "").trim().toUpperCase();
    if (!cab) return new Set();
    const { data, error } = await supabase.from(TABLE)
      .select("tracking").eq("cabinet", cab).limit(MAX_ROWS + 50);
    if (error) return new Set();
    return new Set((data || []).map((r) => r.tracking));
  }

  /** ติ๊ก / ถอนติ๊ก ว่าหาเจอแล้ว */
  async function toggle(tracking, cabinet, by, on) {
    const t = String(tracking || "").trim();
    if (!t) return { error: "ไม่รู้ว่าแทรคไหน" };
    if (on === false) {
      const { error } = await supabase.from(TABLE).delete().eq("tracking", t);
      return error ? { error: "ถอนติ๊กไม่สำเร็จ" } : { ok: true, หาเจอแล้ว: false };
    }
    /* 🪤 สองคนช่วยกันหาแล้วกดพร้อมกัน = แถวซ้ำ ⇒ upsert ไม่ใช่ insert */
    const { error } = await supabase.from(TABLE).upsert({
      tracking: t,
      cabinet: String(cabinet || "").trim().toUpperCase() || null,
      found_by: String(by || "").slice(0, 60) || null,
      found_at: new Date().toISOString(),
    }, { onConflict: "tracking" });
    return error ? { error: "ติ๊กไม่สำเร็จ" } : { ok: true, หาเจอแล้ว: true };
  }

  /** ล้างติ๊กทั้งตู้ — เริ่มรอบใหม่ */
  async function clear(cabinet) {
    const cab = String(cabinet || "").trim().toUpperCase();
    /* 🔒 ไม่บอกตู้ = ไม่ล้าง (กันเผลอล้างทั้งตาราง) */
    if (!cab) return { error: "ไม่รู้ว่าจะล้างของตู้ไหน" };
    const { error } = await supabase.from(TABLE).delete().eq("cabinet", cab);
    return error ? { error: "ล้างไม่สำเร็จ" } : { ok: true };
  }

  return { tickedOf, toggle, clear, TABLE };
}

module.exports = { createCabChecks, buildCabinetList, briefCabinets, slotOf, MAX_ROWS };
