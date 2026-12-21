-- ════════════════════════════════════════════════════════════════════
-- 📓 สมุดจดคำที่ A.X.I.S. ฟังไม่ออก — ภูม 2026-12-21
--
-- ภูม: *"เอาเลย ให้มันจดคำที่ฟังไม่ออกไว้ด้วย"*
--      (ต่อจาก *"แต่ละคนมันก็ใช้ศัพท์การพูดต่างกัน … ยิ่งคนไทยยิ่งคำศัพท์เยอะเลยอะ"*)
--
-- วิธีใช้: เปิด Supabase **ของบอท** (blhdxmcmepmmdfmqqvdg)
--          → SQL Editor → วางทั้งไฟล์ → Run   (รันซ้ำได้ ไม่พัง · ของเดิมไม่หาย)
--
-- ⚠️ ฐานนี้เป็นฐานของบอท **ไม่ใช่ฐานระบบ Pacred** — ไม่แตะข้อมูลงาน/เงินใดๆ
--
-- 🔑 เอาไปทำอะไร
--    เปิดดูว่าอาทิตย์นี้พนักงานพูดคำไหนที่ AXIS ไม่เข้าใจ → เติมเข้า axis-words.js
--    → รอบหน้ามันฟังออกเอง (แทนที่จะรอให้ใครเดาว่าคนจะพูดคำไหน)
-- ════════════════════════════════════════════════════════════════════

create table if not exists public.axis_unknown (
  id        bigserial primary key,
  -- ประโยคตัวอย่างที่คนถามจริง (กลบเบอร์โทรแล้ว)
  ask       text not null,
  -- 🔑 คีย์ยุบ "เรื่องเดียวกัน" ให้เป็นแถวเดียว — ถอดตัวเลขออกแล้ว
  --    "ตู้ 261214-1 มากี่คิว" กับ "ตู้ 261202-9 มากี่คิว" = คีย์เดียวกัน นับเป็น 2 ครั้ง
  ask_key   text not null unique,
  hits      integer not null default 1,              -- เจอมากี่ครั้ง
  last_at   timestamptz not null default now(),      -- เจอครั้งล่าสุดเมื่อไหร่
  last_by   text,                                    -- ใครถามล่าสุด
  made_at   timestamptz not null default now()       -- เจอครั้งแรกเมื่อไหร่
);

comment on table public.axis_unknown is
  'คำถามที่ A.X.I.S. ฟังไม่ออก (ไม่ติดคลังศัพท์ · ไม่มีเลขให้จับ · ไม่ได้หยิบข้อมูลงาน) — ไว้ดูว่าควรเติมศัพท์คำไหน';

-- เปิดดู "คำที่เจอบ่อยสุด" = ทางที่ใช้บ่อยที่สุด
create index if not exists idx_axis_unknown_hits on public.axis_unknown (hits desc);

-- 🔒 ปิดประตู: เปิด RLS ไม่ใส่ policy = แตะได้เฉพาะ service_role (เหมือน axis_memory)
alter table public.axis_unknown enable row level security;
drop policy if exists axis_unknown_anon on public.axis_unknown;

-- ════════════════════════════════════════════════════════════════════
-- 📖 คำศัพท์ที่ทีมสอน A.X.I.S. เอง — ภูม 2026-12-21
--    *"ตอบผิดแล้วสอนได้ทันที"*
--
-- 🔑 สอนแล้วมีผล**ทันที** ไม่ต้องรอ deploy (คลังใน git ต้องแก้โค้ด)
-- 🔒 เป็นของกลางทั้งทีมตั้งแต่แรก — ศัพท์โกดังคือภาษาที่ทุกคนใช้ร่วมกัน
-- ════════════════════════════════════════════════════════════════════

create table if not exists public.axis_word (
  id         bigserial primary key,
  word       text not null unique,                   -- คำที่คนใช้ เช่น "เฌอ"
  means      text not null,                          -- หมายถึงอะไร เช่น "ชั้นวางของในโกดัง"
  taught_by  text,                                   -- ใครสอน
  made_at    timestamptz not null default now()      -- สอน/แก้ล่าสุดเมื่อไหร่
);

comment on table public.axis_word is
  'ศัพท์ที่ทีมสอน A.X.I.S. ระหว่างใช้งาน — มีผลทันที ไม่ต้อง deploy · ของกลางทั้งทีม';

create index if not exists idx_axis_word_made on public.axis_word (made_at desc);

alter table public.axis_word enable row level security;
drop policy if exists axis_word_anon on public.axis_word;
