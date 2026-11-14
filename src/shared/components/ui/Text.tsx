import { StyleSheet, Text as RNText, type TextProps } from "react-native";
import { colors, typography } from "../../../theme";

type Variant = keyof typeof typography;

export function Text({ style, ...rest }: TextProps & { variant?: Variant }) {
  return <RNText style={[styles.default, style]} {...rest} />;
}

const styles = StyleSheet.create({
  default: { color: colors.text, ...typography.body },
});
