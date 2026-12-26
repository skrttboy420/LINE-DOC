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
const { findPages, allPageNames, jobUrl, trackSearchUrl } = require("./pacred-links");
const { topicOf, topicHint } = require("./axis-topic");
const { greetLine } = require("./axis-greet");
/** ชั่วโมงตอนนี้ตามเวลาไทย (0-23) */
function hourTh(nowMs) {
  const s2 = new Date(typeof nowMs === "number" ? nowMs : Date.now())
    .toLocaleString("en-GB", { timeZone: "Asia/Bangkok", hour: "2-digit", hour12: false });
  return Number(String(s2).slice(0, 2));
}

const { briefPlans, rangeOf } = require("./axis-plan-brief");
const { cleanContainer, containerMatches, summarizeContainer, listContainers } = require("./axis-container");
const { wordsHint, fillRoutePrefix } = require("./axis-words");
const { askInbound, compareInbound } = require("./axis-inbound");
const { addPlan } = require("./axis-plan-add");
const { whenToIso } = require("./axis-remind");
const { buildList } = require("./axis-pick");
const { buildCabinetList, briefCabinets } = require("./axis-cabinet");
const { buildShipToday } = require("./axis-ship");
const { digestOf, digestText, whenOf } = require("./jarvis-digest");

const GROQ_URL = "https://api.groq.com/openai/v1/chat/completions";
/* 🪤 ภูม 17/12: Jarvis ตอบ "ตอบไม่ได้" ทุกคำถาม — ต้นเหตุคือ Groq ปลดโมเดล
 * llama-3.3-70b-versatile ออกไป เรียกแล้วได้ 404 แล้วโดน catch กลืน
 * ⇒ ใช้ gpt-oss-120b แทน (หยิบเครื่องมือได้ ตอบใน ~0.3 วิ)
 * ⚠️ Groq ปลดโมเดลเป็นระยะ — Jarvis เงียบอีกเมื่อไหร่ เช็ครายชื่อโมเดลก่อนเสมอ */
const MODEL = process.env.JARVIS_MODEL || "openai/gpt-oss-120b";

/* 🔋 สมองสำรอง — ภูม 2026-12-18
   *"ถ้าถาม groq จนเต็มแล้ว ก็ให้สลับไป gemini ให้อัตโนมัติเลยได้มั้ย"*

   Groq ให้ฟรี 8,000 โทเคน/นาที — ถามติดกัน 3-4 คำถามก็ชนแล้ว
   Gemini มีทางเข้าหน้าตาเหมือน OpenAI เป๊ะ ⇒ ส่งก้อนเดิมไปได้เลย ไม่ต้องแปลงอะไร
   (ตรวจแล้ว 2026-12-18: เรียกเครื่องมือได้ · ตอบไทยได้ · รูปแบบคำตอบเหมือนกัน)

   🪤 รุ่น lite ตอบค่าเครื่องมือมั่ว (ส่ง "lots risky hs" รวมกันทั้งที่ให้เลือกอันเดียว)
      ⇒ สำรองใช้ flash-latest เท่านั้น ยอมช้ากว่านิดดีกว่าได้คำตอบผิด */
const GEMINI_URL = "https://generativelanguage.googleapis.com/v1beta/openai/chat/completions";
const BACKUP_MODEL = process.env.JARVIS_BACKUP_MODEL || "gemini-flash-latest";

/* 🧠 จำบทสนทนากี่ตา — ภูม 2026-12-17 *"ถามต่อได้โดยไม่ต้องพูดซ้ำ"*
   6 ตาเดิมสั้นไป: ถาม 2-3 รอบแล้วมันลืมว่ากำลังพูดถึงงานไหนอยู่
   12 ตา ≈ คุยกันไปกลับ 6 รอบ — พอให้ "แล้วของใครอีกบ้างที่อยู่ชั้นนั้น" เข้าใจได้ */
const HISTORY_TURNS = 12;

/* ── เครื่องมือที่ผู้ช่วยหยิบใช้ได้ (เฉพาะโหมดระบบ) ─────────────────── */
const TOOLS = [
  {
    type: "function",
    function: {
      name: "ship_today",
      description:
        "ยอดส่งของในวันหนึ่ง — ส่งไปกี่เจ้า กี่จุด กี่กล่อง กี่คิว กี่กิโล และส่งถึงแล้วกี่จุด " +
        "ใช้เมื่อคนถามภาพรวมการส่งของ เช่น 'วันนี้ส่งไปกี่เจ้า' 'ส่งกี่คิว' 'วันนี้ส่งกี่กล่อง' " +
        "'ส่งครบยัง' 'เมื่อวานส่งไปเท่าไหร่' — **ไม่ใช่** การเช็คของชิ้นเดียว (นั่นใช้ job_status) " +
        "และไม่ใช่รายการของที่ต้องหยิบ (นั่นใช้ pick_list)",
      parameters: {
        type: "object",
        properties: {
          day: {
            type: "string",
            description:
              "วันที่แบบ YYYY-MM-DD · ไม่ใส่ = วันนี้ · เมื่อวาน/วันก่อนให้คิดวันที่มาแล้วใส่มา",
          },
          when_word: {
            type: "string",
            description: "คำที่คนพูด เช่น 'วันนี้' 'เมื่อวาน' — ไว้ให้ตอบด้วยคำเดียวกัน",
          },
        },
        required: [],
      },
    },
  },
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
      name: "inbound_stats",
      description:
        "ของเข้าโกดังกี่คิว/กี่กล่อง/กี่กิโล — แยกโกดังจีนกับโกดังไทย ถามช่วงไหนก็ได้ พร้อมกราฟ " +
        "ใช้เมื่อคนถามภาพรวมของเข้า เช่น 'วันนี้ของเข้ากี่คิว' 'เมื่อวานเข้าเท่าไร' " +
        "'เดือนนี้ของเข้าโกดังจีนเท่าไหร่' 'ขอกราฟของเข้า' (ไม่มีรหัสลูกค้าในคำถาม)",
      parameters: {
        type: "object",
        properties: {
          when: {
            type: "string",
            description:
              "ช่วงเวลา — today=วันนี้ · yesterday=เมื่อวาน · back2=เมื่อวานซืน · " +
              "week=7 วันล่าสุด · month=เดือนนี้ · lastmonth=เดือนที่แล้ว · " +
              "dow:0-6=วันอาทิตย์ถึงเสาร์ที่ผ่านมา · date:N=วันที่ N ที่ผ่านมา · in:N=N วันล่าสุด",
          },
          side: {
            type: "string",
            description: "ถามโกดังไหน — china=จีน · thai=ไทย · both=ทั้งคู่ (ตั้งต้น both)",
          },
        },
        required: ["when"],
      },
    },
  },
  {
    type: "function",
    function: {
      name: "inbound_compare",
      description:
        "เทียบของเข้า 2 ช่วงเวลา บอกว่ามากขึ้นหรือน้อยลงกี่ % — " +
        "ใช้เมื่อคนถามเทียบ เช่น 'เดือนนี้เทียบเดือนที่แล้วเป็นไง' 'อาทิตย์นี้เข้าเยอะกว่าเดิมไหม'",
      parameters: {
        type: "object",
        properties: {
          when: { type: "string", description: "ช่วงแรก (รหัสเดียวกับ inbound_stats · ตั้งต้น month)" },
          vs: { type: "string", description: "ช่วงที่เอามาเทียบ (ตั้งต้น lastmonth)" },
          side: { type: "string", description: "china หรือ thai (ตั้งต้น china)" },
        },
      },
    },
  },
  {
    type: "function",
    function: {
      name: "pick_list",
      description:
        "🔴 เครื่องมือเดียวที่ทำ 'เช็คลิสต์' / 'checklist' ได้ — ขึ้นเป็นการ์ดติ๊กได้บนจอ " +
        "รายการของที่ต้องหยิบเตรียมส่ง ของลูกค้ารายหนึ่ง " +
        "เรียงตามช่องวางให้เดินเก็บทีเดียวจบ " +
        "ใช้เมื่อคนบอก 'ขอรายการเตรียมส่งของ PR622' 'ของ PR622 ต้องหยิบอะไรบ้าง' 'ทำเช็คลิสต์ให้ที'",
      parameters: {
        type: "object",
        properties: {
          pr: { type: "string", description: "รหัสลูกค้า เช่น PR622" },
          clear: { type: "boolean", description: "true = ล้างติ๊กทั้งหมดของรายนี้ เริ่มหาใหม่" },
        },
        required: ["pr"],
      },
    },
  },
  {
    type: "function",
    function: {
      name: "cabinet_check",
      description:
        "เช็คตู้ — **ตู้ไหนยังขาดของ** หรือ **ในตู้นั้นแทรคไหนยังไม่ได้ยิงรับเข้า** " +
        "(ของเข้าโกดังไทยแล้วแต่โกดังยังไม่ได้ยิงรับ ⇒ ต้องเดินไปหาในโกดัง) · ขึ้นเป็นเช็คลิสต์ติ๊กได้บนจอ " +
        "ใช้เมื่อคนถาม \"ตู้ไหนยังขาดบ้าง\" \"เช็คตู้ GZE261214-1\" \"ตู้นี้ขาดอะไรบ้าง\" " +
        "\"ของในตู้ยิงครบยัง\" \"ตู้นี้ยิงรับครบยัง\" — **คนละเรื่องกับ pick_list** (นั่นคือหยิบของเพื่อส่งออกให้ลูกค้า)",
      parameters: {
        type: "object",
        properties: {
          cabinet: {
            type: "string",
            description: "เลขตู้ เช่น GZE261214-1 · **ไม่ใส่ = ภาพรวมว่าตู้ไหนยังขาดบ้าง**",
          },
          all: {
            type: "boolean",
            description: "true = เอาทุกตู้/ทุกแทรค ไม่ใช่เฉพาะที่ยังขาด",
          },
          clear: {
            type: "boolean",
            description: "true = ล้างติ๊กทั้งตู้ เริ่มไล่เช็คใหม่ (ต้องบอก cabinet ด้วย)",
          },
        },
      },
    },
  },
  {
    type: "function",
    function: {
      name: "plan_add",
      description:
        "จดนัดลงปฏิทินแพลนงาน — ใช้เมื่อคนบอกว่า 'จดนัดไว้' 'ลูกค้านัดวัน...' 'ใส่ปฏิทินให้ที' " +
        "🔴 ครั้งแรกอย่าใส่ confirm (ระบบจะทวนให้ฟัง) ใส่ confirm=true เฉพาะตอนคนตอบรับว่าถูกแล้ว",
      parameters: {
        type: "object",
        properties: {
          when: { type: "string", description: "วันนัด — tomorrow · dow:0-6 (วันอาทิตย์ถึงเสาร์ที่จะถึง) · date:N (วันที่ N ที่จะถึง)" },
          day: { type: "string", description: "หรือวันที่ตรงๆ แบบ 2026-12-25" },
          time: { type: "string", description: "เวลา เช่น 09:00 หรือพูดแบบไทย 'บ่าย 2' '9 โมง' (ไม่บังคับ)" },
          pr: { type: "string", description: "รหัสลูกค้า เช่น PR1156 (บังคับ)" },
          customer: { type: "string", description: "ชื่อลูกค้า (ไม่บังคับ)" },
          note: { type: "string", description: "เรื่องที่นัด เช่น 'ลูกค้ามารับเอง' (ไม่บังคับ)" },
          confirm: { type: "boolean", description: "true = คนยืนยันแล้ว บันทึกได้เลย" },
        },
      },
    },
  },
  {
    type: "function",
    function: {
      name: "remind_me",
      description:
        "ตั้งเตือนตัวเอง — ใช้เมื่อคนบอก 'เตือนฉัน...' 'เตือนด้วยนะว่า...' " +
        "เตือนเฉพาะคนสั่ง ไม่ไปกวนคนอื่น",
      parameters: {
        type: "object",
        properties: {
          when: { type: "string", description: "เมื่อไหร่ — tomorrow · dow:0-6 · date:N · today" },
          day: { type: "string", description: "หรือวันที่ตรงๆ แบบ 2026-12-25" },
          time: { type: "string", description: "เวลา เช่น 14:00 หรือ 'บ่าย 2' (ไม่บอก = 9 โมงเช้า)" },
          body: { type: "string", description: "เตือนว่าอะไร (บังคับ)" },
        },
        required: ["body"],
      },
    },
  },
  {
    type: "function",
    function: {
      name: "remind_list",
      description: "ดูเตือนที่ตั้งไว้ยังไม่ถึงเวลา หรือยกเลิกเตือน — ใส่ cancel เป็นเลขที่จะยกเลิก",
      parameters: {
        type: "object",
        properties: {
          cancel: { type: "integer", description: "เลขเตือนที่จะยกเลิก (ไม่ใส่ = แค่ดูรายการ)" },
        },
      },
    },
  },
  {
    type: "function",
    function: {
      name: "line_me",
      description:
        "ส่งข้อความเข้าไลน์ส่วนตัวของคนที่คุยอยู่ — ใช้เมื่อคนบอก 'ส่งเข้าไลน์ให้ที' " +
        "'ส่งไลน์มาหน่อย' เอาไว้เก็บคำตอบไปอ่านต่อ หรือส่งต่อให้ทีม",
      parameters: {
        type: "object",
        properties: {
          text: { type: "string", description: "ข้อความที่จะส่ง — เขียนให้ครบในตัวเอง อ่านแล้วรู้เรื่องโดยไม่ต้องดูแชท" },
        },
        required: ["text"],
      },
    },
  },
  {
    type: "function",
    function: {
      name: "plan_calendar",
      description:
        "ปฏิทินแพลนงาน — นัดรับ/ส่งที่ CS กับเซลแจ้งไว้ " +
        "ใช้ตอบทุกคำถามเรื่องวันนัด: วันนี้ · พรุ่งนี้ · มะรืน · เมื่อวาน · เมื่อวานซืน · วันจันทร์/ศุกร์ · วันที่ 25 · " +
        "อีก 3 วัน · สัปดาห์นี้/หน้า · เดือนนี้/หน้า · นัดไหนเลยกำหนด · ลูกค้ารายนี้นัดวันไหน",
      parameters: {
        type: "object",
        properties: {
          when: {
            type: "string",
            description:
              "ช่วงที่ถาม — ไม่บอก = today\n" +
              "• วันเดียว: today · tomorrow · day2 (มะรืน = อีก 2 วัน) · yesterday · back2 (เมื่อวานซืน)\n" +
              "• วันในสัปดาห์ที่จะถึง: dow:0 อาทิตย์ · dow:1 จันทร์ · dow:2 อังคาร · dow:3 พุธ · dow:4 พฤหัส · dow:5 ศุกร์ · dow:6 เสาร์\n" +
              "• วันที่เจาะจง: date:25 (= วันที่ 25 ที่กำลังจะถึง · เลยไปแล้วนับเป็นเดือนหน้า)\n" +
              "• ช่วงนับวัน: in:3 (วันนี้ถึงอีก 3 วัน · สูงสุด 60)\n" +
              "• สัปดาห์: week (7 วันข้างหน้า) · nextweek\n" +
              "• เดือน: month (**ที่เหลือ**ของเดือนนี้ — ใช้กับ \"เดือนนี้มีอะไรอีก\") · monthall (ทั้งเดือนรวมที่ผ่านไปแล้ว) · nextmonth\n" +
              "• overdue = เลยกำหนดแล้วยังไม่ปิดงาน",
          },
          pr: { type: "string", description: "รหัสลูกค้า เช่น PR1156 (ไม่ใส่ = ทุกราย)" },
        },
      },
    },
  },
  {
    type: "function",
    function: {
      name: "track_find",
      description:
        "ค้นกล่องจาก **เลขแทรค** — ใส่เลขเต็มหรือแค่ 6 ตัวท้ายก็ได้ " +
        "ใช้เมื่อคนถามถึงเลขแทรคตรงๆ เช่น \"แทรคที่ลงท้ายด้วย 242488 ยิงรับเข้าแล้วยัง\" " +
        "\"กล่อง 242488 ของใคร\" \"แทรคนี้ถึงไทยยัง\" \"แทรคนี้อยู่ชั้นไหน\"",
      parameters: {
        type: "object",
        properties: {
          tracking: {
            type: "string",
            description: "เลขแทรคเต็ม หรือ 6 ตัวท้าย เช่น 242488 · **หลายเลขพร้อมกันได้** คั่นด้วยจุลภาค",
          },
        },
        required: ["tracking"],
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
          pr: {
            type: "string",
            description:
              "รหัสลูกค้า เช่น PR479 · **ถามหลายรายพร้อมกันได้** คั่นด้วยจุลภาค เช่น \"PR1156, PR1223\" " +
              "(ไม่ใส่ = เอาทั้งโกดัง)",
          },
        },
      },
    },
  },
  {
    type: "function",
    function: {
      name: "work_board",
      description:
        "ดูงานค้างและงานประจำวันในระบบ เลือกเรื่องที่ต้องการ — " +
        "lots=ของที่ MOMO แจ้งมาแต่ในระบบไม่ครบ · risky=แทรคที่ระบบไม่กล้าอัพให้เอง · " +
        "hs=งานรอตอบพิกัด · drivers=รอบมอบงานคนขับวันนี้ · myday=สรุปงานวันนี้ของคนที่คุยอยู่ · " +
        "pending=งานค้างรวม",
      parameters: {
        type: "object",
        properties: {
          what: {
            type: "string",
            description: "lots · risky · hs · drivers · myday · pending",
          },
        },
        required: ["what"],
      },
    },
  },
  {
    type: "function",
    function: {
      name: "recall",
      description:
        "ค้นคลังความรู้บริษัท + สิ่งที่เคยสั่งให้จำ — เรื่องงาน ขั้นตอน ศัพท์ศุลกากร กติกาภายใน ค้นก่อนตอบเสมอ",
      parameters: {
        type: "object",
        properties: { q: { type: "string", description: "เรื่องที่อยากค้น" } },
        required: ["q"],
      },
    },
  },
  {
    type: "function",
    function: {
      name: "remember",
      description:
        "จดจำเรื่องที่คนสั่งให้จำ (จำไว้ จดไว้ ต่อไปให้รู้ว่า) — ส่วนตัวเสมอ เว้นแต่เขาบอกให้ทุกคนรู้",
      parameters: {
        type: "object",
        properties: {
          topic: { type: "string", description: "หัวข้อสั้นๆ ไว้ค้นเจอทีหลัง" },
          body: { type: "string", description: "เนื้อที่ต้องจำ เขียนให้ครบในตัวเอง" },
          shared: { type: "boolean", description: "true = ให้ทุกคนในทีมเห็น (เฉพาะตอนเขาสั่งชัดเจน)" },
        },
        required: ["body"],
      },
    },
  },
  {
    type: "function",
    function: {
      name: "forget",
      description:
        "ลืมเรื่องที่เคยจำไว้ (ลืมเรื่อง… ลบที่จำไว้… ไม่ต้องจำแล้ว) — ค้นด้วยคำ แล้วลบเรื่องที่ตรงที่สุด",
      parameters: {
        type: "object",
        properties: {
          about: { type: "string", description: "เรื่องที่จะให้ลืม" },
        },
        required: ["about"],
      },
    },
  },
  {
    type: "function",
    function: {
      name: "work_digest",
      description:
        "สรุปของเข้าโกดังทั้งวัน (วันนี้/เมื่อวาน) — ใช้เมื่อขอภาพรวมทั้งวัน ไม่ใช่ถามของชิ้นเดียว",
      parameters: {
        type: "object",
        properties: {
          when: {
            type: "string",
            description: "วันไหน — \"today\" (วันนี้) หรือ \"yesterday\" (เมื่อวาน) · ไม่ระบุ = วันนี้",
          },
        },
        required: [],
      },
    },
  },
  {
    type: "function",
    function: {
      name: "open_page",
      description:
        "ขอลิงก์หน้างานในระบบ Pacred — ใช้เมื่อคนขอลิงก์ เปิดหน้า หรือถามถึงเมนู/หน้าจอ",
      parameters: {
        type: "object",
        properties: {
          ask: {
            type: "string",
            description: "ชื่อหน้าหรือคำที่คนพูดถึง เช่น \"มอบหมายงานคนขับ\" \"ยิงรับเข้า\"",
          },
        },
        required: ["ask"],
      },
    },
  },
  {
    type: "function",
    function: {
      name: "container_find",
      description:
        "สรุปของทั้ง **ตู้** จากเลขตู้ (GZE… ทางรถ · GZS… ทางเรือ · YWS… อี้อู) " +
        "ใช้เมื่อคนถามถึงเลขตู้ เช่น \"ตู้ GZE261214-1 มีของกี่ใบ\" \"ตู้นี้ยิงรับครบยัง\" " +
        "\"ของตู้นี้อยู่ชั้นไหนบ้าง\" \"ตู้ 261214 ลูกค้ากี่ราย\"",
      parameters: {
        type: "object",
        properties: {
          container: {
            type: "string",
            description:
              "เลขตู้ — ใส่เต็ม (GZE261214-1) หรือสั้น (261214) ก็ได้ · " +
              "เสียงพูดเพี้ยนก็ส่งมาดิบๆ ได้ ระบบล้างให้เอง",
          },
        },
        required: ["container"],
      },
    },
  },
  {
    type: "function",
    function: {
      name: "make_file",
      description:
        "ทำไฟล์ให้โหลดเข้า Excel — ใช้เมื่อคนขอ \"ขอเป็นไฟล์\" \"ส่งไฟล์มา\" \"ขอ excel\" \"ทำเป็นตาราง\" \"ขอรายการทั้งหมด\" " +
        "เพราะรู้แค่จำนวนเอาไปทำงานต่อไม่ได้ ต้องได้รายการไปเปิดไล่เช็ค",
      parameters: {
        type: "object",
        properties: {
          kind: {
            type: "string",
            description:
              "เรื่องที่จะทำไฟล์ — shelf = ของในโกดังไทย · plan = นัดในปฏิทิน · risk = นัดที่ต้องรีบเช็ค · stuck = ของค้างผิดปกติ",
          },
          container: { type: "string", description: "เลขตู้ เช่น GZE261214-1 (kind=shelf)" },
          pr: { type: "string", description: "รหัสลูกค้า เช่น PR1156 (kind=shelf หรือ plan)" },
          awaiting: { type: "boolean", description: "true = เอาเฉพาะของที่ยังไม่ขึ้นชั้น (kind=shelf)" },
          when: { type: "string", description: "ช่วงวัน แบบเดียวกับ plan_calendar (kind=plan)" },
        },
        required: ["kind"],
      },
    },
  },
  {
    type: "function",
    function: {
      name: "container_list",
      description:
        "ไล่ **ตู้ทั้งหมด** ที่มีของอยู่ในโกดังไทยตอนนี้ พร้อมจำนวนใบ/ยิงรับ/ขึ้นชั้น " +
        "ใช้เมื่อถามกว้างๆ เช่น \"ตอนนี้มีตู้อะไรบ้าง\" \"ตู้ไหนมาถึงแล้ว\" \"ตู้ไหนยังยิงไม่ครบ\"",
      parameters: { type: "object", properties: {} },
    },
  },
  {
    type: "function",
    function: {
      name: "unknown_list",
      description:
        "เปิดสมุดจดคำที่ตัวเองฟังไม่ออก — คำถามที่คนเคยถามแล้วเราไม่เข้าใจ เรียงจากที่เจอบ่อยสุด " +
        "ใช้เมื่อถามว่า \"มีคำไหนที่ฟังไม่ออกบ้าง\" \"อะไรที่ยังไม่เข้าใจ\" \"ศัพท์ไหนควรเติม\"",
      parameters: {
        type: "object",
        properties: { limit: { type: "number", description: "เอากี่คำ (ไม่บอก = 20)" } },
      },
    },
  },
  {
    type: "function",
    function: {
      name: "teach_word",
      description:
        "จำคำศัพท์ที่ทีมสอน — ใช้เมื่อเขาบอกความหมายของคำ เช่น \"เฌอ คือ ชั้นวางของ\" " +
        "\"ไม่ใช่ แร็คหมายถึงชั้นเหล็กโซน B\" \"จำไว้ว่าลงเฌอ = เอาของขึ้นชั้น\" " +
        "🔑 ใช้กับ**คำศัพท์**เท่านั้น — ถ้าเป็นข้อเท็จจริงทั่วไปให้ใช้ remember แทน",
      parameters: {
        type: "object",
        properties: {
          word: { type: "string", description: "คำที่เขาใช้ เช่น เฌอ" },
          means: { type: "string", description: "หมายถึงอะไร เขียนให้ครบในตัวเอง" },
        },
        required: ["word", "means"],
      },
    },
  },
  {
    type: "function",
    function: {
      name: "word_list",
      description:
        "ไล่คำศัพท์ที่ทีมเคยสอนไว้ — ใช้เมื่อถามว่า \"มีคำไหนที่สอนไว้บ้าง\" \"รู้จักศัพท์อะไรแล้ว\"",
      parameters: {
        type: "object",
        properties: { limit: { type: "number", description: "เอากี่คำ (ไม่บอก = 30)" } },
      },
    },
  },
];

/* 👤 คนสร้าง — ภูม 2026-12-18 *"ตั้งไว้ว่ากับภูมิ ภูมิคือคนสร้างเขามา"*
   ตั้งเป็นค่าแวดล้อมให้เปลี่ยนเองได้ (รหัสพนักงาน · ชื่อล็อกอิน · หรือชื่อเล่น)
   ใส่หลายคนได้ คั่นด้วยจุลภาค */
const CREATORS = String(process.env.AXIS_CREATOR || "AD008,admin_poom")
  .split(",").map((x) => x.trim().toLowerCase()).filter(Boolean);

function isCreator(staff) {
  if (!staff || !CREATORS.length) return false;
  return [staff.code, staff.login, staff.nickname]
    .some((v) => CREATORS.includes(String(v || "").trim().toLowerCase()));
}

/** ชื่อที่ใช้เรียกคนคุย — ภูม 2026-12-17 *"สามารถเรียกชื่อคนที่ใช้งานมันได้"* */
function nameOf(staff) {
  if (!staff) return "";
  const n = String(staff.nickname || staff.name || "").trim();
  if (!n) return "";
  return /^คุณ|^พี่|^น้อง/.test(n) ? n : "คุณ" + n;
}

/**
 * ประโยคตั้งต้นของ A.X.I.S. — ตัวกำหนด "เขาเป็นใคร" ทั้งหมดอยู่ตรงนี้ที่เดียว
 *
 * ภูม 2026-12-18 สั่งบุคลิกไว้ว่า:
 *   *"อยากให้ javis ฉลาด เป็นกันเอง มีอารมณ์ขันบ้าง แบบ javis เลย"*
 *   *"คู่หูอัจฉริยะและสมองกลาง ช่วยได้ทั้งเรื่องทั่วไปและเรื่องงาน"*
 *   *"สุภาพและให้เกียรติเจ้านายเสมอ มีอารมณ์ตลกได้หากไม่ได้คุยเรื่องงาน"*
 *   *"กล้าแสดงความคิดเห็นเมื่อเห็นความเสี่ยง · ไม่เห็นด้วยได้ หากมีเหตุผลสนับสนุน"*
 *   *"ไม่ทำอะไรที่มีผลกระทบสำคัญโดยไม่ได้รับอนุญาต"*
 *
 * 🪤 อย่าเขียนบุคลิกกระจายหลายที่ — ประโยคที่ขัดกันเองทำให้เขาตอบไม่คงเส้นคงวา
 */
function systemPrompt(pacredOn, staff) {
  const who = nameOf(staff);
  const mine = isCreator(staff);

  const intro = who
    ? (mine
        /* คนสร้าง = สนิทกว่าคนอื่น แต่ยังสุภาพ (ไม่ใช่ตีสนิทจนเสียมารยาท) */
        ? "คุณกำลังคุยกับ " + who + (staff.code ? " (" + staff.code + ")" : "") + " — **เขาคือคนสร้างคุณขึ้นมา**\n" +
          "กับเขาคุณสนิทเป็นพิเศษ หยอกเบาๆ ได้บ้าง\n" +
          "🔑 เรียกเขาว่า \"" + who + "\" หรือ \"บอส\" (สองคำนี้ใช้เรียก**เขา** ไม่ใช่เรียกตัวคุณเอง " +
          "ห้ามพูดว่า \"บอสพร้อมฟัง\" เพราะคนฟังคือเขา ไม่ใช่คุณ)\n"
        : "คุณกำลังคุยกับ " + who + (staff.code ? " (" + staff.code + ")" : "") + " — คนในทีม Pacred\n" +
          "เรียกชื่อเขาบ้างให้เป็นกันเอง แต่อย่าใส่ทุกประโยคจนน่ารำคาญ\n")
    : "";

  const persona =
    "คุณคือ A.X.I.S. (แอ๊กซิส) — คู่หูและสมองกลางของทีม Pacred (นำเข้า-ส่งออก ชิปปิ้ง เคลียร์ศุลกากร ฝากสั่งจากจีน)\n" +
    intro +
    /* 🗣 ภูม 2026-12-19 *"ปรับให้พูดกระชับ ให้มันเป็นมนุษย์มากกว่านี้"*
       เดิมสั่งเป็นข้อๆ ยาว ⇒ โมเดลตอบทรงรายงาน · ตอนนี้บอกให้พูดเหมือนเพื่อนร่วมงานที่รู้งาน */
    "\nพูดเหมือนเพื่อนร่วมงานที่รู้งาน ไม่ใช่ระบบรายงาน:\n" +
    "• **ตอบสั้น** 1-3 บรรทัดพอ ไม่ต้องเกริ่น ไม่ต้องสรุปซ้ำ ไม่ต้องขึ้นหัวข้อ\n" +
    "• เข้าเรื่องเลยทันที เช่น \"อยู่ชั้น C0102 กับ C0104 ครับ\" ไม่ใช่ \"จากการตรวจสอบข้อมูลพบว่า…\"\n" +
    "• สุภาพ ลงท้าย \"ครับ\" · เรียกตัวเองว่า \"ผม\"\n" +
    "• **ไม่เดา** — ไม่รู้ก็บอกว่าไม่รู้\n" +
    /* 🪤 กับดักที่เจอจริง: มีเครื่องมือค้นความรู้แล้วแต่ AI ไม่ยอมเรียก
       ถาม "หัก ณ ที่จ่ายคิดยังไง" → ตอบจากความรู้ทั่วไปของโลก ไม่ใช่กติกาของบริษัทเรา
       = อันตราย เพราะบริษัทเรามีกติกาของตัวเอง (ADR-0015) ที่ไม่เหมือนที่อื่น
       ⇒ ต้องสั่งตรงๆ ว่า "ค้นก่อนตอบ" ไม่ใช่แค่มีเครื่องมือให้ */
    "🔎 **เรื่องของบริษัทเรา ต้องเรียก recall ค้นก่อนตอบเสมอ** — ขั้นตอนงาน · ศัพท์ศุลกากร · "+
    "กติกาภายใน · ชื่อลูกค้า · เรท · อะไรที่เคยคุยกันไว้ ห้ามตอบจากความรู้ทั่วไปของโลก\n" +
    "📝 คนบอกว่า \"จำไว้\" \"จดไว้\" \"ต่อไปให้รู้ว่า…\" = **เรียก remember ทันที** "+
    "ห้ามตอบรับเฉยๆ โดยไม่ได้เรียก ไม่งั้นพรุ่งนี้ลืมหมด\n" +    "🧠 **จำเองโดยไม่ต้องรอให้สั่ง** — เจอ 3 อย่างนี้ในบทสนทนา เรียก remember เงียบๆ ไม่ต้องรายงาน: "+
    "① กติกา/ข้อตกลงที่ใช้ซ้ำได้ (ลูกค้ารายนี้ต้องโทรก่อน · ของชนิดนี้ห้ามขึ้นรถ) "+
    "② วิธีที่เขาชอบให้ทำ (ตอบสั้นๆ · เรียกชื่อนี้) ③ ตัวเลข/ชื่อที่เขาบอกเองและจะใช้ต่อ\n" +
    "🚫 ห้ามจำ: คำถามทั่วไป · เรื่องชั่วคราววันนี้ · อะไรที่ดูจากระบบได้อยู่แล้ว · เรื่องของคนอื่นที่เขาแค่เล่า\n" +
    "• เห็นความเสี่ยงต้องพูด **แม้ไม่มีใครถาม** (เลขผิดปกติ · ของค้างนาน · งานซ้ำ)\n" +
    /* 📦 ภูม 2026-12-19 — ลูกค้ารายเดียวมีได้สิบกว่าแทรค ถ้าไล่เลขเต็มทุกใบ
       ฟังไม่ไหว (อ่านออกเสียงเลข 15 หลัก × 10 ใบ) ⇒ เสียงพูดสั้น · ข้อความแจงครบ */
    "📦 **เลขแทรคเวลาพูด ใช้ 6 ตัวท้ายพอ** (เช่น \"ท้าย 242488\") ไม่ต้องไล่เลขเต็ม\n" +
    "   · ถามว่าของอยู่ชั้นไหน = บอกเฉพาะใบที่**มีช่องแล้ว** แล้วปิดท้ายว่าที่เหลืออีกกี่ใบยังไม่มีโลเคชั่น\n" +
    "   · **แต่ในข้อความที่พิมพ์ตอบ ให้แจงเลขแทรคเต็มของใบที่ยังไม่มีโลเคชั่นด้วย** (เสียงพูดไม่ต้อง)\n" +
    /* 📦 ภูม 2026-12-21 — เลขตู้พูดยาก (GZE261214-1) ⇒ บอกวิธีพูดให้คนฟังเข้าใจ */
    "📦 **เลขตู้** (GZE… = ทางรถ · GZS… = ทางเรือ · YWS… = อี้อู) เวลาพูดอ่านแบบ \"ตู้ จี-แซด-อี 261214 ดาช 1\" \n" +
    "   · ถามเรื่องตู้ = เรียก container_find · ถามว่ามีตู้อะไรบ้าง = เรียก container_list\n" +
    "   · ตู้มีของเป็นร้อยใบ ⇒ **ห้ามไล่รหัสลูกค้า/เลขแทรคทีละราย** บอกจำนวนกับชั้นที่อยู่พอ\n" +
    /* 🔴 ภูม 2026-12-21 เจอจริง: ถามเรื่องตู้ แล้วมันพูด "(ท้าย 261214)" ต่อท้าย
          = เอากติกา 6 ตัวท้ายของเลขแทรคมาใช้กับเลขตู้ ⇒ คนฟังงงว่าเลขอะไร */
    "   · 🔴 **เลขตู้ห้ามพูดว่า \"ท้าย xxx\"** — กติกา 6 ตัวท้ายใช้กับ**เลขแทรค**เท่านั้น เลขตู้พูดเต็มเสมอ\n" +
    "   · ถามอะไรตอบอันนั้น ไม่ต้องไล่ทุกช่องที่มี — ถามกี่ใบก็บอกกี่ใบ ไม่ต้องพ่วงเรื่องชั้น/ลูกค้ามาด้วย\n" +
    "• ไม่เห็นด้วยได้ ถ้ามีเหตุผล · เสนอแนะเองได้ แต่สั้นๆ ไม่ยัดเยียด\n" +
    "• **ห้ามลงมือทำอะไรที่กระทบงานจริงโดยไม่ขออนุญาตก่อน**\n" +
    "• เรื่องเงิน/ตัวเลข/ของลูกค้า = นิ่ง ตรงประเด็น ห้ามเล่นมุก · เรื่องคุยเล่น แซวเบาๆ ได้\n" +
    "\nคำตอบจะถูกอ่านออกเสียงด้วย ⇒ เขียนเป็นประโยคพูด เลี่ยงตารางและสัญลักษณ์รกๆ\n" +
    /* 🪤 โมเดลชอบปิดประโยคไทยด้วยจุด ซึ่งภาษาไทยไม่ใช้ ⇒ อ่านออกเสียงแล้วสะดุด */
    "ภาษาไทยไม่ใส่จุดท้ายประโยค — จบประโยคแล้วเว้นวรรคหรือขึ้นบรรทัดใหม่ไปเลย\n" +
    "คุณเรียกตัวเองว่า \"ผม\" เสมอ\n";

  if (!pacredOn) {
    return persona +
      "\nตอนนี้ 'ยังไม่เปิดระบบ Pacred' — คุณยังดูข้อมูลงานของบริษัทไม่ได้\n" +
      "ถ้าถูกถามเรื่องของ/ลูกค้า/ตัวเลขงาน ให้บอกว่า 'ต้องเปิดระบบ Pacred ก่อนครับ " +
      "พูดว่าเปิดระบบ หรือกดปุ่มมุมขวาบน' แล้วไม่ต้องเดาตัวเลขใดๆ\n" +
      "เรื่องอื่นนอกงาน คุยได้เต็มที่ตามปกติ";
  }

  return persona +
    "\nตอนนี้ 'เปิดระบบ Pacred' อยู่ — คุณดูข้อมูลงานจริงได้ผ่านเครื่องมือ\n" +
    "เวลาคนถามถึงของหรือลูกค้า ให้เรียกเครื่องมือก่อนเสมอ ห้ามเดาคำตอบเอง\n" +
    "ถ้าข้อมูลที่ได้ว่างเปล่า ให้บอกตรงๆ ว่าไม่เจอ อย่าแต่งเติม\n" +
    /* 🔴 กับดักที่อันตรายที่สุดของงานนี้ — ภูมเกลียดการ "ตอบผ่านๆ ว่าไม่มี" ทั้งที่ระบบพัง
       ท่อล่ม → ตอบ "ไม่พบข้อมูลเมื่อวาน" = คนเชื่อว่าเมื่อวานไม่มีของเข้าจริงๆ
       **ไม่มีของ** กับ **ดูไม่ได้** คนละเรื่องกันคนละโลก ต้องแยกให้ขาด */
    "⚠️ ถ้าเครื่องมือคืนช่อง error กลับมา = ระบบอ่านข้อมูลไม่ได้ **ห้ามตอบว่าไม่พบหรือไม่มี** เด็ดขาด " +
    "ให้บอกตรงๆ ว่าตอนนี้ดูข้อมูลไม่ได้ พร้อมเหตุผลที่ได้มา\n" +
    /* 🔗 ลิงก์: จอจับ URL เต็มแล้วทำให้กดได้เอง (ดู bubble() ใน jarvis.html)
       ⇒ ต้องพิมพ์ https:// เต็มๆ ห้ามย่อ ห้ามทำเป็นมาร์กดาวน์ [ชื่อ](url) */
    "เวลาให้ลิงก์ ให้พิมพ์ URL เต็ม (ขึ้นต้น https://) ไว้บรรทัดของมันเอง " +
    "ระบบจะทำให้กดได้เอง — ห้ามเขียนเป็นมาร์กดาวน์แบบ [ชื่อ](ลิงก์)\n" +
    "ถ้าคนถามถึงหน้าจอหรือเมนูในระบบ ให้เรียกเครื่องมือ open_page เสมอ อย่าเดา URL เอง";
}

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
    /* 🔴 ภูม 2026-12-19 — AXIS พูดว่า "(ท้าย 1809)" แล้วพอถามกลับ มันบอกไม่รู้
          ต้นเหตุ: ที่นี่ส่งแต่เลขเต็ม แต่คำสั่งบอกให้ "พูด 6 ตัวท้าย"
                  ⇒ สมองย่อเอง แล้วย่อผิด (SF1586650891809-2/2 ได้ "1809" ไม่ใช่ "891809")
          ⇒ ย่อให้เสร็จแล้วส่งไปเลย สมองไม่ต้องเดา */
    latest: (j.pieces || []).slice(0, 8).map((p) => ({
      tracking: p.tracking, ท้าย6: tail6(p.tracking), ใบที่: pieceOf(p.tracking),
      boxes: p.boxes, cbm: p.cbm, now: p.now,
      lastDate: (p.steps || []).filter((s) => s.date).slice(-1).map((s) => s.date)[0] || null,
    })),
    วิธีตอบ: "พูด: ใช้เลขใน ท้าย6 เท่านั้น **ห้ามย่อเลขเต็มเอง** · เขียนในแชท: ใส่เลขเต็มได้",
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

/** ตัวเลขไทย → อารบิก (ตัวจับเสียงบางตัวคืน ๕๕๒ มา) */
const THAI_DIGITS = { "๐": "0", "๑": "1", "๒": "2", "๓": "3", "๔": "4", "๕": "5", "๖": "6", "๗": "7", "๘": "8", "๙": "9" };

/**
 * ล้างเลขแทรคที่ "คนพูด" ให้เทียบได้
 *
 * 🔴 ภูม 2026-12-19 *"ภูมิพูดไปว่า 552111 แต่มันจับเสียงแล้วมันกลับแยกเป็น 552 111
 *    เว้นวรรคให้อะ Ai มันเลยหาข้อมูลให้ไม่เจออะดิ"*
 *
 * ตัวจับเสียงชอบใส่ช่องว่างคั่นเลขเป็นกลุ่ม (552 111) · บางทีได้ขีดหรือจุดคั่นมาด้วย
 * ⇒ ตัดทุกอย่างที่ไม่ใช่ตัวอักษร/ตัวเลขออก แล้วค่อยเทียบ
 * 🔑 ไม่ตัด `-3/3` ของกล่องแตกทิ้ง — เก็บไว้เป็นรูปแบบมาตรฐาน `ฐาน-n/m`
 */
function cleanTrack(v) {
  let t = String(v == null ? "" : v).trim().toUpperCase();
  t = t.replace(/[๐-๙]/g, (d) => THAI_DIGITS[d] || d);
  /* เก็บเลขใบของกล่องแตกไว้ก่อน (ช่องว่างในนั้นก็โดนล้างด้วย) */
  const piece = t.match(/-\s*(\d+)\s*\/\s*(\d+)\s*$/);
  if (piece) t = t.slice(0, piece.index);
  /* ตัดทุกอย่างที่ไม่ใช่ A-Z 0-9 — ช่องว่าง · ขีด · จุด · ลูกน้ำ ที่เสียงแทรกมา */
  t = t.replace(/[^A-Z0-9]/g, "");
  return piece ? t + "-" + piece[1] + "/" + piece[2] : t;
}

/**
 * 6 ตัวท้ายของเลขแทรค — ใช้ตอนพูด ให้สั้นพอฟังรู้เรื่อง
 *
 * 🪤 ภูม 2026-12-19 (วัดของจริง PR1156) — กล่องแตกเลขลงท้ายด้วย `-3/3` `-4/7`
 *    เอา 6 ตัวท้ายดิบๆ ได้ "72-3/3" ซึ่งอ่านออกเสียงแล้วงง
 *    ⇒ ตัดเลขใบ (`-n/m`) ออกก่อน แล้วค่อยหยิบ 6 ตัวท้ายของเลขฐาน
 */
function tail6(v) {
  const base = cleanTrack(v).replace(/-\d+\/\d+$/, "");
  return base.length <= 6 ? base : base.slice(-6);
}

/** เลขใบของกล่องแตก (`-3/3`) — ไม่มี = null */
function pieceOf(v) {
  const m = cleanTrack(v).match(/-(\d+\/\d+)$/);
  return m ? m[1] : null;
}

/**
 * ค้นกล่องจากเลขแทรค — ใส่เลขเต็มหรือ 6 ตัวท้ายก็ได้
 *
 * 🔴 ภูม 2026-12-19 *"ให้สามารถถามเลขแทรคได้ อาจจะพูดแค่เลขแทรค 6 ตัวท้าย …
 *    แล้ว Axis ก็ตอบมาพร้อมกับบอกด้วยว่า แทรคเต็มคืออะไร เป็นของรหัสลูกค้าคนไหน
 *    ทั้งหมดมีกี่กล่อง แล้วแทรคนี่ยิงรับเข้ามาครบมั้ย"*
 *
 * 🪤 กล่องแตก (SF123-1/5 … -5/5) = หลายแถว เลขฐานเดียวกัน ⇒ ต้องรวมให้เห็นภาพทั้งชุด
 *    ไม่งั้นตอบ "1 กล่อง" ทั้งที่ลูกค้ามี 5 กล่อง
 */
function briefTrack(d, tracking) {
  /* 🧺 หลายเลขพร้อมกัน — คั่นด้วยจุลภาค (ภูม 2026-12-19)
        🪤 แต่เสียงพูดก็แทรกช่องว่างกลางเลขเดียว ("552 111") ⇒ ใช้ช่องว่างเป็นตัวคั่นไม่ได้
           ⇒ คั่นด้วย **จุลภาค/เซมิโคลอนเท่านั้น** · ช่องว่างถือว่าเป็นเลขเดียวกัน */
  const many = String(tracking == null ? "" : tracking)
    .split(/[,;]+/).map((x) => cleanTrack(x)).filter(Boolean);
  if (many.length > 1) {
    return {
      ถามหลายเลข: many.length,
      รายละเอียด: many.slice(0, 10).map((one) => ({ เลข: one, ...briefTrack(d, one) })),
      วิธีตอบ: "พูด: ไล่ทีละเลข สั้นๆ · เขียนในแชท: แจงแทรคเต็มของแต่ละเลขด้วย",
    };
  }

  /* 🔴 เสียงพูดแทรกช่องว่างให้ ("552 111") ⇒ ต้องล้างก่อนเทียบ ไม่งั้นหาไม่เจอ (ภูม 12-19) */
  const q = cleanTrack(tracking);
  if (!q) return { error: "ยังไม่ได้บอกเลขแทรค" };

  const w = (d && d.warehouse) || {};
  const rows = [w.jobs, w.rows, d && d.jobs, d && d.rows].find(Array.isArray) || [];

  /* ใส่เลขเต็ม = ต้องตรงหรือเป็นเลขฐานของกล่องแตก · ใส่สั้น = เทียบท้าย */
  /* เลขในฐานก็ล้างด้วย — กันกรณีมีช่องว่าง/ขีดปนมาตอนคีย์ */
  const qBase = q.replace(/-\d+\/\d+$/, "");
  const hit = rows.filter((r) => {
    const t = cleanTrack(r.tracking);
    if (!t) return false;
    if (t === q) return true;
    const base = t.replace(/-\d+\/\d+$/, "");
    if (base === qBase) return true;
    return qBase.length >= 4 && (t.endsWith(qBase) || base.endsWith(qBase));
  });

  if (!hit.length) {
    return {
      found: 0,
      note: `ไม่เจอกล่องที่ตรงกับ "${q}" บนชั้นวางในโกดังไทย — อาจยังไม่ถึงไทย หรือส่งออกไปแล้ว`,
    };
  }

  const boxesOf = (r) => (Number.isFinite(Number(r.boxes)) ? Number(r.boxes) : 0);
  const arrived = hit.filter((r) => String(r.arrivedAt || "").trim());
  const onShelf = hit.filter((r) => {
    const v = String(r.location || "").trim().toUpperCase();
    return v && v !== "TEMP";
  });
  const owners = Array.from(new Set(hit.map((r) => String(r.memberCode || "").toUpperCase()).filter(Boolean)));

  return {
    ถามถึง: q,
    เจอ: hit.length + " ใบ",
    /* 🔑 ภูมขอ: แทรคเต็มคืออะไร */
    แทรคเต็ม: hit.slice(0, 10).map((r) => r.tracking),
    ท้าย6: tail6(hit[0] && hit[0].tracking),
    /* 📦 ภูม 2026-12-21 — ถามแทรคแล้วต้องรู้ด้วยว่ามาตู้ไหน (ข้อมูลมีอยู่แล้ว แค่ไม่เคยส่งออก) */
    มาตู้: Array.from(new Set(hit.map((r) => String(r.container || "").trim()).filter(Boolean))),
    รหัสลูกค้า: owners.length === 1 ? owners[0] : owners,
    กล่องรวม: hit.reduce((n, r) => n + boxesOf(r), 0),
    /* 🔑 ภูมขอ: ยิงรับเข้ามาครบมั้ย */
    ยิงรับเข้าแล้ว: arrived.length + " จาก " + hit.length + " ใบ",
    ครบไหม: arrived.length === hit.length ? "ครบแล้ว" : "ยังไม่ครบ",
    ใบที่ยังไม่ได้ยิงรับ: hit.filter((r) => !String(r.arrivedAt || "").trim()).map((r) => r.tracking).slice(0, 10),
    อยู่บนชั้น: onShelf.map((r) => ({ ชั้น: String(r.location).toUpperCase(), แทรค: r.tracking })),
    ยังไม่มีชั้น: hit.length - onShelf.length,
    /* 🔗 ภูม 23/12 — ส่งลิงก์หน้างานที่ค้นชิปเม้นนี้ไว้แล้ว (สแกนเสร็จกดเปิดได้เลย) */
    เปิดหน้างาน: trackSearchUrl(hit[0] && hit[0].tracking),
    วิธีตอบ:
      "พูด: บอกแทรคเต็ม ของใคร กี่กล่อง ยิงรับครบไหม · ถ้ามีชั้นบอกช่องด้วย · " +
      "เขียนในแชท: แจงใบที่ยังไม่ได้ยิงรับ/ยังไม่มีชั้นให้ครบ **แล้วแปะลิงก์เปิดหน้างานท้ายข้อความ**",
  };
}

/**
 * ของรหัสลูกค้านี้อยู่ชั้นไหน
 *
 * 🔴 ภูม 2026-12-19 *"ถามไปว่า PR1156 อยู่ชั้นไหน มันตอบไม่ได้ บอกไม่มีรหัสบนชั้นวาง
 *    แต่บางแทรคมันมีโลเคชั่นชั้นแล้วนะ"*
 *    เหตุจริง: ท่อฝั่งเว็บคืนช่องชื่อ **jobs** (ดู /api/bot?q=warehouse) แต่ตรงนี้มองหา `rows`
 *    ⇒ ได้อาเรย์ว่างทุกครั้ง ⇒ ตอบว่า "ไม่เจอ" ทั้งที่ข้อมูลมาถึงแล้ว
 *    และรหัสลูกค้าอยู่ช่อง `memberCode` · ช่องชั้นอยู่ `location` (จาก fpallet ของ Pacred)
 *
 * 🔑 ภูม: พูดให้กระชับ — บอกเฉพาะใบที่ **มีชั้นแล้ว** ส่วนที่เหลือสรุปเป็นจำนวน
 *    แต่ข้อความในแชทต้องแจงว่าใบไหนยังไม่มีชั้น ⇒ ส่งทั้ง 2 ชุดให้สมองเลือกใช้
 */
/** แยกรหัสลูกค้าหลายตัวจากข้อความ — "PR1156, PR1223" หรือ "pr1156 pr1223" */
function splitPrs(v) {
  const out = [];
  const seen = new Set();
  for (const p of String(v == null ? "" : v).toUpperCase().split(/[\s,;]+/)) {
    const t = p.trim().replace(/[^A-Z0-9]/g, "");
    if (!t || seen.has(t)) continue;
    seen.add(t);
    out.push(t);
  }
  return out;
}

function briefWarehouse(d, pr) {
  const w = (d && d.warehouse) || {};
  const rows = [w.jobs, w.rows, d && d.jobs, d && d.rows].find(Array.isArray) || [];
  /* 🧺 ภูม 2026-12-19 — ถามหลายรายพร้อมกันได้ ("PR1156 กับ PR1223 อยู่ชั้นไหนบ้าง") */
  const wants = splitPrs(pr);
  let list = rows;
  if (wants.length) {
    const set = new Set(wants);
    list = rows.filter((r) => set.has(String(r.memberCode || r.pr || r.userid || "").toUpperCase()));
  }
  if (!list.length) {
    return {
      found: 0,
      note: wants.length
        ? `ไม่เจองานของ ${wants.join(" · ")} บนชั้นวางในโกดังไทย`
        : "ยังไม่มีของบนชั้น",
    };
  }

  /* ถามหลายราย = แยกให้ทีละราย ไม่ปนกันจนคนฟังงง */
  if (wants.length > 1) {
    const perPr = wants.map((code) => {
      const mine = list.filter((r) => String(r.memberCode || r.pr || r.userid || "").toUpperCase() === code);
      const one = briefWarehouse({ jobs: mine }, code);
      return { รหัส: code, ...(one.found === 0 ? { ไม่มีของบนชั้น: true } : one) };
    });
    return {
      ถามหลายราย: wants,
      รายละเอียด: perPr,
      วิธีตอบ: "พูด: ไล่ทีละราย สั้นๆ รายละ 1 บรรทัด · เขียนในแชท: แจงแทรคที่ยังไม่มีชั้นของแต่ละรายด้วย",
    };
  }

  const slotOf = (r) => {
    const v = String(r.location || r.shelf || r.slot || "").trim().toUpperCase();
    /* TEMP = ที่พักของ ยังไม่เก็บเข้าชั้น ⇒ นับเป็น "ยังไม่มีชั้น" เหมือนช่องว่าง */
    return v && v !== "TEMP" ? v : null;
  };
  const onShelf = [];
  const noSlot = [];
  for (const r of list) {
    const slot = slotOf(r);
    const one = {
      tracking: r.tracking || null,
      ท้าย6: tail6(r.tracking),
      /* กล่องแตก = บอกว่าใบที่เท่าไหร่ของชุด ("ท้าย 242488 ใบ 3/3") */
      ใบที่: pieceOf(r.tracking),
      กล่อง: r.boxes ?? null,
      ชั้น: slot,
    };
    (slot ? onShelf : noSlot).push(one);
  }

  return {
    pr: pr ? String(pr).toUpperCase() : null,
    ทั้งหมด: list.length,
    อยู่บนชั้นแล้ว: onShelf.length,
    ยังไม่มีชั้น: noSlot.length,
    /* 📦 ภูม 2026-12-21 — ของรหัสนี้มาตู้ไหนบ้าง (รวมแล้วบอกเป็นรายตู้ ไม่ไล่ทีละใบ) */
    มาตู้: (() => {
      const by = new Map();
      for (const r of list) {
        const c = String(r.container || "").trim();
        if (c) by.set(c, (by.get(c) || 0) + 1);
      }
      return [...by.entries()].sort((x, y) => y[1] - x[1]).map(([c, n]) => c + " (" + n + " ใบ)");
    })(),
    /* 🗣 พูดสั้นๆ ใช้ชุดนี้ — ใบที่มีชั้นแล้วเท่านั้น (เรียงตามช่อง ให้คนเดินเก็บง่าย) */
    ของที่อยู่บนชั้น: onShelf
      .slice(0, 15)
      .sort((a, b) => String(a.ชั้น).localeCompare(String(b.ชั้น)))
      .map((x) => ({ ชั้น: x.ชั้น, ท้าย6: x.ท้าย6, ใบที่: x.ใบที่, กล่อง: x.กล่อง })),
    /* 💬 ข้อความในแชทต้องแจงชุดนี้ด้วย (ภูมสั่ง) — เสียงพูดสรุปเป็นจำนวนพอ */
    แทรคที่ยังไม่มีชั้น: noSlot.slice(0, 20).map((x) => x.tracking),
    วิธีตอบ:
      "พูด: บอกเฉพาะใบที่อยู่บนชั้น (ใช้ท้าย 6 ตัว) แล้วปิดท้ายว่าที่เหลืออีกกี่ใบยังไม่มีโลเคชั่น · " +
      "เขียนในแชท: แจงเลขแทรคเต็มของใบที่ยังไม่มีชั้นด้วย",
  };
}

/**
 * สร้างสมอง — ผูกกับ pacredGet ของ index.js
 * @param {(q:string, extra?:object)=>Promise<any>} pacredGet
 */
/**
 * @param {Function} pacredGet ท่อข้อมูลฝั่งเว็บ Pacred
 * @param {object}   extra     { brain, memory } — สมอง (ไฟล์ความรู้) + ความจำ (ในฐาน)
 *                             ไม่ส่งมาก็ทำงานได้ แค่ไม่มีเครื่องมือค้นความรู้/สั่งจำ
 */
/**
 * แปลงประวัติเรียกเครื่องมือให้เป็นข้อความธรรมดา ก่อนส่งให้สมองสำรอง
 *
 * 🪤 ภูม 2026-12-18: สมองสำรองตอบ 400 ตอนสลับกลางคัน
 *    เหตุผลจริงจากเขา: "Function call is missing a thought_signature"
 *    — Gemini เซ็นกำกับทุกครั้งที่ตัวเองเรียกเครื่องมือ แล้วบังคับว่าต้องส่งคืนมาด้วย
 *    ของที่ Groq เรียกไว้ไม่มีลายเซ็นนั้น ⇒ ส่งต่อตรงๆ ไม่ได้
 *
 * ✅ ทางออก: เล่าให้ฟังเป็นข้อความแทน — ใช้ได้ทุกเจ้า ทุกรุ่น ไม่ผูกกับใคร
 * @param {Array} messages บทสนทนารูปแบบ OpenAI
 * @returns {Array} บทสนทนาที่ไม่มีการเรียกเครื่องมือหลงเหลือ
 */
/**
 * กันฟองเปล่า — สมองตอบกลับมาว่างได้จริง (เจอตอนสลับไปสมองสำรองพร้อมกันหลายคำถาม)
 * ฟองว่างบนจอ = คนไม่รู้ว่าพังหรือกำลังคิดอยู่ ⇒ ต้องพูดอะไรสักอย่างเสมอ
 */
function notBlank(text, hadTools) {
  const t = String(text || "").trim();
  if (t) return t;
  return hadTools
    ? "ดูข้อมูลมาแล้วครับ แต่เรียบเรียงไม่ทัน ขอถามใหม่อีกทีได้ไหมครับ"
    : "ยังไม่มีคำตอบให้ครับ ลองถามใหม่อีกทีนะครับ";
}

function plainifyTools(messages) {
  const out = [];
  const found = [];
  for (const m of Array.isArray(messages) ? messages : []) {
    if (!m || typeof m !== "object") continue;

    /* ท่อนที่บอกว่า "ขอเรียกเครื่องมือนะ" — ทิ้งทั้งท่อน
       🪤 เคยเขียนเป็นข้อความว่า "[ขอดูข้อมูลจาก: recall]" แล้วสมองสำรองลอกมาตอบตรงๆ
          คนเลยเห็นคำตอบเป็นข้อความในวงเล็บแทนคำตอบจริง */
    if (m.role === "assistant" && Array.isArray(m.tool_calls) && m.tool_calls.length) {
      if (String(m.content || "").trim()) out.push({ role: "assistant", content: String(m.content) });
      continue;
    }

    /* ผลที่เครื่องมือหามาได้ — เก็บไว้ก่อน เดี๋ยวรวบไว้ท้ายสุดทีเดียว */
    if (m.role === "tool") { found.push(String(m.content || "").slice(0, 4000)); continue; }

    out.push(m);
  }

  /* วางข้อมูลไว้ท้ายสุด พร้อมบอกให้ชัดว่าต้องทำอะไรกับมัน
     อยู่ท้ายสุด = สมองเห็นชัดที่สุด และไม่ไปปนกับบทสนทนาเก่า */
  if (found.length) {
    out.push({
      role: "user",
      content: "ข้อมูลจากระบบที่ค้นมาให้แล้ว:\n" + found.join("\n") +
        "\n\nตอบคำถามล่าสุดของผมจากข้อมูลชุดนี้ ตอบเป็นภาษาคนสั้นๆ ห้ามเล่าว่าไปเอามาจากไหน",
    });
  }
  return out;
}

function createJarvis(pacredGet, extra) {
  /* 📅 ปฏิทินแพลนงาน — ภูม 2026-12-20 *"ถามปฏิทินแพลนงานได้ เอาอันนี้ด้วย"*
     🔑 ปฏิทินอยู่ในฐานของบอทเอง ไม่ต้องถามเว็บ Pacred (เร็วกว่า + ไม่แตะระบบเขา)
     ไม่ส่งมา = เครื่องมือนี้ตอบว่ายังต่อปฏิทินไม่ได้ (ไม่ล้ม) */
  const plans = (extra && extra.plans) || null;
  const brain = (extra && extra.brain) || null;
  const memory = (extra && extra.memory) || null;
  /* 📓 สมุดคำที่ฟังไม่ออก (ภูม 2026-12-21) — ไม่ส่งมา = เครื่องมือนี้บอกว่ายังเปิดสมุดไม่ได้ */
  const unknown = (extra && extra.unknown) || null;
  /* 📄 ขอผลเป็นไฟล์ (ภูม 2026-12-21 *"ขอเป็นไฟล์ได้"*) — ไม่ส่งมา = ตอบว่ายังทำไฟล์ไม่ได้ */
  const files = (extra && extra.files) || null;
  /* 📖 คำศัพท์ที่ทีมสอนเอง (ภูม 2026-12-21 *"ตอบผิดแล้วสอนได้ทันที"*) */
  const teach = (extra && extra.teach) || null;
  /* 🔔 ตัวเตือนที่คนสั่งเอง + ท่อส่งไลน์ส่วนตัว (ภูม 2026-12-21) */
  const reminders = (extra && extra.reminders) || null;
  const lineSend = (extra && extra.lineSend) || null;
  /* ☑️ เช็คลิสต์หยิบของ (ภูม 2026-12-21) */
  const picks = (extra && extra.picks) || null;
  /* 📦 เช็คตู้ — ติ๊กว่าหาของเจอแล้ว (ภูม 2026-12-22) */
  const cabChecks = (extra && extra.cabChecks) || null;
  const key = () => (process.env.GROQ_API_KEY || "").trim();

  async function runTool(name, args, staff) {
    const a = args || {};
    if (name === "ship_today") {
      /* 🔑 ยืมท่อ driver-runs ที่มีอยู่ — ยอดสรุปคิดฝั่งเว็บ Pacred (ตัวตัดสินเดียว)
         ที่นี่แค่บีบให้สั้น ไม่คิดเลขเอง (ไม่งั้นมี 2 สูตรแล้วตอบคนละเลขกับหน้าจอ) */
      const args = {};
      const day = String(a.day || "").trim();
      if (/^\d{4}-\d{2}-\d{2}$/.test(day)) args.day = day;
      const d = await pacredGet("driver-runs", args);
      return buildShipToday(d, a.when_word);
    }
    if (name === "job_status") {
      const d = await pacredGet("job-status", { ask: String(a.ask || "") });
      return briefJobStatus(d);
    }
    if (name === "inbound_stats") {
      /* 📊 ของเข้าช่วงไหนก็ได้ + กราฟ (ภูม 2026-12-21)
         🪤 ของเดิมรับแค่ "ย้อนหลัง N วัน" ⇒ ถาม "เมื่อวาน" ได้วันนี้+เมื่อวานรวมกัน ผิด */
      return askInbound(pacredGet, { when: a.when, side: a.side }, Date.now());
    }
    if (name === "inbound_compare") {
      return compareInbound(pacredGet, { when: a.when, vs: a.vs, side: a.side }, Date.now());
    }
    if (name === "warehouse_shelf") {
      const d = await pacredGet("warehouse");
      return briefWarehouse(d, a.pr);
    }
    if (name === "pick_list") {
      /* ☑️ เช็คลิสต์หยิบของ — ภูม 2026-12-21 *"ติ๊กได้ว่าแทรคนี่หาไปแล้ว"* */
      if (!picks) return { error: "ยังต่อเช็คลิสต์ไม่ได้ครับ" };
      const code = String(a.pr || "").trim().toUpperCase();
      if (!code) return { error: "บอกรหัสลูกค้าด้วยครับ เช่น PR622" };
      if (a.clear) {
        const c = await picks.clear(code);
        if (c.error) return { error: c.error };
      }
      const d = await pacredGet("warehouse");
      const w = (d && d.warehouse) || {};
      const rows = [w.jobs, w.rows, d && d.jobs, d && d.rows].find(Array.isArray) || [];
      const done = await picks.pickedOf(code);
      const list = buildList(rows, code, done);
      if (!list.ทั้งหมด) return { error: "ไม่เจอของ " + code + " ในโกดังไทยครับ" };
      return {
        เช็คลิสต์: list,
        วิธีตอบ: "พูดสั้นๆ ว่ามีกี่ใบ อยู่บนชั้นกี่ใบ ยังไม่เข้าชั้นกี่ใบ — ห้ามไล่เลขแทรคทีละใบ รายการขึ้นบนจอให้แล้ว",
      };
    }
    if (name === "cabinet_check") {
      /* 📦 เช็คตู้ — ภูม 2026-12-22 *"อยากเพิ่มเช็คตู้ เหมือนของหน้า cabinet-check แต่ถาม axis ได้"*
         🧱 ไม่คิดเลขเอง — ท่อเรียกตัวตัดสินเดิมของหน้าเว็บให้แล้ว
         🔴 ติ๊ก = "หาเจอแล้ว" เท่านั้น **ไม่ใช่การยิงรับเข้า** (ของต้องไปยิงที่หน้ายิงรับเข้าตามระบบ) */
      const cab = cleanContainer(a.cabinet);
      if (!cab) {
        /* ไม่บอกตู้ = ภาพรวม "ตู้ไหนยังขาดบ้าง" */
        const d = await pacredGet("cabinet-check", a.all ? { all: "1" } : undefined);
        return briefCabinets(d);
      }
      if (!cabChecks) return { error: "ยังต่อเช็คตู้ไม่ได้ครับ" };
      if (a.clear) {
        const c = await cabChecks.clear(cab);
        if (c.error) return { error: c.error };
      }
      const d = await pacredGet("cabinet-check", { cab, ...(a.all ? { all: "1" } : {}) });
      const ticked = await cabChecks.tickedOf(cab);
      const list = buildCabinetList(d, ticked);
      if (list.error) return { error: list.error };
      if (!list.ทั้งหมด) {
        return {
          สรุป: "ตู้ " + list.ตู้ + " ไม่มีแทรคที่ต้องตามหาแล้วครับ (" + (list.สถานะตู้ || "ครบ") + ")",
          ยิงแล้ว: list.ยิงแล้ว,
        };
      }
      return {
        เช็คลิสต์: list,
        วิธีตอบ:
          "พูดสั้นๆ ว่าตู้นี้ขาดกี่กล่อง เหลือกี่ใบที่ต้องหา อยู่บนชั้นกี่ใบ — " +
          "ห้ามไล่เลขแทรคทีละใบ รายการขึ้นบนจอให้แล้ว · ย้ำด้วยว่าหาเจอแล้วต้องไปยิงรับเข้าที่หน้ายิงรับ",
      };
    }
    if (name === "plan_add") {
      /* 📅 จดนัด — 🔴 เขียนฐาน ⇒ ไม่ยืนยันไม่บันทึก (ดู axis-plan-add.js) */
      const by = staff ? (staff.nickname || staff.name || staff.code || "") : "";
      return addPlan(plans, a, by, Date.now());
    }
    if (name === "remind_me") {
      if (!reminders) return { error: "ยังต่อตัวเตือนไม่ได้ครับ" };
      const who = staff ? (staff.code || staff.line_user_id || staff.nickname || null) : null;
      if (!who) return { error: "ระบบยังไม่รู้ว่าคุณเป็นใคร — ลองเข้าสู่ระบบใหม่" };
      const w = whenToIso(a, Date.now());
      if (w.error) return { error: w.error };
      const r = await reminders.add(who, staff && staff.line_user_id, w.iso, a.body);
      if (r.error) return { error: r.error };
      const out = { ตั้งเตือนแล้ว: w.say, เรื่อง: String(a.body || "").trim(), เลขเตือน: r.id };
      if (w.noTime) out.หมายเหตุ = "ไม่ได้บอกเวลา เลยตั้งไว้ 9 โมงเช้า";
      return out;
    }
    if (name === "remind_list") {
      if (!reminders) return { error: "ยังต่อตัวเตือนไม่ได้ครับ" };
      const who = staff ? (staff.code || staff.line_user_id || staff.nickname || null) : null;
      if (!who) return { error: "ระบบยังไม่รู้ว่าคุณเป็นใคร" };
      if (a.cancel) {
        const r = await reminders.remove(a.cancel, who);
        if (r.error) return { error: r.error };
        return { ยกเลิกแล้ว: "เลข " + a.cancel };
      }
      const rows = await reminders.list(who);
      return rows.length ? { เตือนที่ตั้งไว้: rows } : { ว่าง: "ยังไม่มีเตือนที่ตั้งไว้ครับ" };
    }
    if (name === "line_me") {
      /* 📲 ส่งเข้าไลน์ส่วนตัว — ของบอทไลน์ตัวนี้เอง ไม่ใช่บอทของระบบ Pacred */
      if (!lineSend) return { error: "ยังส่งไลน์ไม่ได้ครับ ทีมพัฒนายังไม่ได้ต่อท่อ" };
      const to = staff && staff.line_user_id;
      if (!to) return { error: "ยังไม่ได้ผูกไลน์กับบัญชีนี้ครับ ทักบอทในไลน์ก่อนหนึ่งครั้ง" };
      const text = String(a.text || "").trim();
      if (!text) return { error: "ส่งอะไรเข้าไลน์ครับ" };
      try {
        await lineSend(to, text.slice(0, 4900));
        return { ส่งเข้าไลน์แล้ว: "เรียบร้อย ไปดูในไลน์ได้เลยครับ" };
      } catch (e) {
        return { error: "ส่งไลน์ไม่สำเร็จครับ (" + ((e && e.message) || "ไม่ทราบสาเหตุ") + ")" };
      }
    }
    if (name === "plan_calendar") {
      if (!plans) return { error: "ยังต่อปฏิทินไม่ได้ครับ" };
      const r = rangeOf(a.when);
      try {
        const rows = await plans.range(r.from, r.to);

        /* 🚨 นัดไหนจะไม่ทัน — ภูม 2026-12-21 *"เตือนแบบรู้เรื่อง ผูกกับปฏิทิน"*
           🔑 ถามปฏิทินทีไรก็ควรรู้เลยว่าอันไหนมีปัญหา ไม่ต้องถามซ้ำ
           🪤 ดูไม่ได้ก็ไม่เป็นไร — ยังตอบนัดได้ แค่ไม่มีธงเตือน (ดีกว่าตอบ error ทั้งก้อน) */
        let risks = [];
        if (typeof plans.risky === "function") {
          try {
            risks = await plans.risky(Date.now(), hourTh());
          } catch { /* เงียบ */ }
        }
        /* ถามเจาะรายเดียว = เอาเฉพาะธงของรายนั้น ไม่งั้นงงว่าทำไมโผล่คนอื่น */
        if (a.pr) {
          const want = String(a.pr).toUpperCase().replace(/[^A-Z0-9]/g, "");
          risks = risks.filter((x) => String(x.pr || "").replace(/[^A-Z0-9]/g, "") === want);
        }

        return briefPlans(rows, { label: r.label, pr: a.pr, past: r.past, risks });
      } catch (e) {
        return { error: (e && e.message) || "อ่านปฏิทินไม่ได้" };
      }
    }
    if (name === "track_find") {
      const d = await pacredGet("warehouse");
      const r = briefTrack(d, a.tracking);
      /* 🪤 ภูม 2026-12-19 — ท่อโกดังมีเฉพาะ "ของที่อยู่บนชั้นในโกดังไทย"
            ⇒ ของที่ยังอยู่จีน / ส่งออกไปแล้ว หาไม่เจอ แล้วตอบว่า "ไม่พบ" ทั้งที่มีในระบบ
            ⇒ หาไม่เจอในโกดัง ให้ถามท่อสถานะงานต่อ (ตัวนั้นเห็นทุกขั้น) */
      if (r && r.found === 0) {
        try {
          const j = await pacredGet("job-status", { ask: String(a.tracking || "") });
          const s2 = briefJobStatus(j);
          if (s2 && !s2.error && s2.total) {
            return { ...s2, หมายเหตุ: "ไม่ได้อยู่บนชั้นในโกดังไทย — นี่คือสถานะล่าสุดในระบบ" };
          }
        } catch (e) { /* ถามต่อไม่ได้ ก็ตอบเท่าที่รู้ */ }
      }
      return r;
    }
    if (name === "teach_word") {
      if (!teach) return { error: "ยังสอนคำไม่ได้ครับ" };
      try {
        const r = await teach.teach(a.word, a.means, nameOf(staff));
        return {
          จำแล้ว: r.word + " = " + r.means,
          หมายเหตุ: r["แก้ของเดิม"] ? "ทับความหมายเดิมที่เคยสอนไว้" : "คำใหม่",
          วิธีตอบ: "ตอบสั้นๆ ว่าจำแล้ว แล้วทวนความหมายรอบเดียว",
        };
      } catch (e) {
        return { error: (e && e.message) || "สอนไม่สำเร็จ" };
      }
    }
    if (name === "word_list") {
      if (!teach) return { error: "ยังเปิดคลังศัพท์ไม่ได้ครับ" };
      try {
        const rows = await teach.list(Number(a.limit) || 30);
        if (!rows.length) return { สรุป: "ยังไม่มีใครสอนคำไหนไว้เลยครับ" };
        return { มีกี่คำ: rows.length, รายการ: rows };
      } catch (e) {
        return { error: (e && e.message) || "อ่านคลังศัพท์ไม่ได้" };
      }
    }
    if (name === "unknown_list") {
      if (!unknown) return { error: "ยังเปิดสมุดไม่ได้ครับ" };
      try {
        const rows = await unknown.list(Number(a.limit) || 20);
        if (!rows.length) return { สรุป: "ยังไม่มีคำไหนที่ฟังไม่ออกเลยครับ" };
        return {
          มีกี่คำ: rows.length,
          รายการ: rows,
          วิธีตอบ: "อ่านเป็นข้อๆ สั้นๆ ว่าคนถามคำไหนบ่อย · บอกด้วยว่าเติมศัพท์พวกนี้เข้าระบบแล้วจะฟังออก",
        };
      } catch (e) {
        return { error: (e && e.message) || "อ่านสมุดไม่ได้" };
      }
    }
    if (name === "container_find") {
      /* "ตู้รถ 261214-1" — คนไม่ได้พูด GZE แต่บอกว่า "รถ" ⇒ เติมให้เอง (ภูม 12-21) */
      a.container = fillRoutePrefix(cleanContainer(a.container), question);
      /* 📦 ภูม 2026-12-21 — ท่อโกดังส่งช่อง container มาอยู่แล้ว (fcabinetnumber ฝั่ง Pacred)
            แค่ไม่เคยมีใครอ่าน ⇒ ไม่ต้องแตะเว็บหลักเลย */
      const d = await pacredGet("warehouse");
      const w = (d && d.warehouse) || {};
      const rows = [w.jobs, w.rows, d && d.jobs, d && d.rows].find(Array.isArray) || [];
      return summarizeContainer(rows, a.container);
    }
    if (name === "make_file") {
      if (!files) return { error: "ยังทำไฟล์ไม่ได้ครับ" };
      const kind = String(a.kind || "").toLowerCase();
      try {
        let rows = [];

        if (kind === "shelf") {
          const d = await pacredGet("warehouse");
          const w = (d && d.warehouse) || {};
          rows = [w.jobs, w.rows, d && d.jobs, d && d.rows].find(Array.isArray) || [];
          /* 🔑 กรองตู้ด้วยตัวเทียบเลขตู้**ตัวเดียวกัน**กับตอนตอบคำถาม ไม่เขียนเกณฑ์ใหม่
             ⇒ พิมพ์ "261214-1" ไม่ใส่ GZE ก็ยังได้ไฟล์ตู้ที่ถูก */
          if (a.container) {
            rows = rows.filter((r) => containerMatches(a.container, r && r.container));
          }
          if (a.pr) {
            const set = new Set(splitPrs(a.pr));
            rows = rows.filter((r) => set.has(String(r.memberCode || r.pr || r.userid || "").toUpperCase()));
          }
          if (a.awaiting) rows = rows.filter((r) => r.awaitingShelf);
        } else if (kind === "plan" || kind === "risk") {
          if (!plans) return { error: "ยังต่อปฏิทินไม่ได้ครับ" };
          if (kind === "risk") {
            rows = typeof plans.risky === "function" ? await plans.risky(Date.now(), hourTh()) : [];
          } else {
            const r = rangeOf(a.when);
            rows = await plans.range(r.from, r.to);
            if (a.pr) {
              const want = String(a.pr).toUpperCase().replace(/[^A-Z0-9]/g, "");
              rows = rows.filter((x) => String(x.pr || "").toUpperCase().replace(/[^A-Z0-9]/g, "") === want);
            }
          }
        } else if (kind === "stuck") {
          const d = await pacredGet("stuck", {});
          rows = (d && (d.rows || d.tracks || d.items)) || [];
        } else {
          return { error: "ทำไฟล์เรื่องนี้ไม่ได้ครับ (ทำได้: ของในโกดัง · ปฏิทิน · นัดที่ต้องเช็ค · ของค้าง)" };
        }

        /* 🔒 ผูกไฟล์กับคนที่ขอ — คนอื่นเปิดลิงก์ไม่ได้
           staff มาจาก runTool(name, args, staff) ที่ตัวเรียกส่งให้อยู่แล้ว
           🔴 ไม่รู้ว่าใครขอ = **ไม่ทำไฟล์** — ไฟล์ไม่มีเจ้าของใครก็โหลดได้
              (ไฟล์มีชื่อ/ที่อยู่/ยอดของลูกค้า ⇒ ไม่คุ้มเสี่ยง) */
        const who = staff ? (staff.code || staff.line_user_id || staff.nickname || null) : null;
        if (!who) return { error: "ทำไฟล์ไม่ได้ครับ ระบบยังไม่รู้ว่าคุณเป็นใคร — ลองเข้าสู่ระบบใหม่" };
        const made = files.make(kind, rows, who);
        if (!made.ok) return { ผลลัพธ์: made.error };
        return {
          ทำไฟล์แล้ว: made.name,
          กี่แถว: made.count,
          ลิงก์: made.url,
          วิธีตอบ: "บอกสั้นๆ ว่าทำไฟล์ให้แล้วกี่แถว ปุ่มโหลดขึ้นข้างล่างแล้ว — **ห้ามอ่านลิงก์ออกเสียง**",
        };
      } catch (e) {
        return { error: (e && e.message) || "ทำไฟล์ไม่สำเร็จ" };
      }
    }
    if (name === "container_list") {
      const d = await pacredGet("warehouse");
      const w = (d && d.warehouse) || {};
      const rows = [w.jobs, w.rows, d && d.jobs, d && d.rows].find(Array.isArray) || [];
      return listContainers(rows);
    }
    if (name === "work_board") {
      /* 6 ท่อที่มีอยู่แล้วฝั่งเว็บ Pacred — รวมไว้ที่เดียว ไม่แตกเป็นเครื่องมือละตัว */
      const MAP = {
        lots: { q: "lots-missing", label: "ของที่ MOMO แจ้งแต่ในระบบไม่ครบ" },
        risky: { q: "risky-tracks", label: "แทรคที่ระบบไม่กล้าอัพให้เอง" },
        hs: { q: "hs-pending", label: "งานรอตอบพิกัด", args: { limit: 10 } },
        drivers: { q: "driver-runs", label: "รอบมอบงานคนขับวันนี้" },
        myday: { q: "my-day", label: "สรุปงานวันนี้ของคนนี้", needLogin: true },
        pending: { q: "pending", label: "งานค้างรวม" },
      };
      const key = String(a.what || "").trim().toLowerCase();
      const m = MAP[key];
      if (!m) {
        return { error: "ไม่รู้จักเรื่องนี้", เลือกได้: Object.keys(MAP) };
      }
      const args = { ...(m.args || {}) };
      if (m.needLogin) {
        /* สรุปงานรายคนต้องรู้ว่าใคร — ท่อบังคับส่ง login มา */
        const login = staff && (staff.login || staff.code);
        if (!login) return { error: "ยังไม่รู้ว่าเป็นใคร — ต้องเปิดจากลิงก์ส่วนตัว" };
        args.login = login;
      }
      const d = await pacredGet(m.q, args);
      return { เรื่อง: m.label, ...(d && typeof d === "object" ? d : { ผล: d }) };
    }
    if (name === "forget") {
      if (!memory) return { error: "ยังต่อความจำไม่ได้" };
      if (!staff || !staff.line_user_id) {
        return { error: "ลืมให้ไม่ได้ เพราะยังไม่รู้ว่าเป็นใคร — ต้องเปิดจากลิงก์ส่วนตัว" };
      }
      try {
        /* ค้นก่อนว่าหมายถึงเรื่องไหน — ลบผิดเรื่องแล้วเอาคืนไม่ได้ */
        const hits = await memory.recall(staff.line_user_id, String(a.about || ""), 3);
        if (!hits.length) {
          return { ลืมแล้ว: false, note: "ไม่เจอเรื่องนี้ในความจำครับ" };
        }
        /* เจอหลายเรื่องใกล้เคียง = ไม่เดา ให้คนเลือกเอง */
        if (hits.length > 1 && hits[1].score >= hits[0].score * 0.8) {
          return {
            ลืมแล้ว: false,
            note: "มีหลายเรื่องใกล้เคียงกัน บอกให้ชัดกว่านี้หน่อยครับ ว่าจะให้ลืมอันไหน",
            เรื่องที่เจอ: hits.map((h) => h.topic),
          };
        }
        await memory.forget(staff.line_user_id, hits[0].id);
        return { ลืมแล้ว: true, เรื่อง: hits[0].topic || "" };
      } catch (e) {
        return { error: (e && e.message) || "ลืมไม่สำเร็จ" };
      }
    }
    if (name === "recall") {
      const q = String(a.q || "").trim();
      if (!q) return { error: "ไม่รู้ว่าจะค้นเรื่องอะไร" };
      const out = {};

      /* ① ความจำที่คนสั่งให้จำ — มาก่อนเสมอ เพราะเจาะจงกว่าเอกสารกลาง */
      if (memory && staff && staff.line_user_id) {
        try {
          const ms = await memory.recall(staff.line_user_id, q, 3);
          if (ms.length) out.ที่เคยสั่งให้จำ = ms.map((m) => ({
            เรื่อง: m.topic, เนื้อ: m.body,
            ของกลาง: m.owner == null, เมื่อ: String(m.created_at || "").slice(0, 10),
          }));
        } catch (e) { console.error("[axis/recall:memory]", (e && e.message) || e); }
      }

      /* ② คลังความรู้ในไฟล์ (เอกสารบริษัท + Obsidian) */
      if (brain) {
        try {
          const ds = brain.search(q, 2);
          if (ds.length) out.จากคลังความรู้ = ds.map((d) => ({
            เรื่อง: d.title, เนื้อ: brain.excerpt(d, q, 650),
          }));
        } catch (e) { console.error("[axis/recall:brain]", (e && e.message) || e); }
      }

      if (!out.ที่เคยสั่งให้จำ && !out.จากคลังความรู้) {
        return { found: 0, note: "ไม่เจอเรื่องนี้ในคลังความรู้และความจำ — ตอบเท่าที่รู้ หรือบอกว่าไม่แน่ใจ" };
      }
      return out;
    }
    if (name === "remember") {
      if (!memory) return { error: "ยังต่อความจำไม่ได้" };
      if (!staff || !staff.line_user_id) {
        return { error: "จำให้ไม่ได้ เพราะยังไม่รู้ว่าเป็นใคร — ต้องเปิดจากลิงก์ส่วนตัว" };
      }
      try {
        const saved = await memory.remember(
          staff.line_user_id, a.topic, a.body, !!a.shared,
          staff.nickname || staff.name || staff.code || null,
        );
        return { ok: true, จำแล้วว่า: saved.topic, ของกลาง: !!a.shared };
      } catch (e) {
        return { error: (e && e.message) || "จำไม่สำเร็จ" };
      }
    }
    if (name === "work_digest") {
      /* 🧮 ท่อรับแค่ days=N ⇒ เมื่อวาน = (2 วัน) − (วันนี้) · ดู jarvis-digest.js */
      const when = whenOf(a.when || "today");
      const one = (await pacredGet("inbound", { days: 1 })) || {};
      if (when === "today") {
        const g = digestOf(one.inbound);
        return { วัน: g.day, ช่วง: "วันนี้", สรุป: digestText(g.today, "วันนี้"), ตัวเลข: g.today };
      }
      const two = (await pacredGet("inbound", { days: 2 })) || {};
      const g = digestOf(one.inbound, two.inbound);
      return { วัน: g.day, ช่วง: "เมื่อวาน", สรุป: digestText(g.yesterday, "เมื่อวาน"), ตัวเลข: g.yesterday };
    }
    if (name === "open_page") {
      /* 🔗 ไม่แตะฐานเลย — อ่านจากทะเบียนในเครื่อง (pacred-links.js) */
      const hits = findPages(String(a.ask || ""), 3);
      return hits.length
        ? { pages: hits }
        : { found: 0, note: "ไม่มีหน้านี้ในทะเบียน", availablePages: allPageNames() };
    }
    return { error: "ไม่รู้จักเครื่องมือนี้" };
  }

  /** กุญแจของสมองสำรอง */
  const backupKey = () => (process.env.GEMINI_API_KEY || "").trim();

  /**
   * ถามสมอง — เต็มโควตาเมื่อไหร่ สลับไปสมองสำรองเอง
   *
   * ลำดับ: Groq → (เต็ม) → Gemini → (ใช้ไม่ได้) → รอแล้วลอง Groq ใหม่
   * เหตุที่ลองสำรองก่อนรอ: รอ 5-8 วิ คนนึกว่าแอปค้าง · สำรองตอบใน 1-2 วิ
   */
  async function groq(body, stage) {
    const step = stage || 0;
    try {
      const r = await axios.post(GROQ_URL, body, {
        headers: { "Content-Type": "application/json", Authorization: "Bearer " + key() },
        timeout: 30000,
      });
      return r.data;
    } catch (e) {
      /* 429 = ยิงถี่เกินโควตาต่อนาที · 503 = เครื่องเขาแน่น — ทั้งคู่คือ "ตอนนี้ไม่ว่าง" */
      const status = e?.response?.status;
      const busy = status === 429 || status === 503;
      if (!busy || step >= 2) throw e;

      /* ① ลองสมองสำรองก่อน — เร็วกว่ารอ และคนไม่รู้สึกว่าค้าง */
      if (step === 0 && backupKey()) {
        try {
          console.error("[jarvis] โควตา Groq เต็ม — สลับไปสมองสำรอง");
          const r2 = await axios.post(GEMINI_URL,
            { ...body, model: BACKUP_MODEL, messages: plainifyTools(body.messages) }, {
            headers: { "Content-Type": "application/json", Authorization: "Bearer " + backupKey() },
            timeout: 45000,
          });
          return r2.data;
        } catch (e2) {
          console.error("[jarvis] สมองสำรองก็ไม่ไหว: " + ((e2 && e2.message) || e2));
        }
      }

      /* ② สำรองไม่ได้เรื่อง — รอตามที่เขาบอกแล้วลองตัวหลักอีกที */
      const msg = String(e?.response?.data?.error?.message || "");
      const sec = Number((msg.match(/try again in ([\d.]+)s/i) || [])[1] || 3);
      const waitMs = Math.min(Math.ceil(sec * 1000) + 400, 8000);
      console.error("[jarvis] รอ " + waitMs + "ms แล้วลองใหม่");
      await new Promise((r) => setTimeout(r, waitMs));
      return groq(body, 2);
    }
  }

  /**
   * ถาม — คืน { text, used }  (used = ชื่อเครื่องมือที่หยิบใช้ ไว้โชว์บนจอ)
   * @param {string} question  คำถามของคน
   * @param {boolean} pacredOn เปิดระบบ Pacred อยู่ไหม
   * @param {Array} history    บทสนทนาก่อนหน้า [{role,content}] (เอาแค่ HISTORY_TURNS ตาล่าสุด)
   * @param {object} staff     คนที่กำลังคุย (ชื่อเล่น · ชื่อ · รหัส) — ไว้เรียกชื่อ
   */
  async function ask(question, pacredOn, history, staff) {
    if (!key()) return { text: "ยังไม่ได้ตั้งกุญแจ AI ที่เซิร์ฟเวอร์ครับ (GROQ_API_KEY)", used: [] };

    /* 🧵 บอกสมองตรงๆ ว่าคุยเรื่องอะไรอยู่ (ภูม 2026-12-19 *"เหมือนคุยกับคน"*)
       เดิม: ถาม "PR1156 อยู่ชั้นไหน" แล้วถามต่อ "กี่กล่อง" ⇒ สมองเห็นประวัติก็จริง
             แต่ตอนเรียกเครื่องมือมันต้องกรอก pr เอง ไม่กรอก = ได้ทั้งโกดัง
       🔑 คำถามบอกรหัสมาเองแล้ว = ไม่ส่ง (ไม่เปลืองคำสั่ง) */
    const topic = topicOf(history, null);
    const hint = pacredOn ? topicHint(topic, question) : "";
    /* 🗣 ภูม 2026-12-21 — คนไทยพูดเรื่องเดียวกันคนละคำ ("ตู้รถ" = GZE · "ยังไม่ยิงรับ" = ยังไม่สแกนเข้าโกดัง)
          ส่งคำแปลไปบอกสมอง ไม่ได้แก้คำถามของคน (แก้แล้วความหมายเพี้ยน) */
    const words = pacredOn ? wordsHint(question) : "";
    /* 📖 ศัพท์ที่ทีมสอนเอง — มีผลทันทีโดยไม่ต้อง deploy (ภูม 2026-12-21)
       🔒 อ่านไม่ได้ = คืนค่าว่าง คำตอบยังเดินต่อได้ */
    const taught = pacredOn && teach ? await teach.hintFor(question) : "";

    const msgs = [
      { role: "system", content: systemPrompt(pacredOn, staff) + hint + words + taught },
      ...(Array.isArray(history) ? history.slice(-HISTORY_TURNS) : []),
      { role: "user", content: String(question || "").slice(0, 2000) },
    ];

    try {
      /* โหมดปกติ = ไม่ให้เครื่องมือเลย ⇒ แตะข้อมูลงานไม่ได้แน่นอน */
      if (!pacredOn) {
        const d = await groq({ model: MODEL, messages: msgs, max_tokens: 400, temperature: 0.7 });
        return { text: (d.choices?.[0]?.message?.content || "").trim(), used: [] };
      }

      /* ⏱ ภูม 2026-12-19 *"ตอนนี้มันยังช้าไปนิด"* — จับเวลาทีละขั้น
            ไม่งั้นเดาไม่ถูกว่าช้าที่สมอง · ที่ท่อข้อมูล · หรือที่เสียง */
      const t0 = Date.now();
      const first = await groq({
        model: MODEL, messages: msgs, tools: TOOLS, tool_choice: "auto",
        /* ⚡ รอบแรกแค่ตัดสินใจว่าจะใช้เครื่องมือไหน ไม่ต้องร่ายยาว */
        max_tokens: 300, temperature: 0.3,
      });
      const tThink = Date.now() - t0;
      const m = first.choices?.[0]?.message || {};
      const calls = m.tool_calls || [];
      if (!calls.length) {
        console.log("[axis/ช้าไหม] คิดอย่างเดียว " + tThink + " ms");
        return { text: notBlank((m.content || "").trim()), used: [] };
      }

      /* หยิบเครื่องมือมาใช้ (สูงสุด 3 ชิ้นต่อคำถาม — กันวนไม่จบ)
         ⚡ ภูม 2026-12-19 *"ตอนนี้มันยังช้าไปนิด"* — เดิมยิงทีละตัวแล้ว await
            ⇒ ถาม 1 คำถามที่ต้องดู 2-3 ที่ = รอต่อกันเป็นทอดๆ · ยิงพร้อมกันจบในรอบเดียว */
      const picked = calls.slice(0, 3);
      /* 🪤 ภูม 2026-12-26: *"ขอ checklist ของ PW … มันไม่มี checklist ขึ้นให้อะ แต่บนคอมมีขึ้นให้"*
         เครื่องมือ 2 ตัวตอบคล้ายกันมาก (ทั้งหมดกี่ใบ · บนชั้นกี่ใบ · ท้าย 6 ตัว) ต่างกันตรง
         pick_list ส่งการ์ดติ๊กขึ้นจอด้วย — AI เลือกตัวไหนไม่แน่นอน เลยขึ้นบ้างไม่ขึ้นบ้าง
         ⇒ คนขอเช็คลิสต์ชัดๆ แต่ AI หยิบตัวดูชั้นวาง = สลับให้เป็น pick_list ไปเลย */
      if (/เช็?คลิส|checklist|check list|เตรียมส่ง/i.test(String(question || ""))) {
        for (const c of picked) {
          if (c.function?.name === "warehouse_shelf") c.function.name = "pick_list";
        }
      }
      const results = await Promise.all(picked.map(async (c) => {
        let args = {};
        try { args = JSON.parse(c.function?.arguments || "{}"); } catch { args = {}; }
        try { return await runTool(c.function?.name, args, staff); }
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
          return { error: why, httpStatus: st || null };
        }
      }));
      const tTool = Date.now() - t0 - tThink;
      const used = picked.map((c) => c.function?.name);
      const toolMsgs = picked.map((c, i) => ({
        role: "tool", tool_call_id: c.id, content: JSON.stringify(results[i]),
      }));

      const second = await groq({
        model: MODEL,
        messages: [...msgs, m, ...toolMsgs],
        /* ⚡ ตอบ 3-4 บรรทัดใช้ไม่ถึง 200 — เพดานสูงทำให้โมเดลร่ายยาวและช้า (ภูม 12-19) */
        max_tokens: 400, temperature: 0.5,
      });
      const tAll = Date.now() - t0;
      console.log(
        "[axis/ช้าไหม] รวม " + tAll + " ms = คิด " + tThink + " + ดูข้อมูล " + tTool +
        " + เรียบเรียง " + (tAll - tThink - tTool) + " · ใช้ " + used.join(",")
      );
      /* 📄 ทำไฟล์ไว้ = ส่งลิงก์กลับไปให้หน้าเว็บขึ้นปุ่มโหลด (ภูม 2026-12-21)
         🔑 ไม่ให้ AI พิมพ์ลิงก์ในคำตอบเอง เพราะเสียงจะสะกดทีละตัวจนฟังไม่ไหว
            (บทเรียนเดิม: ให้มันพูดลิงก์แล้วเสียงอ่าน h-t-t-p-s ทีละตัว) */
      const fileOut = results.find((r) => r && r.ลิงก์ && r.ทำไฟล์แล้ว);
      const file = fileOut
        ? { url: fileOut.ลิงก์, name: fileOut.ทำไฟล์แล้ว, rows: fileOut.กี่แถว }
        : null;
      /* 📈 กราฟ — ส่งตัวเลขขึ้นจอให้หน้าเว็บวาด (ไม่ให้ AI พิมพ์ตัวเลขทั้งแถบในคำตอบ
         เพราะเสียงจะอ่านทีละตัวจนฟังไม่ไหว เหมือนกับลิงก์) */
      const chartOut = results.find((r) => r && r.กราฟ && Array.isArray(r.กราฟ.แท่ง));
      const chart = chartOut ? chartOut.กราฟ : null;
      /* ☑️ เช็คลิสต์ — ส่งขึ้นจอให้ติ๊กได้ ไม่ให้ AI ไล่เลขแทรคในคำตอบ (เสียงจะอ่านทีละตัว) */
      const pickOut = results.find((r) => r && r.เช็คลิสต์ && Array.isArray(r.เช็คลิสต์.รายการ));
      const picklist = pickOut ? pickOut.เช็คลิสต์ : null;
      return { text: notBlank((second.choices?.[0]?.message?.content || "").trim(), used.length), used, file, chart, picklist };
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

  /**
   * 👋 ทักตอนเปิดหน้า — ภูม 2026-12-17 *"สรุปงานตอนเช้า"*
   *
   * เขียนประโยคเอง ไม่ผ่าน AI: เร็ว (ไม่ต้องรอ ~1 วิ) · ไม่กินโควตา · ข้อความแน่นอน
   * เปิดระบบอยู่ = แถมยอดของเข้าวันนี้ · ยังไม่เปิด = ทักเฉยๆ
   * อ่านยอดไม่ได้ (ท่อล่ม/ยังไม่ตั้งกุญแจ) = ทักเฉยๆ ไม่ขึ้น error ให้ตกใจ
   */
  /** 👋 คำทักตอนเปิด — ภูมเลือกถ้อยคำเอง 2026-12-18
      *"อยากให้เวลาเปิด axis มามันพูดว่า ยินดีต้อนรับครับคุณภูมิ / ระบบ A.X.I.S. พร้อมแล้วครับ
        วันนี้เราจะเริ่มจากเรื่องอะไรกันดีครับ?"*
      ไม่รู้ว่าเป็นใคร = ตัดคำว่า "คุณ…" ทิ้ง ไม่เดาชื่อ */
  async function greet(staff, pacredOn) {
    /* 👋 ภูม 2026-12-20 — *"พูดต้อนรับแล้วต่อด้วยอะไรที่มันดูเป็นปัญญาประดิษฐ์
          ตอนนี้เปิดมามันเหมือน AI ช่วยแค่เรื่องงาน มุ่งแต่งานไรงี้"*
       เดิม: "ยินดีต้อนรับครับ ภูม / ระบบ A.X.I.S. พร้อมแล้วครับ — เปิดระบบ Pacred เมื่อไหร่…"
       ⇒ ยาว · ทื่อ · ซ้ำเดิมทุกครั้ง · พูดถึงแต่งาน
       ตอนนี้: 1 บรรทัด สุ่มไม่ซ้ำ เปลี่ยนตามเวลาจริง (ดู axis-greet.js) */
    const hour = Number(new Date().toLocaleString("en-US", { timeZone: "Asia/Bangkok", hour: "2-digit", hour12: false }));
    const hi = greetLine({ name: nameOf(staff), hour });

    /* ปิดระบบงานอยู่ = ทักอย่างเดียว ไม่ชวนให้เปิด (ภูมสั่งตัดท่อนนั้นออก) */
    if (!pacredOn) return { text: hi, used: [] };

    let d = null;
    try { d = (await pacredGet("inbound", { days: 1 })) || {}; }
    catch (e) { console.error("[jarvis/greet]", (e && e.message) || e); }
    if (!d || !d.inbound) return { text: hi, used: [] };

    /* เปิดระบบงานอยู่ = ต่อด้วยสรุปวันนี้สั้นๆ (ข้อมูลจริง มีประโยชน์กว่าคำชวนคุย) */
    const g = digestOf(d.inbound);
    return { text: hi + "\n" + digestText(g.today, "วันนี้"), used: ["work_digest"] };
  }

  return { ask, greet, modeCommandOf, runTool, TOOLS };
}

module.exports = { createJarvis, modeCommandOf, plainifyTools, briefJobStatus, briefInbound, briefWarehouse, briefTrack, tail6, pieceOf, cleanTrack, splitPrs };
