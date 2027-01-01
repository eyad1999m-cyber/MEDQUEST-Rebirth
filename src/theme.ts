// Theme = "default" | "dark" | "light", plus an optional muted-colors switch. Saved on this device.
export type Theme = "default" | "dark" | "light";
const key = { theme: "medquest.theme", muted: "medquest.muted" };
export const getTheme = (): Theme => (localStorage.getItem(key.theme) as Theme) || "default";
export const getMuted = () => localStorage.getItem(key.muted) === "on";
export function applyTheme(theme = getTheme(), muted = getMuted()) {
  const root = document.documentElement;
  root.dataset.theme = theme;
  root.dataset.muted = muted ? "on" : "off";
  localStorage.setItem(key.theme, theme);
  localStorage.setItem(key.muted, muted ? "on" : "off");
}
