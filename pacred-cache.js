/**
 * ⚡ แคชสั้นๆ ของท่อข้อมูล Pacred — ภูม 2026-12-19 *"ตอนนี้มันยังช้าไปนิด"*
 *
 * ทำไมต้องมี: ถาม AXIS ทีนึง มันยิงท่อข้ามเน็ต (Render → Vercel → Supabase) ซึ่งกิน
 * เวลาเป็นวินาที · คนมักถามต่อเนื่องเรื่องเดิม ("PR1156 อยู่ชั้นไหน" → "แล้วกี่กล่อง")
 * ⇒ ยิงซ้ำทั้งที่ข้อมูลยังเหมือนเดิม
 *
 * 🔑 เก็บสั้นมาก (ตั้งต้น 20 วินาที) — พอให้คำถามต่อเนื่องเร็วขึ้น
 *    แต่ไม่นานจนตอบข้อมูลเก่าหลังมีคนยิงรับของเข้าโกดัง
 * 🔒 ไม่แคชท่อที่ "เขียน" อะไร (pacredPost) และไม่แคชเมื่อท่อล้ม
 */

/** ท่อที่แคชได้ — อ่านอย่างเดียวล้วน และข้อมูลไม่ได้เปลี่ยนทุกวินาที */
const CACHEABLE = new Set([
  "warehouse",      // ของบนชั้น — เปลี่ยนตอนยิงรับ/ส่งออก
  "inbound",        // ของเข้าวันนี้
  "pending",        // งานรอพิกัด
  "hs-pending",
  "lots-missing",
  "risky-tracks",
  "pw-sheet",
  "uploads",
  "staff",
]);

const DEFAULT_TTL_MS = 20_000;
/** กันบวม — ท่อมีไม่ถึง 20 แบบ แต่ params ต่างกันทำให้คีย์งอกได้ */
const MAX_KEYS = 60;

/**
 * ห่อ pacredGet ให้มีแคช
 * @param {(q:string, extra?:object)=>Promise<any>} get ตัวยิงจริง
 * @param {{ttlMs?:number, now?:()=>number}} [opts]
 */
function withCache(get, opts) {
  const ttl = Number(opts && opts.ttlMs) > 0 ? Number(opts.ttlMs) : DEFAULT_TTL_MS;
  const now = (opts && opts.now) || (() => Date.now());
  /** key → { at, data } */
  const store = new Map();
  /** key → Promise — คำขอที่ "กำลังวิ่งอยู่" ⇒ 2 คนถามพร้อมกันยิงท่อครั้งเดียว */
  const inflight = new Map();

  const keyOf = (q, extra) => {
    const e = extra && typeof extra === "object" ? extra : {};
    const parts = Object.keys(e).sort().map((k) => k + "=" + String(e[k]));
    return String(q) + (parts.length ? "?" + parts.join("&") : "");
  };

  async function cached(q, extra) {
    if (!CACHEABLE.has(String(q))) return get(q, extra);
    const key = keyOf(q, extra);

    const hit = store.get(key);
    if (hit && now() - hit.at < ttl) return hit.data;

    /* มีคนกำลังยิงท่อเดียวกันอยู่ ⇒ รอผลเขา ไม่ยิงซ้ำ */
    const running = inflight.get(key);
    if (running) return running;

    const p = (async () => {
      const data = await get(q, extra);
      /* 🔒 เก็บเฉพาะผลที่ใช้ได้ — ท่อตอบ error มา ไม่แคช ไม่งั้นค้าง 20 วิ */
      if (data && typeof data === "object" && !data.error) {
        if (store.size >= MAX_KEYS) store.clear();
        store.set(key, { at: now(), data });
      }
      return data;
    })();
    inflight.set(key, p);
    try { return await p; }
    finally { inflight.delete(key); }
  }

  /** ล้างแคช (ทั้งหมด หรือเฉพาะท่อที่ระบุ) — ใช้หลังมีการเขียนข้อมูล */
  cached.clear = (q) => {
    if (!q) { store.clear(); return; }
    for (const k of [...store.keys()]) if (k === q || k.startsWith(q + "?")) store.delete(k);
  };
  cached.size = () => store.size;
  return cached;
}

module.exports = { withCache, CACHEABLE, DEFAULT_TTL_MS };
