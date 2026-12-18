import { useMemo, useRef, useState } from "react";
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  TextInput,
  View,
} from "react-native";
import { useRouter } from "expo-router";
import { Screen } from "../../shared/components/layout/Screen";
import { Button } from "../../shared/components/ui/Button";
import { Text } from "../../shared/components/ui/Text";
import { OfflineBanner } from "../../shared/components/system/OfflineBanner";
import { EmptyState } from "../../shared/components/system/EmptyState";
import { useIsOnline } from "../../shared/hooks/useIsOnline";
import { useSage } from "../../features/ai/hooks/useSage";
import type { SageSuggestion } from "../../features/ai/schemas";
import { colors, fonts, spacing, typography } from "../../theme";

function ProviderBadge({ provider }: { provider?: string }) {
  if (!provider) return null;
  const live = provider !== "local";
  const color = live ? colors.success : colors.warning;
  return (
    <View style={styles.providerBadge}>
      <View style={[styles.providerDot, { backgroundColor: color }]} />
      <Text style={[styles.providerText, { color }]}>
        {live ? `LIVE · ${provider.toUpperCase()}` : "LOCAL FALLBACK"}
      </Text>
    </View>
  );
}

function SuggestionCard({
  suggestion,
  onApply,
  busy,
}: {
  suggestion: SageSuggestion;
  onApply: () => void;
  busy?: boolean;
}) {
  const targets = suggestion.questTargets;
  return (
    <View style={styles.suggestionCard}>
      <Text style={styles.suggestionLabel}>SUGGESTION</Text>
      <Text style={styles.suggestionTitle}>{suggestion.title}</Text>
      <Text style={styles.suggestionSummary}>{suggestion.summary}</Text>
      {targets ? (
        <Text style={styles.suggestionTargets}>
          Targets: {targets.pushups ?? 0} push-ups · {targets.situps ?? 0} sit-ups ·{" "}
          {targets.squats ?? 0} squats · {targets.steps ?? 0} steps
        </Text>
      ) : null}
      {targets ? (
        <Button
          title={busy ? "Applying..." : "Apply to Today"}
          loading={busy}
          onPress={onApply}
          style={styles.applyBtn}
        />
      ) : null}
    </View>
  );
}

export default function SageScreen() {
  const router = useRouter();
  const {
    messages,
    insight,
    isLoading,
    isInsightLoading,
    error,
    quickReplies,
    sendMessage,
    loadDailyInsight,
    applySuggestion,
  } = useSage();
  const { isOnline } = useIsOnline();
  const [input, setInput] = useState("");
  const [applyingId, setApplyingId] = useState<string | null>(null);
  const scrollRef = useRef<any>(null);

  const insightText = useMemo(() => insight?.reply ?? null, [insight]);

  const onSend = async (text?: string, kind: "chat" | "task_suggestion" = "chat") => {
    const value = (text ?? input).trim();
    if (!value) return;
    setInput("");
    await sendMessage(value, kind);
    setTimeout(() => scrollRef.current?.scrollToEnd({ animated: true }), 100);
  };

  const handleApply = async (messageId: string, suggestion: SageSuggestion) => {
    setApplyingId(messageId);
    try {
      await applySuggestion(suggestion);
      router.push("/(tabs)/today");
    } finally {
      setApplyingId(null);
    }
  };

  return (
    <Screen>
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === "ios" ? "padding" : "height"}
        keyboardVerticalOffset={Platform.OS === "ios" ? 80 : 0}
      >
        <ScrollView
          automaticallyAdjustKeyboardInsets
          ref={scrollRef}
          contentContainerStyle={styles.scroll}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
          overScrollMode="never"
          bounces={false}
          alwaysBounceVertical={false}
          onContentSizeChange={() => scrollRef.current?.scrollToEnd({ animated: true })}
        >
          {isOnline === false ? (
            <OfflineBanner
              message={
                insight
                  ? "Offline — saved insight available. Live Sage replies need a connection."
                  : "Offline — connect to use Great Sage."
              }
            />
          ) : null}

          <Text variant="heading" style={styles.title}>
            Great Sage
          </Text>

          <View style={styles.insightCard}>
            <View style={styles.insightHeader}>
              <Text style={styles.insightLabel}>DAILY INSIGHT</Text>
              <View style={styles.insightHeaderRight}>
                <ProviderBadge provider={insight?.provider} />
                <Pressable
                  onPress={() => void loadDailyInsight(true)}
                  disabled={isInsightLoading || isOnline !== true}
                  hitSlop={8}
                >
                  <Text
                    style={[
                      styles.refresh,
                      (isInsightLoading || isOnline !== true) && styles.refreshDisabled,
                    ]}
                  >
                    {isInsightLoading ? "…" : "REFRESH"}
                  </Text>
                </Pressable>
              </View>
            </View>
            {isInsightLoading ? (
              <Text style={styles.muted}>Analyzing your progress...</Text>
            ) : insightText ? (
              <Text style={styles.insightText}>{insightText}</Text>
            ) : (
              <EmptyState
                icon="sparkles-outline"
                title="No insight yet"
                message="Complete a quest to generate your first Sage insight."
              />
            )}
            {insight?.suggestion ? (
              <SuggestionCard
                suggestion={insight.suggestion}
                onApply={() => void handleApply("insight", insight.suggestion!)}
                busy={applyingId === "insight"}
              />
            ) : null}
          </View>

          <View style={styles.chat}>
            {messages.map((msg) => (
              <View key={msg.id} style={styles.messageWrap}>
                <View
                  style={[
                    styles.bubble,
                    msg.role === "user" ? styles.userBubble : styles.sageBubble,
                  ]}
                >
                  <Text
                    style={[
                      styles.messageText,
                      msg.role === "user" && styles.userMessageText,
                    ]}
                  >
                    {msg.text}
                  </Text>
                  {msg.role === "sage" && msg.provider ? (
                    <View style={styles.messageProvider}>
                      <ProviderBadge provider={msg.provider} />
                    </View>
                  ) : null}
                </View>
                {msg.role === "sage" && msg.suggestion ? (
                  <SuggestionCard
                    suggestion={msg.suggestion}
                    onApply={() => void handleApply(msg.id, msg.suggestion!)}
                    busy={applyingId === msg.id}
                  />
                ) : null}
              </View>
            ))}
            {isLoading ? (
              <View style={[styles.bubble, styles.sageBubble]}>
                <Text style={styles.muted}>Great Sage is thinking...</Text>
              </View>
            ) : null}
          </View>

          {error ? <Text style={styles.error}>{error}</Text> : null}

          <View style={styles.chips}>
            {quickReplies.map((chip) => (
              <Pressable
                key={chip}
                style={styles.chip}
                onPress={() =>
                  void onSend(
                    chip,
                    chip.toLowerCase().includes("suggest") ? "task_suggestion" : "chat",
                  )
                }
                disabled={isOnline !== true}
              >
                <Text style={styles.chipText}>{chip}</Text>
              </Pressable>
            ))}
          </View>
        </ScrollView>

        <View style={styles.inputRow}>
          <TextInput
            style={styles.input}
            value={input}
            onChangeText={setInput}
            placeholder="Ask Great Sage..."
            placeholderTextColor={colors.textMuted}
            multiline
            editable={!isLoading && isOnline === true}
          />
          <Pressable
            style={[
              styles.sendBtn,
              (!input.trim() || isLoading || isOnline !== true) && styles.sendBtnDisabled,
            ]}
            onPress={() => void onSend()}
            disabled={!input.trim() || isLoading || isOnline !== true}
          >
            <Text style={styles.sendText}>Send</Text>
          </Pressable>
        </View>
      </KeyboardAvoidingView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  scroll: { paddingBottom: spacing.lg },
  title: { marginBottom: spacing.md },
  insightCard: {
    backgroundColor: colors.surfaceLight,
    borderRadius: 12,
    padding: spacing.lg,
    marginBottom: spacing.lg,
    borderWidth: 1,
    borderColor: "rgba(0,212,255,0.25)",
  },
  insightHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: spacing.xs,
  },
  insightHeaderRight: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
  },
  insightLabel: {
    color: colors.systemBlue,
    fontSize: 11,
    fontWeight: "700",
    letterSpacing: 1.5,
  },
  refresh: {
    color: colors.systemBlue,
    fontFamily: fonts.mono,
    fontSize: 10,
    letterSpacing: 1,
  },
  refreshDisabled: { opacity: 0.4 },
  messageProvider: { marginTop: spacing.xs },
  providerBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
  },
  providerDot: { width: 5, height: 5, borderRadius: 3 },
  providerText: {
    fontFamily: fonts.mono,
    fontSize: 9,
    letterSpacing: 0.8,
  },
  insightText: { color: colors.text, ...typography.body, lineHeight: 20 },
  muted: { color: colors.textMuted, ...typography.small },
  chat: { gap: spacing.sm, marginBottom: spacing.md },
  messageWrap: { gap: spacing.sm },
  bubble: {
    maxWidth: "92%",
    borderRadius: 12,
    padding: spacing.md,
  },
  userBubble: {
    alignSelf: "flex-end",
    backgroundColor: "rgba(255,215,0,0.15)",
    borderWidth: 1,
    borderColor: "rgba(255,215,0,0.35)",
  },
  sageBubble: {
    alignSelf: "flex-start",
    backgroundColor: colors.surfaceLight,
    borderWidth: 1,
    borderColor: colors.border,
  },
  messageText: { color: colors.text, ...typography.body, lineHeight: 20 },
  userMessageText: { color: colors.text },
  suggestionCard: {
    alignSelf: "flex-start",
    width: "100%",
    backgroundColor: "rgba(0,255,204,0.06)",
    borderRadius: 10,
    borderWidth: 1,
    borderColor: "rgba(0,255,204,0.25)",
    padding: spacing.md,
  },
  suggestionLabel: {
    color: colors.neon,
    fontSize: 10,
    fontWeight: "700",
    letterSpacing: 1.5,
    marginBottom: 4,
  },
  suggestionTitle: { color: colors.text, fontWeight: "700", marginBottom: 4 },
  suggestionSummary: { color: colors.textMuted, ...typography.small, lineHeight: 18 },
  suggestionTargets: { color: colors.gold, ...typography.small, marginTop: spacing.sm },
  applyBtn: { marginTop: spacing.sm, marginBottom: 0 },
  chips: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: spacing.sm,
    marginTop: spacing.sm,
  },
  chip: {
    backgroundColor: colors.surfaceLight,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 999,
    paddingVertical: 8,
    paddingHorizontal: 12,
  },
  chipText: { color: colors.text, fontSize: 12 },
  inputRow: {
    flexDirection: "row",
    alignItems: "flex-end",
    gap: spacing.sm,
    paddingTop: spacing.sm,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.border,
  },
  input: {
    flex: 1,
    minHeight: 44,
    maxHeight: 120,
    backgroundColor: colors.surfaceLight,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 10,
    color: colors.text,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  sendBtn: {
    backgroundColor: colors.gold,
    borderRadius: 10,
    paddingHorizontal: 16,
    paddingVertical: 12,
    justifyContent: "center",
  },
  sendBtnDisabled: { opacity: 0.5 },
  sendText: { color: colors.background, fontWeight: "700" },
  error: { color: colors.danger, textAlign: "center", marginBottom: spacing.sm },
});
