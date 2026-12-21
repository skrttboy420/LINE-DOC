/**
 * 📊 axis-inbound.js — ของเข้าโกดังจีน/ไทย ถามได้ทุกช่วงเวลา + วาดกราฟ (ภูม 2026-12-21)
 *
 * ภูม: *"อยากให้ axis ส่งกราฟ ของเข้าโกดังไทย กับ โกดังจีน ได้ด้วยอะ
 *        แบบเดือนนี้ของเข้าโกดังจีนเท่าไหร่ คือสามารถถามได้ทุกช่วงเวลา เหมือนปฏิทินอะ"*
 *
 * 🔑 ใช้ตัวแปลงคำบอกเวลา **ตัวเดียวกับปฏิทิน** (`rangeOf`) ⇒ พูดแบบไหนได้เหมือนกันหมด
 *    วันนี้ · เมื่อวาน · มะรืน · วันศุกร์ · วันที่ 15 · เดือนนี้ · เดือนที่แล้ว · 7 วัน
 *
 * 🪤 ต่างจากปฏิทินตรงนี้: ปฏิทินมองไปข้างหน้าได้ (นัดพรุ่งนี้) แต่ **ของเข้ามีแต่อดีต**
 *    "เดือนนี้" ของปฏิทิน = 1–31 · ของเข้าต้องตัดที่วันนี้ ไม่งั้นกราฟมีแท่งว่างยื่นไปข้างหน้า
 *
 * 🔒 อ่านอย่างเดียว · ไม่มีเงิน · ไม่มีชื่อ/เบอร์ลูกค้า
 */

const { todayTh, addDays, dowOf, thDay, TH_DOW } = require("./axis-plan-brief");

/** กราฟเกินนี้แท่งเบียดจนอ่านไม่ออก — ยุบเป็นรายสัปดาห์แทน */
const MAX_BARS = 40;

const num = (n, d = 2) =>
  Number(n || 0).toLocaleString("th-TH", { minimumFractionDigits: d, maximumFractionDigits: d });
const whole = (n) => Number(n || 0).toLocaleString("th-TH");

/* ── ตัวช่วยย้อนหลัง ─────────────────────────────────────────── */

/** วันแรกของเดือนที่ day อยู่ */
function firstOfMonth(day) { return String(day).slice(0, 7) + "-01"; }

/** วันที่เป็นวัน dow (0=อาทิตย์) ที่**ผ่านมาล่าสุด** — รวมวันนี้ถ้าตรง */
function prevDow(day, want) {
  const w = Number(want);
  if (!Number.isFinite(w) || w < 0 || w > 6) return day;
  const back = (dowOf(day) - w + 7) % 7;
  return addDays(day, -back);
}

/** วันที่ N ที่**ผ่านมาล่าสุด** — ยังไม่ถึงในเดือนนี้ = เดือนก่อน · เดือนก่อนไม่มีวันนั้น = วันสุดท้าย */
function prevDate(day, n) {
  const want = Math.max(1, Math.min(31, Number(n) || 1));
  const [y, m, d] = String(day).split("-").map(Number);
  const pad = (x) => String(x).padStart(2, "0");
  if (want <= d) return y + "-" + pad(m) + "-" + pad(want);
  const pm = m === 1 ? 12 : m - 1, py = m === 1 ? y - 1 : y;
  const last = new Date(Date.UTC(py, pm, 0)).getUTCDate();
  return py + "-" + pad(pm) + "-" + pad(Math.min(want, last));
}

/**
 * ช่วงของ "ของเข้า" — รับคำชุดเดียวกับปฏิทิน แต่ **มองย้อนหลัง**
 *
 * 🪤 ทำไมใช้ rangeOf ของปฏิทินตรงๆ ไม่ได้
 *    ปฏิทินมองไปข้างหน้า (นัดที่จะถึง): "เดือนนี้" = วันที่เหลือ 21–31 · "7 วัน" = ข้างหน้า
 *    ของเข้ามีแต่อดีต:                  "เดือนนี้" = 1–21 (ถึงวันนี้) · "7 วัน" = ย้อนหลัง
 *    และ "วันศุกร์" ของปฏิทิน = ศุกร์ที่จะถึง · ของเข้า = ศุกร์ที่ผ่านมา — กลับทิศกันหมด
 *
 * @returns {{from:string,to:string,label:string,future?:boolean}|null}
 */
function inboundRange(when, nowMs) {
  const w = String(when || "").trim();
  if (!w) return null;
  const today = todayTh(nowMs);
  const one = (d, label) => ({ from: d, to: d, label });
  const span = (a, b, label) => ({ from: a, to: b, label });

  /* วันเดี่ยวในอดีต */
  if (w === "today") return one(today, "วันนี้");
  if (w === "yesterday") return one(addDays(today, -1), "เมื่อวาน (" + thDay(addDays(today, -1)) + ")");
  if (w === "back2") return one(addDays(today, -2), "เมื่อวานซืน (" + thDay(addDays(today, -2)) + ")");

  /* 🪤 คำที่ชี้อนาคต — ของเข้ายังไม่เกิด ⇒ ให้วันนี้แทนแล้วบอกตรงๆ */
  if (w === "tomorrow" || w === "day2" || w === "nextweek")
    return { from: today, to: today, label: "วันนี้", future: true };

  /* ช่วง */
  if (w === "month") return span(firstOfMonth(today), today, "เดือนนี้ (ถึงวันนี้)");
  if (w === "lastmonth") {
    const end = addDays(firstOfMonth(today), -1);
    return span(firstOfMonth(end), end, "เดือนที่แล้ว");
  }
  if (w === "week" || w === "overdue") return span(addDays(today, -6), today, "7 วันล่าสุด");
  if (w.startsWith("in:")) {
    const n = Math.max(1, Math.min(92, Number(w.slice(3)) || 1));
    return span(addDays(today, -(n - 1)), today, n + " วันล่าสุด");
  }

  /* วันเจาะจงที่ผ่านมา */
  if (w.startsWith("dow:")) {
    const d = prevDow(today, w.slice(4));
    return one(d, "วัน" + TH_DOW[dowOf(d)] + "ที่ผ่านมา (" + thDay(d) + ")");
  }
  if (w.startsWith("date:")) {
    const d = prevDate(today, w.slice(5));
    return one(d, thDay(d) + " (วัน" + TH_DOW[dowOf(d)] + ")");
  }
  return null;
}

/** ยุบรายวันเป็นรายสัปดาห์ เมื่อแท่งเยอะเกินไป */
function squash(daily) {
  if (daily.length <= MAX_BARS) return { bars: daily, per: "วัน" };
  const size = Math.ceil(daily.length / MAX_BARS);
  const bars = [];
  for (let i = 0; i < daily.length; i += size) {
    const chunk = daily.slice(i, i + size);
    bars.push({
      day: chunk[0].day,
      to: chunk[chunk.length - 1].day,
      chinaCbm: chunk.reduce((a, d) => a + d.chinaCbm, 0),
      thaiCbm: chunk.reduce((a, d) => a + d.thaiCbm, 0),
      chinaTracks: chunk.reduce((a, d) => a + d.chinaTracks, 0),
      thaiTracks: chunk.reduce((a, d) => a + d.thaiTracks, 0),
    });
  }
  return { bars, per: size + " วัน" };
}

/** วันที่ของเข้าเยอะสุดในช่วง */
function peakOf(daily, side) {
  let best = null;
  for (const d of daily) {
    const v = side === "thai" ? d.thaiCbm : d.chinaCbm;
    if (!best || v > best.cbm) best = { day: d.day, cbm: v };
  }
  return best && best.cbm > 0 ? best : null;
}

/**
 * ถามของเข้า — คืนทั้งข้อความสรุป และข้อมูลกราฟให้หน้าเว็บวาด
 * @param {(q:string,extra?:object)=>Promise<any>} get ตัวขอข้อมูลจากเว็บ Pacred
 * @param {{when?:string, side?:"china"|"thai"|"both", chart?:boolean}} a
 */
async function askInbound(get, a, nowMs = Date.now()) {
  const r = inboundRange(a && a.when, nowMs);
  if (!r) return { error: 'บอกช่วงเวลาด้วยครับ เช่น "วันนี้" "เมื่อวาน" "เดือนนี้" "7 วัน"' };

  const res = await get("inbound-range", { from: r.from, to: r.to });
  const d = (res && res.inboundRange) || null;
  if (!d || !d.ok) return { error: "ดึงของเข้าไม่ได้ครับ ลองใหม่อีกที" };

  const side = (a && a.side) || "both";
  const daily = d.daily || [];
  const out = { ช่วง: r.label + " (" + thDay(d.from) + " – " + thDay(d.to) + ")" };

  if (r.future) out.หมายเหตุ = "ของเข้าดูย้อนหลังได้อย่างเดียว เลยให้ของวันนี้แทน";

  if (side !== "thai") {
    out.เข้าโกดังจีน = num(d.china.cbm) + " คิว · " + whole(d.china.tracks) + " รายการ · " +
      whole(d.china.boxes) + " กล่อง · " + num(d.china.weightKg, 0) + " กก.";
  }
  if (side !== "china") {
    out.เข้าโกดังไทย = num(d.thai.cbm) + " คิว · " + whole(d.thai.tracks) + " รายการ · " +
      whole(d.thai.boxes) + " กล่อง · " + num(d.thai.weightKg, 0) + " กก.";
  }

  if (d.days > 1) {
    const want = side === "thai" ? d.thai.cbm : d.china.cbm;
    out.เฉลี่ยต่อวัน = num(want / d.days) + " คิว" + (side === "both" ? " (โกดังจีน)" : "");
    const p = peakOf(daily, side === "thai" ? "thai" : "china");
    if (p) out.วันที่เข้าเยอะสุด = thDay(p.day) + " · " + num(p.cbm) + " คิว";
  }

  /* 📈 ข้อมูลกราฟ — หน้าเว็บวาดเอง (ที่นี่ไม่วาดรูป ส่งแต่ตัวเลข) */
  if (a && a.chart !== false && daily.length > 1) {
    const { bars, per } = squash(daily);
    out.กราฟ = {
      หัวข้อ: "ของเข้าโกดัง · " + r.label,
      ต่อแท่ง: per,
      แท่ง: bars.map((b) => ({
        วัน: b.day,
        ถึง: b.to || null,
        จีน: Math.round(b.chinaCbm * 100) / 100,
        ไทย: Math.round(b.thaiCbm * 100) / 100,
      })),
    };
  }
  return out;
}

/** เทียบ 2 ช่วง — "เดือนนี้เทียบเดือนที่แล้วเป็นไง" */
async function compareInbound(get, a, nowMs = Date.now()) {
  const x = inboundRange((a && a.when) || "month", nowMs);
  const y = inboundRange((a && a.vs) || "lastmonth", nowMs);
  if (!x || !y) return { error: 'บอกว่าเทียบช่วงไหนกับช่วงไหนครับ เช่น "เดือนนี้เทียบเดือนที่แล้ว"' };

  const [rx, ry] = await Promise.all([
    get("inbound-range", { from: x.from, to: x.to }),
    get("inbound-range", { from: y.from, to: y.to }),
  ]);
  const dx = rx && rx.inboundRange, dy = ry && ry.inboundRange;
  if (!dx || !dy) return { error: "ดึงของเข้าไม่ได้ครับ ลองใหม่อีกที" };

  const side = (a && a.side) === "thai" ? "thai" : "china";
  const name = side === "thai" ? "โกดังไทย" : "โกดังจีน";
  const vx = dx[side].cbm, vy = dy[side].cbm;

  /* 🪤 ช่วงยาวไม่เท่ากัน (เดือนนี้ผ่านไป 21 วัน vs เดือนที่แล้วเต็ม 30)
        เทียบยอดรวมตรงๆ จะดูเหมือนตก ⇒ บอกเฉลี่ยต่อวันคู่ไปด้วยเสมอ */
  const ax = vx / Math.max(1, dx.days), ay = vy / Math.max(1, dy.days);
  const diff = ay === 0 ? null : ((ax - ay) / ay) * 100;

  const out = {
    เทียบ: name,
    [x.label]: num(vx) + " คิว · " + dx.days + " วัน · เฉลี่ย " + num(ax) + " คิว/วัน",
    [y.label]: num(vy) + " คิว · " + dy.days + " วัน · เฉลี่ย " + num(ay) + " คิว/วัน",
  };
  if (diff !== null) {
    const up = diff >= 0;
    out.ผล = (up ? "📈 มากขึ้น " : "📉 น้อยลง ") + num(Math.abs(diff), 1) + "% (เทียบเฉลี่ยต่อวัน)";
  }
  if (dx.days !== dy.days) {
    out.หมายเหตุ = "ช่วงยาวไม่เท่ากัน (" + dx.days + " วัน กับ " + dy.days + " วัน) เลยเทียบที่เฉลี่ยต่อวัน";
  }
  return out;
}

module.exports = { askInbound, compareInbound, inboundRange, squash, peakOf, MAX_BARS };
