import type { CSSProperties } from "react";

// Fractions of the trimmed body, measured on a 360 × 358 reference.
function layer(x: number, y: number, w: number, h: number, zIndex: number,
  origin = "50% 50%", scale = 1, visible = true): CSSProperties {
  return {position: "absolute", left: x / 360 * 100 + "%", top: y / 358 * 100 + "%",
    width: w / 360 * 100 + "%", height: h / 358 * 100 + "%", zIndex,
    transformOrigin: origin, scale, visibility: visible ? "visible" : "hidden"};
}
export const machineLayers = {
  rotor: layer(64, 66, 232, 232, 1),
  lid: layer(44, -126, 272, 150, 3, "50% 93%"),
  mode: layer(145, 226, 141, 15, 3),
  clock: layer(145, 192, 141, 33, 3),
  rpm: layer(183, 173, 100, 18, 3),
  controls: layer(83, 265, 194, 39, 4)
};
