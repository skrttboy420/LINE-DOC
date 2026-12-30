/**
 * 🏁 ตัวซิงก์เกมอู่รถ — ดึงงานจริงของวันหนึ่ง แปลงเป็นเหรียญ แล้วลงฐานของเกม
 *
 * ⛔ กฎเหล็กที่ภูมสั่ง — "อย่าเอาไปปนกับระบบ pacred นะ"
 *    อ่านงานจริงผ่านท่อ `?q=game-day` ซึ่งอ่านอย่างเดียว
 *    เขียนลงฐานของแอปนี้เท่านั้น
 *
 * 🪤 ซิงก์ซ้ำวันเดิมต้องไม่แจกเหรียญซ้ำ — กันไว้ 2 ชั้น
 *    ① ตาราง game_earn มีคีย์ (login · day · kind · ref) ⇒ upsert ทับแถวเดิม
 *    ② ตาราง game_sync จดว่าวันไหนซิงก์แล้ว ไว้ดูว่าค้างวันไหน
 *    ชั้นแรกคือตัวจริง ชั้นสองไว้ดูสถานะ
 *
 * 🪤 เหรียญคงเหลือคิดใหม่จากผลรวมทุกครั้ง ไม่ใช่บวกเพิ่มทีละรอบ
 *    ถ้าบวกเพิ่ม ซิงก์ซ้ำ = เหรียญงอก · ซิงก์ล้มกลางทาง = เหรียญเพี้ยนถาวร
 */

"use strict";

const { coinsOfDay, accuracyOfDriver, round2 } = require("./game-coins");
const { statsOf, runsLeft } = require("./game-depot");
const shop = require("./game-shop");
const dock = require("./game-dock");
const depotLib = require("./game-depot");
const quest = require("./game-quest");
const ping = require("./game-ping");
const badge = require("./game-badge");
const team = require("./game-team");
const paint = require("./game-paint");
const season = require("./game-season");
const yard = require("./game-yard");
const bayLib = require("./game-bay");

const T_EARN = "game_earn";
const T_PLAYER = "game_player";
const T_SYNC = "game_sync";
const T_BAY = "game_bay";
const T_ITEM = "game_item";
const T_RUN = "game_run";

/** วันไทยเมื่อวาน (YYYY-MM-DD) — ตัวซิงก์ตอนดึกใช้ค่านี้ */
function yesterdayTh(now) {
  const ms = (now instanceof Date ? now : new Date()).getTime();
  return new Date(ms + 7 * 3600000 - 86400000).toISOString().slice(0, 10);
}

/** ชั่วโมงไทยของตอนนี้ (0-23) */
function thHour(now) {
  const ms = (now instanceof Date ? now : new Date()).getTime();
  return new Date(ms + 7 * 3600000).getUTCHours();
}

/**
 * ถึงเวลาซิงก์หรือยัง — ตัดวันที่ 21:00 ตามสเปก
 *
 * 🪤 ตัด 21:00 ไม่ใช่เที่ยงคืน เพราะคนโกดังตื่นเช้า
 *    ถ้าเกมทำให้คนนอนดึกจนเช้าไม่ไหว มันสวนทางกับเป้าหมายของเกมเอง
 *    งานที่ปิดหลัง 21:00 ไปนับเป็นของวันถัดไป ไม่ทิ้งเปล่า
 *
 * @param {Date} now
 * @param {string|null} lastDay วันที่ซิงก์ไปแล้วล่าสุด (YYYY-MM-DD)
 * @returns {string|null} วันที่ควรซิงก์ หรือ null ถ้ายังไม่ถึงเวลา
 */
function dueDay(now, lastDay) {
  const h = thHour(now);
  if (h < 21) return null;                    /* ยังไม่ถึงเวลาตัด */
  const today = new Date((now instanceof Date ? now : new Date()).getTime() + 7 * 3600000)
    .toISOString().slice(0, 10);
  if (String(lastDay || "") >= today) return null;  /* วันนี้ซิงก์ไปแล้ว */
  return today;
}

function createGameSync(supabase, pacredGet) {
  /**
   * ซิงก์งานของวันหนึ่ง
   * @param {string} day YYYY-MM-DD (วันไทย)
   * @returns {Promise<object>} ผลสรุป หรือ { error }
   */
  async function syncDay(day) {
    const d = String(day || "").trim();
    if (!/^\d{4}-\d{2}-\d{2}$/.test(d)) return { error: "วันไม่ถูกรูปแบบ (ต้องเป็น YYYY-MM-DD)" };

    /* ① ขอสรุปงานจากระบบจริง */
    let workDay;
    try {
      const res = await pacredGet("work-day", { day: d });
      workDay = res && res.workDay;
      if (!workDay) return { error: "ระบบงานไม่ส่งข้อมูลกลับมา" };
    } catch (e) {
      /* 🔒 ระบบงานล่ม = เกมหยุดนับเฉยๆ ห้ามมีผลย้อนกลับไปกระทบงานจริง */
      const why = (e && e.message) || "ต่อระบบงานไม่ได้";
      await note(d, "ดึงงานไม่ได้: " + why);
      return { error: why, day: d };
    }

    /* ② แปลงเป็นเหรียญ */
    const { rows, totals } = coinsOfDay(workDay);
    if (rows.length === 0) {
      await note(d, "ไม่มีงานในวันนี้");
      return { ok: true, day: d, players: 0, rows: 0 };
    }

    /* ③ ลงบรรทัดเหรียญ — upsert ทับคีย์เดิม ซิงก์ซ้ำจึงไม่แจกซ้ำ */
    const up = await supabase.from(T_EARN).upsert(
      rows.map((r) => ({
        login: r.login, day: r.day, kind: r.kind,
        amount: r.amount, detail: r.detail, ref: r.ref,
      })),
      { onConflict: "login,day,kind,ref" },
    );
    if (up.error) {
      await note(d, "ลงเหรียญไม่สำเร็จ: " + up.error.message);
      return { error: "ลงเหรียญไม่สำเร็จ", day: d };
    }

    /* ④ อัปเดตผู้เล่น — เหรียญคิดใหม่จากผลรวมทั้งหมด ไม่ใช่บวกเพิ่ม */
    const logins = totals.map((t) => t.login);
    const all = await supabase.from(T_EARN).select("login, amount").in("login", logins);
    const sum = new Map();
    for (const r of all.data || []) {
      sum.set(r.login, round2((sum.get(r.login) || 0) + (Number(r.amount) || 0)));
    }

    const runs = Array.isArray(workDay.driverRuns) ? workDay.driverRuns : [];
    const players = logins.map((login) => {
      const row = { login, coins: sum.has(login) ? sum.get(login) : 0, updated_at: new Date().toISOString() };
      const acc = accuracyOfDriver(runs, login);
      if (acc !== null) row.accuracy = acc;
      return row;
    });

    const pu = await supabase.from(T_PLAYER).upsert(players, { onConflict: "login" });
    if (pu.error) {
      await note(d, "อัปเดตผู้เล่นไม่สำเร็จ: " + pu.error.message);
      return { error: "อัปเดตผู้เล่นไม่สำเร็จ", day: d };
    }

    await note(d, `${totals.length} คน · ${rows.length} บรรทัด`);
    return { ok: true, day: d, players: totals.length, rows: rows.length, totals };
  }

  /** จดว่าซิงก์วันนี้ไปแล้ว (หรือล้มเพราะอะไร) — ล้มตรงนี้ไม่ทำให้ทั้งรอบล้ม */
  async function note(day, text) {
    try {
      await supabase.from(T_SYNC).upsert(
        { day, synced_at: new Date().toISOString(), note: String(text || "").slice(0, 300) },
        { onConflict: "day" },
      );
    } catch { /* จดไม่ได้ก็ช่างมัน เหรียญลงไปแล้ว */ }
  }

  /** เหรียญของคนนี้ย้อนหลัง 7 วัน — หน้า "งานของฉัน" อ่านจากนี่ */
  async function myWork(login, days) {
    const who = String(login || "").trim();
    if (!who) return { error: "ไม่รู้ว่าใคร" };
    const back = Math.min(Math.max(Number(days) || 7, 1), 30);
    const since = new Date(Date.now() + 7 * 3600000 - back * 86400000).toISOString().slice(0, 10);

    const q = await supabase.from(T_EARN)
      .select("day, kind, amount, detail, ref")
      .eq("login", who).gte("day", since)
      .order("day", { ascending: false }).limit(500);
    if (q.error) return { error: "อ่านงานไม่ได้" };

    /* จัดเป็นวันๆ พร้อมยอดรวมของวัน */
    const byDay = new Map();
    for (const r of q.data || []) {
      const list = byDay.get(r.day) || [];
      list.push(r);
      byDay.set(r.day, list);
    }
    const out = [...byDay.entries()]
      .map(([day, lines]) => ({
        day, lines,
        total: round2(lines.reduce((s, x) => s + (Number(x.amount) || 0), 0)),
      }))
      .sort((a, b) => (a.day < b.day ? 1 : -1));

    const p = await supabase.from(T_PLAYER).select("coins, accuracy").eq("login", who).maybeSingle();
    return {
      ok: true, login: who, days: out,
      coins: p.data ? Number(p.data.coins) || 0 : 0,
      accuracy: p.data && p.data.accuracy !== null ? Number(p.data.accuracy) : null,
    };
  }

  /**
   * 🚚 รถของคนนี้ — ไว้วาดหน้าอู่รถ
   * คนที่ยังไม่เคยเล่น = ได้รถเริ่มต้นคันฟรี ไม่ใช่หน้าว่าง
   */
  async function myDepot(login) {
    const who = String(login || "").trim();
    if (!who) return { error: "ไม่รู้ว่าใคร" };

    const p = await supabase.from(T_PLAYER)
      .select("coins, truck_tier, paint, condition, accuracy, best_score")
      .eq("login", who).maybeSingle();
    if (p.error) return { error: "อ่านข้อมูลรถไม่ได้" };

    const row = p.data || { coins: 0, truck_tier: 1, condition: 100, accuracy: null };

    const it = await supabase.from(T_ITEM).select("item_key").eq("login", who).eq("equipped", true).limit(100);
    const items = (it.data || []).map((x) => x.item_key);

    /* รอบที่วิ่งไปแล้ววันนี้ (วันไทย) */
    const today = new Date(Date.now() + 7 * 3600000).toISOString().slice(0, 10);
    const r = await supabase.from(T_RUN).select("id").eq("login", who).eq("day", today).limit(50);
    const used = (r.data || []).length;

    const st = statsOf(row, items);
    return {
      ok: true, login: who,
      coins: Number(row.coins) || 0,
      accuracy: row.accuracy === null || row.accuracy === undefined ? null : Number(row.accuracy),
      bestScore: row.best_score === null || row.best_score === undefined ? null : Number(row.best_score),
      items,
      depot: { tier: st.depot.tier, name: st.depot.name, art: st.depot.art },
      /* 🎨 สีที่เลือกไว้ — จอหมุนสีรูปเอาเอง ไม่มีรูปแยกสี */
      paint: row.paint || paint.FREE,
      paintHue: paint.hueOf(row.paint),
      paintName: paint.nameOf(row.paint),
      space: st.space, spaceReal: st.spaceReal, spaceLost: st.spaceLost,
      speed: st.speed, condition: st.condition,
      capLeft: st.capLeft, needFix: st.needFix,
      /* ตู้ที่จะได้ในรอบถัดไป — จอเอาไปบอกล่วงหน้าว่าตู้ใหญ่แค่ไหน */
      dockSize: dock.sizeOf(st.depot.tier),
      dockLimitMs: dock.limitOf(dock.perItemOf(st), dock.sizeOf(st.depot.tier)),
      runsLeft: runsLeft(used),
      /* ยังไม่เคยเล่น = ยังไม่มีแถวในฐาน (จอขึ้นข้อความต้อนรับได้) */
      fresh: !p.data,
    };
  }

  /** อ่านสถานะกระเป๋า + ของที่มี — ใช้ร่วมกันทั้งร้านและการซื้อ */
  async function walletOf(who) {
    const earn = await supabase.from(T_EARN).select("amount").eq("login", who).limit(5000);
    if (earn.error) return { error: "อ่านเหรียญไม่ได้" };
    const coins = round2((earn.data || []).reduce((s, r) => s + (Number(r.amount) || 0), 0));

    const it = await supabase.from(T_ITEM).select("item_key").eq("login", who).limit(100);
    if (it.error) return { error: "อ่านของไม่ได้" };

    const p = await supabase.from(T_PLAYER).select("truck_tier, condition").eq("login", who).maybeSingle();
    return {
      coins,
      items: (it.data || []).map((x) => x.item_key),
      tier: p.data ? Number(p.data.truck_tier) || 1 : 1,
      condition: p.data && p.data.condition !== null && p.data.condition !== undefined
        ? Number(p.data.condition) : 100,
    };
  }

  /** ของในร้าน พร้อมสถานะว่าซื้อได้ไหม */
  async function shelf(login) {
    const who = String(login || "").trim();
    if (!who) return { error: "ไม่รู้ว่าใคร" };
    const w = await walletOf(who);
    if (w.error) return w;
    return Object.assign({ ok: true, coins: w.coins, condition: w.condition }, shop.shelfOf(w.coins, w.items, w.tier));
  }

  /**
   * 🔧 ซื้อของ / เปลี่ยนรถ / ซ่อม
   *
   * 🔑 ลำดับสำคัญ — **ลงของก่อน แล้วค่อยหักเหรียญ**
   *    game_item มีคีย์ไม่ซ้ำ (login + item_key) ⇒ กดรัวๆ ครั้งที่สองล้มเอง
   *    ถ้าหักเหรียญก่อนแล้วลงของล้ม = เหรียญหายฟรี ซึ่งแก้ยากกว่ามาก
   */
  async function buy(login, what, key) {
    const who = String(login || "").trim();
    if (!who) return { error: "ไม่รู้ว่าใคร" };
    const w = await walletOf(who);
    if (w.error) return w;

    /* ── อุปกรณ์ ── */
    if (what === "gear") {
      const c = shop.canBuyGear(key, w.coins, w.items);
      if (!c.ok) return { error: c.error };

      /* ① ลงของก่อน — ซ้ำ = ล้มตรงนี้ ยังไม่เสียเงิน */
      const ins = await supabase.from(T_ITEM)
        .insert({ login: who, item_key: c.gear.key, equipped: true });
      if (ins.error) {
        const dup = String(ins.error.code || "") === "23505" || /duplicate/i.test(ins.error.message || "");
        return { error: dup ? "มีของชิ้นนี้อยู่แล้ว" : "ซื้อไม่สำเร็จ" };
      }

      /* ② หักเหรียญ */
      const pay = await supabase.from(T_EARN).upsert(shop.buyGearRow(who, c.gear), { onConflict: "login,day,kind,ref" });
      if (pay.error) {
        /* หักไม่ได้ = คืนของ ไม่ให้ได้ของฟรี */
        await supabase.from(T_ITEM).delete().eq("login", who).eq("item_key", c.gear.key);
        return { error: "หักเหรียญไม่สำเร็จ ลองใหม่อีกครั้ง" };
      }
      return { ok: true, bought: c.gear.name, paid: c.gear.price };
    }

    /* ── เปลี่ยนรถ ── */
    if (what === "depot") {
      const c = shop.canBuyDepot(key, w.coins, w.tier);
      if (!c.ok) return { error: c.error };

      if (c.pay > 0) {
        const pay = await supabase.from(T_EARN).upsert(shop.buyDepotRow(who, c.depot), { onConflict: "login,day,kind,ref" });
        if (pay.error) return { error: "หักเหรียญไม่สำเร็จ ลองใหม่อีกครั้ง" };
      }
      const up = await supabase.from(T_PLAYER)
        .upsert({ login: who, truck_tier: c.depot.tier, updated_at: new Date().toISOString() }, { onConflict: "login" });
      if (up.error) return { error: "เปลี่ยนรถไม่สำเร็จ" };
      return { ok: true, bought: c.depot.name, paid: c.pay };
    }

    /* ── ซ่อม ── */
    if (what === "repair") {
      const c = shop.canRepair(w.coins, w.condition);
      if (!c.ok) return { error: c.error };

      const pay = await supabase.from(T_EARN).upsert(shop.repairRow(who), { onConflict: "login,day,kind,ref" });
      if (pay.error) return { error: "หักเหรียญไม่สำเร็จ ลองใหม่อีกครั้ง" };

      const up = await supabase.from(T_PLAYER)
        .upsert({ login: who, condition: 100, updated_at: new Date().toISOString() }, { onConflict: "login" });
      if (up.error) return { error: "ซ่อมไม่สำเร็จ" };
      return { ok: true, bought: "ซ่อมรถ", paid: c.pay };
    }

    /* ── 🎨 สีรถ ── */
    if (what === "paint") {
      const got = await badgeKeysOf(who);
      const owned = (w.items || []).filter((x) => String(x).indexOf("paint:") === 0)
        .map((x) => String(x).slice(6));

      const c = paint.canUse(key, owned, w.coins, got);
      if (!c.ok) return { error: c.error };

      const p = paint.BY_KEY.get(String(key));

      /* ซื้อใหม่: ลงของก่อน แล้วค่อยหักเหรียญ (เหมือนอุปกรณ์)
         🪤 เก็บเป็นของในคลัง ไม่ใช่แค่เปลี่ยนสีที่ตัวคน
            ไม่งั้นเปลี่ยนไปสีอื่นแล้วกลับมา ต้องจ่ายซ้ำ */
      if (c.buy) {
        const ins = await supabase.from(T_ITEM)
          .insert({ login: who, item_key: "paint:" + p.key, equipped: false });
        if (ins.error) {
          const dup = String(ins.error.code || "") === "23505" || /duplicate/i.test(ins.error.message || "");
          if (!dup) return { error: "ซื้อสีไม่สำเร็จ" };
        }
        const pay = await supabase.from(T_EARN)
          .upsert(paint.buyRow(who, p, shop.today()), { onConflict: "login,day,kind,ref" });
        if (pay.error) return { error: "หักเหรียญไม่สำเร็จ ลองใหม่อีกครั้ง" };
      }

      const up = await supabase.from(T_PLAYER)
        .upsert({ login: who, paint: p.key, updated_at: new Date().toISOString() }, { onConflict: "login" });
      if (up.error) return { error: "เปลี่ยนสีไม่สำเร็จ" };
      return { ok: true, bought: p.name, paid: c.pay };
    }

    return { error: "ไม่รู้ว่าจะซื้ออะไร" };
  }

  /** คีย์ป้ายที่คนนี้ได้แล้ว — ใช้ตัดสินสีที่ต้องปลดล็อก */
  async function badgeKeysOf(who) {
    try {
      const b = await badges(who);
      return (b && b.list || []).filter((x) => x.done).map((x) => x.key);
    } catch (e) { return []; }
  }

  /**
   * 🏆 กระดานของรอบแข่งที่กำลังเดินอยู่
   *
   * 🪤 ไม่มีตารางรอบแยก — อ่านจากผลวิ่งที่มีอยู่โดยกรองตามช่วงวัน
   *    (มี index (day, time_ms) อยู่แล้ว) เพิ่มตารางใหม่ = มีที่ให้ข้อมูลไม่ตรงกันอีกที่
   */
  async function seasonBoard(login) {
    const now = season.seasonOf(shop.today());
    if (!now) return { error: "อ่านรอบไม่ได้" };

    const { data, error } = await supabase.from(T_RUN)
      .select("login, time_ms").gte("day", now.from).lte("day", now.to).limit(5000);
    if (error) return { error: "อ่านผลวิ่งไม่ได้" };

    const rows = season.rankOf(data || []);
    const who = String(login || "").trim();
    const mine = rows.find((r) => r.login === who) || null;

    /* ใส่ชื่อเล่นให้เฉพาะคนที่ขึ้นกระดาน ไม่ต้องอ่านทั้งทะเบียน */
    const top = rows.slice(0, 20);
    const names = await nameMap([...new Set(top.concat(mine ? [mine] : []).map((r) => r.login))]);
    const fill = (r) => r && Object.assign({}, r, {
      nickname: names.get(r.login) || r.login,
      prize: season.prizeOf(r.rank),
    });

    return {
      ok: true,
      season: { key: now.key, from: now.from, to: now.to, daysLeft: now.daysLeft, text: season.seasonText(now) },
      prize: season.PRIZE,
      rows: top.map(fill),
      me: mine ? fill(mine) : null,
      total: rows.length,
    };
  }

  /** ชื่อเล่นของคนกลุ่มหนึ่ง — คนที่ยังไม่มีแถวก็ไม่พัง */
  async function nameMap(logins) {
    const out = new Map();
    const ids = (logins || []).filter(Boolean);
    if (!ids.length) return out;
    const { data } = await supabase.from(T_PLAYER).select("login, nickname").in("login", ids);
    for (const r of data || []) if (r && r.nickname) out.set(r.login, r.nickname);
    return out;
  }

  /**
   * 🥇 ปิดรอบที่แล้วแล้วจ่ายรางวัล
   *
   * เรียกได้บ่อยเท่าไหร่ก็ได้ — กุญแจกันซ้ำผูกกับชื่อรอบ
   * 🪤 จ่ายเฉพาะตอนข้ามสัปดาห์จริง ไม่ใช่ตอนกลางรอบ
   */
  async function closeSeason(todayStr) {
    const day = String(todayStr || shop.today());
    const prev = season.prevSeason(day);
    if (!prev) return { error: "อ่านรอบไม่ได้" };

    const { data, error } = await supabase.from(T_RUN)
      .select("login, time_ms").gte("day", prev.from).lte("day", prev.to).limit(5000);
    if (error) return { error: "อ่านผลวิ่งไม่ได้" };

    const win = season.winnersOf(season.rankOf(data || []));
    if (!win.length) return { ok: true, season: prev.key, paid: 0, note: "ไม่มีใครวิ่งในรอบนั้น" };

    const rows = win.map((w) => season.prizeRow(w, prev, day));
    const up = await supabase.from(T_EARN).upsert(rows, { onConflict: "login,day,kind,ref" });
    if (up.error) return { error: "จ่ายรางวัลไม่สำเร็จ" };

    return { ok: true, season: prev.key, paid: rows.length,
      winners: win.map((w) => ({ rank: w.rank, login: w.login, timeMs: w.timeMs, coins: season.prizeOf(w.rank) })) };
  }

  /** 🎨 ชั้นวางสี */
  async function paints(login) {
    const who = String(login || "").trim();
    if (!who) return { error: "ไม่รู้ว่าใคร" };

    const w = await walletOf(who);
    if (w.error) return w;

    const p = await supabase.from(T_PLAYER).select("paint").eq("login", who).maybeSingle();
    const now = (p.data && p.data.paint) || paint.FREE;
    const owned = (w.items || []).filter((x) => String(x).indexOf("paint:") === 0)
      .map((x) => String(x).slice(6));

    return { ok: true, coins: w.coins, now,
      list: paint.shelfOf(now, owned, w.coins, await badgeKeysOf(who)) };
  }

  /**
   * 🏁 วิ่งหนึ่งรอบ
   *
   * 🪤 ลงผลก่อน แล้วค่อยอัปเดตสถิติ — เหมือนตอนซื้อของ
   *    ถ้าลงผลไม่ได้แต่สถิติขึ้นไปแล้ว จะมีคนที่สถิติดีแต่ไม่มีรอบวิ่งรองรับ
   */
  /**
   * เลขประจำตู้ — วัน + รอบที่เท่าไหร่ของวันนั้น
   * 🪤 ทุกคนในวันเดียวกัน รอบเดียวกัน ต้องเจอตู้เหมือนกัน
   *    ไม่งั้นคนกดรีจนได้ตู้ง่ายจะได้เปรียบ กระดานอันดับก็ไม่มีความหมาย
   */
  function seedOf(day, roundNo) {
    const d = String(day || "").replace(/-/g, "");
    return (Number(d) || 1) * 10 + (Number(roundNo) || 0);
  }

  /**
   * 📦 ของในตู้ของรอบนี้
   * 🪤 สุ่มที่ฝั่งฐาน ไม่ใช่หน้าจอ — ทุกคนในวันเดียวกันรอบเดียวกันต้องเจอตู้เหมือนกัน
   *    ถ้าหน้าจอสุ่มเอง คนกดรีจนได้ตู้ง่ายจะได้เปรียบ
   */
  async function dockNow(login) {
    const who = String(login || "").trim();
    if (!who) return { error: "ไม่รู้ว่าใคร" };

    const day = shop.today();
    const done = await supabase.from(T_RUN).select("id").eq("login", who).eq("day", day).limit(50);
    if (done.error) return { error: "อ่านรอบที่เล่นไปแล้วไม่ได้" };

    const gate = dock.canDock((done.data || []).length);
    if (!gate.ok) return { error: gate.error };

    const p = await supabase.from(T_PLAYER).select("truck_tier").eq("login", who).maybeSingle();
    const tier = Number(p.data && p.data.truck_tier) || 1;
    const it = await supabase.from(T_ITEM).select("item_key").eq("login", who).limit(200);
    const st = depotLib.statsOf({ truck_tier: tier }, (it.data || []).map((x) => x.item_key));

    const size = dock.sizeOf(tier);
    const c = dock.makeContainer(seedOf(day, (done.data || []).length), size);
    return {
      ok: true, items: c.items, seed: c.seed, size,
      limitMs: dock.limitOf(dock.perItemOf(st), size),
      left: gate.left,
    };
  }

  async function run(login, hits) {
    const who = String(login || "").trim();
    if (!who) return { error: "ไม่รู้ว่าใคร" };

    const day = shop.today();
    const done = await supabase.from(T_RUN).select("id").eq("login", who).eq("day", day).limit(50);
    if (done.error) return { error: "อ่านรอบที่วิ่งไปแล้วไม่ได้" };

    const gate = dock.canDock((done.data || []).length);
    if (!gate.ok) return { error: gate.error };

    const w = await walletOf(who);
    if (w.error) return w;

    const p = await supabase.from(T_PLAYER)
      .select("truck_tier, condition, accuracy, best_score").eq("login", who).maybeSingle();
    if (p.error) return { error: "อ่านโกดังไม่ได้" };
    const row = p.data || {};

    /* 🔴 ผลที่หน้าจอส่งมาปลอมได้ — dockRun บีบทุกค่าเข้ากรอบก่อนจ่ายเหรียญ */
    const r = dock.dockRun(
      { truck_tier: row.truck_tier, condition: row.condition },
      w.items, row.accuracy, hits, seedOf(day, (done.data || []).length),
    );

    /* ① ลงผลรอบนี้ */
    const ins = await supabase.from(T_RUN)
      .insert({ login: who, day, time_ms: r.ms, score: r.score, hit: r.hit, miss: r.miss, seed: r.seed });
    if (ins.error) return { error: "บันทึกผลไม่สำเร็จ ลองใหม่อีกครั้ง" };

    /* ② สถิติ + สภาพรถ */
    const best = dock.isBest(r.score, row.best_score);
    const patch = { login: who, condition: r.conditionAfter, updated_at: new Date().toISOString() };
    if (best) patch.best_score = r.score;
    const up = await supabase.from(T_PLAYER).upsert(patch, { onConflict: "login" });
    /* 🪤 ผลรอบลงแล้ว อัปเดตสถิติพลาด = บอกไปตรงๆ ไม่เงียบ
       (รอบนับไปแล้วจริง จะถือว่าล้มทั้งหมดก็ไม่ถูก) */
    if (up.error) return { ok: true, timeMs: r.timeMs, best: false, warn: "บันทึกสถิติไม่สำเร็จ" };

    return {
      ok: true, best,
      score: r.score, coins: r.coins, hit: r.hit, miss: r.miss, leftOver: r.left,
      clean: r.clean, rate: r.rate, text: dock.resultText(r),
      space: r.space, speed: r.speed, condition: r.conditionAfter, needFix: r.needFix,
      bestScore: best ? r.score : Number(row.best_score) || null,
      left: gate.left - 1,
    };
  }

  /** 🏆 กระดานอันดับ — คะแนนสูงสุดขึ้นก่อน */
  async function board(login) {
    const who = String(login || "").trim();
    const { data, error } = await supabase.from(T_PLAYER)
      .select("login, nickname, best_score, truck_tier").limit(500);
    if (error) return { error: "อ่านกระดานไม่ได้" };
    const rows = dock.rankOf((data || []).map((r) => ({ ...r, score: r.best_score })))
      .map((r) => {
        const src = (data || []).find((d) => d.login === r.login) || {};
        return { ...r, nickname: src.nickname, truck_tier: src.truck_tier };
      });
    const me = rows.find((r) => r.login === who) || null;
    return { ok: true, rows: rows.slice(0, 20), me, total: rows.length };
  }

  /** 🏅 ภารกิจสัปดาห์นี้ — ทำได้เท่าไหร่ เหลืออีกเท่าไหร่ */
  async function quests(login) {
    const who = String(login || "").trim();
    if (!who) return { error: "ไม่รู้ว่าใคร" };

    const days = quest.weekDays(shop.today(), 7);
    const earn = await supabase.from(T_EARN)
      .select("kind, amount, detail").eq("login", who).in("day", days).limit(5000);
    if (earn.error) return { error: "อ่านผลงานไม่ได้" };

    const it = await supabase.from(T_ITEM).select("item_key").eq("login", who).limit(100);
    if (it.error) return { error: "อ่านของไม่ได้" };
    const items = (it.data || []).map((x) => x.item_key);

    /* 🪤 รางวัลที่รับแล้วดูจาก "ของที่มี" เป็นหลัก ไม่ใช่รายการแยกต่างหาก
       ⇒ ลบรายการทิ้งก็รับซ้ำไม่ได้ เพราะของยังอยู่ */
    const list = quest.progressOf(earn.data || [], items, items);
    return { ok: true, from: days[0], to: days[days.length - 1], quests: list };
  }

  /**
   * 🎁 กดรับรางวัล
   *
   * 🔑 ลำดับเดียวกับการซื้อ — ลงของก่อน คีย์ไม่ซ้ำกันรับซ้ำเอง
   *    รางวัลไม่ใช่เหรียญ จึงไม่มีขั้นหักเงิน
   */
  async function claim(login, key) {
    const who = String(login || "").trim();
    if (!who) return { error: "ไม่รู้ว่าใคร" };

    const q = await quests(who);
    if (q.error) return q;

    const gate = quest.canClaim(key, q.quests);
    if (!gate.ok) return { error: gate.error };

    const ins = await supabase.from(T_ITEM)
      .insert({ login: who, item_key: gate.quest.reward, equipped: true });
    if (ins.error) {
      const dup = String(ins.error.code || "") === "23505" || /duplicate/i.test(ins.error.message || "");
      return { error: dup ? "รับรางวัลนี้ไปแล้ว" : "รับรางวัลไม่สำเร็จ" };
    }
    return { ok: true, got: gate.quest.rewardName, key: gate.quest.reward };
  }

  /** ยอดเหรียญของวันหนึ่ง แยกตามคน */
  async function coinsByDay(day) {
    const { data, error } = await supabase.from(T_EARN)
      .select("login, amount").eq("day", day).limit(5000);
    if (error) return null;
    const out = {};
    for (const r of data || []) {
      /* 🪤 นับเฉพาะผลงาน บรรทัดติดลบคือการซื้อของ ไม่ใช่สิ่งที่ควรเด้งบอก */
      const v = Number(r.amount) || 0;
      if (v <= 0) continue;
      out[r.login] = round2((out[r.login] || 0) + v);
    }
    return out;
  }

  /**
   * 🔔 ซิงก์งานของวันนี้ แล้วเด้งบอกคนที่ได้เหรียญเพิ่ม
   *
   * เรียกจากรอบเช็คทุก ๆ ช่วง — ตัวมันเองรู้ว่าควรเด้งไหม (ดู game-ping)
   *
   * @param {function} send  ส่งแจ้งเตือน (login, payload) → Promise
   */
  const lastPing = {};
  async function pingCoins(send, now) {
    const t = now === undefined ? Date.now() : now;
    if (!ping.inWindow(t)) return { skip: "นอกเวลา" };

    const day = shop.today();
    const before = await coinsByDay(day);
    if (!before) return { error: "อ่านเหรียญไม่ได้" };

    const synced = await syncDay(day);
    if (synced && synced.error) return { error: synced.error };

    const after = await coinsByDay(day);
    if (!after) return { error: "อ่านเหรียญรอบสองไม่ได้" };

    const rows = ping.whoToPing(before, after, lastPing, t);
    let sent = 0;
    for (const r of rows) {
      try {
        const okSend = await send(r.login, ping.pingText(r));
        /* 🪤 จดเวลาเฉพาะตอนส่งสำเร็จ — ไม่งั้นคนที่ยังไม่เปิดแจ้งเตือน
           จะโดนกันไว้ 45 นาทีทั้งที่ไม่เคยได้รับอะไรเลย */
        if (okSend) { lastPing[r.login] = t; sent += 1; }
      } catch (e) {
        console.error("[garage] เด้งเหรียญไม่ได้ →", r.login, (e && e.message) || e);
      }
    }
    return { ok: true, day, found: rows.length, sent };
  }

  /** 🏅 ป้ายสะสมของคนคนหนึ่ง */
  async function badges(login) {
    const id = String(login || "").trim();
    if (!id) return { error: "ไม่รู้ว่าใคร" };

    const [er, pl, rn] = await Promise.all([
      supabase.from(T_EARN).select("kind, amount, detail").eq("login", id).limit(5000),
      supabase.from(T_PLAYER).select("truck_tier, best_score").eq("login", id).maybeSingle(),
      supabase.from(T_RUN).select("id", { count: "exact", head: true }).eq("login", id),
    ]);
    if (er.error) return { error: "อ่านผลงานไม่ได้" };

    const p = pl.data || {};
    const tier = Number(p.truck_tier) || 1;

    /* เพดานแต่งรถ — ต้องอ่านของที่ซื้อไว้ด้วย */
    const it = await supabase.from(T_ITEM).select("item_key, qty").eq("login", id).limit(200);
    const st = depotLib.statsOf({ truck_tier: tier }, it.data || []);

    const list = badge.badgesOf({
      earns: er.data || [],
      races: Number(rn.count) || 0,
      best: Number(p.best_score) || 0,
      tier,
      capped: !!st.capped,
    });
    return { ok: true, list, score: badge.badgeScore(list) };
  }

  /** 🤝 ผลแข่งทีมของ 7 วันล่าสุด */
  async function teamMatch(days) {
    const n = Math.max(1, Math.min(30, Number(days) || 7));
    const from = quest.weekDays(shop.today(), n)[0];
    const { data, error } = await supabase.from(T_EARN)
      .select("login, kind, amount").gte("day", from).limit(10000);
    if (error) return { error: "อ่านผลแข่งไม่ได้" };

    const m = team.matchOf(data || []);
    return { ok: true, since: from, days: n, teams: m.teams, winner: m.winner, tie: m.tie, text: team.matchText(m) };
  }

  /**
   * 🏭 ลานอู่ — ทั้งทีมอยู่ตรงไหนวันนี้
   *
   * ภูม 2026-12-29: *"ทุกคนเห็นทั้งลาน"* + *"เอาตามแผนก ตามตำแหน่ง"*
   * 🔒 อ่านอย่างเดียว ไม่เขียนอะไรกลับ — เปิดดูกี่ครั้งก็ไม่กระทบเหรียญใคร
   * 🪤 ระบบงานล่ม = ยังวาดลานได้ (คนยืนตามแผนกเหมือนเดิม แค่ไม่มียอดงาน)
   */
  async function yardToday(day) {
    const d = String(day || "").trim() || yesterdayTh(1);

    const q = await supabase.from("bot_staff")
      .select("login,name,nickname,department,position,roles,active")
      .eq("active", true).limit(500);
    if (q.error) return { error: "อ่านทะเบียนพนักงานไม่ได้" };

    let work = null;
    try {
      const res = await pacredGet("work-day", { day: d });
      work = (res && res.workDay) || null;
    } catch { /* งานล่ม = วาดลานเปล่า ไม่ขึ้นข้อความผิดพลาดทั้งหน้า */ }

    /* 🅿️ ใครถูกลากไปคู่กับรถคันไหนไว้ (ของในอู่ล้วน ไม่แตะงานจริง) */
    let bays = new Map();
    const bq = await supabase.from(T_BAY).select("bay,login").eq("day", d);
    if (!bq.error) bays = bayLib.assignOf(bq.data);

    const zones = yard.yardOf(q.data || [], work);
    /* 📍 ติดพิกัดบนผังไปกับคนเลย — จอแค่วางตามที่บอก ไม่คิดเลขเอง */
    for (const z of zones) z.people.forEach((p, k) => {
      p.at = yard.placeOf(z.id, k);
      /* 🚶 เส้นทางเดิน — คนที่มีงานวันนี้เดินแวะจุดอื่นได้ คนว่างยืนที่เดิม */
      p.route = yard.routeOf(z.id, k, !!(p.run || p.boxes));
      for (const [bay, who] of bays.entries()) if (who === p.login) p.bay = bay;
    });
    const boxes = ((work && work.warehouse) || []).reduce((s, w) => s + (Number(w.boxes) || 0), 0);
    const runs = ((work && work.driverRuns) || []);
    return {
      ok: true, day, zones,
      sum: {
        boxes,
        stops: runs.reduce((s, r) => s + (Number(r.stops) || 0), 0),
        doneStops: runs.reduce((s, r) => s + (Number(r.doneStops) || 0), 0),
        drivers: new Set(runs.map((r) => r.driver).filter(Boolean)).size,
      },
      lamps: yard.LAMP_SPOTS,
      bays: Object.fromEntries(bays),
      trucks: bayLib.BAY_TRUCKS,
      live: !!work,
    };
  }

  /**
   * 🅿️ ลากคนไปวางคู่กับรถคันหนึ่ง
   *
   * ภูม 2026-12-30: *"ให้แบบสามารถกดลากที่ตัวละครไปวางที่รถขนนั้นๆ"*
   * 🔒 ภูมเลือกทางที่ไม่แตะระบบงานจริง — จำไว้เฉยๆ ว่าใครคู่กับคันไหน
   *    ลากผิดก็แค่ลากใหม่ ไม่มีทางทำให้รอบส่งของจริงเพี้ยน
   */
  async function setBay(day, bay, login, by) {
    const d = String(day || "").trim() || yesterdayTh(1);
    const cur = await supabase.from(T_BAY).select("bay,login").eq("day", d);
    if (cur.error) return { error: "อ่านช่องจอดไม่ได้" };

    const plan = bayLib.dropPlan(bayLib.assignOf(cur.data), bay, login);
    if (plan.error) return { error: plan.error };
    if (plan.noop) return { ok: true, noop: true, bay: plan.bay };

    /* ล้างช่องเดิมของคนนี้ก่อน ไม่งั้นโผล่ 2 ช่อง */
    for (const b of plan.clear) {
      const del = await supabase.from(T_BAY).delete().eq("day", d).eq("bay", b);
      if (del.error) return { error: "ย้ายออกจากช่องเดิมไม่ได้" };
    }
    const up = await supabase.from(T_BAY)
      .upsert({ day: d, bay: plan.bay, login: plan.login, set_by: by || null, set_at: new Date().toISOString() },
              { onConflict: "day,bay" });
    if (up.error) return { error: "บันทึกช่องจอดไม่ได้" };
    return { ok: true, bay: plan.bay, login: plan.login, replaced: plan.replaced || null };
  }

  /** เอาคนออกจากช่อง (ลากกลับเข้าลาน) */
  async function clearBay(day, login) {
    const d = String(day || "").trim() || yesterdayTh(1);
    const plan = bayLib.clearPlan(new Map(), login);
    if (plan.error) return { error: plan.error };
    const del = await supabase.from(T_BAY).delete().eq("day", d).eq("login", plan.login);
    if (del.error) return { error: "เอาออกจากช่องไม่ได้" };
    return { ok: true, login: plan.login };
  }

  /**
   * 📋 จุดส่งของรอบนั้น + รูปที่คนขับถ่ายตอนปิดงาน
   *
   * ภูม 2026-12-29: *"กดช่อง → กางดูจุดส่ง + รูปที่ถ่าย"*
   * 🔒 อ่านอย่างเดียว · ส่งต่อเฉพาะช่องที่จอใช้ (ไม่ส่งพิกัดหมุดออกไปโดยไม่จำเป็น)
   */
  async function runStops(runId) {
    const id = Number(runId);
    if (!Number.isFinite(id) || id <= 0) return { error: "ไม่รู้ว่ารอบไหน" };
    let res;
    try {
      res = await pacredGet("driver-runs", { run: id });
    } catch (e) {
      return { error: (e && e.message) || "ต่อระบบงานไม่ได้" };
    }
    const items = (res && res.items) || [];
    return {
      ok: true, run: id,
      items: items.map((it) => ({
        pr: it.pr || null,
        tracking: it.tracking || null,
        boxes: Number(it.boxes) || 0,
        done: !!it.done,
        address: it.address || null,
        carrier: it.carrier || null,
        photos: Array.isArray(it.photos) ? it.photos.slice(0, 3) : [],
      })),
    };
  }

  return { syncDay, myWork, myDepot, shelf, buy, run, board, quests, claim, pingCoins, coinsByDay, badges, teamMatch, paints, dockNow, yardToday, runStops, setBay, clearBay, seasonBoard, closeSeason, yesterdayTh, dueDay, T_EARN, T_PLAYER, T_SYNC };
}

module.exports = { createGameSync, yesterdayTh, dueDay, thHour };
