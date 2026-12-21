-- 🔔 ตารางเตือนตัวเอง ของ A.X.I.S. (ภูม 2026-12-21)
--    ภูม: "เตือนฉันพรุ่งนี้บ่าย 2 ว่าต้องโทรเช็ค PR847"
--
-- 🔑 ต่างจากตัวเฝ้าเดิม: ตัวเฝ้าเตือนเรื่องที่ "ระบบคิดเอง" (ของค้าง · นัดพรุ่งนี้)
--    ตารางนี้คือเรื่องที่ "คนสั่งเอง" — ใครสั่งคนนั้นได้รับ ไม่ไปกวนคนอื่น
--
-- รันซ้ำได้ ไม่ลบข้อมูลเดิม
create table if not exists public.axis_remind (
  id            bigserial primary key,
  owner         text not null,                    -- รหัสพนักงาน/ชื่อผู้ใช้ของคนสั่ง
  line_user_id  text,                             -- ถ้ามี = ส่งเข้าไลน์ส่วนตัวด้วย
  at            timestamptz not null,             -- เตือนตอนไหน (UTC)
  body          text not null,                    -- เตือนว่าอะไร
  sent_at       timestamptz,                      -- ส่งไปแล้วเมื่อไหร่ (ว่าง = ยังไม่ส่ง)
  made_at       timestamptz not null default now()
);

-- ตัวเฝ้าถามทุก 5 นาทีว่า "มีอันไหนถึงเวลาแล้วยังไม่ส่ง"
create index if not exists idx_axis_remind_due on public.axis_remind (at) where sent_at is null;
-- ดูรายการของตัวเอง
create index if not exists idx_axis_remind_owner on public.axis_remind (owner, at desc);

-- 🔒 คีย์สาธารณะแตะไม่ได้ — บอทต่อด้วยคีย์ฝั่งเซิร์ฟเวอร์เท่านั้น
alter table public.axis_remind enable row level security;
drop policy if exists axis_remind_anon on public.axis_remind;
