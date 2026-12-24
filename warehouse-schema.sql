-- ════════════════════════════════════════════════════════════════════
-- 🏭 โกดัง 3D (Digital Twin) — ตารางของบอท ภูม 2026-11-12
--
-- วิธีใช้: เปิด Supabase **ของบอท** (blhdxmcmepmmdfmqqvdg)
--          → SQL Editor → วางทั้งไฟล์ → Run
--          (รันซ้ำได้ ไม่พัง · ของเดิมไม่หาย)
--
-- 🔒 **ไม่แตะฐานของ Pacred เลย** — ภูม: *"อย่าไปยุ่งกับระบบ pacred นะ"*
--    ตำแหน่งของกล่องเก็บที่นี่ที่เดียว · ข้อมูลงาน/สถานะอ่านสดจากเว็บผ่าน /api/bot
--    ⇒ ถ้าระบบนี้ใช้ได้จริง เดี๋ยวค่อยคุยกันว่าจะย้ายเข้า Pacred ไหม
--
-- 🔑 ตาราง 2 ตัว:
--   wh_placement = กล่อง/แทรคนี้ อยู่ช่องไหน **ตอนนี้** (ของจริงในโกดัง)
--   wh_move_log  = ประวัติทุกครั้งที่ย้าย/เอาออก (ไว้ไล่ว่าใครย้ายตอนไหน)
--
-- 🔒 เปิด RLS แต่ **ไม่ใส่ policy** ⇒ แตะได้เฉพาะ service_role (แบบเดียวกับ bot_staff)
--    เพราะบอทรันบน Render = เซิร์ฟเวอร์ · และตารางนี้มีรหัสลูกค้า = ไม่ควรให้ anon อ่าน
-- ════════════════════════════════════════════════════════════════════

-- ── ① ของอยู่ช่องไหนตอนนี้ ─────────────────────────────────────────
--
-- 1 แถว = 1 แทรค (กล่อง) ที่ถูกวางไว้ในชั้นวาง
-- 🔑 คีย์หลักเป็น "แทรค" ไม่ใช่ "ช่อง" เพราะ 1 ช่องวางได้หลายกล่อง
--    แต่ 1 กล่องอยู่ได้ช่องเดียว ⇒ วางซ้ำ = อัปเดตแถวเดิม (ไม่เกิดผี 2 ที่)
create table if not exists public.wh_placement (
  tracking    text primary key,                      -- เลขแทรค (ตัวเดียวกับที่เว็บ Pacred ใช้)
  slot        text not null,                         -- ช่องวาง เช่น A0501 = ล็อก 5 ชั้น 1 (ข้อ ⑥ · ⑦)
  location    text not null,                         -- โลเคชั่น (ตัวเดียวกับ slot — ไว้ค้น/จัดกอง)
  zone        text not null,                         -- A · B · C
  bay         smallint not null,                     -- ล็อกที่ 🔑 = ค่าจริง (ข้อ ⑦ สร้างรหัสจากช่องนี้)
  lvl         smallint not null,                     -- ชั้นที่ 🔑 = ค่าจริง (ข้อ ⑦ สร้างรหัสจากช่องนี้)
  side        text,                                  -- ⛔ เลิกใช้ 14/11 (เหลือไว้ดูของเก่า)
  member_code text,                                  -- รหัสลูกค้า (ถ่ายจากเว็บตอนคีย์ · ไว้โชว์เร็ว)
  boxes       smallint not null default 1,           -- กี่กล่องของแทรคนี้ที่วางช่องนี้
  note        text,
  placed_by   text not null,                         -- ไลน์ไอดี/ชื่อ คนที่คีย์
  placed_at   timestamptz not null default now(),
  constraint wh_placement_slot_fmt  check (slot ~ '^[A-Z][0-9]{4}$'),
  constraint wh_placement_lvl_rng   check (lvl between 1 and 4),
  constraint wh_placement_bay_rng   check (bay between 1 and 10),
  constraint wh_placement_zone_rng  check (zone in ('A','B','C')),
  constraint wh_placement_boxes_pos check (boxes >= 1)
);

comment on table public.wh_placement is
  'โกดัง 3D: แทรคนี้อยู่ช่องไหนตอนนี้ (ฐานของบอท — ไม่ใช่ของ Pacred)';

-- ค้นตามช่อง (หน้า 3D ถามทีละช่อง) + ตามโลเคชั่น (ช่องค้นหา)
create index if not exists wh_placement_slot_idx     on public.wh_placement (slot);
create index if not exists wh_placement_location_idx on public.wh_placement (location);
create index if not exists wh_placement_member_idx   on public.wh_placement (member_code);

alter table public.wh_placement enable row level security;

-- ── ② ประวัติการย้าย ───────────────────────────────────────────────
--
-- ภูม: *"พนักงานแม่งเอาของที่ลูกค้ายังไม่ชำระ ไปส่งลูกค้า"*
-- ⇒ ต้องตามได้ว่า "กล่องนี้หายจากช่องไปเมื่อไหร่ ใครเอาออก" ไม่ใช่แค่รู้ว่าหายแล้ว
create table if not exists public.wh_move_log (
  id         bigserial primary key,
  tracking   text not null,
  action     text not null,                          -- place · move · remove
  from_slot  text,                                   -- ว่าง = วางครั้งแรก
  to_slot    text,                                   -- ว่าง = เอาออกจากชั้น
  by_who     text not null,
  note       text,
  at         timestamptz not null default now(),
  constraint wh_move_action_rng check (action in ('place','move','remove','load','cage_put','cage_del'))
);

-- 🔄 ของเดิมที่ลงไปแล้วก่อน 2026-11-12 ยังไม่มีชนิด 'load' (เอาขึ้นรถ)
--    2 บรรทัดล่างอัปเดตด่านให้ — รันซ้ำได้ ไม่พัง (drop if exists แล้วค่อย add)
alter table public.wh_move_log drop constraint if exists wh_move_action_rng;
alter table public.wh_move_log
  add constraint wh_move_action_rng check (action in ('place','move','remove','load','cage_put','cage_del'));

comment on table public.wh_move_log is
  'โกดัง 3D: ประวัติวาง/ย้าย/เอาออก ทุกครั้ง (ไล่ย้อนได้ว่าใครทำตอนไหน)';

create index if not exists wh_move_log_tracking_idx on public.wh_move_log (tracking, at desc);
create index if not exists wh_move_log_at_idx       on public.wh_move_log (at desc);

alter table public.wh_move_log enable row level security;

-- ── ③ แยกโกดัง (ภูม 2026-11-13: *"ตอนนี้เรามีมากกว่า 1 โกดังแล้ว"*) ──────
--
-- 🔑 ภูมเคาะ: **รหัสช่องเหมือนกันทั้ง 2 โกดัง** (A0101 มีทั้ง 2 ที่) แยกด้วยช่อง wh
--    ⇒ ป้ายสติกเกอร์ชุดเดิมเอาไปติดโกดัง 2 ได้เลย ไม่ต้องพิมพ์ใหม่
-- 🔒 แถวเก่าทั้งหมด = โกดัง 1 (ค่าตั้งต้น) ⇒ ของที่วางอยู่ตอนนี้ไม่ขยับไปไหน
alter table public.wh_placement add column if not exists wh text not null default 'WH1';
alter table public.wh_move_log  add column if not exists wh text not null default 'WH1';

alter table public.wh_placement drop constraint if exists wh_placement_wh_rng;
alter table public.wh_placement add constraint wh_placement_wh_rng check (wh in ('WH1','WH2'));
alter table public.wh_move_log  drop constraint if exists wh_move_log_wh_rng;
alter table public.wh_move_log  add constraint wh_move_log_wh_rng  check (wh in ('WH1','WH2'));

-- ค้น "ช่องนี้ของโกดังไหน" เร็ว (จอ 3D ถามทีละโกดัง)
create index if not exists wh_placement_wh_slot_idx on public.wh_placement (wh, slot);

comment on column public.wh_placement.wh is
  'โกดังที่ของอยู่ — WH1 · WH2 (รหัสช่องซ้ำกันได้ระหว่างโกดัง ภูมเคาะ 13/11)';

-- ── ④ กรงเหล็ก (Wire Mesh Cage) — ภูม 2026-11-13 ──────────────────
--
-- ภูม: *"เรามีกรงเหล็กที่ไว้ให้พวกสินค้าชิ้นเล็กๆและพวกสินค้าที่เป็น nocode"*
--      *"กรงมันขนาดเท่า[ช่อง] มันไม่ได้กินทั้งล็อก ซ้ายขวานะ
--        ของในกรงมันก็กล่องนะ แต่กล่องเล็กไง"*
--
-- 🔑 ดังนั้น **กรงไม่ใช่ที่เก็บของอีกชุด** — มันคือ "ช่องนี้มีกรงวางอยู่"
--    ของที่อยู่ในกรง = แถว wh_placement ที่ slot เดียวกันนี่แหละ (ไม่ต้องมีตารางของในกรง)
--    ⇒ ยิงของเข้ากรง = ยิงเข้าช่องตามปกติ · นับจำนวนในกรง = นับแถวในช่อง
create table if not exists public.wh_cage (
  id       text primary key,                        -- '<wh>-<slot>' เช่น WH1-A0101 (1 ช่อง 1 กรง)
  wh       text not null default 'WH1',
  slot     text not null,                           -- ช่องที่กรงวางอยู่ เช่น A0101
  kind     text not null,                           -- small = กรงชิ้นเล็ก · nocode = กรงไม่มีรหัสลูกค้า
  name     text not null,                           -- ชื่อกรงที่พนักงานตั้ง เช่น "กรงชิ้นเล็ก A1"
  note     text,
  made_by  text not null,
  made_at  timestamptz not null default now(),
  constraint wh_cage_kind_rng check (kind in ('small','nocode')),
  constraint wh_cage_wh_rng   check (wh in ('WH1','WH2')),
  -- 🧺 ภูม 2026-12-23: กรงไม่ได้อยู่บนชั้นวาง — ตั้งพื้นติดกำแพงท้ายโกดัง
  --    ⇒ รับรหัสกรงของตัวเอง (G1…G6) เพิ่มจากรหัสช่องชั้นวางเดิม
  --    (ของเก่าที่เคยผูกกับช่องชั้นวางยังอยู่ได้ ไม่ต้องรีบย้าย)
  constraint wh_cage_slot_fmt check (slot ~ '^([A-Z][0-9]{4}|G[0-9]{1,2})$'),
  constraint wh_cage_one_per_slot unique (wh, slot)
);

comment on table public.wh_cage is
  'โกดัง 3D: ช่องไหนมีกรงเหล็กวางอยู่ (ของในกรง = แถว wh_placement ช่องเดียวกัน)';

create index if not exists wh_cage_wh_idx   on public.wh_cage (wh);
create index if not exists wh_cage_name_idx on public.wh_cage (name);

alter table public.wh_cage enable row level security;

-- ── ⑥ เลิกแยกซ้าย/ขวา (ภูม 2026-11-14) ─────────────────────────────
--
-- ภูม: *"คอนเฟิร์มแล้วว่าไม่ใช้ L กับ R ไม่ต้องแยกซ้ายขวาอะ รวมเป็นล็อกนึงไปเลย
--        A0101 = โซน A ชั้น 1 ล็อก 1"*
--
-- 🔑 ช่องวาง = รหัสโลเคชั่นตรงๆ ไม่มีหาง -L/-R ⇒ **1 ล็อก 1 ชั้น = 1 ช่อง**
--    แถวที่เคยอยู่ A0101-L กับ A0101-R กลายเป็นอยู่ช่อง A0101 ด้วยกัน
--    (ของจริงมันก็กองเดียวกันอยู่แล้ว — แค่เลิกจดว่าอยู่ครึ่งไหน)
-- 🔒 คีย์หลักของ wh_placement = **แทรค** ⇒ รวมช่องแล้วแถวไม่ชนกัน ไม่มีของหาย
-- ⚠️ ด่าน slot_fmt เดิมบังคับว่าต้องมีหาง ⇒ ถอดด่านก่อน แล้วค่อยแก้ข้อมูล แล้วใส่ด่านใหม่
-- 🗂 ประวัติใน wh_move_log **ไม่แตะ** — ตอนนั้นของอยู่ครึ่งนั้นจริง ประวัติต้องพูดความจริง

-- ⑥.1 ถอดด่านเก่าออกก่อน (ไม่งั้น update ข้างล่างถูกปฏิเสธ)
alter table public.wh_placement drop constraint if exists wh_placement_slot_fmt;
alter table public.wh_placement drop constraint if exists wh_placement_side_rng;
alter table public.wh_cage       drop constraint if exists wh_cage_slot_fmt;

-- ⑥.2 ช่อง side เลิกใช้ — ปลด "ต้องมีค่า" (แถวเก่าคงค่า L/R ไว้เป็นร่องรอย)
--     🔒 ไม่ลบคอลัมน์ทิ้ง: ลบแล้วถอยกลับไม่ได้ · ปล่อยว่างไว้ไม่มีใครอ่านแล้ว
alter table public.wh_placement alter column side drop not null;

-- ⑥.3 กรงเหล็ก: ถ้า 1 ล็อกมีกรงทั้งซ้ายและขวา จะเหลือได้ใบเดียว (unique wh+slot)
--     ⇒ เก็บใบที่ทำก่อน · ชื่อใบที่ถูกรวมไปจดไว้ในหมายเหตุ **ไม่ทิ้งเงียบ**
--     🔑 จัดอันดับทุกแถวต่อ (โกดัง · ล็อก): ใบที่รหัสไม่มีหางมาก่อน ไม่งั้นเอาใบที่ทำก่อน
--        ⇒ รันซ้ำได้ (ตัดหางไปแล้ว ทุกล็อกเหลือใบเดียว = อันดับ 1 เสมอ ไม่มีอะไรเกิดขึ้น)
with ranked as (
  select id, wh, name, made_at,
         regexp_replace(slot, '-[LR]$', '') as bare,
         row_number() over (partition by wh, regexp_replace(slot, '-[LR]$', '')
                            order by (slot ~ '-[LR]$'), made_at, id) as rn
    from public.wh_cage
)
update public.wh_cage c
   set note = concat_ws(' · ', nullif(c.note, ''),
              'รวมกรง "' || d.name || '" เข้ามาตอนเลิกแยกซ้าย/ขวา 14/11')
  from ranked d
  join ranked k on k.wh = d.wh and k.bare = d.bare and k.rn = 1
 where d.rn > 1 and c.id = k.id;

with ranked as (
  select id,
         row_number() over (partition by wh, regexp_replace(slot, '-[LR]$', '')
                            order by (slot ~ '-[LR]$'), made_at, id) as rn
    from public.wh_cage
)
delete from public.wh_cage c using ranked r where r.id = c.id and r.rn > 1;

-- ⑥.4 ตัดหาง -L/-R ออกจากรหัสช่อง
update public.wh_placement
   set slot = regexp_replace(slot, '-[LR]$', ''),
       location = regexp_replace(slot, '-[LR]$', ''),
       side = null
 where slot ~ '-[LR]$';

update public.wh_cage
   set slot = regexp_replace(slot, '-[LR]$', '')
 where slot ~ '-[LR]$';

-- id ของกรง = '<wh>-<slot>' ⇒ ต่อใหม่จากค่าที่แก้แล้ว
update public.wh_cage set id = wh || '-' || slot where id <> wh || '-' || slot;

-- ⑥.5 ด่านใหม่ — รหัสช่องห้ามมีหางอีก (คีย์ผิดรูปเข้าไม่ได้ตั้งแต่ประตูฐาน)
alter table public.wh_placement
  add constraint wh_placement_slot_fmt check (slot ~ '^[A-Z][0-9]{4}$');
alter table public.wh_cage
  add constraint wh_cage_slot_fmt check (slot ~ '^[A-Z][0-9]{4}$');

comment on column public.wh_placement.side is
  '⛔ เลิกใช้ 2026-11-14 (ภูมเคาะ: 1 ล็อก 1 ชั้น = 1 ช่อง) — แถวเก่าคงค่า L/R ไว้ดูย้อนหลัง';

-- ── ⑦ สลับรหัสเป็น [โซน][ล็อก][ชั้น] (ภูม 2026-11-14) ────────────────
--
-- ภูม: *"โลเคชั่นตอนนี้เราเป็น โซน + ชั้น + ล็อก ถูกไหม เปลี่ยนใหม่เป็น โซน + ล็อก + ชั้น
--        ให้สลับเอาล็อกมาไว้ชั้นก่อนแทน"*
--
-- ⚠️ **ของไม่ได้ย้ายช่อง** — ล็อกเดิม ชั้นเดิม เปลี่ยนแค่ "วิธีสะกดรหัส"
--    A0105 (ชั้น 1 ล็อก 5) → A0501 (ล็อก 5 ชั้น 1) = กล่องใบเดิม ชั้นเดิม
--
-- 🪤 **รหัส 2 รูปนี้ทับกันได้ 48 จาก 104 ช่อง** — A0203 อ่านได้ทั้ง "ชั้น 2 ล็อก 3"
--    และ "ล็อก 2 ชั้น 3" ⇒ ตัวอ่านบนจอแยกไม่ออก **ห้ามให้มันเดา**
--    ⇒ ต้องแปลงที่ฐานทีเดียวตรงนี้ + **พิมพ์ป้ายใหม่ทั้งชุด** (ป้ายเก่าใช้ต่อไม่ได้)

create table if not exists public.wh_migration (
  key     text primary key,
  done_at timestamptz not null default now(),
  note    text
);
comment on table public.wh_migration is
  'โกดัง 3D: จดว่าแปลงข้อมูลรอบไหนไปแล้ว (กันสคริปต์ที่รันซ้ำไม่ได้ โดนรันซ้ำ)';
alter table public.wh_migration enable row level security;

do $$
declare n_pl int := 0; n_cg int := 0; already boolean;
begin
  already := exists (select 1 from public.wh_migration where key = 'bay-before-level-2026-11-14');

  /* ⑦.1 ของที่วางอยู่ — **สร้างรหัสใหม่จากช่อง "ล็อกที่/ชั้นที่" ของแถวนั้นตรงๆ**
     🔑 ไม่ใช่สลับตัวอักษร ⇒ รันกี่รอบก็ได้ผลเดิม และซ่อมแถวที่รหัสไม่ตรงค่าจริงให้ด้วย
        (ค่าจริงคือสิ่งที่พนักงานกดเลือกตอนคีย์ — เชื่อถือได้กว่าตัวอักษรในรหัส) */
  update public.wh_placement
     set slot     = zone || lpad(bay::text, 2, '0') || lpad(lvl::text, 2, '0'),
         location = zone || lpad(bay::text, 2, '0') || lpad(lvl::text, 2, '0')
   where slot     is distinct from zone || lpad(bay::text, 2, '0') || lpad(lvl::text, 2, '0')
      or location is distinct from zone || lpad(bay::text, 2, '0') || lpad(lvl::text, 2, '0');
  get diagnostics n_pl = row_count;
  raise notice '📦 ของที่วางอยู่: แก้รหัส % แถว', n_pl;

  /* ⑦.2 กรงเหล็ก — ตารางนี้ไม่มีช่องล็อก/ชั้นให้คำนวณ ⇒ ต้องสลับตัวอักษร = ทำได้ครั้งเดียว
     🔒 กันรันซ้ำด้วย wh_migration · ถ้าเคยสลับแล้วจะข้ามไปเฉยๆ (ไม่สลับกลับ) */
  if already then
    raise notice '⏭ กรงเหล็ก: สลับรหัสไปแล้ว — ข้าม';
  else
    /* 🪤 กรง 2 ใบที่รหัสสลับกันพอดี (A0102 ↔ A0201) จะชน unique ระหว่างทาง
       ⇒ พักไว้ด้วยเครื่องหมาย ~ ก่อน แล้วค่อยถอดออก (ด่านรูปแบบต้องปิดชั่วคราว) */
    execute 'alter table public.wh_cage drop constraint if exists wh_cage_slot_fmt';

    update public.wh_cage
       set slot = '~' || regexp_replace(slot, '^([A-Z])([0-9]{2})([0-9]{2})$', '\1\3\2'),
           id   = wh || '-~' || regexp_replace(slot, '^([A-Z])([0-9]{2})([0-9]{2})$', '\1\3\2')
     where slot ~ '^[A-Z][0-9]{4}$';

    update public.wh_cage
       set slot = substring(slot from 2),
           id   = wh || '-' || substring(slot from 2)
     where slot like '~%';
    get diagnostics n_cg = row_count;

    execute 'alter table public.wh_cage add constraint wh_cage_slot_fmt check (slot ~ ''^[A-Z][0-9]{4}$'')';

    insert into public.wh_migration (key, note)
    values ('bay-before-level-2026-11-14', 'สลับรหัสเป็น [โซน][ล็อก][ชั้น] · กรงเหล็ก ' || n_cg || ' ใบ');
    raise notice '🧺 กรงเหล็ก: สลับรหัส % ใบ', n_cg;
  end if;
end $$;

-- ── ⑧ เช็คว่าลงครบ ─────────────────────────────────────────────────
select
  (select count(*) from information_schema.tables
    where table_schema='public' and table_name in ('wh_placement','wh_move_log','wh_cage')) as "ตารางที่ลงแล้ว (ต้องได้ 3)",
  (select count(*) from information_schema.columns
    where table_schema='public' and table_name='wh_placement' and column_name='wh')         as "ช่องโกดังใน wh_placement (ต้องได้ 1)",
  (select count(*) from public.wh_placement) as "กล่องที่วางอยู่",
  (select count(*) from public.wh_placement where wh='WH2') as "ของที่อยู่โกดัง 2",
  (select count(*) from public.wh_cage)      as "กรงเหล็ก",
  (select count(*) from public.wh_move_log)  as "ประวัติการย้าย",
  (select count(*) from public.wh_placement where slot ~ '-[LR]$') as "ช่องที่ยังมีหาง L/R (ต้องได้ 0)",
  (select count(*) from public.wh_cage       where slot ~ '-[LR]$') as "กรงที่ยังมีหาง L/R (ต้องได้ 0)",
  (select count(*) from public.wh_cage where note like '%รวมกรง%')  as "กรงที่ถูกรวมเพราะเคยมีซ้าย+ขวา",
  (select count(*) from public.wh_placement
    where slot is distinct from zone || lpad(bay::text,2,'0') || lpad(lvl::text,2,'0'))
                                                                    as "รหัสไม่ตรงล็อก/ชั้นจริง (ต้องได้ 0)",
  (select count(*) from public.wh_migration where key = 'bay-before-level-2026-11-14')
                                                                    as "สลับรหัสเป็น ล็อก+ชั้น แล้ว (ต้องได้ 1)";
),
  constraint wh_cage_one_per_slot unique (wh, slot)
);

comment on table public.wh_cage is
  'โกดัง 3D: ช่องไหนมีกรงเหล็กวางอยู่ (ของในกรง = แถว wh_placement ช่องเดียวกัน)';

create index if not exists wh_cage_wh_idx   on public.wh_cage (wh);
create index if not exists wh_cage_name_idx on public.wh_cage (name);

alter table public.wh_cage enable row level security;

-- ── ⑥ เลิกแยกซ้าย/ขวา (ภูม 2026-11-14) ─────────────────────────────
--
-- ภูม: *"คอนเฟิร์มแล้วว่าไม่ใช้ L กับ R ไม่ต้องแยกซ้ายขวาอะ รวมเป็นล็อกนึงไปเลย
--        A0101 = โซน A ชั้น 1 ล็อก 1"*
--
-- 🔑 ช่องวาง = รหัสโลเคชั่นตรงๆ ไม่มีหาง -L/-R ⇒ **1 ล็อก 1 ชั้น = 1 ช่อง**
--    แถวที่เคยอยู่ A0101-L กับ A0101-R กลายเป็นอยู่ช่อง A0101 ด้วยกัน
--    (ของจริงมันก็กองเดียวกันอยู่แล้ว — แค่เลิกจดว่าอยู่ครึ่งไหน)
-- 🔒 คีย์หลักของ wh_placement = **แทรค** ⇒ รวมช่องแล้วแถวไม่ชนกัน ไม่มีของหาย
-- ⚠️ ด่าน slot_fmt เดิมบังคับว่าต้องมีหาง ⇒ ถอดด่านก่อน แล้วค่อยแก้ข้อมูล แล้วใส่ด่านใหม่
-- 🗂 ประวัติใน wh_move_log **ไม่แตะ** — ตอนนั้นของอยู่ครึ่งนั้นจริง ประวัติต้องพูดความจริง

-- ⑥.1 ถอดด่านเก่าออกก่อน (ไม่งั้น update ข้างล่างถูกปฏิเสธ)
alter table public.wh_placement drop constraint if exists wh_placement_slot_fmt;
alter table public.wh_placement drop constraint if exists wh_placement_side_rng;
alter table public.wh_cage       drop constraint if exists wh_cage_slot_fmt;

-- ⑥.2 ช่อง side เลิกใช้ — ปลด "ต้องมีค่า" (แถวเก่าคงค่า L/R ไว้เป็นร่องรอย)
--     🔒 ไม่ลบคอลัมน์ทิ้ง: ลบแล้วถอยกลับไม่ได้ · ปล่อยว่างไว้ไม่มีใครอ่านแล้ว
alter table public.wh_placement alter column side drop not null;

-- ⑥.3 กรงเหล็ก: ถ้า 1 ล็อกมีกรงทั้งซ้ายและขวา จะเหลือได้ใบเดียว (unique wh+slot)
--     ⇒ เก็บใบที่ทำก่อน · ชื่อใบที่ถูกรวมไปจดไว้ในหมายเหตุ **ไม่ทิ้งเงียบ**
--     🔑 จัดอันดับทุกแถวต่อ (โกดัง · ล็อก): ใบที่รหัสไม่มีหางมาก่อน ไม่งั้นเอาใบที่ทำก่อน
--        ⇒ รันซ้ำได้ (ตัดหางไปแล้ว ทุกล็อกเหลือใบเดียว = อันดับ 1 เสมอ ไม่มีอะไรเกิดขึ้น)
with ranked as (
  select id, wh, name, made_at,
         regexp_replace(slot, '-[LR]$', '') as bare,
         row_number() over (partition by wh, regexp_replace(slot, '-[LR]$', '')
                            order by (slot ~ '-[LR]$'), made_at, id) as rn
    from public.wh_cage
)
update public.wh_cage c
   set note = concat_ws(' · ', nullif(c.note, ''),
              'รวมกรง "' || d.name || '" เข้ามาตอนเลิกแยกซ้าย/ขวา 14/11')
  from ranked d
  join ranked k on k.wh = d.wh and k.bare = d.bare and k.rn = 1
 where d.rn > 1 and c.id = k.id;

with ranked as (
  select id,
         row_number() over (partition by wh, regexp_replace(slot, '-[LR]$', '')
                            order by (slot ~ '-[LR]$'), made_at, id) as rn
    from public.wh_cage
)
delete from public.wh_cage c using ranked r where r.id = c.id and r.rn > 1;

-- ⑥.4 ตัดหาง -L/-R ออกจากรหัสช่อง
update public.wh_placement
   set slot = regexp_replace(slot, '-[LR]$', ''),
       location = regexp_replace(slot, '-[LR]$', ''),
       side = null
 where slot ~ '-[LR]$';

update public.wh_cage
   set slot = regexp_replace(slot, '-[LR]$', '')
 where slot ~ '-[LR]$';

-- id ของกรง = '<wh>-<slot>' ⇒ ต่อใหม่จากค่าที่แก้แล้ว
update public.wh_cage set id = wh || '-' || slot where id <> wh || '-' || slot;

-- ⑥.5 ด่านใหม่ — รหัสช่องห้ามมีหางอีก (คีย์ผิดรูปเข้าไม่ได้ตั้งแต่ประตูฐาน)
alter table public.wh_placement
  add constraint wh_placement_slot_fmt check (slot ~ '^[A-Z][0-9]{4}$');
alter table public.wh_cage
  add constraint wh_cage_slot_fmt check (slot ~ '^[A-Z][0-9]{4}$');

comment on column public.wh_placement.side is
  '⛔ เลิกใช้ 2026-11-14 (ภูมเคาะ: 1 ล็อก 1 ชั้น = 1 ช่อง) — แถวเก่าคงค่า L/R ไว้ดูย้อนหลัง';

-- ── ⑦ สลับรหัสเป็น [โซน][ล็อก][ชั้น] (ภูม 2026-11-14) ────────────────
--
-- ภูม: *"โลเคชั่นตอนนี้เราเป็น โซน + ชั้น + ล็อก ถูกไหม เปลี่ยนใหม่เป็น โซน + ล็อก + ชั้น
--        ให้สลับเอาล็อกมาไว้ชั้นก่อนแทน"*
--
-- ⚠️ **ของไม่ได้ย้ายช่อง** — ล็อกเดิม ชั้นเดิม เปลี่ยนแค่ "วิธีสะกดรหัส"
--    A0105 (ชั้น 1 ล็อก 5) → A0501 (ล็อก 5 ชั้น 1) = กล่องใบเดิม ชั้นเดิม
--
-- 🪤 **รหัส 2 รูปนี้ทับกันได้ 48 จาก 104 ช่อง** — A0203 อ่านได้ทั้ง "ชั้น 2 ล็อก 3"
--    และ "ล็อก 2 ชั้น 3" ⇒ ตัวอ่านบนจอแยกไม่ออก **ห้ามให้มันเดา**
--    ⇒ ต้องแปลงที่ฐานทีเดียวตรงนี้ + **พิมพ์ป้ายใหม่ทั้งชุด** (ป้ายเก่าใช้ต่อไม่ได้)

create table if not exists public.wh_migration (
  key     text primary key,
  done_at timestamptz not null default now(),
  note    text
);
comment on table public.wh_migration is
  'โกดัง 3D: จดว่าแปลงข้อมูลรอบไหนไปแล้ว (กันสคริปต์ที่รันซ้ำไม่ได้ โดนรันซ้ำ)';
alter table public.wh_migration enable row level security;

do $$
declare n_pl int := 0; n_cg int := 0; already boolean;
begin
  already := exists (select 1 from public.wh_migration where key = 'bay-before-level-2026-11-14');

  /* ⑦.1 ของที่วางอยู่ — **สร้างรหัสใหม่จากช่อง "ล็อกที่/ชั้นที่" ของแถวนั้นตรงๆ**
     🔑 ไม่ใช่สลับตัวอักษร ⇒ รันกี่รอบก็ได้ผลเดิม และซ่อมแถวที่รหัสไม่ตรงค่าจริงให้ด้วย
        (ค่าจริงคือสิ่งที่พนักงานกดเลือกตอนคีย์ — เชื่อถือได้กว่าตัวอักษรในรหัส) */
  update public.wh_placement
     set slot     = zone || lpad(bay::text, 2, '0') || lpad(lvl::text, 2, '0'),
         location = zone || lpad(bay::text, 2, '0') || lpad(lvl::text, 2, '0')
   where slot     is distinct from zone || lpad(bay::text, 2, '0') || lpad(lvl::text, 2, '0')
      or location is distinct from zone || lpad(bay::text, 2, '0') || lpad(lvl::text, 2, '0');
  get diagnostics n_pl = row_count;
  raise notice '📦 ของที่วางอยู่: แก้รหัส % แถว', n_pl;

  /* ⑦.2 กรงเหล็ก — ตารางนี้ไม่มีช่องล็อก/ชั้นให้คำนวณ ⇒ ต้องสลับตัวอักษร = ทำได้ครั้งเดียว
     🔒 กันรันซ้ำด้วย wh_migration · ถ้าเคยสลับแล้วจะข้ามไปเฉยๆ (ไม่สลับกลับ) */
  if already then
    raise notice '⏭ กรงเหล็ก: สลับรหัสไปแล้ว — ข้าม';
  else
    /* 🪤 กรง 2 ใบที่รหัสสลับกันพอดี (A0102 ↔ A0201) จะชน unique ระหว่างทาง
       ⇒ พักไว้ด้วยเครื่องหมาย ~ ก่อน แล้วค่อยถอดออก (ด่านรูปแบบต้องปิดชั่วคราว) */
    execute 'alter table public.wh_cage drop constraint if exists wh_cage_slot_fmt';

    update public.wh_cage
       set slot = '~' || regexp_replace(slot, '^([A-Z])([0-9]{2})([0-9]{2})$', '\1\3\2'),
           id   = wh || '-~' || regexp_replace(slot, '^([A-Z])([0-9]{2})([0-9]{2})$', '\1\3\2')
     where slot ~ '^[A-Z][0-9]{4}$';

    update public.wh_cage
       set slot = substring(slot from 2),
           id   = wh || '-' || substring(slot from 2)
     where slot like '~%';
    get diagnostics n_cg = row_count;

    execute 'alter table public.wh_cage add constraint wh_cage_slot_fmt check (slot ~ ''^[A-Z][0-9]{4}$'')';

    insert into public.wh_migration (key, note)
    values ('bay-before-level-2026-11-14', 'สลับรหัสเป็น [โซน][ล็อก][ชั้น] · กรงเหล็ก ' || n_cg || ' ใบ');
    raise notice '🧺 กรงเหล็ก: สลับรหัส % ใบ', n_cg;
  end if;
end $$;

-- ── ⑨ กรงติดกำแพงท้ายใช้รหัสของตัวเอง G1…G6 (ภูม 2026-12-23) ────────
--
-- ภูม: *"กรงมันอยู่ติดหลังกำแพง โกดัง 1 เลย มันควรแยกโลเคชั่นเป็นของมันเองเลยสิ"*
--
-- 🪤 **ต้องอยู่ท้ายสุดของไฟล์** — บล็อก ⑥/⑦ ข้างบนใส่กฎเดิม '^[A-Z][0-9]{4}$' กลับทุกครั้ง
--    ที่รัน (ไฟล์นี้มีบล็อกนั้น 2 ชุด) ⇒ ถ้าวางบล็อกนี้ไว้ก่อน กฎเดิมจะทับ แล้ว G1 ใส่ไม่ได้
--    แบบเงียบๆ จนกว่าจะลอง insert จริง
-- 🔒 ของเก่าที่ผูกช่องชั้นวางอยู่ยังอยู่ได้ — กฎใหม่รับทั้ง 2 แบบ
-- 📌 ไม่ต้อง insert กรง 6 ใบ: จอ 3D วาดจากผัง (warehouse-layout.js) อยู่แล้ว
--    ลงทะเบียนเมื่ออยากตั้งชื่อเอง หรือบอกว่าเป็นกรงของไม่มีรหัส (kind 'nocode')
do $$
begin
  alter table public.wh_cage drop constraint if exists wh_cage_slot_fmt;
  alter table public.wh_cage
    add constraint wh_cage_slot_fmt check (slot ~ '^([A-Z][0-9]{4}|G[0-9]{1,2})$');
  raise notice '🧺 กรงเหล็ก: ฐานรับรหัส G1…G6 แล้ว';
end $$;

-- ── ⑧ เช็คว่าลงครบ ─────────────────────────────────────────────────
select
  (select count(*) from information_schema.tables
    where table_schema='public' and table_name in ('wh_placement','wh_move_log','wh_cage')) as "ตารางที่ลงแล้ว (ต้องได้ 3)",
  (select count(*) from information_schema.columns
    where table_schema='public' and table_name='wh_placement' and column_name='wh')         as "ช่องโกดังใน wh_placement (ต้องได้ 1)",
  (select count(*) from public.wh_placement) as "กล่องที่วางอยู่",
  (select count(*) from public.wh_placement where wh='WH2') as "ของที่อยู่โกดัง 2",
  (select count(*) from public.wh_cage)      as "กรงเหล็ก",
  (select count(*) from public.wh_move_log)  as "ประวัติการย้าย",
  (select count(*) from public.wh_placement where slot ~ '-[LR]$') as "ช่องที่ยังมีหาง L/R (ต้องได้ 0)",
  (select count(*) from public.wh_cage       where slot ~ '-[LR]$') as "กรงที่ยังมีหาง L/R (ต้องได้ 0)",
  (select count(*) from public.wh_cage where note like '%รวมกรง%')  as "กรงที่ถูกรวมเพราะเคยมีซ้าย+ขวา",
  (select count(*) from public.wh_placement
    where slot is distinct from zone || lpad(bay::text,2,'0') || lpad(lvl::text,2,'0'))
                                                                    as "รหัสไม่ตรงล็อก/ชั้นจริง (ต้องได้ 0)",
  (select count(*) from public.wh_migration where key = 'bay-before-level-2026-11-14')
                                                                    as "สลับรหัสเป็น ล็อก+ชั้น แล้ว (ต้องได้ 1)",
  (select count(*) from pg_constraint
    where conname = 'wh_cage_slot_fmt' and pg_get_constraintdef(oid) like '%G[0-9]%')
                                                                    as "ฐานรับรหัสกรง G1…G6 (ต้องได้ 1)",
  (select count(*) from public.wh_cage where slot ~ '^G[0-9]{1,2}$') as "กรงท้ายโกดังที่ตั้งชื่อเอง";
