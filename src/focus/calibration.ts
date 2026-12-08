import type { CSSProperties } from "react";

// Fractions of the trimmed body, measured on a 360 × 307 reference.
function layer(x: number, y: number, w: number, h: number, zIndex: number,
  origin = "50% 50%", scale = 1, visible = true): CSSProperties {
  return {position: "absolute", left: x / 360 * 100 + "%", top: y / 307 * 100 + "%",
    width: w / 360 * 100 + "%", height: h / 307 * 100 + "%", zIndex,
    transformOrigin: origin, scale, visibility: visible ? "visible" : "hidden"};
}
export const machineLayers = {
  rotor: layer(56, 78, 248, 248, 1),
  lid: layer(44, -114, 272, 132, 3, "50% 93%"),
  mode: layer(137, 184, 63, 14, 3),
  clock: layer(114, 154, 110, 32, 3),
  rpm: layer(236, 173, 62, 24, 3),
  controls: layer(96, 212, 168, 42, 4)
};

