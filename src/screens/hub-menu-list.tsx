import type { ComponentProps } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Link, type Href } from 'expo-router';
import Ionicons from '@expo/vector-icons/Ionicons';
import { colors, radius, spacing } from '@/theme/tokens';

type IoniconName = ComponentProps<typeof Ionicons>['name'];

export interface HubMenuItem {
  href: Href;
  icon: IoniconName;
  title: string;
  subtitle: string;
  accentColor?: string;
  accentSoftColor?: string;
}

export interface HubMenuListProps {
  heading: string;
  subheading: string;
  heroIcon?: IoniconName;
  heroAccentColor?: string;
  heroAccentSoftColor?: string;
  items: readonly HubMenuItem[];
}

export function HubMenuList({
  heading,
  subheading,
  heroIcon = 'grid-outline',
  heroAccentColor = colors.primary,
  heroAccentSoftColor = colors.primarySoft,
  items,
}: HubMenuListProps) {
  return (
    <ScrollView
      style={styles.scrollView}
      contentContainerStyle={styles.contentContainer}
      showsVerticalScrollIndicator={false}
    >
      <View style={styles.heroCard}>
        <View style={styles.heroTopRow}>
          <View
            style={[
              styles.heroIconBox,
              { backgroundColor: heroAccentSoftColor },
            ]}
          >
            <Ionicons name={heroIcon} size={24} color={heroAccentColor} />
          </View>
          <View
            style={[
              styles.countBadge,
              { backgroundColor: heroAccentSoftColor },
            ]}
          >
            <Text style={[styles.countBadgeText, { color: heroAccentColor }]}>
              {items.length} Modul
            </Text>
          </View>
        </View>
        <Text style={styles.heading}>{heading}</Text>
        <Text style={styles.subheading}>{subheading}</Text>
      </View>

      <Text style={styles.sectionLabel}>Pilih Fitur</Text>

      <View style={styles.list}>
        {items.map((item) => {
          const accent = item.accentColor ?? colors.primary;
          const accentSoft = item.accentSoftColor ?? colors.primarySoft;

          return (
            <Link key={String(item.href)} href={item.href} asChild>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={item.title}
                style={({ pressed }) => [
                  styles.menuCard,
                  pressed && styles.menuCardPressed,
                ]}
              >
                <View
                  style={[styles.iconBox, { backgroundColor: accentSoft }]}
                >
                  <Ionicons name={item.icon} size={24} color={accent} />
                </View>
                <View style={styles.textContainer}>
                  <Text style={styles.itemTitle} numberOfLines={1}>
                    {item.title}
                  </Text>
                  <Text style={styles.itemSubtitle} numberOfLines={2}>
                    {item.subtitle}
                  </Text>
                </View>
                <View style={styles.chevronBox}>
                  <Ionicons
                    name="chevron-forward"
                    size={18}
                    color={colors.textMuted}
                  />
                </View>
              </Pressable>
            </Link>
          );
        })}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  scrollView: {
    flex: 1,
    backgroundColor: colors.background,
  },
  contentContainer: {
    padding: spacing.lg,
    paddingBottom: spacing.xxl + spacing.md,
  },
  heroCard: {
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    padding: spacing.xl,
    borderWidth: 1,
    borderColor: colors.border,
    marginBottom: spacing.xl,
    shadowColor: colors.textPrimary,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04,
    shadowRadius: 8,
    elevation: 2,
  },
  heroTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: spacing.md,
  },
  heroIconBox: {
    width: 44,
    height: 44,
    borderRadius: radius.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  countBadge: {
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs + 2,
    borderRadius: radius.full,
  },
  countBadgeText: {
    fontSize: 12,
    fontWeight: '700',
  },
  heading: {
    fontSize: 22,
    fontWeight: '700',
    color: colors.textPrimary,
    marginBottom: spacing.xs,
  },
  subheading: {
    fontSize: 14,
    lineHeight: 20,
    color: colors.textSecondary,
  },
  sectionLabel: {
    fontSize: 12,
    fontWeight: '700',
    color: colors.textMuted,
    textTransform: 'uppercase',
    letterSpacing: 0.6,
    marginBottom: spacing.md,
    marginLeft: spacing.xs,
  },
  list: {
    gap: spacing.md,
  },
  menuCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    padding: spacing.lg,
    minHeight: 78,
    borderWidth: 1,
    borderColor: colors.border,
    gap: spacing.md + 2,
    shadowColor: colors.textPrimary,
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.04,
    shadowRadius: 6,
    elevation: 1,
  },
  menuCardPressed: {
    backgroundColor: colors.surfaceMuted,
    transform: [{ scale: 0.985 }],
  },
  iconBox: {
    width: 48,
    height: 48,
    borderRadius: radius.md + 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  textContainer: {
    flex: 1,
  },
  itemTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: colors.textPrimary,
    marginBottom: 3,
  },
  itemSubtitle: {
    fontSize: 13,
    lineHeight: 18,
    color: colors.textMuted,
  },
  chevronBox: {
    width: 30,
    height: 30,
    borderRadius: radius.full,
    backgroundColor: colors.surfaceMuted,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
