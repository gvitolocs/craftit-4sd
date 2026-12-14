const LON_MIN = -25;
const LON_MAX = 45;
const LAT_MAX = 72;
const LAT_MIN = 34;
const VIEW_W = 1000;
const VIEW_H = 800;

export function project(lon, lat) {
  return {
    x: ((lon - LON_MIN) / (LON_MAX - LON_MIN)) * VIEW_W,
    y: ((LAT_MAX - lat) / (LAT_MAX - LAT_MIN)) * VIEW_H,
  };
}

export function toPercent({ x, y }) {
  return {
    left: `${(x / VIEW_W) * 100}%`,
    top: `${(y / VIEW_H) * 100}%`,
  };
}