/**
 * 📊 "วันนี้ส่งของไปกี่เจ้า กี่คิว กี่กล่อง" — ตัวย่อผลให้ AXIS พูดสั้น (ภูม 2026-12-23)
 *
 * ภูม: *"ตอนนี้สามารถถาม axis ได้มั้ยว่า วันนี้ส่งของไปทั้งหมดกี่เจ้า กี่คิว กี่กล่องอะ"*
 *
 * 🔴 ภูมเคยบ่นเรื่องเดิม (12-18): *"สรุปออกมาไม่ใช่มันพูดยาวตามข้อมูลเลย อันนี้ไม่เอานะ"*
 *    ⇒ ไฟล์นี้บีบผลท่อ `driver-runs` (ซึ่งมีรอบ · แทรค · หมุด ฯลฯ ยาวมาก)
 *       ให้เหลือเฉพาะตัวเลขที่ถาม — AI จะได้ไม่ไล่อ่านทั้งก้อนแล้วพูดยาว
 *
 * 🔑 "กี่เจ้า" กำกวมในภาษาโกดัง ⇒ ส่งทั้ง **ลูกค้ากี่ราย** และ **จุดส่งกี่จุด**
 *    (สาขาขนส่งเอกชน 1 สาขา = 1 จุด แม้มีของ 46 ชิ้น — กติกาเดียวกับแผนที่คนขับ)
 *
 * 🔒 อ่านอย่างเดียว · ไม่มีรหัสลูกค้า/ที่อยู่/เบอร์โทรออกไป มีแต่ตัวเลขรวม
 */

/** ส่วนหนึ่งของยอด → ภาษาคน */
function partOf(p) {
  const x = p || {};
  return {
    ลูกค้า: Number(x.customers) || 0,
    จุดส่ง: Number(x.stops) || 0,
    แทรค: Number(x.trackings) || 0,
    กล่อง: Number(x.boxes) || 0,
    คิว: Number(x.cbm) || 0,
    กิโล: Number(x.weight) || 0,
  };
}

/** ยอดเป็น 0 ทุกช่องไหม (ไม่มีงานเลย) */
function isEmpty(p) {
  const x = partOf(p);
  return !x.ลูกค้า && !x.จุดส่ง && !x.แทรค && !x.กล่อง;
}

/**
 * บีบผล `driver-runs` ให้เหลือยอดส่งของวัน
 * @param d ผลดิบจากท่อ (มี shipToday · runs · day)
 * @param whenWord คำที่คนพูด เช่น "วันนี้" · "เมื่อวาน" (ไว้ให้ AI พูดตาม)
 */
function buildShipToday(d, whenWord) {
  const data = d && typeof d === "object" ? d : {};
  if (data.error) return { error: String(data.error) };

  const s = data.shipToday;
  if (!s || typeof s !== "object") {
    /* เว็บยังไม่ได้ deploy ตัวใหม่ — บอกตรงๆ ดีกว่าเดาเลขจากของเก่า */
    return { error: "เว็บยังไม่มีตัวสรุปยอดส่ง (ต้อง deploy ตัวใหม่ก่อน)" };
  }

  const all = partOf(s.all);
  const done = partOf(s.done);
  const when = String(whenWord || "").trim() || "วันนี้";
  const day = String(data.day || "").trim();

  if (isEmpty(s.all)) {
    return {
      ช่วง: when,
      วันที่: day || null,
      ยังไม่มีงานส่ง: true,
      note: when + "ยังไม่มีรอบมอบงานคนขับเลยครับ",
    };
  }

  const left = {
    ลูกค้า: Math.max(0, all.ลูกค้า - done.ลูกค้า),
    จุดส่ง: Math.max(0, all.จุดส่ง - done.จุดส่ง),
    กล่อง: Math.max(0, all.กล่อง - done.กล่อง),
    คิว: Math.round((all.คิว - done.คิว) * 1000) / 1000,
  };
  const ครบ = all.จุดส่ง > 0 && done.จุดส่ง >= all.จุดส่ง;

  return {
    ช่วง: when,
    วันที่: day || null,
    จัดไปทั้งหมด: all,
    ส่งถึงแล้ว: done,
    ยังไม่ถึง: ครบ ? null : left,
    ส่งครบแล้ว: ครบ,
    รอบมอบงาน: Number(s.runs) || 0,
    คนขับ: Number(s.drivers) || 0,
    /* 🗣 ให้ AI พูดตามนี้ ไม่ต้องคิดสำนวนเอง (กันพูดยาว/พูดเลขมั่ว) */
    พูดว่า:
      ครบ
        ? `${when}ส่งครบแล้วครับ — ${all.ลูกค้า} เจ้า ${all.จุดส่ง} จุด ${all.กล่อง} กล่อง ${all.คิว} คิว`
        : `${when}จัดไป ${all.ลูกค้า} เจ้า ${all.จุดส่ง} จุด ${all.กล่อง} กล่อง ${all.คิว} คิว · ` +
          `ส่งถึงแล้ว ${done.จุดส่ง} จุด ${done.กล่อง} กล่อง · เหลืออีก ${left.จุดส่ง} จุด ${left.กล่อง} กล่อง`,
  };
}

module.exports = { buildShipToday, partOf, isEmpty };
