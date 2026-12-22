-- 📦 เช็คตู้ — ติ๊กว่า "หาของเจอแล้ว" ตอนไล่เช็คของในตู้ที่เพิ่งเข้าโกดัง (ภูม 2026-12-22)
--    ภูม: "อยากเพิ่มเช็คตู้ เหมือนของหน้า /admin/warehouse/cabinet-check แต่ถาม axis ได้"
--
-- 🔴 ติ๊กที่นี่ = "หาเจอแล้ว" เท่านั้น **ไม่ใช่การยิงรับเข้า**
--    ของต้องไปยิงที่หน้ายิงรับเข้าตามระบบเหมือนเดิม (ภูมสั่งไว้เองตอนทำหน้าเว็บ)
--
-- 🪤 ทำไมไม่ใช้ตาราง axis_pick ร่วมกัน
--    คนละงาน — axis_pick = หาของเพื่อส่งออกให้ลูกค้า · ตารางนี้ = หาของเพื่อยิงรับเข้า
--    ใช้ร่วมกันแล้วติ๊กจะปนกันข้ามงาน
--
-- 🔑 เก็บในฐาน ไม่ใช่ในเครื่อง — หลายคนช่วยกันไล่เช็คต้องเห็นตรงกัน
--
-- รันซ้ำได้ ไม่ลบข้อมูลเดิม
create table if not exists public.axis_cabcheck (
  tracking  text primary key,               -- เลขแทรคที่ติ๊กว่าหาเจอแล้ว
  cabinet   text,                           -- เลขตู้ (ไว้ล้างทีละตู้)
  found_by  text,                           -- ใครติ๊ก
  found_at  timestamptz not null default now()
);

create index if not exists idx_axis_cabcheck_cab on public.axis_cabcheck (cabinet, found_at desc);

-- 🔒 คีย์สาธารณะแตะไม่ได้
alter table public.axis_cabcheck enable row level security;
drop policy if exists axis_cabcheck_anon on public.axis_cabcheck;
