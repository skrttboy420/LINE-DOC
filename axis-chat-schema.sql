-- ════════════════════════════════════════════════════════════════════
-- 💬 ประวัติแชทของ A.X.I.S. — ภูม 2026-12-21
--
-- ภูม: *"ถ้าทำประวัติแชทแบบนี้ไว้ได้หรือป่าว เหมือน claude อะที่เราคุยกัน"*
--      *"แสดงแค่เฉพาะภูมิคนเดียวอะ"*
--
-- วิธีใช้: เปิด Supabase **ของบอท** (blhdxmcmepmmdfmqqvdg)
--          → SQL Editor → วางทั้งไฟล์ → Run   (รันซ้ำได้ ไม่พัง)
--
-- 🔑 ทำไมเก็บข้อความเป็นก้อนเดียว (jsonb) ไม่แยกตาราง
--    ห้องหนึ่งมีไม่กี่สิบข้อความ ⇒ อ่านทีเดียวจบ ไม่ต้อง join · โค้ดสั้นกว่ามาก
--
-- ⚠️ ฐานนี้เป็นฐานของบอท **ไม่ใช่ฐานระบบ Pacred** — ไม่แตะข้อมูลงาน/เงินใดๆ
-- 🔒 แชทมีข้อมูลลูกค้า (ชื่อ · ที่อยู่ · ยอด) ⇒ แยกตามเจ้าของเด็ดขาด
-- ════════════════════════════════════════════════════════════════════

create table if not exists public.axis_chat (
  id        bigserial primary key,
  -- 🔒 เจ้าของห้อง (รหัสพนักงาน เช่น AD008 หรือ line_user_id) — ไม่มีของกลาง
  owner     text not null,
  title     text not null default 'แชทใหม่',
  -- บทสนทนา: [{ "role": "user"|"assistant", "content": "…" }]
  msgs      jsonb not null default '[]'::jsonb,
  made_at   timestamptz not null default now(),
  last_at   timestamptz not null default now()
);

-- เปิดแผงประวัติ = อ่านห้องของคนนี้เรียงจากล่าสุด ⇒ ดัชนีคู่นี้ตรงกับการใช้งานจริง
create index if not exists idx_axis_chat_owner on public.axis_chat (owner, last_at desc);

-- 🔒 ปิดทางเข้าตรงจากฝั่งเว็บ — ทุกอย่างผ่านเซิร์ฟเวอร์บอทที่เช็คเจ้าของแล้วเท่านั้น
alter table public.axis_chat enable row level security;
drop policy if exists axis_chat_anon on public.axis_chat;

-- เสร็จแล้วลองดู:  select id, owner, title, last_at from public.axis_chat order by last_at desc limit 10;
