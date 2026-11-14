/**
 * Design tokens ported from server/public/styles/level.css
 * ("System" dark theme with gold accents — Solo Leveling aesthetic)
 */
export const colors = {
  // Base
  background: "#101828",
  surface: "#222a2f",
  surfaceLight: "rgba(255, 255, 255, 0.05)",
  overlay: "rgba(0, 0, 0, 0.5)",
  modalOverlay: "rgba(0, 0, 0, 0.9)",
  border: "#080808",
  text: "#ffffff",
  textMuted: "#888888",

  // Accent — gold (XP, level, primary actions)
  gold: "#ffd700",
  goldDim: "rgba(255, 215, 0, 0.6)",
  orange: "#ff8c00",
  goldGradient: ["#ffd700", "#ff8c00"] as const,

  // Accent — system blue (notifications, quest alerts)
  systemBlue: "#00d4ff",

  // Accent — neon teal (items / achievements)
  neon: "#00ffcc",
  neonGradient: ["#00ffcc", "#0099ff"] as const,
} as const;

export type ThemeColors = typeof colors;
