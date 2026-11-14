import { colors } from "../theme";

/**
 * Single dark theme for now — the "System" aesthetic from level.css.
 * Structure ready for light/other themes later.
 */
export const theme = {
  colors,
} as const;

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
