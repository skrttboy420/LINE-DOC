// ============================================================
// 🗺 build-district-geo.mjs — สร้างสมุดเขตให้หน้าวางแผนจัดส่ง
//
// ภูม 2026-12-11: *"ตอนนี้เรายังไม่มีหมุดของแต่ละเขตอะ ภูมิอยากให้เพิ่มมาด้วยได้หรือป่าว
//   แล้วเวลากดก็จะมีเส้นปะตามเขตที่เรากดเลย เหมือนในgoogle map"*
// ภูม 2026-12-11: *"ถ้าอย่าง นน-ปทุม ก็ดูเขตในแมพว่ามีเขตไหนในกรุงเทพที่อยุ่โซนนอกติดกัน
//   ก็พ่วงไปได้ … คืออย่าใช้แค่วิธีเดียวอะ"*
//
// ⇒ ไฟล์นี้ตอบทั้ง 2 เรื่องจาก **ขอบเขตจริงของกรมการปกครอง** ไม่ใช่ความจำของใคร:
//    ① หมุดกลางเขต + เส้นขอบ (ไว้วาดเส้นปะบนแผนที่)
//    ② "เขตไหนติดกับเขตไหน" — คำนวณจากขอบที่ชนกันจริง ⇒ ตารางนี้ **วัดมา ไม่ได้เดา**
//
// 📥 ที่มา: github.com/chingchai/OpenGISData-Thailand → districts.geojson
//    (ขอบเขตอำเภอ/เขตทั้งประเทศ 928 รายการ · เขตของ กทม. นับเป็นอำเภอระดับเดียวกัน)
//
// ▶️ วิธีรัน (ต้องมีเน็ต · รันปีละครั้งพอ ขอบเขตไม่ค่อยเปลี่ยน):
//      node scripts/build-district-geo.mjs
//    ได้ 2 ไฟล์:
//      district-near.json   ~30 KB  หมุด + เขตติดกัน  → ฝังลงหน้าจอ · trip-plan ใช้จัดโซน
//      district-shape.json  ~270 KB เส้นขอบ          → โหลดผ่าน API ตอนเปิดชั้นเขต
//
// 🪤 ไฟล์ดิบ 4.6 MB **ไม่ commit** — โหลดใหม่ทุกครั้งที่รัน (เก็บไว้ที่ .cache/)
// ============================================================
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.join(HERE, "..");
const CACHE = path.join(ROOT, ".cache");
const RAW = path.join(CACHE, "districts.geojson");
const SRC_URL = "https://raw.githubusercontent.com/chingchai/OpenGISData-Thailand/master/districts.geojson";

/* 🌏 จังหวัดที่เก็บ — กทม. + ปริมณฑล + วงรอบนอก
   เก็บเกินที่รถวิ่งจริงไว้หน่อย เพราะตาราง "ติดกัน" ต้องมีเขตข้างๆ ครบถึงจะเดินต่อได้ถูก
   (ถ้าตัดแค่ กทม. เขตริมขอบจะกลายเป็นเกาะ ไม่ติดใครเลย) */
const PROVINCES = [
  "กรุงเทพมหานคร", "นนทบุรี", "ปทุมธานี", "สมุทรปราการ", "สมุทรสาคร", "นครปฐม",
  "ฉะเชิงเทรา", "พระนครศรีอยุธยา", "นครนายก", "สมุทรสงคราม", "ราชบุรี", "สุพรรณบุรี",
  "สระบุรี", "ชลบุรี", "อ่างทอง", "สิงห์บุรี", "ลพบุรี", "นครสวรรค์", "ชัยนาท",
  "เพชรบุรี", "กาญจนบุรี", "ปราจีนบุรี", "ระยอง", "สระแก้ว",
];

/* 📏 ปัดจุดขอบลงกริด ~130 ม. แล้วหาจุดร่วม = "ขอบชนกัน"
   🪤 ขอบเขต 2 เขตที่ติดกันในไฟล์ต้นทาง **ไม่ได้วางทับกันเป๊ะทุกจุด** (คนละรอบสำรวจ)
      ⇒ ถ้าเทียบจุดตรงๆ จะได้ว่าแทบไม่มีเขตไหนติดกันเลย · ปัดลงกริดก่อนถึงจับได้
   🪤 ต้องมีจุดร่วม ≥ 2 — จุดเดียวคือแค่ "มุมแตะกัน" (เช่น 4 เขตมาเจอกันที่สี่แยก)
      ไม่ใช่ขอบยาวติดกันจริง */
const SNAP = 0.0012;
const MIN_SHARED = 2;
/* ลดจุดบนเส้นขอบก่อนเก็บ — 0.0008° ≈ 90 ม. ตาเปล่าบนจอไม่เห็นต่าง แต่ไฟล์เบาลง */
const SIMPLIFY = 0.0008;

async function ensureRaw() {
  if (fs.existsSync(RAW) && fs.statSync(RAW).size > 1e6) {
    console.log("ใช้ไฟล์ที่โหลดไว้แล้ว:", RAW);
    return;
  }
  fs.mkdirSync(CACHE, { recursive: true });
  console.log("กำลังโหลดขอบเขตจาก OpenGISData-Thailand …");
  const res = await fetch(SRC_URL);
  if (!res.ok) throw new Error("โหลดไม่ได้: HTTP " + res.status);
  fs.writeFileSync(RAW, Buffer.from(await res.arrayBuffer()));
  console.log("โหลดแล้ว", (fs.statSync(RAW).size / 1048576).toFixed(1), "MB");
}

const ringsOf = (g) =>
  g.type === "Polygon" ? g.coordinates : g.type === "MultiPolygon" ? g.coordinates.flat() : [];

/** ลดจุดบนเส้น (Douglas-Peucker) — เก็บเฉพาะจุดที่ทำให้รูปร่างเปลี่ยน */
function simplify(pts, tol) {
  if (pts.length < 4) return pts;
  const sq = (a, b) => (a[0] - b[0]) ** 2 + (a[1] - b[1]) ** 2;
  const segDist = (p, a, b) => {
    let x = a[0], y = a[1];
    const dx = b[0] - x, dy = b[1] - y;
    if (dx || dy) {
      const t = ((p[0] - x) * dx + (p[1] - y) * dy) / (dx * dx + dy * dy);
      if (t > 1) { x = b[0]; y = b[1]; } else if (t > 0) { x += dx * t; y += dy * t; }
    }
    return sq(p, [x, y]);
  };
  const t2 = tol * tol;
  const keep = new Array(pts.length).fill(false);
  keep[0] = keep[pts.length - 1] = true;
  const stack = [[0, pts.length - 1]];
  while (stack.length) {
    const [i, j] = stack.pop();
    let max = 0, at = -1;
    for (let k = i + 1; k < j; k++) {
      const d = segDist(pts[k], pts[i], pts[j]);
      if (d > max) { max = d; at = k; }
    }
    if (max > t2 && at > 0) { keep[at] = true; stack.push([i, at], [at, j]); }
  }
  return pts.filter((_, i) => keep[i]);
}

async function main() {
  await ensureRaw();
  const geo = JSON.parse(fs.readFileSync(RAW, "utf8"));
  const feats = geo.features.filter((f) => PROVINCES.includes(f.properties.pro_th));
  console.log("เขต/อำเภอที่เก็บ:", feats.length, "จาก", geo.features.length, "ทั้งประเทศ");

  const rows = feats.map((f) => {
    const p = f.properties;
    const rs = ringsOf(f.geometry);
    const grid = new Set();
    let x0 = 9e9, y0 = 9e9, x1 = -9e9, y1 = -9e9;
    for (const r of rs) for (const [x, y] of r) {
      grid.add(Math.round(x / SNAP) + "," + Math.round(y / SNAP));
      if (x < x0) x0 = x; if (y < y0) y0 = y; if (x > x1) x1 = x; if (y > y1) y1 = y;
    }
    return {
      id: p.amp_th + "|" + p.pro_th,
      name: p.amp_th, prov: p.pro_th,
      lat: +Number(p.lat).toFixed(6), lng: +Number(p.lon).toFixed(6),
      areaKm2: Math.round(Number(p.area_sqkm) || 0),
      bbox: [x0, y0, x1, y1], grid,
      /* [lat,lng] เรียงแบบ Leaflet — ไม่ใช่ [lng,lat] ของ GeoJSON */
      shape: rs.map((r) => simplify(r, SIMPLIFY).map(([x, y]) => [+y.toFixed(5), +x.toFixed(5)]))
               .filter((r) => r.length >= 4),
    };
  });

  /* ── ตาราง "ติดกับใคร" ─────────────────────────────────── */
  const near = new Map(rows.map((r) => [r.id, []]));
  let pairs = 0;
  for (let i = 0; i < rows.length; i++) {
    for (let j = i + 1; j < rows.length; j++) {
      const a = rows[i], b = rows[j];
      if (a.bbox[2] < b.bbox[0] - 0.004 || b.bbox[2] < a.bbox[0] - 0.004) continue;
      if (a.bbox[3] < b.bbox[1] - 0.004 || b.bbox[3] < a.bbox[1] - 0.004) continue;
      let hit = 0;
      const [small, big] = a.grid.size < b.grid.size ? [a.grid, b.grid] : [b.grid, a.grid];
      for (const k of small) if (big.has(k) && ++hit >= MIN_SHARED) break;
      if (hit >= MIN_SHARED) { near.get(a.id).push(b.id); near.get(b.id).push(a.id); pairs++; }
    }
  }
  console.log("คู่ที่ขอบติดกัน:", pairs);

  const stamp = new Date().toISOString().slice(0, 10);
  const head = {
    "วัดเมื่อ": stamp,
    "ที่มา": "OpenGISData-Thailand → districts.geojson (ขอบเขตอำเภอ/เขต กรมการปกครอง)",
    "ครอบคลุม": PROVINCES.join(" · "),
    "อ่านยังไง": "คีย์ = 'ชื่อเขต|จังหวัด' · ติดกับ = เขตที่ขอบชนกันจริง (จุดร่วม ≥ 2 บนกริด ~130 ม.)",
    "สร้างใหม่ยังไง": "node scripts/build-district-geo.mjs",
  };

  const nearOut = { ...head, "เขต": {} };
  const shapeOut = { ...head, "ขอบ": {} };
  for (const r of rows) {
    nearOut["เขต"][r.id] = {
      "ชื่อ": r.name, "จังหวัด": r.prov,
      lat: r.lat, lng: r.lng, "ตร.กม.": r.areaKm2,
      "ติดกับ": near.get(r.id).sort(),
    };
    shapeOut["ขอบ"][r.id] = r.shape;
  }

  const w = (file, obj) => {
    const s = JSON.stringify(obj);
    fs.writeFileSync(path.join(ROOT, file), s);
    console.log("เขียน", file, (s.length / 1024).toFixed(0), "KB");
  };
  w("district-near.json", nearOut);
  w("district-shape.json", shapeOut);

  /* ── ตรวจกับของจริงก่อนจบ — คู่ที่ภูมยกตัวอย่าง ────────── */
  const byName = new Map();
  for (const r of rows) { if (!byName.has(r.name)) byName.set(r.name, []); byName.get(r.name).push(r); }
  const want = [
    ["ตลิ่งชัน", "บางกรวย", true], ["บางแค", "ภาษีเจริญ", true],
    ["คลองสามวา", "มีนบุรี", true], ["มีนบุรี", "ลาดกระบัง", true],
    ["ทุ่งครุ", "พระประแดง", true], ["ประเวศ", "บางพลี", true],
    ["บางนา", "เมืองสมุทรปราการ", true], ["บางขุนเทียน", "ทุ่งครุ", true],
    ["บางขุนเทียน", "ตลิ่งชัน", false], ["บางขุนเทียน", "บางพลี", false],
    ["คลองสามวา", "ปากเกร็ด", false],
  ];
  let bad = 0;
  for (const [x, y, expect] of want) {
    const A = byName.get(x) || [], B = new Set((byName.get(y) || []).map((r) => r.id));
    const got = A.some((a) => near.get(a.id).some((id) => B.has(id)));
    if (got !== expect) { bad++; console.log("  ✗ ผิดคาด", x, "↔", y, "ได้", got, "ควรเป็น", expect); }
  }
  console.log(bad ? "⚠️ ตรวจไม่ผ่าน " + bad + " คู่" : "✓ ตรวจผ่านครบ " + want.length + " คู่");
  if (bad) process.exitCode = 1;
}

main().catch((e) => { console.error("พัง:", e.message); process.exitCode = 1; });
