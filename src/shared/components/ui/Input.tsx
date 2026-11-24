import { useState } from "react";
import {
  StyleSheet,
  TextInput,
  View,
  type TextInputProps,
} from "react-native";
import { Pressable } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { Text } from "./Text";
import { colors, spacing } from "../../../theme";

interface InputProps extends TextInputProps {
  label?: string;
  error?: string;
  /** Adds a show/hide toggle. */
  secure?: boolean;
}

export function Input({ label, error, secure, style, ...rest }: InputProps) {
  const [focused, setFocused] = useState(false);
  const [visible, setVisible] = useState(!secure);

  return (
    <View style={styles.container}>
      {label ? <Text style={styles.label}>{label}</Text> : null}
      <View
        style={[
          styles.field,
          focused && styles.fieldFocused,
          error && styles.fieldError,
        ]}
      >
        <TextInput
          style={[styles.input, style]}
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
          secureTextEntry={secure && !visible}
          placeholderTextColor={colors.textMuted}
          {...rest}
        />
        {secure ? (
          <Pressable
            onPress={() => setVisible((v) => !v)}
            hitSlop={12}
            style={styles.eye}
          >
            <Ionicons
              name={visible ? "eye-off-outline" : "eye-outline"}
              size={20}
              color={colors.textMuted}
            />
          </Pressable>
        ) : null}
      </View>
      {error ? <Text style={styles.error}>{error}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { marginBottom: spacing.md },
  label: {
    color: colors.textMuted,
    fontSize: 12,
    marginBottom: spacing.xs,
    letterSpacing: 1,
    textTransform: "uppercase",
  },
  field: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: colors.surfaceLight,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 8,
  },
  fieldFocused: { borderColor: colors.gold },
  fieldError: { borderColor: colors.danger },
  input: { flex: 1, color: colors.text, padding: 14 },
  eye: { paddingHorizontal: spacing.md },
  error: { color: colors.danger, marginTop: spacing.xs, fontSize: 12 },
});
