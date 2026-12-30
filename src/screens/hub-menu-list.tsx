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
}

export interface HubMenuListProps {
  heading?: string;
  subheading?: string;
  featured: HubMenuItem;
  featuredLabel?: string;
  items: readonly HubMenuItem[];
}

export function HubMenuList({
  heading,
  subheading,
  featured,
  featuredLabel = 'Aksi Utama',
  items,
}: HubMenuListProps) {
  return (
    <ScrollView
      style={styles.scrollView}
      contentContainerStyle={styles.contentContainer}
      showsVerticalScrollIndicator={false}
    >
      {(heading || subheading) && (
        <View style={styles.header}>
          {heading ? <Text style={styles.heading}>{heading}</Text> : null}
          {subheading ? <Text style={styles.subheading}>{subheading}</Text> : null}
        </View>
      )}

      {/* Focal Point: Featured Primary Action */}
      <Link href={featured.href} asChild>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={featured.title}
          style={({ pressed }) => [
            styles.featuredCard,
            pressed && styles.featuredCardPressed,
          ]}
        >
          <View style={styles.featuredTop}>
            <View style={styles.featuredIconBox}>
              <Ionicons name={featured.icon} size={24} color={colors.white} />
            </View>
            <View style={styles.featuredBadge}>
              <Text style={styles.featuredBadgeText}>{featuredLabel}</Text>
            </View>
          </View>
          <Text style={styles.featuredTitle}>{featured.title}</Text>
          <Text style={styles.featuredSubtitle}>{featured.subtitle}</Text>
          <View style={styles.featuredFooter}>
            <Text style={styles.featuredActionText}>Buka sekarang</Text>
            <Ionicons name="arrow-forward" size={16} color={colors.white} />
          </View>
        </Pressable>
      </Link>

      {/* Secondary Modules: Clean Grouped List */}
      <Text style={styles.sectionLabel}>Menu Lainnya</Text>
      <View style={styles.groupedCard}>
        {items.map((item, index) => {
          const isLast = index === items.length - 1;
          return (
            <Link key={String(item.href)} href={item.href} asChild>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={item.title}
                style={({ pressed }) => [
                  styles.listRow,
                  !isLast && styles.listRowBorder,
                  pressed && styles.listRowPressed,
                ]}
              >
                <View style={styles.rowIconBox}>
                  <Ionicons
                    name={item.icon}
                    size={20}
                    color={colors.primary}
                  />
                </View>
                <View style={styles.rowTextContainer}>
                  <Text style={styles.rowTitle} numberOfLines={1}>
                    {item.title}
                  </Text>
                  <Text style={styles.rowSubtitle} numberOfLines={2}>
                    {item.subtitle}
                  </Text>
                </View>
                <Ionicons
                  name="chevron-forward"
                  size={18}
                  color={colors.textMuted}
                />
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
    width: '100%',
    backgroundColor: colors.background,
  },
  contentContainer: {
    paddingTop: spacing.md,
    paddingHorizontal: spacing.lg,
    paddingBottom: spacing.xxl + spacing.md,
    justifyContent: 'flex-start',
  },
  header: {
    marginBottom: spacing.lg,
  },
  heading: {
    fontSize: 24,
    fontWeight: '700',
    color: colors.textPrimary,
    marginBottom: spacing.xs,
  },
  subheading: {
    fontSize: 14,
    lineHeight: 20,
    color: colors.textMuted,
  },
  featuredCard: {
    backgroundColor: colors.primary,
    borderRadius: radius.lg + 4,
    padding: spacing.xl,
    marginBottom: spacing.xl,
    shadowColor: colors.primary,
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.24,
    shadowRadius: 16,
    elevation: 5,
  },
  featuredCardPressed: {
    opacity: 0.92,
    transform: [{ scale: 0.985 }],
  },
  featuredTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: spacing.md,
  },
  featuredIconBox: {
    width: 44,
    height: 44,
    borderRadius: radius.md,
    backgroundColor: 'rgba(255, 255, 255, 0.2)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  featuredBadge: {
    backgroundColor: 'rgba(255, 255, 255, 0.2)',
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs,
    borderRadius: radius.full,
  },
  featuredBadgeText: {
    fontSize: 12,
    fontWeight: '700',
    color: colors.white,
  },
  featuredTitle: {
    fontSize: 21,
    fontWeight: '700',
    letterSpacing: -0.3,
    color: colors.white,
    marginBottom: spacing.xs,
  },
  featuredSubtitle: {
    fontSize: 14,
    lineHeight: 20,
    color: 'rgba(255, 255, 255, 0.88)',
    marginBottom: spacing.lg,
  },
  featuredFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
  },
  featuredActionText: {
    fontSize: 14,
    fontWeight: '700',
    color: colors.white,
  },
  sectionLabel: {
    fontSize: 12,
    fontWeight: '700',
    color: colors.textMuted,
    textTransform: 'uppercase',
    letterSpacing: 0.6,
    marginBottom: spacing.sm,
    marginLeft: spacing.xs,
  },
  groupedCard: {
    backgroundColor: colors.surface,
    borderRadius: radius.lg + 2,
    borderWidth: 1,
    borderColor: colors.border,
    overflow: 'hidden',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04,
    shadowRadius: 8,
    elevation: 1,
  },
  listRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: spacing.md + 2,
    paddingHorizontal: spacing.lg,
    gap: spacing.md,
    backgroundColor: colors.surface,
  },
  listRowBorder: {
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  listRowPressed: {
    backgroundColor: colors.surfaceMuted,
  },
  rowIconBox: {
    width: 40,
    height: 40,
    borderRadius: radius.md,
    backgroundColor: colors.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  rowTextContainer: {
    flex: 1,
  },
  rowTitle: {
    fontSize: 15,
    fontWeight: '600',
    color: colors.textPrimary,
    marginBottom: 2,
  },
  rowSubtitle: {
    fontSize: 13,
    lineHeight: 18,
    color: colors.textMuted,
  },
});
