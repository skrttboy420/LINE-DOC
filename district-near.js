// ============================================================
// 🗺 district-near.js — "2 จุดนี้ควรไปเที่ยวเดียวกันไหม"
//
// ภูม 2026-12-11 (ตัวเต็ม — นี่คือกติกาที่ไฟล์นี้แปลเป็นโค้ด):
//   *"เขตกรุงเทพที่อยุ่ชานเมือง หรือโซนชั้นนอก ไว้ไปก็พวกจังหวัดที่อยุ่รอบๆกรุงเทพเอา
//     อย่างสมุทรปราการ เขตกรุงเทพรอบนอกที่พ่วงไปได้ เช่น บางขุนเทียน ทุ่งครุ บางนา ประเวศ
//     … แล้วถ้าเป็นเขตในกรุงเทพ ก็สามารถเอาไปด้วยกันก็ได้ คืออย่าใช้แค่วิธีเดียวอะ
//     … ถ้าอย่าง นน-ปทุม ก็ดูเขตในแมพว่ามีเขตไหนในกรุงเทพที่อยุ่โซนนอกติดกัน ก็พ่วงไปได้"*
//
// 🔑 แปลเป็นโค้ดได้ว่า: **"ติดกัน" ตัดสินที่ขอบเขตจริงบนแมพ ไม่ใช่ที่ระยะเส้นตรงอย่างเดียว**
//    ⇒ ของเดิมใช้ระยะอย่างเดียว ⇒ ทุ่งครุ↔พระประแดง (กทม.↔สมุทรปราการ ขอบติดกันเลย)
//      กับ หนองจอก↔ลาดกระบัง 13.9 กม. ถูกตัดคนละเที่ยว ทั้งที่ขับจากกันไม่กี่นาที
//      ส่วน บางขุนเทียน↔บางพลี ที่ "คนละฟากเมือง" กลับไม่มีอะไรห้าม
//
// 📏 3 ชั้นที่ใช้ตัดสิน (ไล่จากแน่นอนสุด):
//    ① เขตเดียวกัน                      → ไปด้วยกันแน่นอน
//    ② ขอบชนกัน (1 ต่อ) + ≤ hop1Km      → ไปด้วยกัน — "เขตติดกัน" ตามที่ภูมว่า
//    ③ ห่าง 2 ต่อ (ปรับได้ถึง maxHops) + ≤ hopKm → ไปด้วยกันได้
//                                          ภูมเอง: *"ห่างกัน 2 เขต ก็ให้ไว้ไปโซนอื่นเลยก็ได้"*
//                                          ⇒ "ก็ได้" = ยืดหยุ่น ⇒ ยอมถ้ายังอยู่ในระยะ
//                                          ⇒ อยากให้พ่วงไกลกว่านี้ก็เลื่อน maxHops/hopKm บนจอได้
//    ④ ไม่รู้เขต (ต่างจังหวัดไกล/ที่อยู่ไม่มีเขต) → กลับไปใช้ระยะอย่างเดียว ≤ nearKm
//    ⑤ เกิน maxHops ต่อ                 → คนละโซน (บางขุนเทียน↔ตลิ่งชัน 3 ต่อ = ที่ภูมบอกว่าคนละฟาก)
//
// 📐 ตัวเลขมาจากกลางเขตจริง (วัด 11/12):
//    1 ต่อไกลสุดที่ยังสมเหตุผล = บางขุนเทียน↔เมืองสมุทรสาคร 20.1 กม. (เขตใหญ่ทั้งคู่) ⇒ hop1Km 25
//    2 ต่อที่ควรผ่าน = บางเขน↔ปากเกร็ด 15.7 · ธัญบุรี↔คลองสามวา 17.5
//    2 ต่อที่ควรตก  = ธัญบุรี↔ปากเกร็ด 30.9                          ⇒ hopKm 20
//
// 🪤 **นี่เป็นข้อเสนอ ไม่ใช่คำสั่ง** — ภูม: *"ต่อให้เราทำระบบมา แต่ยังไงก็มีคนตรวจสอบก่อนอยู่แล้ว
//    แค่อย่างน้อยก็ลดเวลา ลดการทำงานของพนักงานไปได้ก็โอเค"* ⇒ ทุกคำตอบพ่วง `why` กลับไปด้วย
//    ให้คนอ่านได้ว่าระบบคิดจากอะไร แล้วค้านได้
//
// 📥 สมุดเขตมาจาก `district-near.json` (สร้างด้วย scripts/build-district-geo.mjs)
// ============================================================

/* ⚙️ ปรับได้บนจอทั้ง 4 ตัว */
var NEAR_DEFAULTS = {
  nearKm: 12,         /* ไม่รู้เขต → ใกล้กว่านี้ถือว่าไปด้วยกัน */
  hop1Km: 25,         /* ขอบชนกัน → ไกลได้ถึงเท่านี้ */
  maxHops: 2,         /* ยอมให้เขตห่างกันกี่ "ต่อ" — 1 = ต้องขอบชนกันเท่านั้น · 2 = ข้ามได้ 1 เขต */
  hopKm: 20,          /* ห่างตั้งแต่ 2 ต่อขึ้นไป → ไกลได้ถึงเท่านี้ */
  zoneRadiusKm: 25,   /* รัศมีโซน — กันลูกโซ่ "เขตติดกัน" ลากยาวข้ามเมือง */
  touchKm: 3,         /* คนละโซนแต่ 2 จุดอยู่ "ติดรั้วกัน" จริง → ยังพ่วงได้ (เล็กเสมอ ไม่ตามเส้นระยะ) */
};

/** ตัดคำนำหน้าออกให้เทียบชื่อกันได้ — ชุดเดียวกับ normDistrict() ของ trip-plan.js */
function normName(v) {
  var s = String(v == null ? "" : v).trim();
  if (!s || s === "-") return "";
  s = s.split(/\s+/)[0];
  s = s.replace(/^(เขต|อำเภอ|อ\.|แขวง|ตำบล|ต\.)/, "");
  return s.trim();
}

/** ชื่อจังหวัดให้ตรงกับสมุด — "กรุงเทพ" ทุกแบบ = "กรุงเทพมหานคร" */
function normProv(v) {
  var s = String(v == null ? "" : v).trim();
  if (!s || s === "-") return "";
  s = s.replace(/^(จังหวัด|จ\.)/, "").trim();
  if (/^กรุงเทพ/.test(s) || /^กทม/.test(s) || /^bangkok$/i.test(s)) return "กรุงเทพมหานคร";
  return s;
}

var R_EARTH = 6371;
function km(a, b) {
  if (!a || !b) return Infinity;
  var toRad = function (x) { return (Number(x) || 0) * Math.PI / 180; };
  var dLa = toRad(b.lat - a.lat), dLo = toRad(b.lng - a.lng);
  var h = Math.sin(dLa / 2) * Math.sin(dLa / 2) +
    Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * Math.sin(dLo / 2) * Math.sin(dLo / 2);
  return 2 * R_EARTH * Math.asin(Math.min(1, Math.sqrt(h)));
}

/**
 * เปิดสมุดเขต → ได้ตัวค้น
 *
 * @param book ผลอ่าน district-near.json ({ "เขต": { "มีนบุรี|กรุงเทพมหานคร": {...} } })
 */
function openBook(book) {
  var raw = (book && book["เขต"]) || {};
  var byId = {};
  var byName = {};
  var ids = Object.keys(raw);
  for (var i = 0; i < ids.length; i++) {
    var id = ids[i], d = raw[id] || {};
    var row = {
      id: id,
      name: String(d["ชื่อ"] || "").trim(),
      prov: String(d["จังหวัด"] || "").trim(),
      lat: Number(d.lat), lng: Number(d.lng),
      areaKm2: Number(d["ตร.กม."]) || 0,
      near: (d["ติดกับ"] || []).slice(),
    };
    byId[id] = row;
    var k = normName(row.name);
    if (!byName[k]) byName[k] = [];
    byName[k].push(row);
  }

  /** หาเขตจากชื่อ + จังหวัด (+ พิกัดถ้ามี ไว้แยกชื่อซ้ำอย่าง "เมือง") */
  function find(district, province, at) {
    var n = normName(district);
    if (!n) return null;
    var list = byName[n];
    if (!list || !list.length) return null;
    var p = normProv(province);
    if (p) {
      for (var i = 0; i < list.length; i++) if (list[i].prov === p) return list[i];
    }
    if (list.length === 1) return list[0];
    /* ชื่อซ้ำหลายจังหวัด + ไม่รู้จังหวัด ⇒ เอาอันที่หมุดกลางใกล้จุดนั้นสุด
       🪤 เดาผิดได้ ⇒ คนตัดสินใจเห็นชื่อจังหวัดในคำอธิบายเสมอ */
    if (at && isFinite(at.lat) && isFinite(at.lng)) {
      var best = null, bd = Infinity;
      for (var j = 0; j < list.length; j++) {
        var d2 = km(at, list[j]);
        if (d2 < bd) { bd = d2; best = list[j]; }
      }
      return best;
    }
    return null;
  }

  /** ห่างกันกี่ "ต่อ" — 0 = เขตเดียวกัน · 1 = ขอบชนกัน · -1 = ไปไม่ถึง */
  function hops(aId, bId, max) {
    if (!aId || !bId) return -1;
    if (aId === bId) return 0;
    var cap = max == null ? 3 : max;
    var seen = {}; seen[aId] = 1;
    var cur = [aId], d = 0;
    while (cur.length && d < cap) {
      var next = [];
      for (var i = 0; i < cur.length; i++) {
        var row = byId[cur[i]];
        if (!row) continue;
        for (var j = 0; j < row.near.length; j++) {
          var id = row.near[j];
          if (seen[id]) continue;
          if (id === bId) return d + 1;
          seen[id] = 1; next.push(id);
        }
      }
      cur = next; d++;
    }
    return -1;
  }

  return {
    size: ids.length,
    get: function (id) { return byId[id] || null; },
    find: find,
    hops: hops,
    all: function () { return ids.slice(); },
  };
}

/**
 * 🔑 ตัวตัดสินเดียว — 2 จุดนี้ควรอยู่เที่ยวเดียวกันไหม
 *
 * @param a,b  { lat, lng, district, province }
 * @returns { same:boolean, hops:number, km:number, why:string }
 *          why = ประโยคไทยสั้นๆ ไว้โชว์บนจอให้คนตรวจได้ว่าระบบคิดจากอะไร
 */
function sameZone(a, b, idx, opts) {
  var o = opts || {};
  var nearKm = Number(o.nearKm) > 0 ? Number(o.nearKm) : NEAR_DEFAULTS.nearKm;
  var hop1Km = Number(o.hop1Km) > 0 ? Number(o.hop1Km) : NEAR_DEFAULTS.hop1Km;
  var hopKm = Number(o.hopKm) > 0 ? Number(o.hopKm) : NEAR_DEFAULTS.hopKm;
  var maxHops = Number(o.maxHops) >= 1 ? Math.round(Number(o.maxHops)) : NEAR_DEFAULTS.maxHops;
  var d = km(a, b);
  var nd = { same: false, hops: -1, km: d, why: "" };

  var A = idx && idx.find(a && a.district, a && a.province, a);
  var B = idx && idx.find(b && b.district, b && b.province, b);

  /* ④ ไม่รู้เขตอย่างน้อยฝั่งหนึ่ง → ตัดสินด้วยระยะอย่างเดียว (ของเดิม) */
  if (!A || !B) {
    nd.same = d <= nearKm;
    nd.why = (nd.same ? "ห่างกัน " : "ห่างกัน ") + d.toFixed(1) + " กม." +
      (nd.same ? " — ใกล้พอ" : " — ไกลเกิน " + nearKm + " กม.") + " (ไม่รู้เขต)";
    return nd;
  }

  var h = idx.hops(A.id, B.id, maxHops);
  nd.hops = h;

  if (h === 0) { nd.same = true; nd.why = "เขตเดียวกัน (" + A.name + ")"; return nd; }

  if (h === 1) {
    nd.same = d <= hop1Km;
    nd.why = A.name + " กับ " + B.name + " ขอบติดกัน · ห่าง " + d.toFixed(1) + " กม." +
      (nd.same ? "" : " — เกิน " + hop1Km + " กม. แยกเที่ยว");
    return nd;
  }

  if (h >= 2) {
    nd.same = d <= hopKm;
    nd.why = A.name + " ถึง " + B.name + " ห่างกัน " + h + " เขต · " + d.toFixed(1) + " กม." +
      (nd.same ? " — ยังพ่วงได้" : " — เกิน " + hopKm + " กม. แยกเที่ยว");
    return nd;
  }

  /* ⑤ 3 ต่อขึ้นไป (หรือเดินไม่ถึง) — คนละฟากเมืองแล้ว
     🪤 ยังเปิดช่องให้จุดที่อยู่ "ติดรั้วกัน" แต่คนละเขตไกลๆ (เช่น บ้าน 2 หลังคนละเขตติดกัน
        ที่ตารางเขตเก็บไม่ทัน) ผ่านได้ด้วยระยะ — กันกรณีที่ตาราง/ที่อยู่ไม่ตรงจริง
     🪤 ช่องนี้ใช้ touchKm (เล็กคงที่ 3 กม.) **ไม่ใช่ nearKm** — ไม่งั้นพอคนเลื่อนเส้นระยะ
        ให้กว้างขึ้นบนจอ กฎเขตจะถูกข้ามทั้งชุด แล้วคนละฟากเมืองจะกลับมารวมกันอีก */
  var touchKm = Number(o.touchKm) > 0 ? Number(o.touchKm) : NEAR_DEFAULTS.touchKm;
  if (touchKm > nearKm) touchKm = nearKm;   /* บีบเส้นระยะลง ช่องนี้บีบตาม */
  if (d <= touchKm) {
    nd.same = true;
    nd.why = "คนละโซน (" + A.name + " ↔ " + B.name + ") แต่จุดห่างกันแค่ " + d.toFixed(1) + " กม.";
    return nd;
  }
  nd.same = false;
  nd.why = A.name + " กับ " + B.name + " คนละฟาก (ห่างเกิน " + maxHops + " เขต · " + d.toFixed(1) + " กม.)";
  return nd;
}

module.exports = { NEAR_DEFAULTS, normName, normProv, km, openBook, sameZone };
