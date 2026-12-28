# local-seo-grid-radius-calc

[![Open in StackBlitz](https://developer.stackblitz.com/img/open_in_stackblitz.svg)](https://stackblitz.com/github/blureshot/local-seo-grid-radius-calc)

A browser tool that places an evenly spaced grid of coordinates around a center point: 3x3 up to 11x11 points, a radius in kilometers or miles, square or circle shape. Use it to plan local rank tracking (check how a business ranks for one search at each point), split a service area into territories, or plan field visits. Export the points as CSV or GeoJSON.

**Open it:** https://blureshot.github.io/local-seo-grid-radius-calc/

One HTML page and two small scripts, no dependencies, no map tiles, no API keys, nothing sent to a server. The settings are kept in the page URL, so a shared link opens the same grid.

## How to use

1. Enter the center as `40.7128, -74.0060`, or paste a Google Maps link that contains `@lat,lng` (the address bar after you open a place) or `?q=lat,lng`.
2. Set the radius: the distance from the center to the outer row and column.
3. Pick the grid size and shape. "Circle" drops the corner points that are farther than the radius.
4. Download CSV or GeoJSON, or open any point in Google Maps from the table.

Spacing between neighbors is `2 × radius / (size - 1)`. A 7x7 grid with a 3 km radius has 49 points, 1 km apart.

## Output

CSV for a 7x7 grid, 3 mi radius, centered on 40.7128, -74.0060:

```
id,row,col,lat,lng,distance_km,distance_mi,bearing_deg,center
A1,1,1,40.756219,-74.063320,6.829,4.243,315,0
...
D4,4,4,40.712800,-74.006000,0,0,0,1
```

Rows are lettered from north to south (A, B, C...), columns are numbered from west to east, so `A1` is the north-west corner. `bearing_deg` is the direction from the center, clockwise from north.

GeoJSON is a `FeatureCollection` of `Point` features with `[longitude, latitude]` coordinates (RFC 7946 order) and the same fields as properties. It opens in QGIS, geojson.io, Mapbox and Google My Maps (after conversion to KML or CSV import).

## Math

- Each row keeps one latitude, reached by moving `north_km / R` radians along the meridian from the center.
- Points in a row are spaced along that parallel: `lng = lng0 + east_km / (R × cos(lat_row))`, so spacing is equal on the ground, not in degrees.
- Distance from the center uses the haversine formula, bearing uses the initial great-circle bearing.
- `R = 6371.0088 km` (mean Earth radius). On a sphere the error against the WGS84 ellipsoid stays within about 0.5%, which is small next to the spacing of a rank tracking grid.
- Longitudes wrap at ±180. Grids that would pass 85° latitude, radii above 1000 km and sizes outside 2 to 25 are refused.

`grid.js` has no DOM code and works in Node too:

```js
const G = require("./grid.js");
const grid = G.generate({ lat: 40.7128, lng: -74.006, radius: 3, unit: "mi", size: 7, shape: "square" });
console.log(grid.points.length, grid.step);   // 49 1
console.log(G.toCSV(grid));
```

## Finding the businesses

This tool gives you the points. If you also need the list of businesses in each area, [EasyMapLeads](https://easymapleads.com/?utm_source=github&utm_campaign=grid-radius-calc) searches Google Maps by location and category and exports names, addresses, phone numbers and emails to CSV or Excel.

## Run and test locally

```bash
git clone https://github.com/blureshot/local-seo-grid-radius-calc
cd local-seo-grid-radius-calc
node --test test/*.test.js        # Node 18 or newer
python3 -m http.server   # then open http://localhost:8000
```

## Command line

Node 18 or newer, no dependencies. Install with Homebrew:

```sh
brew install blureshot/tap/local-seo-grid-radius-calc
geo-grid 40.7128,-74.0060 --radius 5 --size 7
geo-grid "40.7128,-74.0060" --radius 3 --unit mi --size 5 --shape circle --format csv
geo-grid 40.7128,-74.0060 --size 9 --format geojson
```

Or run it from a clone:

```sh
git clone https://github.com/blureshot/local-seo-grid-radius-calc
cd local-seo-grid-radius-calc
node bin/geo-grid.js --help
```

`geo-grid --help` lists every option.

## Docker

Public image (`node:20-alpine`, runs as a non-root user):

```sh
docker run --rm ghcr.io/blureshot/local-seo-grid-radius-calc 40.7128,-74.0060 --radius 5 --size 7
docker run --rm ghcr.io/blureshot/local-seo-grid-radius-calc "40.7128,-74.0060" --radius 3 --unit mi --size 5 --shape circle --format csv
```

## License

MIT
