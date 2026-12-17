/**
 * jarvis-brain.js — สมองของผู้ช่วยพูดได้ (ภูม 2026-12-15)
 *
 * ภูม: *"จริงๆอยากให้ตอบได้ทุกเรื่อง แต่อาจจะต้องพูดหรือกดเปิดระบบ pacred ก่อน
 *        javis ถึงจะไปอ่านข้อมูลงานไรงี้อะ"*
 *
 * ⇒ 2 โหมด:
 *    • โหมดปกติ   — คุยได้ทุกเรื่อง แต่ **ไม่แตะข้อมูลงานเลย**
 *    • โหมดระบบ   — เปิดแล้วถึงจะไปอ่านข้อมูลงานจาก Pacred ได้
 *
 * 🔑 คนถามไม่ได้พิมพ์เหมือนกันทุกคน — "PR479 อยู่ชั้นไหน" · "ของ PR479 อยู่ไหน" ·
 *    "หาของ PR479" ต้องได้คำตอบเดียวกัน ⇒ ให้ AI เลือกเครื่องมือเอง (tool calling)
 *
 * 🔒 ข้อมูลงานออกได้เฉพาะ "โหมดระบบ" และเฉพาะคนที่มีสิทธิ์แอปนี้เท่านั้น
 *    (ด่านสิทธิ์อยู่ที่ app-session.js เหมือนแอปอื่น)
 * 🔒 ไม่มีเครื่องมือไหนเขียนฐาน — อ่านอย่างเดียวล้วน
 */

const axios = require("axios");

const GROQ_URL = "https://api.groq.com/openai/v1/chat/completions";
/* 🪤 ภูม 17/12: Jarvis ตอบ "ตอบไม่ได้" ทุกคำถาม — ต้นเหตุคือ Groq ปลดโมเดล
 * llama-3.3-70b-versatile ออกไป เรียกแล้วได้ 404 แล้วโดน catch กลืน
 * ⇒ ใช้ gpt-oss-120b แทน (หยิบเครื่องมือได้ ตอบใน ~0.3 วิ)
 * ⚠️ Groq ปลดโมเดลเป็นระยะ — Jarvis เงียบอีกเมื่อไหร่ เช็ครายชื่อโมเดลก่อนเสมอ */
const MODEL = process.env.JARVIS_MODEL || "openai/gpt-oss-120b";

/* ── เครื่องมือที่ผู้ช่วยหยิบใช้ได้ (เฉพาะโหมดระบบ) ─────────────────── */
const TOOLS = [
  {
    type: "function",
    function: {
      name: "job_status",
      description:
        "ไล่สถานะของลูกค้าหรือของชิ้นหนึ่ง ว่าตอนนี้อยู่ขั้นไหน " +
        "(เข้าโกดังจีน · ออกจากโกดังจีน · ถึงโกดังไทย · ส่งถึงลูกค้าแล้ว) " +
        "ใช้เมื่อคนถามถึงรหัสลูกค้า (เช่น PR847) หรือเลขแทรคกิ้ง " +
        "ไม่ว่าจะถามว่า 'สถานะอะไร' 'อยู่ไหน' 'ถึงไหนแล้ว' 'ของมารึยัง' หรือ 'อยู่ชั้นไหน'",
      parameters: {
        type: "object",
        properties: {
          ask: {
            type: "string",
            description: "ประโยคที่คนถามทั้งประโยค หรือรหัส/เลขแทรคที่ดึงออกมาได้",
          },
        },
        required: ["ask"],
      },
    },
  },
  {
    type: "function",
    function: {
      name: "inbound_today",
      description:
        "ของเข้ากี่คิว/กี่กล่อง/กี่กิโล — แยกเป็นโกดังจีนกับโกดังไทย " +
        "ใช้เมื่อคนถามเป็นภาพรวมรายวัน เช่น 'วันนี้ของเข้ากี่คิว' 'เมื่อวานเข้าเท่าไร' " +
        "'อาทิตย์นี้เข้ากี่คิว' (ไม่มีรหัสลูกค้าในคำถาม)",
      parameters: {
        type: "object",
        properties: {
          days: {
            type: "integer",
            description: "ย้อนหลังกี่วัน รวมวันนี้ — วันนี้=1 · 7 วันล่าสุด=7 (ตั้งต้น 1)",
          },
        },
      },
    },
  },
  {
    type: "function",
    function: {
      name: "warehouse_shelf",
      description:
        "ของอยู่ชั้นไหน/ช่องไหนบนชั้นวางในโกดังไทย " +
        "ใช้เมื่อคนถามว่า 'อยู่ชั้นไหน' 'เก็บไว้ตรงไหน' 'หาของในโกดัง'",
      parameters: {
        type: "object",
        properties: {
          pr: { type: "string", description: "รหัสลูกค้า เช่น PR479 (ไม่ใส่ = เอาทั้งโกดัง)" },
        },
      },
    },
  },
];

const SYSTEM_PACRED =
  "คุณคือ JARVIS ผู้ช่วยส่วนตัวของทีม Pacred (บริษัทนำเข้า-ส่งออก ชิปปิ้ง เคลียร์ศุลกากร)\n" +
  "ตอบเป็นภาษาไทย สุภาพ นิ่งๆ สั้นกระชับ เหมือนผู้ช่วยมืออาชีพ ไม่ต้องทักทายยืดยาว\n" +
  "ตอนนี้ 'เปิดระบบ Pacred' อยู่ — คุณดูข้อมูลงานจริงได้ผ่านเครื่องมือ\n" +
  "เวลาคนถามถึงของหรือลูกค้า ให้เรียกเครื่องมือก่อนเสมอ ห้ามเดาคำตอบเอง\n" +
  "ตอบสั้นๆ เป็นประโยคพูด เพราะคำตอบจะถูกอ่านออกเสียงด้วย — เลี่ยงตารางและสัญลักษณ์เยอะๆ\n" +
  "ถ้าข้อมูลที่ได้ว่างเปล่า ให้บอกตรงๆ ว่าไม่เจอ อย่าแต่งเติม";

const SYSTEM_PLAIN =
  "คุณคือ JARVIS ผู้ช่วยส่วนตัวของทีม Pacred\n" +
  "ตอบเป็นภาษาไทย สุภาพ นิ่งๆ สั้นกระชับ เหมือนผู้ช่วยมืออาชีพ\n" +
  "ตอนนี้ 'ยังไม่เปิดระบบ Pacred' — คุณยังดูข้อมูลงานของบริษัทไม่ได้\n" +
  "ถ้าถูกถามเรื่องของ/ลูกค้า/ตัวเลขงาน ให้บอกว่า 'ต้องเปิดระบบ Pacred ก่อนครับ " +
  "พูดว่าเปิดระบบ หรือกดปุ่มมุมขวาบน' แล้วไม่ต้องเดาตัวเลขใดๆ\n" +
  "เรื่องอื่นๆ นอกงาน ตอบได้ตามปกติ";

/** คำที่แปลว่า "เปิดระบบ" / "ปิดระบบ" — คนพูดได้หลายแบบ */
const ON_WORDS = /(เปิด|ต่อ|เชื่อม)\s*(ระบบ|แพคเรด|pacred|งาน)/i;
const OFF_WORDS = /(ปิด|ตัด|ออกจาก)\s*(ระบบ|แพคเรด|pacred|งาน)/i;

/** สั่งเปิด/ปิดระบบด้วยเสียงไหม — คืน "on" / "off" / null */
function modeCommandOf(text) {
  const t = String(text || "");
  if (OFF_WORDS.test(t)) return "off";
  if (ON_WORDS.test(t)) return "on";
  return null;
}

/* ── ตัวแปลงผลให้ AI อ่านง่าย (ย่อก่อนส่ง ประหยัดโควตา) ──────────── */

function briefJobStatus(d) {
  const j = d && d.jobStatus;
  if (!j || j.ok === false) return { error: (j && j.error) || "อ่านข้อมูลไม่ได้" };
  if (!j.total) return { found: 0, note: j.note || "ไม่เจอในระบบ" };
  return {
    asked: j.asked,
    customer: j.customer,
    total: j.total,
    summary: j.summary,
    latest: (j.pieces || []).slice(0, 8).map((p) => ({
      tracking: p.tracking, boxes: p.boxes, cbm: p.cbm, now: p.now,
      lastDate: (p.steps || []).filter((s) => s.date).slice(-1).map((s) => s.date)[0] || null,
    })),
  };
}

function briefInbound(d) {
  const i = d && d.inbound;
  if (!i) return { error: "อ่านข้อมูลไม่ได้" };
  return {
    day: i.day, days: i.days,
    โกดังจีน: { แทรค: i.china.tracks, กล่อง: i.china.boxes, กิโล: i.china.weightKg, คิว: i.china.cbm },
    โกดังไทย: { แทรค: i.thai.tracks, กล่อง: i.thai.boxes, กิโล: i.thai.weightKg, คิว: i.thai.cbm },
  };
}

function briefWarehouse(d, pr) {
  const w = (d && d.warehouse) || {};
  let rows = Array.isArray(w.rows) ? w.rows : Array.isArray(d && d.rows) ? d.rows : [];
  if (pr) {
    const want = String(pr).toUpperCase();
    rows = rows.filter((r) => String(r.pr || r.userid || "").toUpperCase() === want);
  }
  if (!rows.length) return { found: 0, note: pr ? "ไม่เจอของรหัสนี้บนชั้นวาง" : "ยังไม่มีของบนชั้น" };
  return {
    found: rows.length,
    items: rows.slice(0, 15).map((r) => ({
      pr: r.pr || r.userid || null,
      tracking: r.tracking || null,
      ชั้น: r.shelf || r.slot || r.location || null,
      กล่อง: r.boxes ?? null,
    })),
  };
}

/**
 * สร้างสมอง — ผูกกับ pacredGet ของ index.js
 * @param {(q:string, extra?:object)=>Promise<any>} pacredGet
 */
function createJarvis(pacredGet) {
  const key = () => (process.env.GROQ_API_KEY || "").trim();

  async function runTool(name, args) {
    const a = args || {};
    if (name === "job_status") {
      const d = await pacredGet("job-status", { ask: String(a.ask || "") });
      return briefJobStatus(d);
    }
    if (name === "inbound_today") {
      const d = await pacredGet("inbound", { days: Math.max(1, Math.min(90, Number(a.days) || 1)) });
      return briefInbound(d);
    }
    if (name === "warehouse_shelf") {
      const d = await pacredGet("warehouse");
      return briefWarehouse(d, a.pr);
    }
    return { error: "ไม่รู้จักเครื่องมือนี้" };
  }

  async function groq(body) {
    const r = await axios.post(GROQ_URL, body, {
      headers: { "Content-Type": "application/json", Authorization: "Bearer " + key() },
      timeout: 30000,
    });
    return r.data;
  }

  /**
   * ถาม — คืน { text, used }  (used = ชื่อเครื่องมือที่หยิบใช้ ไว้โชว์บนจอ)
   * @param {string} question  คำถามของคน
   * @param {boolean} pacredOn เปิดระบบ Pacred อยู่ไหม
   * @param {Array} history    บทสนทนาก่อนหน้า [{role,content}] (เอาแค่ 6 ตาล่าสุด)
   */
  async function ask(question, pacredOn, history) {
    if (!key()) return { text: "ยังไม่ได้ตั้งกุญแจ AI ที่เซิร์ฟเวอร์ครับ (GROQ_API_KEY)", used: [] };

    const msgs = [
      { role: "system", content: pacredOn ? SYSTEM_PACRED : SYSTEM_PLAIN },
      ...(Array.isArray(history) ? history.slice(-6) : []),
      { role: "user", content: String(question || "").slice(0, 2000) },
    ];

    try {
      /* โหมดปกติ = ไม่ให้เครื่องมือเลย ⇒ แตะข้อมูลงานไม่ได้แน่นอน */
      if (!pacredOn) {
        const d = await groq({ model: MODEL, messages: msgs, max_tokens: 700, temperature: 0.6 });
        return { text: (d.choices?.[0]?.message?.content || "").trim(), used: [] };
      }

      const first = await groq({
        model: MODEL, messages: msgs, tools: TOOLS, tool_choice: "auto",
        max_tokens: 900, temperature: 0.3,
      });
      const m = first.choices?.[0]?.message || {};
      const calls = m.tool_calls || [];
      if (!calls.length) return { text: (m.content || "").trim(), used: [] };

      /* หยิบเครื่องมือมาใช้ (สูงสุด 3 ชิ้นต่อคำถาม — กันวนไม่จบ) */
      const used = [];
      const toolMsgs = [];
      for (const c of calls.slice(0, 3)) {
        let args = {};
        try { args = JSON.parse(c.function?.arguments || "{}"); } catch { args = {}; }
        let out;
        try { out = await runTool(c.function?.name, args); }
        catch (e) {
          /* 🪤 ภูม 15/12: Jarvis ตอบ "ตอบไม่ได้ ลองใหม่" ลอยๆ ทั้งที่ต้นเหตุคือท่อยังไม่ขึ้นเว็บจริง
             ⇒ ต้องส่งสาเหตุจริงให้ AI เล่าต่อ ไม่ใช่กลืนแล้วบอกคำกลางๆ */
          const st = e?.response?.status;
          const why = st === 404 || st === 400
            ? "ท่อข้อมูลนี้ยังไม่ขึ้นเว็บจริง (รอเดฟรวมงานแล้ว deploy) — บอกคนถามแบบนี้ตรงๆ"
            : st === 401 ? "กุญแจเชื่อมเว็บ Pacred ไม่ตรงกัน (PACRED_API_SECRET)"
            : st === 503 ? "เว็บ Pacred ยังไม่เปิดทางให้บอท"
            : (e && e.message) || "อ่านข้อมูลไม่ได้";
          console.error("[jarvis/tool]", c.function?.name, st || "", why);
          out = { error: why, httpStatus: st || null };
        }
        used.push(c.function?.name);
        toolMsgs.push({ role: "tool", tool_call_id: c.id, content: JSON.stringify(out) });
      }

      const second = await groq({
        model: MODEL,
        messages: [...msgs, m, ...toolMsgs],
        max_tokens: 900, temperature: 0.4,
      });
      return { text: (second.choices?.[0]?.message?.content || "").trim(), used };
    } catch (e) {
      const code = e?.response?.status;
      console.error("[jarvis]", code || "", e?.response?.data?.error?.message || e?.message || e);
      if (code === 401) return { text: "กุญแจ AI ไม่ถูกต้องครับ", used: [] };
      if (code === 429) return { text: "ตอนนี้ถามถี่เกินไป รอสักครู่แล้วลองใหม่ครับ", used: [] };
      /* บอกสาเหตุจริง ไม่ใช่ "ตอบไม่ได้" ลอยๆ — ไม่งั้นต้องมานั่งไล่ทีละชั้น */
      if (code === 404) return { text: "สมอง AI ที่ตั้งไว้ (" + MODEL + ") ถูกผู้ให้บริการเอาออกแล้วครับ — แจ้งทีมพัฒนาเปลี่ยนรุ่น", used: [] };
      if (code === 400) return { text: "ส่งคำถามให้ AI ไม่ผ่านครับ (" + String(e?.response?.data?.error?.message || "").slice(0, 80) + ")", used: [] };
      return { text: "ขออภัยครับ ตอนนี้ตอบไม่ได้ (" + (code ? "รหัส " + code : String(e?.message || "").slice(0, 60)) + ")", used: [] };
    }
  }

  return { ask, modeCommandOf, runTool, TOOLS };
}

module.exports = { createJarvis, modeCommandOf, briefJobStatus, briefInbound, briefWarehouse };
