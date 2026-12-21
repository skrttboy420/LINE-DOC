-- ☑️ รายการเตรียมส่ง ติ๊กว่าหาของเจอแล้ว (ภูม 2026-12-21)
--    ภูม: "เวลาอยู่หน้างานหาของเตรียมของจะส่ง จะได้ติ๊กได้ว่าแทรคนี่หาไปแล้ว"
--
-- 🔑 เก็บในฐาน ไม่ใช่ในเครื่อง — หน้างานหลายคนช่วยกันหา ต้องเห็นตรงกัน
--    ไม่งั้นสองคนเดินไปหยิบใบเดียวกัน
--
-- 🔒 ไม่เขียนอะไรกลับระบบ Pacred — นี่เป็นแค่กระดาษโน้ตของทีมโกดัง
--
-- รันซ้ำได้ ไม่ลบข้อมูลเดิม
create table if not exists public.axis_pick (
  tracking   text primary key,              -- เลขแทรคที่ติ๊กแล้ว
  pr         text,                          -- รหัสลูกค้า (ไว้ล้างทีละราย)
  picked_by  text,                          -- ใครติ๊ก
  picked_at  timestamptz not null default now()
);

create index if not exists idx_axis_pick_pr on public.axis_pick (pr, picked_at desc);

-- 🔒 คีย์สาธารณะแตะไม่ได้
alter table public.axis_pick enable row level security;
drop policy if exists axis_pick_anon on public.axis_pick;
