// Kachel «Live vom Dach» (#LiveDach): Pixel-Haus mit Wetter, Solarleistung, Day-Ahead-Preis und was die Anlage
// verdienen würde, wenn aller Solarstrom zum Börsenpreis eingespeist würde. Daten: /api/sonne (homi auf dem
// eigenen Server, nur Sonne/Wetter/Börse – kein Verbrauch). Sprache aus <html lang>.
(function () {
  "use strict";
  const EN = document.documentElement.lang === "en";
  const T = EN ? {
    wetter: { 0: "clear", 1: "mostly clear", 2: "partly cloudy", 3: "overcast", 45: "fog", 48: "fog", 51: "drizzle",
      53: "drizzle", 55: "drizzle", 61: "light rain", 63: "rain", 65: "heavy rain", 71: "light snow", 73: "snow",
      75: "heavy snow", 77: "snow grains", 80: "showers", 81: "showers", 82: "heavy showers", 85: "snow showers",
      86: "snow showers", 95: "thunderstorm", 96: "thunderstorm", 99: "thunderstorm" },
    aus: "offline", nacht: "night – the panels are asleep", jetzt: "now", wind: "wind",
    tag: "day", kwhrp: (k, r) => `${k} kWh × avg ${r} ct`, proTag: "/day", erw: "expected today",
    fehlt: "homi can't be reached right now – back soon.", stand: "as of",
  } : {
    wetter: { 0: "klar", 1: "meist sonnig", 2: "teils bewölkt", 3: "bedeckt", 45: "Nebel", 48: "Nebel", 51: "Niesel",
      53: "Niesel", 55: "Niesel", 61: "leichter Regen", 63: "Regen", 65: "starker Regen", 71: "leichter Schnee",
      73: "Schnee", 75: "viel Schnee", 77: "Griesel", 80: "Schauer", 81: "Schauer", 82: "starke Schauer",
      85: "Schneeschauer", 86: "Schneeschauer", 95: "Gewitter", 96: "Gewitter", 99: "Gewitter" },
    aus: "offline", nacht: "Nacht – die Module schlafen", jetzt: "jetzt", wind: "Wind",
    tag: "Tag", kwhrp: (k, r) => `${k} kWh × Ø ${r} Rp.`, proTag: "/Tag", erw: "erwartet heute",
    fehlt: "homi ist gerade nicht erreichbar – gleich wieder da.", stand: "Stand",
  };
  const $ = (id) => document.getElementById(id);
  const zahl = (v, n = 1) => v == null ? "–" : Number(v).toLocaleString(EN ? "en-GB" : "de-CH",
    { minimumFractionDigits: n, maximumFractionDigits: n });
  const chf = (v) => v == null ? "–" : "CHF " + zahl(v, 2);
  let D = null, t0 = performance.now();

  // ---------- Pixel-Szene (160 × 90, hochskaliert) ----------
  const W = 160, H = 90;
  const szene = $("ld-szene"), g = szene.getContext("2d");
  szene.width = W; szene.height = H;
  const px = (x, y, w, h, c) => { g.fillStyle = c; g.fillRect(x | 0, y | 0, w | 0, h | 0); };
  const art = (code) => code == null ? "klar" : code >= 95 ? "gewitter" : (code >= 71 && code <= 77) || code >= 85
    ? "schnee" : code >= 51 ? "regen" : code >= 45 ? "nebel" : code >= 3 ? "bedeckt" : code >= 2 ? "teils" : "klar";
  const minuten = (hhmm) => hhmm ? +hhmm.slice(0, 2) * 60 + +hhmm.slice(3, 5) : null;

  function wolke(x, y, c) {
    px(x + 4, y, 14, 4, c); px(x, y + 3, 26, 5, c); px(x + 8, y - 3, 8, 4, c);
  }
  function zeichnen(t) {
    const w = D && D.wetter || {}, a = art(w.code), nacht = D ? !w.tag : false;
    const pv = D && D.pv_w || 0, kwp = (D && D.kwp || 8) * 1000, rel = Math.min(pv / kwp, 1);
    // Himmel
    const himmel = nacht ? ["#0b1030", "#1a2150"] : a === "klar" || a === "teils" ? ["#3c6fd8", "#8fb8ff"]
      : a === "gewitter" ? ["#2a2a3a", "#4a4a5e"] : ["#6c7890", "#a2acbd"];
    for (let y = 0; y < 60; y += 3) px(0, y, W, 3, y < 30 ? himmel[0] : himmel[1]);
    if (nacht) for (let i = 0; i < 24; i++) {
      const sx = (i * 53) % W, sy = (i * 29) % 40;
      if ((Math.floor(t / 700) + i) % 7) px(sx, sy, 1, 1, "#fff");
    }
    // Sonne bzw. Mond auf dem Tagesbogen
    const auf = minuten(w.aufgang) ?? 420, unter = minuten(w.untergang) ?? 1020;
    const now = new Date(), m = now.getHours() * 60 + now.getMinutes();
    const f = Math.min(Math.max((m - auf) / (unter - auf), 0), 1);
    const sx = 12 + f * 136, sy = 40 - Math.sin(f * Math.PI) * 32;
    if (nacht) { px(130, 8, 8, 8, "#e8e8c8"); px(133, 7, 7, 8, himmel[0]); }
    else if (a !== "bedeckt" && a !== "nebel" && a !== "regen" && a !== "gewitter") {
      px(sx - 4, sy - 4, 9, 9, "#ffd23f"); px(sx - 2, sy - 6, 5, 13, "#ffd23f"); px(sx - 6, sy - 2, 13, 5, "#ffd23f");
      if (Math.floor(t / 400) % 2) { px(sx - 9, sy, 2, 1, "#ffe98a"); px(sx + 8, sy, 2, 1, "#ffe98a");
        px(sx, sy - 10, 1, 2, "#ffe98a"); px(sx, sy + 9, 1, 2, "#ffe98a"); }
    } else px(sx - 4, sy - 4, 9, 9, "#d8d0a0");      // Sonne hinter Wolken
    // Berge und See (Zürichsee)
    g.fillStyle = nacht ? "#1d2a3a" : "#5d7a8c";
    g.beginPath(); g.moveTo(0, 60); [[18, 44], [34, 52], [56, 38], [74, 50], [98, 41], [120, 53], [142, 43], [160, 50], [160, 60]]
      .forEach(([x, y]) => g.lineTo(x, y)); g.fill();
    px(54, 39, 4, 2, "#f4f4f4"); px(96, 42, 4, 2, "#f4f4f4"); px(140, 44, 4, 2, "#f4f4f4");
    px(0, 60, W, 10, nacht ? "#0f2440" : "#2f6fa8");
    for (let i = 0; i < 9; i++) px(((i * 23 + t / 120) % (W + 10)) - 5, 62 + (i % 3) * 3, 5, 1, nacht ? "#2b4a70" : "#7fb3e0");
    px(0, 70, W, 20, nacht ? "#1d3b1d" : "#3f8f3a");
    for (let x = 0; x < W; x += 6) px(x, 70, 3, 1, nacht ? "#2c552c" : "#5fb556");
    // Haus
    const hx = 52, hy = 50;
    px(hx, hy, 56, 30, nacht ? "#8a7d66" : "#e9dcc0");           // Wand
    for (let x = hx; x < hx + 56; x += 8) px(x, hy, 1, 30, nacht ? "#7a6e58" : "#d8c9a8");
    g.fillStyle = nacht ? "#5a2a22" : "#a8452f";                  // Dach
    g.beginPath(); g.moveTo(hx - 6, hy + 1); g.lineTo(hx + 28, hy - 22); g.lineTo(hx + 62, hy + 1); g.fill();
    px(hx + 44, hy - 18, 6, 10, nacht ? "#4a2a22" : "#7a3a2a");    // Kamin
    // Solarmodule auf der Dachfläche, Glanz je nach Leistung
    for (let r = 0; r < 3; r++) for (let c = 0; c < 6; c++) {
      const x = hx + 2 + c * 7 + r * 3, y = hy - 13 + r * 5;
      px(x, y, 6, 4, "#1b2a6b");
      const glanz = rel > 0.02 && ((Math.floor(t / 180) + c * 3 + r * 5) % 11) < 1 + rel * 6;
      px(x, y, 6, 1, glanz ? "#bfe0ff" : "#3a55b5");
    }
    px(hx + 8, hy + 8, 9, 8, "#4a6fa0"); px(hx + 12, hy + 8, 1, 8, "#e9dcc0");   // Fenster
    px(hx + 39, hy + 8, 9, 8, "#4a6fa0"); px(hx + 43, hy + 8, 1, 8, "#e9dcc0");
    px(hx + 24, hy + 14, 9, 16, "#6b3f22"); px(hx + 30, hy + 22, 1, 1, "#ffd23f");  // Tür
    // Sonnenstrahlen auf das Dach, je mehr Leistung, desto mehr
    if (!nacht && rel > 0.01) {
      const n = Math.round(2 + rel * 10);
      for (let i = 0; i < n; i++) {
        const p = ((t / 900 + i / n) % 1), zx = hx + 8 + (i * 37) % 40, zy = hy - 12 + (i % 3) * 4;
        const bx = sx + (zx - sx) * p, by = sy + (zy - sy) * p;
        px(bx, by, 2, 2, "#fff27a");
      }
    }
    // Wetter
    const wc = a === "gewitter" ? "#55556a" : nacht ? "#3a4060" : "#eef2f8";
    if (a === "teils") { wolke(20 + (t / 200) % 30, 12, "#ffffff"); wolke(100 - (t / 260) % 30, 20, "#f0f4fa"); }
    if (["bedeckt", "regen", "schnee", "gewitter", "nebel"].includes(a)) for (let i = 0; i < 5; i++)
      wolke(((i * 40 + t / 150) % (W + 40)) - 30, 4 + (i % 2) * 8, i % 2 ? wc : (nacht ? "#2f3555" : "#dde3ec"));
    if (a === "regen" || a === "gewitter") for (let i = 0; i < 40; i++)
      px((i * 37 + t / 20) % W, (i * 53 + t / 6) % 70 + 10, 1, 3, "#9cc4ff");
    if (a === "schnee") for (let i = 0; i < 40; i++)
      px((i * 37 + Math.sin(t / 600 + i) * 4 + 300) % W, (i * 53 + t / 30) % 70 + 10, 2, 2, "#ffffff");
    if (a === "gewitter" && Math.floor(t / 300) % 17 === 0) { px(120, 16, 2, 10, "#fff6a0"); px(117, 25, 4, 2, "#fff6a0"); px(117, 26, 2, 12, "#fff6a0"); }
    if (a === "nebel") for (let y = 40; y < 75; y += 6) px(0, y, W, 3, "rgba(230,230,235,0.55)");
  }
  function loop(t) { zeichnen(t - t0); requestAnimationFrame(loop); }

  // ---------- Preisgrafik: Day-Ahead je Viertelstunde, Solarertrag je Stunde ----------
  const pg = $("ld-preis"), pc = pg.getContext("2d");
  function preisGrafik() {
    const PW = 192, PH = 60; pg.width = PW; pg.height = PH;
    pc.fillStyle = "#101828"; pc.fillRect(0, 0, PW, PH);
    if (!D) return;
    const pr = D.boerse.preise_heute || [];
    const mx = Math.max(5, ...pr.map(p => p.rp)), mn = Math.min(0, ...pr.map(p => p.rp));
    const y0 = PH - 4 - (-mn / (mx - mn)) * (PH - 8);
    const sk = (PH - 8) / (mx - mn);
    const lo = Math.min(...pr.map(p => p.rp)), sp = (mx - lo) || 1;
    pr.forEach((p) => {
      const i = +p.zeit.slice(0, 2) * 4 + +p.zeit.slice(3, 5) / 15;
      const h = Math.max(1, Math.round(Math.abs(p.rp) * sk)), q = (p.rp - lo) / sp;   // Drittel der Tagesspanne
      pc.fillStyle = p.rp < 0 ? "#40e0ff" : q < 1 / 3 ? "#2fa83c" : q < 2 / 3 ? "#c9a227" : "#c0473b";
      pc.fillRect(i * 2, p.rp < 0 ? y0 : y0 - h, 1, h);
    });
    // Solarertrag je Stunde als Treppenlinie darüber: gemessen gelb, Prognose blassgelb
    const kmax = Math.max(0.5, ...D.kurve.map(k => Math.max(k.ist_kwh || 0, k.prog_kwh || 0)));
    D.kurve.forEach((k, h) => {
      const v = k.ist_kwh != null ? k.ist_kwh : k.prog_kwh;
      if (!v) return;
      const y = PH - 4 - Math.round(v / kmax * (PH - 10));
      pc.fillStyle = k.ist_kwh != null ? "#ffe14d" : "rgba(255,240,170,0.6)";
      pc.fillRect(h * 8, y, 8, 2);
      pc.fillStyle = k.ist_kwh != null ? "rgba(255,225,77,0.22)" : "rgba(255,240,170,0.08)";
      pc.fillRect(h * 8, y + 2, 8, PH - 6 - y);
    });
    const now = new Date(), xi = (now.getHours() * 4 + Math.floor(now.getMinutes() / 15)) * 2;
    pc.fillStyle = "#ffffff"; pc.fillRect(xi, 2, 1, PH - 6);
    pc.fillStyle = "#8a94a8";
    [0, 6, 12, 18].forEach(h => pc.fillRect(h * 8, PH - 4, 1, 3));
  }

  function anzeigen() {
    const v = D.wenn_alles_eingespeist, w = D.wetter || {}, b = D.boerse;
    $("ld-pv").textContent = D.pv_w == null ? T.aus : (D.pv_w >= 1000 ? zahl(D.pv_w / 1000, 2) + " kW" : D.pv_w + " W");
    $("ld-pv-sub").textContent = !w.tag && !D.pv_w ? T.nacht : `${zahl(D.pv_heute_kwh, 1)} kWh ${EN ? "today" : "heute"} · ${zahl(D.kwp, 1)} kWp`;
    $("ld-wetter").textContent = w.temp_c == null ? "–" : `${zahl(w.temp_c, 0)} °C`;
    $("ld-wetter-sub").textContent = [T.wetter[w.code] || "", w.min_c != null ? `${zahl(w.min_c, 0)}–${zahl(w.max_c, 0)} °C` : "",
      w.wind_kmh != null ? `${T.wind} ${zahl(w.wind_kmh, 0)} km/h` : ""].filter(Boolean).join(" · ");
    $("ld-boerse").textContent = b.rp_kwh == null ? "–" : `${zahl(b.rp_kwh, 1)} ${EN ? "ct" : "Rp."}`;
    $("ld-boerse-sub").textContent = b.min_rp == null ? "" : `${EN ? "today" : "heute"} ${zahl(b.min_rp, 1)} – ${zahl(b.max_rp, 1)} ${EN ? "ct/kWh" : "Rp./kWh"}`;
    $("ld-heute").textContent = chf(v.bisher_chf);
    $("ld-heute-sub").textContent = v.bisher_rp_kwh != null ? T.kwhrp(zahl(v.bisher_kwh, 1), zahl(v.bisher_rp_kwh, 1)) : "–";
    $("ld-erwartet").textContent = "≈ " + chf(v.erwartet_chf);
    $("ld-erwartet-sub").textContent = `≈ ${zahl(v.erwartet_kwh, 1)} kWh`;
    $("ld-gestern").textContent = v.gestern ? chf(v.gestern.chf) : "–";
    $("ld-gestern-sub").textContent = v.gestern ? `${zahl(v.gestern.kwh, 1)} kWh` : "";
    const s = v.schnitt_30;
    $("ld-schnitt").textContent = s ? chf(s.chf_tag) + T.proTag : "–";
    $("ld-schnitt-sub").textContent = s ? T.kwhrp(zahl(s.kwh_tag, 1), zahl(s.rp_kwh, 1)) : "";
    $("ld-stand").textContent = `${T.stand} ${D.zeit.slice(11, 16)}`;
    $("ld-fehler").hidden = true;
    preisGrafik();
  }

  async function laden() {
    try {
      const r = await fetch("/api/sonne", { cache: "no-store" });
      if (!r.ok) throw new Error(r.status);
      D = await r.json();
      anzeigen();
    } catch (e) {
      $("ld-fehler").hidden = false; $("ld-fehler").textContent = T.fehlt;
    }
  }
  laden();
  setInterval(() => { if (!document.hidden) laden(); }, 60000);
  document.addEventListener("visibilitychange", () => { if (!document.hidden) laden(); });
  requestAnimationFrame(loop);
})();
