import { Platform } from "react-native";

export const fonts = {
  mono: Platform.select({
    ios: "Menlo",
    android: "monospace",
    default: "monospace",
  }) as string,
} as const;

export type Fonts = typeof fonts;
