-- ════════════════════════════════════════════════════════════════════
-- 🧠 ความจำของ A.X.I.S. — ภูม 2026-12-18
--
-- ภูม 2026-12-17: *"ถ้าผู้ใช้งานพิมพ์หรือสั่งให้จดจำ ก็ให้ javis จำในสิ่งที่เราให้จำ
--                   แล้วเอาข้อมูลมาเก็บไว้งี้ได้มั้ย javis จะได้ฉลาดขึ้นด้วย"*
--
-- วิธีใช้: เปิด Supabase **ของบอท** (blhdxmcmepmmdfmqqvdg)
--          → SQL Editor → วางทั้งไฟล์ → Run   (รันซ้ำได้ ไม่พัง)
--
-- 🔑 ทำไมเก็บในฐาน ไม่ใช่ไฟล์
--    Render ลบไฟล์ที่เขียนใหม่ทุกครั้งที่ deploy ⇒ จำแล้วลืมทุกรอบที่อัปเดตโค้ด
--
-- ⚠️ ฐานนี้เป็นฐานของบอท **ไม่ใช่ฐานระบบ Pacred** — ไม่แตะข้อมูลงาน/เงินใดๆ
-- ════════════════════════════════════════════════════════════════════

create table if not exists public.axis_memory (
  id          bigserial primary key,
  -- 🔒 ของใคร · null = ของกลาง (ทุกคนในทีมเห็น — ต้องสั่ง "จำไว้ให้ทุกคน" ถึงจะเป็นแบบนี้)
  owner       text,
  topic       text not null,                       -- หัวข้อสั้นๆ ไว้ค้น
  body        text not null,                       -- เนื้อที่ให้จำ
  created_at  timestamptz not null default now(),
  created_by  text                                 -- ใครสั่งให้จำ (ไว้ดูย้อนหลัง)
);

comment on table public.axis_memory is
  'สิ่งที่คนสั่งให้ A.X.I.S. จำระหว่างคุย · owner null = ของกลางทั้งทีม';

-- ค้นของตัวเอง + ของกลาง เรียงใหม่สุดก่อน (เส้นทางที่ใช้บ่อยสุด)
create index if not exists idx_axis_memory_owner on public.axis_memory (owner, created_at desc);

-- 🔒 ปิดประตู: เปิด RLS ไม่ใส่ policy = แตะได้เฉพาะ service_role (เหมือน bot_staff)
alter table public.axis_memory enable row level security;
drop policy if exists axis_memory_anon on public.axis_memory;
