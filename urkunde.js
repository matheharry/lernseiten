/* Lernurkunde: erzeugt eine PDF-Urkunde ohne externe Bibliothek (funktioniert auch offline).
   Einbindung in Lernseiten: <script src="../../urkunde.js"></script>
   Aufruf: LernUrkunde.open({ seite: '...', fach: 'Mathematik', stufe: 'Schulstufe 5', erfolge: ['...'] }); */
(function (global) {
  'use strict';

  /* ---------- PDF-Grundlagen (A4 quer: 842 x 595 pt) ---------- */

  var PAGE_W = 842;
  var PAGE_H = 595;

  var WINANSI_EXTRA = {
    '\u20AC': 0x80, '\u201A': 0x82, '\u0192': 0x83, '\u201E': 0x84, '\u2026': 0x85,
    '\u2020': 0x86, '\u2021': 0x87, '\u02C6': 0x88, '\u2030': 0x89, '\u0160': 0x8A,
    '\u2039': 0x8B, '\u0152': 0x8C, '\u017D': 0x8E, '\u2018': 0x91, '\u2019': 0x92,
    '\u201C': 0x93, '\u201D': 0x94, '\u2022': 0x95, '\u2013': 0x96, '\u2014': 0x97,
    '\u02DC': 0x98, '\u2122': 0x99, '\u0161': 0x9A, '\u203A': 0x9B, '\u0153': 0x9C,
    '\u017E': 0x9E, '\u0178': 0x9F
  };

  function encodeText(str) {
    var out = '';
    for (var i = 0; i < str.length; i++) {
      var ch = str.charAt(i);
      var extra = WINANSI_EXTRA[ch];
      if (extra !== undefined) {
        out += String.fromCharCode(extra);
        continue;
      }
      var code = ch.charCodeAt(0);
      if (ch === '\\' || ch === '(' || ch === ')') {
        out += '\\' + ch;
      } else if (code >= 32 && code < 127) {
        out += ch;
      } else if (code >= 160 && code < 256) {
        out += String.fromCharCode(code);
      } else {
        out += '?';
      }
    }
    return out;
  }

  function hexToRgb(hex) {
    var m = /^#?([0-9a-f]{6})$/i.exec(hex);
    if (!m) return [0.16, 0.16, 0.15];
    var n = parseInt(m[1], 16);
    return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
  }

  function num(v) {
    return (Math.round(v * 100) / 100).toString();
  }

  var measureCanvas = null;

  function textWidth(text, size, fontKey) {
    var bold = fontKey === 'F1' || fontKey === 'F4';
    var serif = fontKey === 'F3' || fontKey === 'F4';
    var italic = fontKey === 'F3';
    if (typeof document !== 'undefined') {
      try {
        if (!measureCanvas) measureCanvas = document.createElement('canvas');
        var ctx = measureCanvas.getContext('2d');
        ctx.font = (italic ? 'italic ' : '') + (bold ? 'bold ' : '') + size + 'px ' + (serif ? 'Georgia, "Times New Roman", serif' : 'Helvetica, Arial, sans-serif');
        if (ctx.measureText) {
          var w = ctx.measureText(text).width;
          if (w > 0) return w * 0.96;
        }
      } catch (e) { /* Messung nicht verfuegbar */ }
    }
    return text.length * size * (serif ? 0.5 : 0.52);
  }

  function Canvas() {
    this.ops = [];
  }

  Canvas.prototype.raw = function (s) { this.ops.push(s); };

  Canvas.prototype.fillColor = function (hex) {
    var c = hexToRgb(hex);
    this.raw(num(c[0]) + ' ' + num(c[1]) + ' ' + num(c[2]) + ' rg');
  };

  Canvas.prototype.strokeColor = function (hex) {
    var c = hexToRgb(hex);
    this.raw(num(c[0]) + ' ' + num(c[1]) + ' ' + num(c[2]) + ' RG');
  };

  Canvas.prototype.lineWidth = function (w) { this.raw(num(w) + ' w'); };
  Canvas.prototype.lineCap = function (cap) { this.raw(cap + ' J'); };

  Canvas.prototype.rect = function (x, y, w, h, style) {
    this.raw(num(x) + ' ' + num(y) + ' ' + num(w) + ' ' + num(h) + ' re ' + (style || 'S'));
  };

  Canvas.prototype.roundRect = function (x, y, w, h, r, style) {
    r = Math.min(r, w / 2, h / 2);
    var k = r * 0.5523;
    var p = [];
    p.push(num(x + r) + ' ' + num(y) + ' m');
    p.push(num(x + w - r) + ' ' + num(y) + ' l');
    p.push(num(x + w - r + k) + ' ' + num(y) + ' ' + num(x + w) + ' ' + num(y + r - k) + ' ' + num(x + w) + ' ' + num(y + r) + ' c');
    p.push(num(x + w) + ' ' + num(y + h - r) + ' l');
    p.push(num(x + w) + ' ' + num(y + h - r + k) + ' ' + num(x + w - r + k) + ' ' + num(y + h) + ' ' + num(x + w - r) + ' ' + num(y + h) + ' c');
    p.push(num(x + r) + ' ' + num(y + h) + ' l');
    p.push(num(x + r - k) + ' ' + num(y + h) + ' ' + num(x) + ' ' + num(y + h - r + k) + ' ' + num(x) + ' ' + num(y + h - r) + ' c');
    p.push(num(x) + ' ' + num(y + r) + ' l');
    p.push(num(x) + ' ' + num(y + r - k) + ' ' + num(x + r - k) + ' ' + num(y) + ' ' + num(x + r) + ' ' + num(y) + ' c');
    this.raw(p.join(' ') + ' ' + (style || 'S'));
  };

  Canvas.prototype.line = function (x1, y1, x2, y2) {
    this.raw(num(x1) + ' ' + num(y1) + ' m ' + num(x2) + ' ' + num(y2) + ' l S');
  };

  Canvas.prototype.circle = function (cx, cy, r, style) {
    var k = r * 0.5523;
    var p = [];
    p.push(num(cx + r) + ' ' + num(cy) + ' m');
    p.push(num(cx + r) + ' ' + num(cy + k) + ' ' + num(cx + k) + ' ' + num(cy + r) + ' ' + num(cx) + ' ' + num(cy + r) + ' c');
    p.push(num(cx - k) + ' ' + num(cy + r) + ' ' + num(cx - r) + ' ' + num(cy + k) + ' ' + num(cx - r) + ' ' + num(cy) + ' c');
    p.push(num(cx - r) + ' ' + num(cy - k) + ' ' + num(cx - k) + ' ' + num(cy - r) + ' ' + num(cx) + ' ' + num(cy - r) + ' c');
    p.push(num(cx + k) + ' ' + num(cy - r) + ' ' + num(cx + r) + ' ' + num(cy - k) + ' ' + num(cx + r) + ' ' + num(cy) + ' c');
    this.raw(p.join(' ') + ' ' + (style || 'S'));
  };

  Canvas.prototype.star = function (cx, cy, outer, inner, color) {
    var pts = [];
    for (var i = 0; i < 10; i++) {
      var ang = -Math.PI / 2 + i * Math.PI / 5;
      var rad = i % 2 === 0 ? outer : inner;
      pts.push(num(cx + Math.cos(ang) * rad) + ' ' + num(cy + Math.sin(ang) * rad));
    }
    this.fillColor(color);
    this.raw(pts[0] + ' m ' + pts.slice(1).map(function (pt) { return pt + ' l'; }).join(' ') + ' f');
  };

  Canvas.prototype.polygon = function (points, color, style) {
    this.fillColor(color);
    var d = points.map(function (pt, i) {
      return num(pt[0]) + ' ' + num(pt[1]) + (i === 0 ? ' m' : ' l');
    }).join(' ');
    this.raw(d + ' ' + (style || 'f'));
  };

  Canvas.prototype.text = function (str, x, y, fontKey, size, hex, align) {
    var w = textWidth(str, size, fontKey);
    var px = x;
    if (align === 'center') px = x - w / 2;
    else if (align === 'right') px = x - w;
    this.fillColor(hex);
    this.raw('BT /' + fontKey + ' ' + num(size) + ' Tf 1 0 0 1 ' + num(px) + ' ' + num(y) + ' Tm (' + encodeText(str) + ') Tj ET');
  };

  function assemblePdf(objects) {
    var out = '%PDF-1.4\n';
    out += '%\xE2\xE3\xCF\xD3\n';
    var offsets = [];
    for (var i = 0; i < objects.length; i++) {
      offsets.push(out.length);
      out += (i + 1) + ' 0 obj\n' + objects[i] + '\nendobj\n';
    }
    var xref = out.length;
    out += 'xref\n0 ' + (objects.length + 1) + '\n';
    out += '0000000000 65535 f \n';
    for (var j = 0; j < offsets.length; j++) {
      var off = String(offsets[j]);
      while (off.length < 10) off = '0' + off;
      out += off + ' 00000 n \n';
    }
    out += 'trailer\n<< /Size ' + (objects.length + 1) + ' /Root 1 0 R >>\nstartxref\n' + xref + '\n%%EOF\n';
    return out;
  }

  function toBytes(str) {
    var bytes = new Uint8Array(str.length);
    for (var i = 0; i < str.length; i++) bytes[i] = str.charCodeAt(i) & 255;
    return bytes;
  }

  /* ---------- Urkunde zeichnen ---------- */

  /* ---------- Badges: Entdecker, Durchstarter, Champion ---------- */

  function unitFor(fortschritt, n) {
    var plural = fortschritt && typeof fortschritt.einheit === 'string' && fortschritt.einheit ? fortschritt.einheit : 'Stationen';
    var single = fortschritt && typeof fortschritt.einzahl === 'string' && fortschritt.einzahl ? fortschritt.einzahl : 'Station';
    return n === 1 ? single : plural;
  }

  function badgeList(fortschritt) {
    var erledigt = fortschritt && typeof fortschritt.erledigt === 'number' ? Math.max(0, Math.floor(fortschritt.erledigt)) : 0;
    var gesamt = fortschritt && typeof fortschritt.gesamt === 'number' ? Math.max(0, Math.floor(fortschritt.gesamt)) : 0;
    var halb = gesamt > 0 ? Math.ceil(gesamt / 2) : 1;
    var quiz = fortschritt && fortschritt.quiz && typeof fortschritt.quiz.richtig === 'number' && typeof fortschritt.quiz.gesamt === 'number' && fortschritt.quiz.gesamt > 0 ? fortschritt.quiz : null;
    var quizNoetig = quiz ? Math.ceil(quiz.gesamt * 0.8) : 0;
    var quizOk = !quiz || quiz.richtig >= quizNoetig;
    var stationenFertig = gesamt > 0 && erledigt >= gesamt;

    var defs = [
      { key: 'entdecker', label: 'Entdecker', earned: gesamt > 0 && erledigt >= 1, art: 'station', offen: Math.max(1, 1 - erledigt) },
      { key: 'durchstarter', label: 'Durchstarter', earned: gesamt > 0 && erledigt >= halb, art: 'station', offen: Math.max(1, halb - erledigt) },
      { key: 'champion', label: 'Champion', earned: stationenFertig && quizOk, art: 'champion' }
    ];

    return defs.map(function (d) {
      var short = '';
      var hint = '';
      if (d.earned) {
        hint = d.label + ': verliehen';
      } else if (d.art === 'champion') {
        if (gesamt > 0 && erledigt < gesamt) {
          var n = gesamt - erledigt;
          short = 'noch ' + n + ' ' + unitFor(fortschritt, n);
          hint = 'Noch ' + n + ' ' + unitFor(fortschritt, n) + ' bis Champion' + (quiz ? ' und das Quiz bestehen' : '');
        } else if (quiz && !quizOk) {
          short = 'Quiz: ' + quizNoetig + '/' + quiz.gesamt + ' richtig';
          hint = 'Champion: Quiz mit mindestens ' + quizNoetig + ' von ' + quiz.gesamt + ' richtigen Antworten abschließen';
        } else {
          short = 'noch offen';
          hint = 'Champion: alle Stationen erkunden' + (quiz ? ' und das Quiz bestehen' : '');
        }
      } else {
        short = 'noch ' + d.offen + ' ' + unitFor(fortschritt, d.offen);
        hint = 'Noch ' + d.offen + ' ' + unitFor(fortschritt, d.offen) + ' bis ' + d.label;
      }
      return { key: d.key, label: d.label, earned: d.earned, short: short, hint: hint };
    });
  }

  function drawBadgeIcon(c, key, x, y, color) {
    if (key === 'entdecker') {
      // Kompassnadel
      c.polygon([[x, y + 13], [x + 5, y], [x, y - 13], [x - 5, y]], color);
      c.fillColor('#FAF5EB');
      c.circle(x, y, 2.2, 'f');
    } else if (key === 'durchstarter') {
      // Blitz
      c.polygon([
        [x + 3, y + 13], [x - 8, y - 1], [x - 2, y - 1],
        [x - 3, y - 13], [x + 8, y + 1], [x + 2, y + 1]
      ], color);
    } else {
      // Krone
      c.polygon([
        [x - 11, y - 7], [x + 11, y - 7], [x + 11, y - 3], [x + 14, y + 9],
        [x + 6, y + 4], [x, y + 11], [x - 6, y + 4], [x - 14, y + 9], [x - 11, y - 3]
      ], color);
    }
  }

  function formatDate(d) {
    try {
      return d.toLocaleDateString('de-AT', { day: 'numeric', month: 'long', year: 'numeric' });
    } catch (e) {
      return d.getDate() + '.' + (d.getMonth() + 1) + '.' + d.getFullYear();
    }
  }

  function drawCertificate(o) {
    var c = new Canvas();
    var CREAM = '#FAF5EB';

    c.fillColor(CREAM);
    c.rect(0, 0, PAGE_W, PAGE_H, 'f');

    // Rahmen
    c.strokeColor('#1A6B66');
    c.lineWidth(3);
    c.roundRect(22, 22, PAGE_W - 44, PAGE_H - 44, 22, 'S');
    c.strokeColor('#E0A526');
    c.lineWidth(1.4);
    c.roundRect(34, 34, PAGE_W - 68, PAGE_H - 68, 14, 'S');

    // Eckverzierungen
    var corners = [[58, 58], [PAGE_W - 58, 58], [58, PAGE_H - 58], [PAGE_W - 58, PAGE_H - 58]];
    c.fillColor('#E0A526');
    corners.forEach(function (pt) {
      c.star(pt[0], pt[1], 11, 4.5, '#E0A526');
    });

    var cx = PAGE_W / 2;

    // Kopfzeile
    var kicker = 'MATHEHARRY  ·  LERNURKUNDE';
    c.text(kicker, cx, 516, 'F2', 11, '#1A6B66', 'center');
    if (o.fach || o.stufe) {
      var fachStufe = [o.fach, o.stufe].filter(Boolean).join('  ·  ').toUpperCase();
      c.text(fachStufe, cx, 498, 'F2', 10, '#AD431B', 'center');
    }

    // Titel
    c.text('Urkunde', cx, 430, 'F3', 58, '#1A6B66', 'center');

    // Verliehen an
    c.text('verliehen an', cx, 378, 'F2', 15, '#4D4A43', 'center');

    var name = (o.name || '').trim();
    var nameSize = 34;
    var nameW = textWidth(name, nameSize, 'F4');
    if (nameW > 520) nameSize = Math.max(18, nameSize * 520 / nameW);
    c.text(name, cx, 328, 'F4', nameSize, '#2B2A26', 'center');
    var lineHalf = Math.max(150, Math.min(320, textWidth(name, nameSize, 'F4') / 2 + 40));
    c.strokeColor('#B8AE99');
    c.lineWidth(1);
    c.line(cx - lineHalf, 314, cx + lineHalf, 314);

    // Text
    c.text('hat die Lernseite', cx, 278, 'F2', 15, '#4D4A43', 'center');
    var seite = (o.seite || '').trim();
    var seiteSize = 24;
    var seiteW = textWidth(seite, seiteSize, 'F4');
    if (seiteW > 660) seiteSize = Math.max(14, seiteSize * 660 / seiteW);
    c.text('„' + seite + '“', cx, 245, 'F4', seiteSize, '#1A6B66', 'center');
    c.text('erfolgreich bearbeitet und ihr Wissen geübt.', cx, 212, 'F2', 14, '#4D4A43', 'center');

    // Erfolge
    var erfolge = Array.isArray(o.erfolge) ? o.erfolge.filter(Boolean).slice(0, 3) : [];
    var y = 176;
    erfolge.forEach(function (line) {
      var size = 13;
      var w = textWidth(line, size, 'F2');
      if (w > 680) size = Math.max(10, size * 680 / w);
      c.star(cx - Math.min(340, textWidth(line, size, 'F2') / 2 + 16), y + 4, 5, 2.2, '#E0A526');
      c.text(line, cx, y, 'F2', size, '#2B2A26', 'center');
      y -= 23;
    });

    // Badges: je nach Fortschritt verliehen
    var badges = badgeList(o.fortschritt);
    var badgeY = 100;
    badges.forEach(function (badge, i) {
      var bx = cx + (i - 1) * 108;
      if (badge.earned) {
        c.fillColor('#1A6B66');
        c.circle(bx, badgeY, 27, 'f');
        c.strokeColor('#E0A526');
        c.lineWidth(2.2);
        c.circle(bx, badgeY, 22, 'S');
        drawBadgeIcon(c, badge.key, bx, badgeY, '#F3D27A');
        c.text(badge.label, bx, 62, 'F1', 11, '#1A6B66', 'center');
        c.text('verliehen', bx, 48, 'F2', 8, '#AD431B', 'center');
      } else {
        c.fillColor('#EFE8D9');
        c.circle(bx, badgeY, 27, 'f');
        c.strokeColor('#C9C0AE');
        c.lineWidth(1.4);
        c.circle(bx, badgeY, 23, 'S');
        drawBadgeIcon(c, badge.key, bx, badgeY, '#C9C0AE');
        c.text(badge.label, bx, 62, 'F1', 11, '#8E8676', 'center');
        var shortSize = 8;
        var shortW = textWidth(badge.short, shortSize, 'F2');
        if (shortW > 96) shortSize = Math.max(6, shortSize * 96 / shortW);
        c.text(badge.short, bx, 48, 'F2', shortSize, '#A39A88', 'center');
      }
    });

    // Datum links
    c.text('Datum', 86, 96, 'F2', 10, '#4D4A43', 'center');
    c.text(o.datumText || formatDate(new Date()), 86, 76, 'F2', 13, '#2B2A26', 'center');
    c.strokeColor('#B8AE99');
    c.lineWidth(1);
    c.line(56, 62, 176, 62);

    // Unterschrift rechts
    c.text('MatheHarry', PAGE_W - 116, 76, 'F3', 18, '#2B2A26', 'center');
    c.strokeColor('#B8AE99');
    c.line(PAGE_W - 176, 62, PAGE_W - 56, 62);
    c.text('Unterrichtsmaterial', PAGE_W - 116, 48, 'F2', 9, '#4D4A43', 'center');

    return c.ops.join('\n');
  }

  function createPdf(o) {
    var content = drawCertificate(o || {});
    var contentObj = '<< /Length ' + content.length + ' >>\nstream\n' + content + '\nendstream';
    var objects = [
      '<< /Type /Catalog /Pages 2 0 R >>',
      '<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
      '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ' + PAGE_W + ' ' + PAGE_H + '] /Resources << /Font << /F1 4 0 R /F2 5 0 R /F3 6 0 R /F4 7 0 R >> >> /Contents 8 0 R >>',
      '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>',
      '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>',
      '<< /Type /Font /Subtype /Type1 /BaseFont /Times-BoldItalic /Encoding /WinAnsiEncoding >>',
      '<< /Type /Font /Subtype /Type1 /BaseFont /Times-Bold /Encoding /WinAnsiEncoding >>',
      contentObj
    ];
    return toBytes(assemblePdf(objects));
  }

  function safeFilename(text) {
    return String(text || '').replace(/[\\/:*?"<>|]+/g, ' ').replace(/\s+/g, ' ').trim();
  }

  function filenameFor(o) {
    var parts = ['Urkunde', o.name || '', o.seite || ''].map(safeFilename).filter(Boolean);
    return parts.join(' - ') + '.pdf';
  }

  /* ---------- Dialog im Browser ---------- */

  var NAME_KEY = 'matheharry:lernseiten:name';
  var modal = null;
  var lastFocus = null;
  var currentOptions = null;

  function readSavedName() {
    try { return window.localStorage.getItem(NAME_KEY) || ''; } catch (e) { return ''; }
  }

  function saveName(name) {
    try { window.localStorage.setItem(NAME_KEY, name); } catch (e) {}
  }

  function injectStyles() {
    if (document.getElementById('lu-styles')) return;
    var style = document.createElement('style');
    style.id = 'lu-styles';
    style.textContent = [
      '.lu-overlay{position:fixed;inset:0;z-index:300;display:flex;align-items:center;justify-content:center;padding:1rem;background:rgba(43,42,38,.55);backdrop-filter:blur(3px);}',
      '.lu-overlay *{box-sizing:border-box;}',
      '.lu-dialog{position:relative;width:min(100%,30rem);max-height:calc(100vh - 2rem);overflow:auto;background:#FAF5EB;color:#2B2A26;border:1px solid #B8AE99;border-radius:1.75rem 0 1.75rem 0;padding:1.75rem;box-shadow:0 18px 50px rgba(43,42,38,.3);font-family:Lexend,system-ui,"Segoe UI",sans-serif;line-height:1.5;}',
      '.lu-dialog h2{margin:0 2rem .35rem 0;font-family:"DM Serif Display",Georgia,serif;font-weight:400;font-size:1.9rem;line-height:1.15;color:#1A6B66;}',
      '.lu-sub{margin:0 0 .9rem;font-size:.92rem;color:#4D4A43;}',
      '.lu-sub strong{color:#2B2A26;}',
      '.lu-list{margin:0 0 1.1rem;padding:.75rem 1rem .75rem 1.9rem;background:#EFE5CE;border-radius:1rem;font-size:.9rem;}',
      '.lu-list li{margin:.15rem 0;}',
      '.lu-field{display:grid;gap:.3rem;font-size:.85rem;font-weight:600;margin-bottom:.35rem;}',
      '.lu-field input{width:100%;border:1px solid #B8AE99;border-radius:9999px;background:#FBF8F1;color:#2B2A26;font:inherit;font-weight:500;font-size:1rem;padding:.6rem 1rem;}',
      '.lu-field input:focus-visible{outline:none;border-color:#1A6B66;box-shadow:0 0 0 3px #C7DCD7;}',
      '.lu-error{margin:.25rem 0 0;font-size:.85rem;font-weight:600;color:#7A1A2E;}',
      '.lu-actions{display:flex;flex-wrap:wrap;gap:.55rem;margin-top:1rem;}',
      '.lu-btn{border:1px solid #B8AE99;background:#FBF8F1;color:#2B2A26;font:inherit;font-weight:600;font-size:.88rem;border-radius:9999px;padding:.6rem 1.1rem;cursor:pointer;}',
      '.lu-btn:hover{border-color:#1A6B66;}',
      '.lu-btn.lu-primary{background:#1A6B66;border-color:#1A6B66;color:#fff;}',
      '.lu-btn.lu-primary:hover{background:#145450;}',
      '.lu-close{position:absolute;top:.9rem;right:.9rem;width:2.2rem;height:2.2rem;border-radius:50%;border:1px solid #B8AE99;background:#FBF8F1;color:#2B2A26;font-size:1.25rem;line-height:1;cursor:pointer;}',
      '.lu-close:hover{border-color:#1A6B66;}',
      '.lu-note{margin:.7rem 0 0;font-size:.78rem;color:#4D4A43;}',
      '.lu-done{margin:.7rem 0 0;font-size:.88rem;font-weight:600;color:#1A6B66;}',
      '.lu-badges{display:flex;flex-wrap:wrap;gap:.4rem;margin:0 0 .55rem;padding:0;list-style:none;}',
      '.lu-badge{display:inline-flex;align-items:center;gap:.3rem;border-radius:9999px;padding:.25rem .7rem;font-size:.78rem;font-weight:700;border:1px solid #C9C0AE;background:#F1EBDD;color:#8E8676;}',
      '.lu-badge.is-earned{background:#1A6B66;border-color:#1A6B66;color:#fff;}',
      '.lu-badge-hint{margin:0 0 .9rem;font-size:.8rem;color:#4D4A43;}',
      '.lu-badge-hint strong{color:#1A6B66;}',
      '.lu-strip{display:flex;flex-wrap:wrap;gap:.4rem;align-items:center;margin:0;padding:0;list-style:none;}',
      '.lu-strip-badge{display:inline-flex;align-items:center;gap:.3rem;border-radius:9999px;padding:.22rem .65rem;font-size:.74rem;font-weight:700;line-height:1.3;border:1px solid #C9C0AE;background:#F1EBDD;color:#8E8676;white-space:nowrap;}',
      '.lu-strip-badge svg{flex:none;display:block;}',
      '.lu-strip-badge.is-earned{background:#1A6B66;border-color:#1A6B66;color:#fff;}',
      '.lu-strip-badge.is-earned svg{color:#F3D27A;}',
      '.lu-strip-note{font-weight:500;opacity:.85;}',
      '.lu-toast{position:fixed;left:50%;bottom:1.2rem;transform:translateX(-50%);z-index:320;max-width:min(92vw,26rem);background:#1A6B66;color:#fff;border:2px solid #E0A526;border-radius:9999px;padding:.65rem 1.2rem;font-family:Lexend,system-ui,"Segoe UI",sans-serif;font-weight:700;font-size:.92rem;line-height:1.35;text-align:center;box-shadow:0 10px 30px rgba(43,42,38,.3);animation:lu-toast-in .25s ease-out;}',
      '@keyframes lu-toast-in{from{opacity:0;transform:translate(-50%,12px);}to{opacity:1;transform:translate(-50%,0);}}'
    ].join('\n');
    document.head.appendChild(style);
  }

  function closeModal() {
    if (!modal) return;
    modal.remove();
    modal = null;
    if (lastFocus && lastFocus.focus) { try { lastFocus.focus(); } catch (e) {} }
  }

  function open(options) {
    if (typeof document === 'undefined') return;
    injectStyles();
    closeModal();
    currentOptions = options || {};
    lastFocus = document.activeElement;

    var overlay = document.createElement('div');
    overlay.className = 'lu-overlay';

    var dialog = document.createElement('div');
    dialog.className = 'lu-dialog';
    dialog.setAttribute('role', 'dialog');
    dialog.setAttribute('aria-modal', 'true');
    dialog.setAttribute('aria-labelledby', 'lu-title');

    var closeBtn = document.createElement('button');
    closeBtn.type = 'button';
    closeBtn.className = 'lu-close';
    closeBtn.setAttribute('aria-label', 'Schließen');
    closeBtn.textContent = '×';
    closeBtn.addEventListener('click', closeModal);

    var h2 = document.createElement('h2');
    h2.id = 'lu-title';
    h2.textContent = 'Deine Urkunde';

    var sub = document.createElement('p');
    sub.className = 'lu-sub';
    sub.appendChild(document.createTextNode('Lernseite: '));
    var strong = document.createElement('strong');
    strong.textContent = currentOptions.seite || '';
    sub.appendChild(strong);

    dialog.appendChild(closeBtn);
    dialog.appendChild(h2);
    dialog.appendChild(sub);

    var badges = badgeList(currentOptions.fortschritt);
    var badgeRow = document.createElement('ul');
    badgeRow.className = 'lu-badges';
    badgeRow.setAttribute('aria-label', 'Badges');
    badges.forEach(function (badge) {
      var li = document.createElement('li');
      li.className = 'lu-badge' + (badge.earned ? ' is-earned' : '');
      li.textContent = (badge.earned ? '★ ' : '☆ ') + badge.label + (badge.earned ? '' : ' · ' + badge.short);
      li.title = badge.hint;
      badgeRow.appendChild(li);
    });
    dialog.appendChild(badgeRow);
    var badgeHint = document.createElement('p');
    badgeHint.className = 'lu-badge-hint';
    var nextBadge = badges.filter(function (b) { return !b.earned; })[0];
    badgeHint.textContent = nextBadge
      ? 'Nächstes Ziel: ' + nextBadge.hint + '.'
      : 'Alle drei Badges sind verliehen – stark!';
    dialog.appendChild(badgeHint);

    var erfolge = Array.isArray(currentOptions.erfolge) ? currentOptions.erfolge.filter(Boolean) : [];
    if (erfolge.length) {
      var ul = document.createElement('ul');
      ul.className = 'lu-list';
      erfolge.forEach(function (line) {
        var li = document.createElement('li');
        li.textContent = line;
        ul.appendChild(li);
      });
      dialog.appendChild(ul);
    }

    var label = document.createElement('label');
    label.className = 'lu-field';
    label.textContent = 'Dein Name (erscheint auf der Urkunde)';
    var input = document.createElement('input');
    input.type = 'text';
    input.id = 'lu-name';
    input.maxLength = 60;
    input.autocomplete = 'name';
    input.placeholder = 'Vor- und Nachname';
    input.value = readSavedName();
    label.appendChild(input);
    dialog.appendChild(label);

    var error = document.createElement('p');
    error.className = 'lu-error';
    error.hidden = true;
    error.setAttribute('role', 'alert');
    dialog.appendChild(error);

    var actions = document.createElement('div');
    actions.className = 'lu-actions';

    var download = document.createElement('button');
    download.type = 'button';
    download.className = 'lu-btn lu-primary';
    download.id = 'lu-download-btn';
    download.textContent = 'Urkunde als PDF herunterladen';

    var cancel = document.createElement('button');
    cancel.type = 'button';
    cancel.className = 'lu-btn';
    cancel.textContent = 'Abbrechen';
    cancel.addEventListener('click', closeModal);

    actions.appendChild(download);
    actions.appendChild(cancel);
    dialog.appendChild(actions);

    var note = document.createElement('p');
    note.className = 'lu-note';
    note.textContent = 'Dein Name wird nur auf diesem Gerät gespeichert und nirgendwo hochgeladen.';
    dialog.appendChild(note);

    var done = document.createElement('p');
    done.className = 'lu-done';
    done.hidden = true;
    dialog.appendChild(done);

    function doDownload() {
      var name = input.value.replace(/\s+/g, ' ').trim();
      if (!name) {
        error.textContent = 'Bitte gib zuerst deinen Namen ein.';
        error.hidden = false;
        input.focus();
        return;
      }
      error.hidden = true;
      var data = {
        name: name,
        seite: currentOptions.seite || '',
        fach: currentOptions.fach || '',
        stufe: currentOptions.stufe || '',
        fortschritt: currentOptions.fortschritt || null,
        erfolge: erfolge,
        datumText: formatDate(new Date())
      };
      try {
        var bytes = createPdf(data);
        var blob = new Blob([bytes], { type: 'application/pdf' });
        var url = URL.createObjectURL(blob);
        var a = document.createElement('a');
        a.href = url;
        a.download = filenameFor(data);
        document.body.appendChild(a);
        a.click();
        a.remove();
        setTimeout(function () { URL.revokeObjectURL(url); }, 2000);
        saveName(name);
        done.textContent = 'Urkunde wurde heruntergeladen. Schau in deinem Download-Ordner nach!';
        done.hidden = false;
        download.textContent = 'Nochmal herunterladen';
      } catch (e) {
        error.textContent = 'Die Urkunde konnte nicht erstellt werden. Bitte versuche es noch einmal.';
        error.hidden = false;
      }
    }

    download.addEventListener('click', doDownload);
    input.addEventListener('keydown', function (ev) {
      if (ev.key === 'Enter') {
        ev.preventDefault();
        doDownload();
      }
    });
    overlay.addEventListener('click', function (ev) {
      if (ev.target === overlay) closeModal();
    });
    dialog.addEventListener('keydown', function (ev) {
      if (ev.key === 'Escape') closeModal();
    });

    overlay.appendChild(dialog);
    document.body.appendChild(overlay);
    modal = overlay;
    setTimeout(function () { try { input.focus(); } catch (e) {} }, 30);
  }

  /* ---------- Badges auf der Lernseite, Meldung und Zusammenfassung fuer die Startseite ---------- */

  var SUMMARY_PREFIX = 'matheharry:lernseiten:summary:';
  var BADGE_STATE_PREFIX = 'matheharry:lernseiten:badges:';
  var BADGE_SVG = {
    entdecker: '<svg viewBox="0 0 24 24" width="14" height="14" aria-hidden="true"><path d="M12 2 L15.5 12 L12 22 L8.5 12 Z" fill="currentColor"/></svg>',
    durchstarter: '<svg viewBox="0 0 24 24" width="14" height="14" aria-hidden="true"><path d="M13.5 2 L5 13.5 H10.5 L9.5 22 L19 10 H13.5 Z" fill="currentColor"/></svg>',
    champion: '<svg viewBox="0 0 24 24" width="14" height="14" aria-hidden="true"><path d="M3 7.5 L7 11.5 L12 4.5 L17 11.5 L21 7.5 L19 18.5 H5 Z" fill="currentColor"/></svg>'
  };
  var pageCfg = null;

  function pageIdFromLocation() {
    var path = '';
    try { path = decodeURIComponent(window.location.pathname); } catch (e) { path = window.location.pathname; }
    var marker = '/lernseiten/';
    var idx = path.indexOf(marker);
    if (idx !== -1) return path.slice(idx + marker.length);
    return path.replace(/^\/+/, '');
  }

  function normalizeFortschritt(f) {
    f = f && typeof f === 'object' ? f : {};
    return {
      erledigt: typeof f.erledigt === 'number' ? Math.max(0, Math.floor(f.erledigt)) : 0,
      gesamt: typeof f.gesamt === 'number' ? Math.max(0, Math.floor(f.gesamt)) : 0,
      einheit: typeof f.einheit === 'string' ? f.einheit : '',
      einzahl: typeof f.einzahl === 'string' ? f.einzahl : '',
      quiz: f.quiz && typeof f.quiz.richtig === 'number' && typeof f.quiz.gesamt === 'number' && f.quiz.gesamt > 0
        ? { richtig: Math.max(0, Math.floor(f.quiz.richtig)), gesamt: Math.max(1, Math.floor(f.quiz.gesamt)) }
        : null
    };
  }

  function renderStrip(fortschritt, badges) {
    if (!pageCfg || !pageCfg.badgeContainer) return;
    var box = typeof pageCfg.badgeContainer === 'string'
      ? document.querySelector(pageCfg.badgeContainer)
      : pageCfg.badgeContainer;
    if (!box) return;
    var ul = document.createElement('ul');
    ul.className = 'lu-strip';
    ul.setAttribute('aria-label', 'Deine Badges');
    badges.forEach(function (badge) {
      var li = document.createElement('li');
      li.className = 'lu-strip-badge' + (badge.earned ? ' is-earned' : '');
      li.title = badge.hint;
      li.innerHTML = BADGE_SVG[badge.key] || '';
      var name = document.createElement('span');
      name.textContent = badge.label;
      li.appendChild(name);
      if (!badge.earned && badge.short) {
        var note = document.createElement('span');
        note.className = 'lu-strip-note';
        note.textContent = '· ' + badge.short;
        li.appendChild(note);
      }
      ul.appendChild(li);
    });
    box.replaceChildren(ul);
  }

  function showBadgeToast(labels) {
    injectStyles();
    var old = document.querySelectorAll('.lu-toast');
    for (var i = 0; i < old.length; i++) old[i].remove();
    var el = document.createElement('div');
    el.className = 'lu-toast';
    el.setAttribute('role', 'status');
    el.setAttribute('aria-live', 'polite');
    if (labels.length === 1) {
      el.textContent = '★ Neues Badge: ' + labels[0] + '! Glückwunsch!';
    } else {
      el.textContent = '★ Neue Badges: ' + labels.join(', ') + '! Glückwunsch!';
    }
    document.body.appendChild(el);
    setTimeout(function () {
      if (el.parentNode) el.parentNode.removeChild(el);
    }, 5500);
  }

  function celebrate(badges, seiteId) {
    if (!seiteId) return;
    var earned = badges.filter(function (b) { return b.earned; }).map(function (b) { return b.key; });
    var key = BADGE_STATE_PREFIX + seiteId;
    var prev = null;
    try {
      var raw = window.localStorage.getItem(key);
      prev = raw ? JSON.parse(raw) : null;
    } catch (e) { prev = null; }
    try { window.localStorage.setItem(key, JSON.stringify(earned)); } catch (e) {}
    if (!Array.isArray(prev)) return;
    var fresh = earned.filter(function (k) { return prev.indexOf(k) === -1; });
    if (!fresh.length) return;
    var labels = badges.filter(function (b) { return fresh.indexOf(b.key) !== -1; }).map(function (b) { return b.label; });
    showBadgeToast(labels);
  }

  function saveSummary(fortschritt, badges, seiteId) {
    if (!seiteId) return;
    var badgeMap = {};
    badges.forEach(function (b) { badgeMap[b.key] = b.earned; });
    try {
      window.localStorage.setItem(SUMMARY_PREFIX + seiteId, JSON.stringify({
        erledigt: fortschritt.erledigt,
        gesamt: fortschritt.gesamt,
        einheit: fortschritt.einheit,
        einzahl: fortschritt.einzahl,
        quiz: fortschritt.quiz,
        badge: badgeMap,
        at: Date.now()
      }));
    } catch (e) {}
  }

  function init(cfg) {
    if (typeof document === 'undefined') return;
    pageCfg = cfg || {};
    if (!pageCfg.seiteId) pageCfg.seiteId = pageIdFromLocation();
    injectStyles();
    sync();
  }

  function sync() {
    if (!pageCfg || typeof pageCfg.getFortschritt !== 'function') return;
    var raw;
    try { raw = pageCfg.getFortschritt(); } catch (e) { return; }
    var fortschritt = normalizeFortschritt(raw);
    var badges = badgeList(fortschritt);
    renderStrip(fortschritt, badges);
    celebrate(badges, pageCfg.seiteId);
    saveSummary(fortschritt, badges, pageCfg.seiteId);
  }

  global.LernUrkunde = {
    open: open,
    init: init,
    sync: sync,
    createPdf: createPdf,
    filenameFor: filenameFor,
    badgeList: badgeList
  };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = { createPdf: createPdf, filenameFor: filenameFor, badgeList: badgeList };
  }
})(typeof window !== 'undefined' ? window : globalThis);
