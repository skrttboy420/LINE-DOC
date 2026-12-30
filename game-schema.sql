-- 🏁 เกมอู่รถของทีมโกดัง (ภูม 2026-12-28)
--    ภูม: "ในโกดังมันมีแต่ผู้ชาย ก็อยากทำอะไรไว้ดึงดูดให้ทุกคนตั้งใจทำงานกัน
--          โฟกัสงานกันมากขึ้น" → "แบบแต่งรถ แข่งความเร็ว เก็บสถิติว่าใครแต่งรถได้แรงกว่ากัน
--          แล้วเงินในเกมก็มาจากการทำงานจริง"
--
-- ⛔ กฎเหล็กที่ภูมสั่ง — "อย่าเอาไปปนกับระบบ pacred นะ"
--    ① ทุกตารางในไฟล์นี้อยู่ฐานของแอปนี้ ไม่ใช่ฐานระบบงาน (คนละลูกกันอยู่แล้ว)
--    ② เกมอ่านงานจริงผ่านท่อ /api/bot?q=game-day ซึ่งอ่านอย่างเดียว
--    ③ ระบบงานล่ม = เกมหยุดนับเฉยๆ ห้ามมีผลย้อนกลับไปกระทบงานจริงเด็ดขาด
--
-- 🔑 หัวใจของเกม
--    ทำงานเยอะ = มีเหรียญซื้อของสวย
--    ทำงานเนี้ยบ = ปลดล็อกของที่ทำให้รถแรง (ซื้อด้วยเหรียญไม่ได้)
--    ⇒ คนที่อยากได้รถแรง ต้องทำงานให้ครบถ้วน ไม่ใช่แค่ทำเยอะ
--
-- รันซ้ำได้ ไม่ลบข้อมูลเดิม

-- ────────────────────────────────────────────────────────────────
-- ① ผู้เล่น — 1 คน 1 แถว
-- ────────────────────────────────────────────────────────────────
create table if not exists public.game_player (
  login        text primary key,            -- รหัสล็อกอิน เช่น admin_poom (ตรงกับ adminid ในระบบงาน)
  nickname     text,                        -- ชื่อที่อยากให้ขึ้นในเกม (ตั้งเองได้)
  coins        integer not null default 0,  -- เหรียญคงเหลือ
  truck_tier   smallint not null default 1, -- รถที่ใช้อยู่ (1-4)
  paint        text,                        -- สีรถที่เลือก
  condition    smallint not null default 100, -- สภาพรถ 0-100 (วิ่งเทสแล้วลด ซ่อมแล้วเพิ่ม)
  accuracy     smallint not null default 100, -- ความเนี้ยบล่าสุด (%) — ตัวปลดล็อกของแรง
  best_time_ms integer,                      -- เวลาที่ดีที่สุดที่เคยทำได้ (มิลลิวินาที)
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);

-- ────────────────────────────────────────────────────────────────
-- ② ของที่มี — อะไหล่ สี ล้อ ที่ซื้อหรือปลดล็อกแล้ว
-- ────────────────────────────────────────────────────────────────
create table if not exists public.game_item (
  id         bigserial primary key,
  login      text not null,
  item_key   text not null,                 -- รหัสของ เช่น wheel_gold · turbo_t2
  equipped   boolean not null default false, -- ใส่อยู่ไหม
  got_at     timestamptz not null default now(),
  -- 🪤 ของชิ้นเดิมซื้อซ้ำไม่ได้ (กันกดรัวแล้วได้หลายชิ้น เหรียญหักครั้งเดียว)
  unique (login, item_key)
);

create index if not exists idx_game_item_login on public.game_item (login, equipped);

-- ────────────────────────────────────────────────────────────────
-- ③ เหรียญที่ได้ — ลงทุกบรรทัด เพื่อให้ตอบได้ว่าทำไมได้เท่านี้
--
-- 🪤 ข้อนี้สำคัญกว่าที่คิด — วันที่สองจะมีคนถามว่า "ทำไมกูได้แค่นี้"
--    ถ้าตอบไม่ได้ เกมจะถูกมองว่าเลขมั่ว แล้วไม่มีใครเล่นตั้งแต่สัปดาห์แรก
-- ────────────────────────────────────────────────────────────────
create table if not exists public.game_earn (
  id        bigserial primary key,
  login     text not null,
  day       date not null,                  -- วันไทยที่งานนั้นเกิด
  kind      text not null,                  -- scan · shelf · stop · photo · run_done · pit · repair · buy
  amount    numeric(10,2) not null,         -- เหรียญ (+ ได้ / − เสีย)
  detail    text,                           -- "ยิงรับเข้า 48 กล่อง" · "รอบ #7089 ปิดครบ"
  ref       text,                           -- รอบงาน/ใบงานที่อ้างถึง (ไว้ไล่ย้อน)
  at        timestamptz not null default now(),
  -- 🪤 กันลงซ้ำตอนซิงก์รอบเดิมอีกครั้ง — คีย์เดิม = แถวเดิม
  unique (login, day, kind, ref)
);

create index if not exists idx_game_earn_login on public.game_earn (login, day desc);

-- ────────────────────────────────────────────────────────────────
-- ④ รอบวิ่งจับเวลา
-- ────────────────────────────────────────────────────────────────
create table if not exists public.game_run (
  id       bigserial primary key,
  login    text not null,
  day      date not null,
  time_ms  integer not null,                -- เวลาที่วิ่งได้
  power    smallint,                        -- แรงม้ารวมตอนวิ่ง (ไว้ดูย้อน)
  at       timestamptz not null default now()
);

create index if not exists idx_game_run_day on public.game_run (day, time_ms);
create index if not exists idx_game_run_login on public.game_run (login, at desc);

-- ────────────────────────────────────────────────────────────────
-- ⑤ รอยซิงก์ — วันไหนดึงงานจริงมาแล้วบ้าง
--
-- 🪤 ถ้าไม่มีตารางนี้ ซิงก์ซ้ำวันเดิมจะแจกเหรียญซ้ำ
--    (ตัว unique ของ game_earn กันไว้ชั้นหนึ่งแล้ว นี่เป็นชั้นที่สอง + ไว้ดูว่าค้างวันไหน)
-- ────────────────────────────────────────────────────────────────
create table if not exists public.game_sync (
  day        date primary key,
  synced_at  timestamptz not null default now(),
  note       text                            -- ผลรอบนั้น เช่น "4 คน · 9 รอบ" หรือเหตุที่ล้ม
);

-- 🔒 คีย์สาธารณะแตะไม่ได้ — เกมนี้เล่นหลังบ้าน ไม่เปิดให้ใครยิงตรง
alter table public.game_player enable row level security;
alter table public.game_item   enable row level security;
alter table public.game_earn   enable row level security;
alter table public.game_run    enable row level security;
alter table public.game_sync   enable row level security;

drop policy if exists game_player_anon on public.game_player;
drop policy if exists game_item_anon   on public.game_item;
drop policy if exists game_earn_anon   on public.game_earn;
drop policy if exists game_run_anon    on public.game_run;
drop policy if exists game_sync_anon   on public.game_sync;

-- ────────────────────────────────────────────────────────────────
-- ⑥ จับคู่คนขับกับรถในลาน (ภูม 2026-12-30)
--
-- ภูม: *"ให้แบบสามารถกดลากที่ตัวละครไปวางที่รถขนนั้นๆ"*
-- 🔒 เป็นของในอู่รถล้วน — ไม่ส่งอะไรกลับไปที่รอบส่งของจริง
--    ลากผิดก็แค่ลากใหม่ ไม่มีทางทำให้งานจริงเพี้ยน
-- ────────────────────────────────────────────────────────────────
create table if not exists public.game_bay (
  day    date     not null,
  bay    smallint not null,                    -- ช่องจอด 1-4 ตามผัง
  login  text     not null,
  set_by text,                                 -- ใครเป็นคนลาก
  set_at timestamptz not null default now(),
  primary key (day, bay)                       -- 1 ช่อง = 1 คน
);

-- 🪤 1 คน = 1 ช่องต่อวัน — กันคนเดียวโผล่หลายช่องจนดูไม่ออกว่าใครขับคันไหน
create unique index if not exists idx_game_bay_one
  on public.game_bay (day, login);

alter table public.game_bay enable row level security;
drop policy if exists game_bay_anon on public.game_bay;

-- ────────────────────────────────────────────────────────────────
-- ⑦ เปลี่ยนจากแข่งรถเป็นจัดของเข้าตู้ (ภูม 2026-12-30)
--
-- ภูม: *"อยากให้เปลี่ยนเป็นโกดังมากกว่า เพราะงานจริงๆเราเป็นนำเข้าส่งออก"*
-- เดิมเก็บ "เวลาที่วิ่งได้" ตอนนี้เก็บ "คะแนนจัดของ" แทน
-- 🪤 คอลัมน์เดิมคงไว้ ไม่ลบ — แถวเก่ายังอ่านได้ ไม่ต้องล้างข้อมูล
-- ────────────────────────────────────────────────────────────────
alter table public.game_run add column if not exists score    integer;
alter table public.game_run add column if not exists hit      smallint;
alter table public.game_run add column if not exists miss     smallint;
alter table public.game_run add column if not exists seed     bigint;

create index if not exists idx_game_run_score on public.game_run (day, score desc);

-- สถิติคะแนนดีที่สุดของแต่ละคน (เดิมเก็บเวลาที่ดีที่สุด)
alter table public.game_player add column if not exists best_score integer;

-- ────────────────────────────────────────────────────────────────
-- ⑧ เปิดทางให้บอทเขียนได้ (ภูม 2026-12-30)
--
-- 🪤 ที่เจอตอนตรวจงาน: ตารางเกมล็อกแน่นกว่าตารางงานจริง (bot_staff)
--    บอทใช้คีย์ตัวเดียวทั้งระบบ ⇒ เขียน bot_staff ได้ แต่เขียนตารางเกมไม่ได้
--    ผลคือเล่นจบแล้วขึ้น "บันทึกผลไม่สำเร็จ" ทุกครั้ง
-- ⇒ ให้ตารางเกมใช้ด่านเดียวกับตารางงานจริง ไม่แน่นกว่า ไม่หลวมกว่า
--    (เกมนี้อยู่หลังหน้าล็อกอินของพนักงานอยู่แล้ว)
alter table public.game_player disable row level security;
alter table public.game_item   disable row level security;
alter table public.game_earn   disable row level security;
alter table public.game_run    disable row level security;
alter table public.game_sync   disable row level security;
alter table public.game_bay    disable row level security;
