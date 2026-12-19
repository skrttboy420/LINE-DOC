/**
 * plan-page.js — หน้า /plan (ปฏิทินแพลนงาน) + ท่อข้อมูล (ภูม 2026-12-19)
 *
 * ภูม: *"อยากเพิ่มเมนูใหม่ เมนู ปฏิทินแพลนงาน ที่ sidebar เอาไว้ให้ในโกดังรีเช็คงานกันได้
 *        เพราะพวกพนักงานออฟฟิต CS กับ เซล มันชอบมาแจ้งในไลน์กลุ่ม ... แชทมันดันขึ้นก็ลืมกันได้"*
 *
 * 🔒 ด่านสิทธิ์ใช้ของกลางตัวเดียวกับแอปอื่น (`app-session.js`)
 * 🔒 ไม่เขียนอะไรกลับเข้าระบบ Pacred — นัดเก็บในฐานของบอท · สถานะอ่านอย่างเดียว
 */

const fs = require("node:fs");
const path = require("node:path");
const express = require("express");
const { mountPwa, injectPwa } = require("./pwa");
const { inAppBrowser, welcomePage } = require("./app-session");
const { appById } = require("./app-access");
const { injectRail } = require("./app-rail");
const { DAY_RE } = require("./plan-calendar");

const APP_ID = "plan";

let pageCache = null;
function readPage() {
  if (!pageCache || process.env.NODE_ENV !== "production") {
    pageCache = fs.readFileSync(path.join(__dirname, "plan.html"), "utf8");
  }
  return pageCache;
}

/** ชื่อ/รหัสของคนที่เปิดอยู่ — ของกลางคืนรูปแบบไม่เหมือนกันทุกที่ */
function personOf(staff) {
  if (!staff) return null;
  const s = staff.staff || staff;
  return {
    code: s.member_code || s.code || null,
    nickname: s.nickname || null,
    name: s.name || null,
    line_user_id: s.line_user_id || null,
  };
}

/** ชื่อที่เอาไปลงช่อง "คนบันทึก" */
function whoText(me) {
  if (!me) return null;
  return [me.nickname || me.name, me.code].filter(Boolean).join(" · ") || null;
}

function mountPlan(app, session, plans) {
  mountPwa(app, {
    base: "/plan",
    name: "ปฏิทินแพลนงาน · Pacred Logistic",
    short: "ปฏิทิน",
    themeColor: "#B30000",
    bgColor: "#f4f5f7",
    startUrl: "/plan",
  });

  /* ── หน้าเว็บ ── */
  app.get("/plan", async (req, res) => {
    if (!session) return res.status(503).type("text/plain; charset=utf-8").send("ยังไม่ได้เปิดระบบสิทธิ์");
    const staff = await session.pageGuard(req, res, APP_ID, { cleanUrl: "/plan" });
    if (!staff) return;
    const me = personOf(staff);

    const meta = appById(APP_ID) || {};
    if (inAppBrowser(req) && String(req.query.go || "") !== "1") {
      const base = String(process.env.RENDER_EXTERNAL_URL || process.env.SELF_URL || "").replace(/[/]+$/, "");
      return res.type("html").send(welcomePage({
        name: (me?.nickname || me?.name || "") + (me?.code ? " · " + me?.code : ""),
        url: base + "/plan",
        ua: req.headers["user-agent"],
        appLabel: meta.label || "ปฏิทินแพลนงาน",
        emoji: meta.emoji || "📅",
      }));
    }
    res.type("html").send(injectPwa(injectRail(readPage(), APP_ID, "plan.html"), "/plan"));
  });

  /* ── นัดในช่วงวัน (ปฏิทินเปิดทีละเดือน/สัปดาห์) ── */
  app.get("/plan/api/range", async (req, res) => {
    const staff = session ? await session.apiGuard(req, res, APP_ID) : null;
    if (!staff) return;
    if (!plans) return res.status(503).json({ error: "ยังต่อปฏิทินไม่ได้ — ยังไม่ได้รันไฟล์ plan-calendar-schema.sql" });

    const from = String(req.query.from || "");
    const to = String(req.query.to || "");
    if (!DAY_RE.test(from) || !DAY_RE.test(to)) return res.status(400).json({ error: "ต้องบอกช่วงวัน" });
    try {
      const rows = await plans.range(from, to);
      res.json({ ok: true, rows, me: whoText(personOf(staff)) });
    } catch (e) {
      res.status(500).json({ error: (e && e.message) || "อ่านปฏิทินไม่ได้" });
    }
  });

  /* ── เพิ่มนัด ── */
  app.post("/plan/api/add", express.json({ limit: "8kb" }), async (req, res) => {
    const staff = session ? await session.apiGuard(req, res, APP_ID) : null;
    if (!staff) return;
    if (!plans) return res.status(503).json({ error: "ยังต่อปฏิทินไม่ได้" });
    try {
      const id = await plans.add(req.body || {}, whoText(personOf(staff)));
      res.json({ ok: true, id });
    } catch (e) {
      res.status(400).json({ error: (e && e.message) || "บันทึกนัดไม่สำเร็จ" });
    }
  });

  /* ── แก้นัด ── */
  app.post("/plan/api/edit", express.json({ limit: "8kb" }), async (req, res) => {
    const staff = session ? await session.apiGuard(req, res, APP_ID) : null;
    if (!staff) return;
    if (!plans) return res.status(503).json({ error: "ยังต่อปฏิทินไม่ได้" });
    const body = req.body || {};
    try {
      await plans.edit(body.id, body, whoText(personOf(staff)));
      res.json({ ok: true });
    } catch (e) {
      res.status(400).json({ error: (e && e.message) || "แก้นัดไม่สำเร็จ" });
    }
  });

  /* ── ลบนัด ── */
  app.post("/plan/api/remove", express.json({ limit: "2kb" }), async (req, res) => {
    const staff = session ? await session.apiGuard(req, res, APP_ID) : null;
    if (!staff) return;
    if (!plans) return res.status(503).json({ error: "ยังต่อปฏิทินไม่ได้" });
    try {
      await plans.remove((req.body || {}).id);
      res.json({ ok: true });
    } catch (e) {
      res.status(400).json({ error: (e && e.message) || "ลบนัดไม่สำเร็จ" });
    }
  });

  /* ── ปิด/เปิดงานด้วยมือ (งานที่ไม่ได้ส่งทางรถเรา) ── */
  app.post("/plan/api/close", express.json({ limit: "2kb" }), async (req, res) => {
    const staff = session ? await session.apiGuard(req, res, APP_ID) : null;
    if (!staff) return;
    if (!plans) return res.status(503).json({ error: "ยังต่อปฏิทินไม่ได้" });
    const body = req.body || {};
    try {
      await plans.close(body.id, whoText(personOf(staff)), body.on !== false);
      res.json({ ok: true });
    } catch (e) {
      res.status(400).json({ error: (e && e.message) || "ปิดงานไม่สำเร็จ" });
    }
  });
}

module.exports = { mountPlan, personOf, whoText, APP_ID };
