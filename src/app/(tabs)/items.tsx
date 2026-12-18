import { useCallback, useMemo, useState } from "react";
import {
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  View,
} from "react-native";
import { useFocusEffect } from "expo-router";
import { Screen } from "../../shared/components/layout/Screen";
import { Button } from "../../shared/components/ui/Button";
import { Text } from "../../shared/components/ui/Text";
import { OfflineBanner } from "../../shared/components/system/OfflineBanner";
import { useIsOnline } from "../../shared/hooks/useIsOnline";
import { useItems } from "../../features/items/hooks/useItems";
import type { ShopItem } from "../../features/items/catalog";
import { colors, spacing, typography } from "../../theme";

function formatLegacyName(id: string): string {
  return id
    .split("-")
    .filter(Boolean)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(" ");
}

type ItemFilter = "all" | "owned" | "unowned";

export default function ItemsScreen() {
  const {
    data,
    isLoading,
    isBusy,
    isCached,
    error,
    refresh,
    buyItem,
    equipItem,
    consumeItem,
  } = useItems();
  const { isOnline } = useIsOnline();
  const [refreshing, setRefreshing] = useState(false);
  const [filter, setFilter] = useState<ItemFilter>("all");

  useFocusEffect(
    useCallback(() => {
      void refresh();
    }, [refresh]),
  );

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    try {
      await refresh();
    } finally {
      setRefreshing(false);
    }
  }, [refresh]);

  const legacyOwnedItems = useMemo<ShopItem[]>(() => {
    const ownedIds = data?.ownedItemIds ?? [];
    const catalogIdSet = new Set((data?.catalog ?? []).map((item) => item.id));
    return ownedIds
      .filter((id) => !catalogIdSet.has(id))
      .map((id) => ({
        id,
        name: formatLegacyName(id),
        description: "Legacy item no longer in the shop.",
        cost: 0,
        icon: "📦",
        bonus: "",
        type: "legacy" as const,
      }));
  }, [data?.ownedItemIds, data?.catalog]);

  if (isLoading) {
    return (
      <Screen>
        <Text style={styles.center}>Opening inventory...</Text>
      </Screen>
    );
  }

  if (error && !data) {
    return (
      <Screen>
        <Text style={[styles.center, styles.error]}>{error}</Text>
      </Screen>
    );
  }

  const gold = data?.gold ?? 0;
  const owned = new Set(data?.ownedItemIds ?? []);
  const equippedId = data?.equippedItemId ?? null;
  const ownedCount = owned.size;
  const unownedCount = (data?.catalog ?? []).filter(
    (item) => !owned.has(item.id),
  ).length;

  const visibleCatalogItems = (data?.catalog ?? []).filter((item) => {
    if (filter === "owned") return owned.has(item.id);
    if (filter === "unowned") return !owned.has(item.id);
    return true;
  });
  const visibleLegacyItems =
    filter === "unowned" ? [] : legacyOwnedItems;

  const toggleFilter = (next: ItemFilter) => {
    setFilter((current) => (current === next ? "all" : next));
  };

  return (
    <Screen>
      <ScrollView
          automaticallyAdjustKeyboardInsets
        contentContainerStyle={styles.scroll}
        showsVerticalScrollIndicator={false}
        overScrollMode="never"
        bounces={false}
        alwaysBounceVertical={false}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => void onRefresh()}
            tintColor={colors.gold}
          />
        }
      >
        {isOnline === false ? (
          <OfflineBanner
            message={
              isCached
                ? "Offline — showing saved items. Connect to sync updates."
                : "Offline — connect to load your items."
            }
          />
        ) : null}

        <Text variant="heading" style={styles.title}>
          Items
        </Text>

        <View style={styles.card}>
          <Text style={styles.label}>Gold</Text>
          <Text style={styles.gold}>🪙 {gold}</Text>
          <Text style={styles.muted}>
            Earn gold by completing quests and logging activity.
          </Text>
          {equippedId ? (
            <Button
              title="Unequip Item"
              loading={isBusy}
              onPress={() => void equipItem(null)}
              disabled={isBusy || isOnline !== true}
              style={styles.unequipBtn}
            />
          ) : null}
        </View>

        <View style={styles.summaryCard}>
          <Pressable
            style={[
              styles.summaryItem,
              styles.summaryPressable,
              filter === "owned" && styles.summaryItemActive,
            ]}
            onPress={() => toggleFilter("owned")}
          >
            <Text style={styles.summaryLabel}>Owned</Text>
            <Text style={styles.summaryValue}>{ownedCount}</Text>
          </Pressable>
          <View style={styles.summaryDivider} />
          <Pressable
            style={[
              styles.summaryItem,
              styles.summaryPressable,
              filter === "unowned" && styles.summaryItemActive,
            ]}
            onPress={() => toggleFilter("unowned")}
          >
            <Text style={styles.summaryLabel}>Unowned</Text>
            <Text style={styles.summaryValue}>{unownedCount}</Text>
          </Pressable>
        </View>

        {error ? <Text style={styles.error}>{error}</Text> : null}

        <Text variant="heading" style={styles.section}>
          Shop & Inventory
        </Text>

        {visibleCatalogItems.map((item) => {
          const isOwned = owned.has(item.id);
          const isEquipped = equippedId === item.id;
          const canBuy = !isOwned && gold >= item.cost;

          const isConsumable = Boolean(item.consumable);

          return (
            <View key={item.id} style={styles.itemCard}>
              <View style={styles.itemHeader}>
                <Text style={styles.icon}>{item.icon}</Text>
                <View style={styles.itemInfo}>
                  <Text
                    style={[
                      styles.itemType,
                      item.type === "rare" && styles.itemTypeRare,
                    ]}
                  >
                    {item.type.toUpperCase()}
                  </Text>
                  <Text style={styles.itemName}>{item.name}</Text>
                  <Text style={styles.muted}>{item.description}</Text>
                  {item.bonus ? (
                    <Text style={styles.bonus}>{item.bonus}</Text>
                  ) : null}
                </View>
              </View>

              <View style={styles.itemFooter}>
                <Text style={styles.cost}>
                  {isOwned ? (isEquipped ? "Equipped" : "Owned") : `${item.cost} gold`}
                </Text>
                {!isOwned ? (
                  <Button
                    title={canBuy ? "Buy" : "Need Gold"}
                    loading={isBusy}
                    onPress={() => void buyItem(item.id)}
                    disabled={!canBuy || isBusy || isOnline !== true}
                    style={styles.actionBtn}
                  />
                ) : isConsumable ? (
                  <Button
                    title="Use"
                    loading={isBusy}
                    onPress={() => void consumeItem(item.id)}
                    disabled={isBusy || isOnline !== true}
                    style={styles.actionBtn}
                  />
                ) : (
                  <Button
                    title={isEquipped ? "Equipped" : "Equip"}
                    loading={isBusy}
                    onPress={() => void equipItem(item.id)}
                    disabled={isEquipped || isBusy || isOnline !== true}
                    style={styles.actionBtn}
                  />
                )}
              </View>
            </View>
          );
        })}

        {visibleLegacyItems.length > 0 ? (
          <>
            <Text variant="heading" style={styles.section}>
              Owned (Legacy)
            </Text>
            {visibleLegacyItems.map((item) => {
              const isEquipped = equippedId === item.id;
              return (
                <View key={item.id} style={styles.itemCard}>
                  <View style={styles.itemHeader}>
                    <Text style={styles.icon}>{item.icon}</Text>
                    <View style={styles.itemInfo}>
                      <Text style={styles.itemType}>{item.type.toUpperCase()}</Text>
                      <Text style={styles.itemName}>{item.name}</Text>
                      <Text style={styles.muted}>{item.description}</Text>
                    </View>
                  </View>

                  <View style={styles.itemFooter}>
                    <Text style={styles.cost}>
                      {isEquipped ? "Equipped" : "Owned"}
                    </Text>
                    <Button
                      title={isEquipped ? "Equipped" : "Equip"}
                      loading={isBusy}
                      onPress={() => void equipItem(item.id)}
                      disabled={isEquipped || isBusy || isOnline !== true}
                      style={styles.actionBtn}
                    />
                  </View>
                </View>
              );
            })}
          </>
        ) : null}
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  scroll: { paddingBottom: spacing.xl },
  center: { textAlign: "center", marginTop: spacing.xl },
  error: { color: colors.danger, textAlign: "center", marginBottom: spacing.md },
  title: { marginBottom: spacing.md },
  section: { marginBottom: spacing.md },
  card: {
    backgroundColor: colors.surfaceLight,
    borderRadius: 12,
    padding: spacing.lg,
    marginBottom: spacing.lg,
  },
  label: {
    color: colors.textMuted,
    ...typography.small,
    textTransform: "uppercase",
    letterSpacing: 2,
  },
  gold: { color: colors.gold, ...typography.title, marginVertical: spacing.xs },
  muted: { color: colors.textMuted, ...typography.small },
  unequipBtn: { marginTop: spacing.md },
  summaryCard: {
    backgroundColor: colors.surfaceLight,
    borderRadius: 12,
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.lg,
    marginBottom: spacing.lg,
    flexDirection: "row",
    alignItems: "center",
  },
  summaryItem: { flex: 1, alignItems: "center" },
  summaryPressable: {
    paddingVertical: spacing.sm,
    borderRadius: 8,
  },
  summaryItemActive: {
    backgroundColor: "rgba(0,255,204,0.08)",
  },
  summaryDivider: {
    width: StyleSheet.hairlineWidth,
    alignSelf: "stretch",
    backgroundColor: colors.border,
  },
  summaryLabel: {
    color: colors.textMuted,
    ...typography.small,
    textTransform: "uppercase",
    letterSpacing: 1,
    marginBottom: 2,
  },
  summaryValue: {
    color: colors.text,
    fontSize: 18,
    fontWeight: "700",
  },
  itemCard: {
    backgroundColor: colors.surfaceLight,
    borderRadius: 12,
    padding: spacing.lg,
    marginBottom: spacing.md,
  },
  itemHeader: { flexDirection: "row", gap: spacing.md },
  icon: { fontSize: 32 },
  itemInfo: { flex: 1 },
  itemType: {
    color: colors.neon,
    fontSize: 10,
    fontWeight: "700",
    letterSpacing: 1,
    marginBottom: 2,
  },
  itemTypeRare: {
    color: colors.gold,
  },
  itemName: { color: colors.text, ...typography.heading, marginBottom: 2 },
  bonus: { color: colors.neon, ...typography.small, marginTop: 4 },
  itemFooter: {
    marginTop: spacing.md,
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    gap: spacing.md,
  },
  cost: { color: colors.gold, fontWeight: "700" },
  actionBtn: { minWidth: 140 },
});
