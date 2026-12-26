/* Geo grid math for local rank tracking and territory planning.
 * Spherical Earth, no DOM, no dependencies. Browser: window.GeoGrid. Node: require("./grid.js"). */
(function (root, factory) {
  if (typeof module === "object" && module.exports) module.exports = factory();
  else root.GeoGrid = factory();
})(typeof self !== "undefined" ? self : this, function () {
  "use strict";

  var EARTH_KM = 6371.0088;   // mean Earth radius (IUGG)
  var KM_PER_MI = 1.609344;
  var MAX_LAT = 85;
  var RAD = Math.PI / 180;

  function toKm(value, unit) {
    return unit === "mi" ? value * KM_PER_MI : value;
  }

  function fromKm(km, unit) {
    return unit === "mi" ? km / KM_PER_MI : km;
  }

  function wrapLng(lng) {
    var x = ((lng + 180) % 360 + 360) % 360 - 180;
    return x === -180 && lng > 0 ? 180 : x;
  }

  /* Great-circle distance in km. */
  function haversine(lat1, lng1, lat2, lng2) {
    var dLat = (lat2 - lat1) * RAD;
    var dLng = (lng2 - lng1) * RAD;
    var a = Math.sin(dLat / 2) * Math.sin(dLat / 2) +
      Math.cos(lat1 * RAD) * Math.cos(lat2 * RAD) * Math.sin(dLng / 2) * Math.sin(dLng / 2);
    return 2 * EARTH_KM * Math.asin(Math.min(1, Math.sqrt(a)));
  }

  /* Initial bearing from point 1 to point 2, degrees 0..360 clockwise from north. */
  function bearing(lat1, lng1, lat2, lng2) {
    var p1 = lat1 * RAD, p2 = lat2 * RAD, dl = (lng2 - lng1) * RAD;
    var y = Math.sin(dl) * Math.cos(p2);
    var x = Math.cos(p1) * Math.sin(p2) - Math.sin(p1) * Math.cos(p2) * Math.cos(dl);
    return (Math.atan2(y, x) / RAD + 360) % 360;
  }

  /* Point reached from (lat, lng) going distanceKm on a great circle with the given bearing. */
  function destination(lat, lng, bearingDeg, distanceKm) {
    var d = distanceKm / EARTH_KM, b = bearingDeg * RAD, p1 = lat * RAD, l1 = lng * RAD;
    var p2 = Math.asin(Math.sin(p1) * Math.cos(d) + Math.cos(p1) * Math.sin(d) * Math.cos(b));
    var l2 = l1 + Math.atan2(Math.sin(b) * Math.sin(d) * Math.cos(p1), Math.cos(d) - Math.sin(p1) * Math.sin(p2));
    return { lat: p2 / RAD, lng: wrapLng(l2 / RAD) };
  }

  /* Accepts "40.7128, -74.0060", "40.7128 -74.0060" or a Google Maps URL with @lat,lng or q=lat,lng. */
  function parseLatLng(text) {
    if (typeof text !== "string") return null;
    var s = text.trim();
    var m = s.match(/@(-?\d+(?:\.\d+)?),(-?\d+(?:\.\d+)?)/) ||
      s.match(/[?&](?:q|query|ll|center)=(-?\d+(?:\.\d+)?)(?:,|%2C)\s*(-?\d+(?:\.\d+)?)/i) ||
      s.match(/^\(?\s*(-?\d+(?:\.\d+)?)\s*[,;\s]\s*(-?\d+(?:\.\d+)?)\s*\)?$/);
    if (!m) return null;
    var lat = parseFloat(m[1]), lng = parseFloat(m[2]);
    if (!(lat >= -90 && lat <= 90 && lng >= -180 && lng <= 180)) return null;
    return { lat: lat, lng: lng };
  }

  function rowLabel(i) {
    var s = "";
    i += 1;
    while (i > 0) { var r = (i - 1) % 26; s = String.fromCharCode(65 + r) + s; i = Math.floor((i - 1) / 26); }
    return s;
  }

  function validate(o) {
    var errors = [];
    if (!isFinite(o.lat) || o.lat < -90 || o.lat > 90) errors.push("Latitude must be between -90 and 90.");
    if (!isFinite(o.lng) || o.lng < -180 || o.lng > 180) errors.push("Longitude must be between -180 and 180.");
    if (!isFinite(o.radius) || o.radius <= 0) errors.push("Radius must be greater than 0.");
    if (!(o.size >= 2 && o.size <= 25 && Math.floor(o.size) === o.size)) errors.push("Grid size must be a whole number from 2 to 25.");
    if (!errors.length) {
      var r = toKm(o.radius, o.unit);
      if (r > 1000) errors.push("Radius above 1000 km is not supported.");
      var top = o.lat + (r / EARTH_KM) / RAD;
      var bottom = o.lat - (r / EARTH_KM) / RAD;
      if (top > MAX_LAT || bottom < -MAX_LAT) errors.push("The grid would reach past " + MAX_LAT + " degrees of latitude.");
    }
    return errors;
  }

  /* Build a size × size grid around the center. radius = distance from the center to the outer row
   * and column (half the side of the square). Rows run north to south and keep a constant latitude;
   * points in a row are spaced by equal distance along that parallel.
   * shape "circle" keeps only points within the radius of the center. */
  function generate(opts) {
    var o = {
      lat: Number(opts.lat), lng: Number(opts.lng), radius: Number(opts.radius),
      unit: opts.unit === "mi" ? "mi" : "km", size: Number(opts.size), shape: opts.shape === "circle" ? "circle" : "square"
    };
    var errors = validate(o);
    if (errors.length) return { ok: false, errors: errors, points: [] };

    var rKm = toKm(o.radius, o.unit);
    var n = o.size;
    var stepKm = (2 * rKm) / (n - 1);
    var c = (n - 1) / 2;
    var points = [];
    for (var i = 0; i < n; i++) {
      var northKm = (c - i) * stepKm;
      var rowLat = o.lat + (northKm / EARTH_KM) / RAD;
      var cosLat = Math.cos(rowLat * RAD);
      for (var j = 0; j < n; j++) {
        var eastKm = (j - c) * stepKm;
        var lng = wrapLng(o.lng + (eastKm / (EARTH_KM * cosLat)) / RAD);
        var isCenter = i === c && j === c;
        var dist = isCenter ? 0 : haversine(o.lat, o.lng, rowLat, lng);
        if (o.shape === "circle" && dist > rKm * (1 + 1e-9) + 1e-9) continue;
        points.push({
          id: rowLabel(i) + (j + 1),
          row: i + 1,
          col: j + 1,
          lat: isCenter ? o.lat : rowLat,
          lng: isCenter ? o.lng : lng,
          northKm: northKm,
          eastKm: eastKm,
          distanceKm: dist,
          bearing: dist > 1e-9 ? bearing(o.lat, o.lng, rowLat, lng) : 0,
          center: isCenter
        });
      }
    }
    return {
      ok: true,
      errors: [],
      options: o,
      radiusKm: rKm,
      stepKm: stepKm,
      step: fromKm(stepKm, o.unit),
      points: points
    };
  }

  function round(v, d) {
    var f = Math.pow(10, d);
    return Math.round(v * f) / f;
  }

  function toCSV(grid) {
    var lines = ["id,row,col,lat,lng,distance_km,distance_mi,bearing_deg,center"];
    grid.points.forEach(function (p) {
      lines.push([p.id, p.row, p.col, round(p.lat, 6).toFixed(6), round(p.lng, 6).toFixed(6),
        round(p.distanceKm, 3), round(p.distanceKm / KM_PER_MI, 3), round(p.bearing, 1), p.center ? 1 : 0].join(","));
    });
    return lines.join("\r\n") + "\r\n";
  }

  function toGeoJSON(grid) {
    return {
      type: "FeatureCollection",
      features: grid.points.map(function (p) {
        return {
          type: "Feature",
          geometry: { type: "Point", coordinates: [round(p.lng, 6), round(p.lat, 6)] },
          properties: {
            id: p.id, row: p.row, col: p.col,
            distance_km: round(p.distanceKm, 3), distance_mi: round(p.distanceKm / KM_PER_MI, 3),
            bearing_deg: round(p.bearing, 1), center: p.center
          }
        };
      })
    };
  }

  /* Rough area covered by the grid, square side 2r (or a circle of radius r). */
  function coverageKm2(grid) {
    var r = grid.radiusKm;
    return grid.options.shape === "circle" ? Math.PI * r * r : 4 * r * r;
  }

  return {
    EARTH_KM: EARTH_KM,
    KM_PER_MI: KM_PER_MI,
    toKm: toKm,
    fromKm: fromKm,
    wrapLng: wrapLng,
    haversine: haversine,
    bearing: bearing,
    destination: destination,
    parseLatLng: parseLatLng,
    rowLabel: rowLabel,
    generate: generate,
    toCSV: toCSV,
    toGeoJSON: toGeoJSON,
    coverageKm2: coverageKm2
  };
});
