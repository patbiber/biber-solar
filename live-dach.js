// Kachel «Live vom Dach» (#LiveDach): modernes Bild meines Hauses mit Himmel nach dem echten Wetter (Bewölkung,
// Regen/Schnee/Nebel/Gewitter, Sonnenstand nach Uhrzeit und Jahreszeit), Solarleistung, Day-Ahead-Preis und was die
// Anlage verdienen würde, wenn aller Solarstrom zum Börsenpreis eingespeist würde. Daten: /api/sonne (homi auf dem
// eigenen Server, nur Sonne/Wetter/Börse – kein Verbrauch). Sprache aus <html lang>.
(function () {
  "use strict";
  const EN = document.documentElement.lang === "en";
  const T = EN ? {
    wetter: { 0: "clear", 1: "mostly clear", 2: "partly cloudy", 3: "overcast", 45: "fog", 48: "fog", 51: "drizzle",
      53: "drizzle", 55: "drizzle", 61: "light rain", 63: "rain", 65: "heavy rain", 71: "light snow", 73: "snow",
      75: "heavy snow", 77: "snow grains", 80: "showers", 81: "showers", 82: "heavy showers", 85: "snow showers",
      86: "snow showers", 95: "thunderstorm", 96: "thunderstorm", 99: "thunderstorm" },
    aus: "offline", nacht: "night – the panels are asleep", wind: "wind", heute: "today", rp: "ct", rpkwh: "ct/kWh",
    kwhrp: (k, r) => `${k} kWh × avg ${r} ct/kWh`, proTag: "per day", wolken: "cloud cover",
    fehlt: "homi can't be reached right now – back soon.", stand: "as of",
  } : {
    wetter: { 0: "klar", 1: "meist sonnig", 2: "teils bewölkt", 3: "bedeckt", 45: "Nebel", 48: "Nebel", 51: "Niesel",
      53: "Niesel", 55: "Niesel", 61: "leichter Regen", 63: "Regen", 65: "starker Regen", 71: "leichter Schnee",
      73: "Schnee", 75: "viel Schnee", 77: "Griesel", 80: "Schauer", 81: "Schauer", 82: "starke Schauer",
      85: "Schneeschauer", 86: "Schneeschauer", 95: "Gewitter", 96: "Gewitter", 99: "Gewitter" },
    aus: "offline", nacht: "Nacht – die Module schlafen", wind: "Wind", heute: "heute", rp: "Rp.", rpkwh: "Rp./kWh",
    kwhrp: (k, r) => `${k} kWh × Ø ${r} Rp./kWh`, proTag: "pro Tag", wolken: "Bewölkung",
    fehlt: "homi ist gerade nicht erreichbar – gleich wieder da.", stand: "Stand",
  };
  const $ = (id) => document.getElementById(id);
  const zahl = (v, n = 1) => v == null ? "–" : Number(v).toLocaleString(EN ? "en-GB" : "de-CH",
    { minimumFractionDigits: n, maximumFractionDigits: n });
  const chf = (v) => v == null ? "–" : "CHF " + zahl(v, 2);
  const minuten = (hhmm) => hhmm ? +hhmm.slice(0, 2) * 60 + +hhmm.slice(3, 5) : null;
  let D = null;

  // ---------- Szene als SVG (640 × 300) ----------
  // Niederschlagsart aus dem WMO-Wettercode
  const art = (c) => c == null ? null : c >= 95 ? "gewitter" : (c >= 71 && c <= 77) || c === 85 || c === 86 ? "schnee"
    : c >= 51 ? "regen" : c === 45 || c === 48 ? "nebel" : null;

  function szene() {
    const w = D.wetter || {}, now = new Date(), m = now.getHours() * 60 + now.getMinutes();
    const auf = minuten(w.aufgang) ?? 450, unter = minuten(w.untergang) ?? 1000;
    const phase = m < auf - 30 || m > unter + 30 ? "nacht" : m < auf + 40 || m > unter - 40 ? "daemmerung" : "tag";
    const nieder = art(w.code);
    // Bewölkung in %: gemessen, sonst aus dem Wettercode geschätzt
    const wolken = w.wolken_pct ?? ({ 0: 5, 1: 25, 2: 55, 3: 95 }[w.code] ?? (nieder ? 90 : 40));
    const trueb = wolken > 70 || nieder;
    const rel = Math.min((D.pv_w || 0) / ((D.kwp || 8) * 1000), 1);

    // Farben je Tageszeit und Wetter
    const himmel = phase === "nacht" ? ["#060b1f", "#17234a"]
      : phase === "daemmerung" ? (trueb ? ["#4b5571", "#c9a48f"] : ["#2a3d78", "#ffad6b"])
      : trueb ? ["#7f8a99", "#c9d0d8"] : wolken > 35 ? ["#4c8ad6", "#cfe3f6"] : ["#2b7de0", "#a9d6ff"];
    const n8 = phase === "nacht";
    const berg = n8 ? "#1b2440" : trueb ? "#8c97a6" : "#7d98b8", hang = n8 ? "#1a2a2a" : trueb ? "#5f7a63" : "#4f8a5a";
    const see = n8 ? ["#0d1a35", "#0a1328"] : trueb ? ["#7d8fa3", "#5b6f86"] : ["#4f8fd0", "#2c6aa8"];
    const rasen = nieder === "schnee" ? (n8 ? ["#9aa3b8", "#6d7690"] : ["#ffffff", "#dfe6ee"]) : n8 ? ["#1b3322", "#0f2016"] : ["#7cbf5a", "#4f9a3c"];
    const wolkeF = n8 ? ["#3b4668", "#262f4d"] : nieder === "gewitter" ? ["#8a8fa0", "#4e5466"]
      : trueb ? ["#e6e9ee", "#a9b1bd"] : ["#ffffff", "#dfe7f1"];

    // Sonnenbogen: Tageszeit zwischen Auf- und Untergang, Höhe nach Jahreszeit (Mittagshöhe in Uerikon, 47,2° N)
    const tagNr = Math.floor((now - new Date(now.getFullYear(), 0, 0)) / 864e5);
    const dekl = 23.44 * Math.sin(2 * Math.PI * (284 + tagNr) / 365);
    const mittag = 90 - 47.24 + dekl;                     // ca. 19° im Dezember, 66° im Juni
    const f = Math.min(Math.max((m - auf) / (unter - auf), 0), 1);
    // Mittag im Winter knapp über dem Dach, im Sommer hoch oben: Jahreszeit bleibt sichtbar, Sonne verschwindet nicht hinter dem Haus
    const sx = 40 + f * 560, sy = 200 - Math.sin(f * Math.PI) * Math.min(180, 80 + mittag * 2.4);

    let s = `<svg viewBox="0 0 640 300" preserveAspectRatio="xMidYMid slice" xmlns="http://www.w3.org/2000/svg">
<defs>
 <linearGradient id="ldH" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${himmel[0]}"/><stop offset="1" stop-color="${himmel[1]}"/></linearGradient>
 <radialGradient id="ldS"><stop offset="0" stop-color="#fff6c8"/><stop offset=".25" stop-color="#ffd54a" stop-opacity=".9"/><stop offset="1" stop-color="#ffb300" stop-opacity="0"/></radialGradient>
 <linearGradient id="ldW" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${wolkeF[0]}"/><stop offset="1" stop-color="${wolkeF[1]}"/></linearGradient>
 <linearGradient id="ldSee" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${see[0]}"/><stop offset="1" stop-color="${see[1]}"/></linearGradient>
 <linearGradient id="ldR" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${rasen[0]}"/><stop offset="1" stop-color="${rasen[1]}"/></linearGradient>
 <linearGradient id="ldPV" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${n8 ? "#1a2848" : "#2b4c8c"}"/><stop offset="1" stop-color="${n8 ? "#0b1428" : "#14254a"}"/></linearGradient>
 <linearGradient id="ldGlas" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${n8 ? "#2a3a5c" : "#bcd7f0"}"/><stop offset="1" stop-color="${n8 ? "#121c33" : "#4d6c8f"}"/></linearGradient>
 <linearGradient id="ldGlanz" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#fff" stop-opacity="0"/><stop offset=".5" stop-color="#fff" stop-opacity=".55"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient>
 <clipPath id="ldDach"><polygon points="266,150 444,150 424,108 286,108"/></clipPath>
 <filter id="ldWeich"><feGaussianBlur stdDeviation="1.2"/></filter>
</defs>
<rect width="640" height="300" fill="url(#ldH)"/>`;

    // Sterne und Mond / Sonne
    if (n8) {
      if (wolken < 70) for (let i = 0; i < 40; i++)
        s += `<circle class="ld-stern" style="animation-delay:${(i * 0.37) % 4}s" cx="${(i * 97) % 640}" cy="${(i * 41) % 150}" r="${i % 5 ? 0.8 : 1.3}" fill="#fff"/>`;
      // Mond mit der echten Mondphase (Alter seit Neumond 6.1.2000, synodischer Monat 29,53 Tage)
      const ph = (((now / 864e5 - 10962.76) / 29.530589) % 1 + 1) % 1, k = Math.cos(2 * Math.PI * ph), mr = 15;
      const rx = Math.abs(k) * mr, rechts = ph < 0.5;
      if (wolken < 90) s += `<circle cx="520" cy="60" r="${mr}" fill="#f3f0dc" opacity=".12"/>
<path d="M520 ${60 - mr} A${mr} ${mr} 0 0 ${rechts ? 1 : 0} 520 ${60 + mr} A${rx} ${mr} 0 0 ${rechts ? (k > 0 ? 0 : 1) : (k > 0 ? 1 : 0)} 520 ${60 - mr}Z" fill="#f3f0dc"/>`;
    } else {
      // geschlossene Wolkendecke oder Niederschlag: keine Sonnenscheibe, nur ein heller Schimmer
      const zu = wolken > 90 || nieder, deck = zu ? 0.15 : wolken > 70 ? 0.35 : wolken > 40 ? 0.65 : 1;
      s += `<circle cx="${sx}" cy="${sy}" r="70" fill="url(#ldS)" opacity="${deck}"/>`;
      if (!zu) s += `<circle cx="${sx}" cy="${sy}" r="17" fill="${wolken > 70 ? "#f3ecd0" : "#ffe27a"}" opacity="${wolken > 70 ? 0.6 : 1}"/>`;
    }
    // Berge (Glarner Alpen) und Hügel am anderen Ufer
    s += `<path d="M0 190 L60 150 L95 168 L150 118 L190 150 L240 128 L300 165 L360 122 L410 146 L470 112 L530 152 L590 130 L640 160 L640 200 L0 200Z" fill="${berg}"/>
<path d="M150 118 L138 130 L150 127 L162 131Z M360 122 L349 133 L362 130 L372 134Z M470 112 L457 125 L471 121 L484 127Z" fill="${n8 ? "#59627c" : "#f4f7fb"}"/>
<path d="M0 204 Q80 186 170 198 T340 193 T520 196 T640 191 L640 208 L0 208Z" fill="${hang}"/>`;
    // Dörfer am anderen Ufer (Richtung Richterswil/Wädenswil)
    for (let i = 0; i < 16; i++) {
      const x = 20 + (i * 83) % 600, yy = 199 + (i % 3);
      s += `<rect x="${x}" y="${yy}" width="${3 + (i % 3)}" height="3" fill="${n8 ? (i % 3 ? "#f4d27a" : "#3a4258") : (i % 2 ? "#eef0f2" : "#c9cfd6")}" opacity="${n8 ? 0.8 : 0.9}"/>`;
    }
    // See: hell am Horizont, dunkler zum Ufer, Wellen, Glitzern unter der Sonne, Segelboot
    s += `<rect y="206" width="640" height="48" fill="url(#ldSee)"/><rect y="206" width="640" height="1" fill="#fff" opacity=".25"/>`;
    for (let i = 0; i < 12; i++)
      s += `<rect class="ld-welle" style="animation-delay:${i * 0.5}s" x="${(i * 71) % 620}" y="${211 + (i % 5) * 6}" width="${14 + (i % 3) * 9}" height="1.2" rx="1" fill="#fff" opacity=".3"/>`;
    if (!n8 && !nieder && wolken < 75) for (let i = 0; i < 8; i++)
      s += `<rect class="ld-glitzer" style="animation-delay:${(i * 0.23).toFixed(2)}s" x="${sx - (4 + i * 2.2)}" y="${209 + i * 4}" width="${8 + i * 4.4}" height="1.6" rx="1" fill="#fff6c8"/>`;
    if (!n8 && !nieder) s += `<g class="ld-boot" style="animation-duration:${Math.max(40, 120 - (w.wind_kmh || 10) * 2)}s"><g transform="translate(70 226)">
<path d="M-11 0 L11 0 L8 4 L-8 4Z" fill="#f4f4f4"/><rect x="-0.6" y="-19" width="1.2" height="19" fill="#555"/>
<path d="M1 -18 L1 -1 L12 -1Z" fill="#fff"/><path d="M-1 -15 L-1 -1 L-9 -1Z" fill="#e8eef5"/></g></g>`;
    // Ufer und Wiese: flach unter dem Haus, Weg zur Tür
    s += `<path d="M0 254 C90 242 180 237 250 236 L450 236 C530 236 590 240 640 247 L640 300 L0 300Z" fill="url(#ldR)"/>
<path d="M0 254 C90 242 180 237 250 236 L450 236 C530 236 590 240 640 247" fill="none" stroke="${n8 ? "#2d3a33" : nieder === "schnee" ? "#c9d3de" : "#d8cfa6"}" stroke-width="2.5" opacity=".7"/>
<polygon points="246,236 264,236 300,300 214,300" fill="${n8 ? "#3a3d44" : nieder === "schnee" ? "#e6eaef" : "#d9d5cb"}"/>`;

    // Bäume stehen auf der Wiese, vor dem Haus (werden nach dem Haus gezeichnet)
    const baum = (x, boden, r) => `<ellipse cx="${x + r * 0.3}" cy="${boden}" rx="${r * 0.9}" ry="${r * 0.18}" fill="#000" opacity=".18"/>
<rect x="${x - r * 0.12}" y="${boden - r * 1.25}" width="${r * 0.24}" height="${r * 1.25}" fill="${n8 ? "#2a1e14" : "#6b4a2e"}"/>
<circle cx="${x}" cy="${boden - r * 1.6}" r="${r}" fill="${n8 ? "#16301f" : nieder === "schnee" ? "#5d8a63" : "#3f8a45"}"/>
<circle cx="${x - r * 0.45}" cy="${boden - r * 1.25}" r="${r * 0.7}" fill="${n8 ? "#14291b" : "#357a3b"}"/>
<circle cx="${x + r * 0.35}" cy="${boden - r * 1.95}" r="${r * 0.45}" fill="${n8 ? "#1b3a26" : "#4f9d52"}" opacity=".9"/>`;
    const busch = (x, y, r) => `<ellipse cx="${x}" cy="${y}" rx="${r * 1.4}" ry="${r}" fill="${n8 ? "#15301d" : "#3c8442"}"/><ellipse cx="${x - r * 0.4}" cy="${y - r * 0.3}" rx="${r * 0.7}" ry="${r * 0.55}" fill="${n8 ? "#1b3a26" : "#4f9d52"}"/>`;
    const baeume = baum(536, 270, 26) + baum(168, 268, 20) + baum(128, 262, 13) + busch(462, 238, 9) + busch(206, 240, 7);

    // Modernes Haus: heller Kubus, Holzanbau, Walmdach mit Solarmodulen
    s += `<ellipse cx="350" cy="238" rx="150" ry="6" fill="#000" opacity=".18"/>
<rect x="268" y="150" width="174" height="86" fill="${n8 ? "#9aa0ab" : "#f3f2ee"}"/>
<rect x="268" y="150" width="174" height="6" fill="#000" opacity=".12"/>
<rect x="226" y="176" width="58" height="60" fill="${n8 ? "#5a4330" : "#b07a46"}"/>`;
    for (let x = 232; x < 284; x += 6) s += `<rect x="${x}" y="176" width="1" height="60" fill="#000" opacity=".18"/>`;
    s += `<rect x="222" y="172" width="66" height="5" fill="${n8 ? "#3a3f4a" : "#3c4250"}"/>
<rect x="246" y="200" width="18" height="36" fill="${n8 ? "#22252c" : "#2f3440"}"/><rect x="259" y="217" width="2" height="5" fill="#d9b25b"/>
<rect x="298" y="170" width="78" height="54" fill="url(#ldGlas)"/><rect x="336" y="170" width="2" height="54" fill="#2f3440"/>
<rect x="296" y="168" width="82" height="58" fill="none" stroke="#2f3440" stroke-width="3"/>
<rect x="392" y="170" width="34" height="28" fill="url(#ldGlas)" stroke="#2f3440" stroke-width="3"/>
<polygon points="258,152 452,152 428,104 282,104" fill="${n8 ? "#2b2f38" : "#454b57"}"/>
<g clip-path="url(#ldDach)"><polygon points="266,150 444,150 424,108 286,108" fill="url(#ldPV)"/>`;
    for (let k = 1; k < 8; k++) {        // Modulraster (perspektivisch)
      const xb = 266 + k * (178 / 8), xt = 286 + k * (138 / 8);
      s += `<line x1="${xb}" y1="150" x2="${xt}" y2="108" stroke="#0d1830" stroke-width="1.3"/>`;
    }
    for (let k = 1; k < 3; k++) s += `<line x1="0" y1="${108 + k * 14}" x2="640" y2="${108 + k * 14}" stroke="#0d1830" stroke-width="1.3"/>`;
    if (!n8) s += `<rect class="ld-glanz" x="200" y="100" width="60" height="60" fill="url(#ldGlanz)" opacity="${(0.15 + rel * 0.85).toFixed(2)}" style="animation-duration:${(9 - rel * 5).toFixed(1)}s"/>`;
    s += `</g><polygon points="258,152 452,152 450,148 260,148" fill="#000" opacity=".25"/>`;
    s += baeume;

    // Wolken: Anzahl nach Bewölkung, vor der Sonne, ziehen mit dem Wind
    const n = Math.round(wolken / 100 * 9);
    const tempo = Math.max(6, 40 - (w.wind_kmh || 10));
    for (let i = 0; i < n; i++) {
      const x = 30 + ((i * 151 + 60) % 600), y = 28 + ((i * 47) % (trueb ? 70 : 100)), k = 0.7 + ((i * 7) % 6) / 10;
      s += `<g class="ld-wolke" style="animation-duration:${tempo + (i % 4) * 4}s;animation-delay:-${i * 3}s"><g transform="translate(${x} ${y}) scale(${k})" fill="url(#ldW)" filter="url(#ldWeich)">
<ellipse cx="0" cy="8" rx="52" ry="16"/><circle cx="-22" cy="0" r="18"/><circle cx="6" cy="-10" r="25"/><circle cx="32" cy="2" r="16"/></g></g>`;
    }
    if (trueb && n >= 7) s += `<rect width="640" height="70" fill="${wolkeF[1]}" opacity=".45" filter="url(#ldWeich)"/>`;
    // Niederschlag
    if (nieder === "regen" || nieder === "gewitter") for (let i = 0; i < 80; i++)
      s += `<line class="ld-regen" style="animation-delay:-${((i * 0.137) % 1).toFixed(2)}s" x1="${(i * 53) % 650}" y1="${40 + (i * 29) % 40}" x2="${(i * 53) % 650 - 3}" y2="${52 + (i * 29) % 40}" stroke="#cfe0f5" stroke-width="1.2" opacity=".7"/>`;
    if (nieder === "schnee") for (let i = 0; i < 70; i++)
      s += `<circle class="ld-schnee" style="animation-delay:-${((i * 0.29) % 6).toFixed(2)}s" cx="${(i * 53) % 640}" cy="${40 + (i * 29) % 40}" r="${1.5 + (i % 3) * 0.6}" fill="#fff"/>`;
    if (nieder === "nebel") for (let i = 0; i < 4; i++)
      s += `<rect class="ld-nebel" style="animation-delay:-${i * 4}s" x="-60" y="${120 + i * 35}" width="760" height="28" rx="14" fill="#e8ebef" opacity=".5" filter="url(#ldWeich)"/>`;
    if (nieder === "gewitter") s += `<rect class="ld-blitz" width="640" height="300" fill="#fff"/>`;
    return s + "</svg>";
  }

  // ---------- Preisgrafik: Day-Ahead-Preis (Balken) und Solarertrag je Stunde (gelbe Fläche) ----------
  // Schmal (Handy): Stundenbalken statt Viertelstunden. Antippen/Zeigen wählt eine Stunde, darunter stehen die Werte.
  let wahl = null;
  function stunden() {
    const pr = D.boerse.preise_heute || [], h = [];
    for (let i = 0; i < 24; i++) {
      const v = pr.filter(p => +p.zeit.slice(0, 2) === i).map(p => p.rp);
      h.push(v.length ? v.reduce((a, b) => a + b, 0) / v.length : null);
    }
    return h;
  }
  function preisGrafik() {
    const cv = $("ld-preis"), r = window.devicePixelRatio || 1;
    const PW = cv.clientWidth || 600, PH = cv.clientHeight || 160;
    cv.width = PW * r; cv.height = PH * r;
    const c = cv.getContext("2d"); c.scale(r, r); c.clearRect(0, 0, PW, PH);
    if (!D || !(D.boerse.preise_heute || []).length) return;
    const pr = D.boerse.preise_heute, ph = stunden();
    const L = 30, R = PW - 2, top = 8, unten = PH - 20, hoch = unten - top, breit = R - L;
    const mx = Math.max(5, ...pr.map(p => p.rp)), mn = Math.min(0, ...pr.map(p => p.rp));
    const y = (v) => unten - (v - mn) / (mx - mn) * hoch, xh = (h) => L + h / 24 * breit;
    const lo = Math.min(...pr.map(p => p.rp)), sp = (mx - lo) || 1;
    const farbe = (v) => v < 0 ? "#40c8ff" : (v - lo) / sp < 1 / 3 ? "#01c301" : (v - lo) / sp < 2 / 3 ? "#ffc107" : "#ff5a4e";
    const jetzt = new Date(), hJ = jetzt.getHours(), hS = wahl ?? hJ;
    // Raster und Preis-Beschriftung links
    c.font = "11px system-ui, sans-serif"; c.textAlign = "right"; c.textBaseline = "middle";
    const schritt = mx - mn > 40 ? 20 : mx - mn > 16 ? 10 : 5;
    for (let v = Math.ceil(mn / schritt) * schritt; v <= mx; v += schritt) {
      c.fillStyle = v === 0 ? "rgba(255,255,255,0.25)" : "rgba(255,255,255,0.08)"; c.fillRect(L, Math.round(y(v)), breit, 1);
      c.fillStyle = "rgba(255,255,255,0.55)"; c.fillText(zahl(v, 0), L - 6, y(v));
    }
    // gewählte Stunde hinterlegen
    c.fillStyle = "rgba(255,255,255,0.08)"; c.fillRect(xh(hS), top, breit / 24, hoch);
    // Preisbalken: Viertelstunden, wenn Platz ist, sonst Stunden
    const proQ = breit / 96 >= 4;
    c.globalAlpha = 0.8;
    if (proQ) pr.forEach(p => {
      const i = +p.zeit.slice(0, 2) * 4 + +p.zeit.slice(3, 5) / 15, w = breit / 96;
      c.fillStyle = farbe(p.rp);
      c.fillRect(L + i * w + 0.5, Math.min(y(0), y(p.rp)), w - 1, Math.max(Math.abs(y(0) - y(p.rp)), 1));
    });
    else ph.forEach((v, h) => {
      if (v == null) return;
      const w = breit / 24;
      c.fillStyle = farbe(v);
      c.fillRect(xh(h) + 1, Math.min(y(0), y(v)), w - 2, Math.max(Math.abs(y(0) - y(v)), 1));
    });
    c.globalAlpha = 1;
    // Solarertrag (eigene Skala): gemessen als Fläche, Prognose gestrichelt
    const kmax = Math.max(0.5, ...D.kurve.map(k => Math.max(k.ist_kwh || 0, k.prog_kwh || 0)));
    const ky = (v) => unten - v / kmax * (hoch - 4);
    const pts = (feld) => D.kurve.map((k, h) => [xh(h + 0.5), k[feld]]).filter(p => p[1] != null);
    const ist = pts("ist_kwh");
    if (ist.length) {
      const g = c.createLinearGradient(0, top, 0, unten);
      g.addColorStop(0, "rgba(255,214,74,0.5)"); g.addColorStop(1, "rgba(255,214,74,0.04)");
      c.beginPath(); c.moveTo(ist[0][0], unten); ist.forEach(([x, v]) => c.lineTo(x, ky(v)));
      c.lineTo(ist[ist.length - 1][0], unten); c.closePath(); c.fillStyle = g; c.fill();
      c.beginPath(); ist.forEach(([x, v], i) => i ? c.lineTo(x, ky(v)) : c.moveTo(x, ky(v)));
      c.strokeStyle = "#ffd64a"; c.lineWidth = 2.5; c.lineJoin = "round"; c.stroke();
    }
    const letzt = ist.length ? ist[ist.length - 1][0] : -1;
    const prog = pts("prog_kwh").filter(([x]) => x >= letzt);
    if (prog.length > 1) {
      c.beginPath(); prog.forEach(([x, v], i) => i ? c.lineTo(x, ky(v)) : c.moveTo(x, ky(v)));
      c.setLineDash([4, 4]); c.strokeStyle = "rgba(255,214,74,0.75)"; c.lineWidth = 2; c.stroke(); c.setLineDash([]);
    }
    // jetzt
    const xn = L + (hJ * 60 + jetzt.getMinutes()) / 1440 * breit;
    c.fillStyle = "#fff"; c.fillRect(Math.round(xn), top, 1.5, hoch);
    // Stunden unten
    c.textAlign = "center"; c.textBaseline = "top"; c.fillStyle = "rgba(255,255,255,0.55)";
    (breit < 360 ? [0, 6, 12, 18, 24] : [0, 3, 6, 9, 12, 15, 18, 21, 24]).forEach(h => {
      c.fillRect(xh(h), unten, 1, 4);
      c.fillText(String(h).padStart(2, "0"), Math.min(Math.max(xh(h), L + 8), R - 8), unten + 6);
    });
    // Werte der gewählten Stunde
    const k = D.kurve[hS] || {}, solar = k.ist_kwh != null ? k.ist_kwh : k.prog_kwh;
    const von = String(hS).padStart(2, "0"), bis = String(hS + 1).padStart(2, "0");
    $("ld-info").innerHTML = `<b>${von}–${bis} ${EN ? "h" : "Uhr"}${wahl == null ? (EN ? " (now)" : " (jetzt)") : ""}</b>`
      + ` · ${EN ? "price" : "Börse"} ${ph[hS] == null ? "–" : zahl(ph[hS], 1) + " " + T.rpkwh}`
      + ` · ${EN ? "solar" : "Solar"} ${solar == null ? "–" : zahl(solar, 2) + " kWh" + (k.ist_kwh == null ? (EN ? " (forecast)" : " (Prognose)") : "")}`
      + (solar && ph[hS] != null ? ` = ${chf(solar * ph[hS] / 100)}` : "");
  }
  (function auswahl() {
    const cv = $("ld-preis");
    const stunde = (e) => {
      const b = cv.getBoundingClientRect(), x = e.clientX - b.left - 30;
      return Math.min(23, Math.max(0, Math.floor(x / (b.width - 32) * 24)));
    };
    cv.addEventListener("pointermove", (e) => { if (e.pointerType === "mouse" && D) { wahl = stunde(e); preisGrafik(); } });
    cv.addEventListener("pointerdown", (e) => { if (D) { wahl = stunde(e); preisGrafik(); } });
    cv.addEventListener("pointerleave", (e) => { if (e.pointerType === "mouse" && D) { wahl = null; preisGrafik(); } });
  })();

  function anzeigen() {
    const v = D.wenn_alles_eingespeist, w = D.wetter || {}, b = D.boerse;
    $("ld-szene").innerHTML = szene();
    $("ld-pv").textContent = D.pv_w == null ? T.aus : (D.pv_w >= 1000 ? zahl(D.pv_w / 1000, 2) + " kW" : D.pv_w + " W");
    $("ld-pv-sub").textContent = !w.tag && !D.pv_w ? T.nacht : `${zahl(D.pv_heute_kwh, 1)} kWh ${T.heute} · ${zahl(D.kwp, 1)} kWp`;
    $("ld-wetter").textContent = w.temp_c == null ? "–" : `${zahl(w.temp_c, 0)} °C`;
    $("ld-wetter-sub").textContent = [T.wetter[w.code] || "", w.min_c != null ? `${zahl(w.min_c, 0)}–${zahl(w.max_c, 0)} °C` : "",
      w.wolken_pct != null ? `${T.wolken} ${w.wolken_pct} %` : "", w.wind_kmh != null ? `${T.wind} ${zahl(w.wind_kmh, 0)} km/h` : ""]
      .filter(Boolean).join(" · ");
    $("ld-boerse").textContent = b.rp_kwh == null ? "–" : `${zahl(b.rp_kwh, 1)} ${T.rpkwh}`;
    $("ld-boerse-sub").textContent = b.min_rp == null ? "" : `${T.heute} ${zahl(b.min_rp, 1)} – ${zahl(b.max_rp, 1)} ${T.rp}`;
    $("ld-heute").textContent = chf(v.bisher_chf);
    $("ld-heute-sub").textContent = v.bisher_rp_kwh != null ? T.kwhrp(zahl(v.bisher_kwh, 1), zahl(v.bisher_rp_kwh, 1)) : "–";
    $("ld-erwartet").textContent = "≈ " + chf(v.erwartet_chf);
    $("ld-erwartet-sub").textContent = `≈ ${zahl(v.erwartet_kwh, 1)} kWh`;
    $("ld-gestern").textContent = v.gestern ? chf(v.gestern.chf) : "–";
    $("ld-gestern-sub").textContent = v.gestern ? `${zahl(v.gestern.kwh, 1)} kWh` : "";
    const s = v.schnitt_30;
    $("ld-schnitt").textContent = s ? chf(s.chf_tag) : "–";
    $("ld-schnitt-sub").textContent = s ? `${T.proTag} · ${T.kwhrp(zahl(s.kwh_tag, 1), zahl(s.rp_kwh, 1))}` : "";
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
  let rz; window.addEventListener("resize", () => { clearTimeout(rz); rz = setTimeout(preisGrafik, 150); });
})();
