(function () {
  "use strict";
  var G = window.GeoGrid;
  var form = document.getElementById("form");
  var $ = function (id) { return document.getElementById(id); };
  var SVGNS = "http://www.w3.org/2000/svg";
  var DEFAULTS = { center: "40.7128, -74.0060", radius: "5", unit: "km", size: "7", shape: "square" };
  var current = null;

  function fmt(v, d) { return Number(v).toFixed(d); }
  function dist(km, unit) { return fmt(G.fromKm(km, unit), km < 10 ? 2 : 1) + " " + unit; }

  function readUrl() {
    var p = new URLSearchParams(location.search);
    Object.keys(DEFAULTS).forEach(function (k) { form.elements[k].value = p.get(k) || DEFAULTS[k]; });
    if (!form.elements.size.value) form.elements.size.value = DEFAULTS.size;
  }

  function writeUrl() {
    var p = new URLSearchParams();
    Object.keys(DEFAULTS).forEach(function (k) {
      var v = form.elements[k].value;
      if (v !== DEFAULTS[k]) p.set(k, v);
    });
    var q = p.toString();
    history.replaceState(null, "", q ? "?" + q : location.pathname);
  }

  function el(name, attrs, parent) {
    var e = document.createElementNS(SVGNS, name);
    Object.keys(attrs).forEach(function (k) { e.setAttribute(k, attrs[k]); });
    if (parent) parent.appendChild(e);
    return e;
  }

  function drawPreview(g) {
    var svg = $("svg");
    while (svg.firstChild) svg.removeChild(svg.firstChild);
    if (!g) return;
    var pad = 30, size = 400, half = (size - 2 * pad) / 2, cx = size / 2, cy = size / 2;
    var scale = half / g.radiusKm;
    el("rect", { x: pad, y: pad, width: size - 2 * pad, height: size - 2 * pad, "class": "frame" }, svg);
    el("circle", { cx: cx, cy: cy, r: half, "class": "ring" }, svg);
    el("line", { x1: 10, y1: 24, x2: 10, y2: 6, "class": "north" }, svg);
    el("path", { d: "M6 10 L10 4 L14 10 Z", "class": "north-tip" }, svg);
    var n = el("text", { x: 16, y: 20, "class": "label" }, svg);
    n.textContent = "N";
    var r = g.points.length;
    var dot = r > 81 ? 3.5 : r > 49 ? 4.5 : 6;
    g.points.forEach(function (p) {
      var x = cx + p.eastKm * scale, y = cy - p.northKm * scale;
      var c = el("circle", { cx: x.toFixed(2), cy: y.toFixed(2), r: p.center ? dot + 2 : dot, "class": p.center ? "pt center" : "pt" }, svg);
      var t = el("title", {}, c);
      t.textContent = p.id + "  " + fmt(p.lat, 6) + ", " + fmt(p.lng, 6);
      if (g.options.size <= 7) {
        var lab = el("text", { x: (x + dot + 2).toFixed(2), y: (y - dot - 1).toFixed(2), "class": "plabel" }, svg);
        lab.textContent = p.id;
      }
    });
    var s = el("text", { x: pad, y: size - 10, "class": "label" }, svg);
    s.textContent = "side " + dist(2 * g.radiusKm, g.options.unit);
  }

  function drawTable(g) {
    var tb = $("rows");
    tb.textContent = "";
    if (!g) return;
    g.points.forEach(function (p) {
      var tr = document.createElement("tr");
      if (p.center) tr.className = "center";
      [p.id, fmt(p.lat, 6), fmt(p.lng, 6), dist(p.distanceKm, g.options.unit), p.center ? "-" : fmt(p.bearing, 0) + "\u00b0"].forEach(function (v) {
        var td = document.createElement("td");
        td.textContent = v;
        tr.appendChild(td);
      });
      var td = document.createElement("td");
      var a = document.createElement("a");
      a.href = "https://www.google.com/maps/search/?api=1&query=" + fmt(p.lat, 6) + "%2C" + fmt(p.lng, 6);
      a.target = "_blank";
      a.rel = "noopener";
      a.textContent = "map";
      td.appendChild(a);
      tr.appendChild(td);
      tb.appendChild(tr);
    });
  }

  function render() {
    var f = form.elements;
    var c = G.parseLatLng(f.center.value);
    var hint = $("centerHint");
    if (!c) {
      hint.textContent = "Enter coordinates like 40.7128, -74.0060 or paste a Google Maps link with @lat,lng in it.";
      hint.className = "hint error";
      current = null;
    } else {
      hint.textContent = "Center " + fmt(c.lat, 6) + ", " + fmt(c.lng, 6);
      hint.className = "hint";
      current = G.generate({ lat: c.lat, lng: c.lng, radius: parseFloat(f.radius.value), unit: f.unit.value, size: parseInt(f.size.value, 10), shape: f.shape.value });
      if (!current.ok) {
        hint.textContent = current.errors.join(" ");
        hint.className = "hint error";
        current = null;
      }
    }
    var g = current;
    $("sPoints").textContent = g ? g.points.length : "-";
    $("sStep").textContent = g ? dist(g.stepKm, g.options.unit) : "-";
    $("sMax").textContent = g ? dist(Math.max.apply(null, g.points.map(function (p) { return p.distanceKm; })), g.options.unit) : "-";
    if (g) {
      var a = G.coverageKm2(g);
      $("sArea").textContent = g.options.unit === "mi" ? fmt(a / (G.KM_PER_MI * G.KM_PER_MI), 1) + " sq mi" : fmt(a, 1) + " km\u00b2";
    } else {
      $("sArea").textContent = "-";
    }
    $("csv").disabled = $("geojson").disabled = !g;
    drawPreview(g);
    drawTable(g);
    writeUrl();
  }

  function fileName(ext) {
    var o = current.options;
    return "grid-" + o.size + "x" + o.size + "-" + o.radius + o.unit + "-" + fmt(o.lat, 4) + "_" + fmt(o.lng, 4) + "." + ext;
  }

  function download(text, type, name) {
    var blob = new Blob([text], { type: type });
    var url = URL.createObjectURL(blob);
    var a = document.createElement("a");
    a.href = url;
    a.download = name;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
    $("status").textContent = "Saved " + name;
  }

  readUrl();
  form.addEventListener("input", render);
  form.addEventListener("change", render);
  $("csv").addEventListener("click", function () { if (current) download(G.toCSV(current), "text/csv", fileName("csv")); });
  $("geojson").addEventListener("click", function () {
    if (current) download(JSON.stringify(G.toGeoJSON(current), null, 2), "application/geo+json", fileName("geojson"));
  });
  $("copy").addEventListener("click", function () {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(location.href).then(function () { $("status").textContent = "Link copied."; },
        function () { $("status").textContent = location.href; });
    } else {
      $("status").textContent = location.href;
    }
  });
  render();
})();
