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

  // System window tokens (Solo Leveling-style UI panels)
  system: {
    border: "#4cc9ff",
    titleBg: "rgba(76, 201, 255, 0.12)",
    text: "#7dd3fc",
    fill: "#0a1628",
    glow: "rgba(76, 201, 255, 0.35)",
  },

  // Semantic feedback tokens
  danger: "#ff6b6b",
  dangerMuted: "rgba(255, 107, 107, 0.12)",
  warning: "#ffb020",
  success: "#00ffcc",
  successMuted: "rgba(0, 255, 204, 0.15)",

  // Chart / data viz
  chartTrack: "rgba(255, 255, 255, 0.03)",
} as const;

export type ThemeColors = typeof colors;
