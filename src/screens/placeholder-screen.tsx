import type { ComponentProps } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';

import { Badge, Card } from '@/components';
import { colors, spacing, typography } from '@/theme';

type IoniconName = ComponentProps<typeof Ionicons>['name'];

export interface PlaceholderScreenProps {
  icon: IoniconName;
  title: string;
  description: string;
  roadmapStep: string;
}

export function PlaceholderScreen({
  icon,
  title,
  description,
  roadmapStep,
}: PlaceholderScreenProps) {
  return (
    <View style={styles.container}>
      <Card style={styles.card}>
        <View style={styles.iconCircle}>
          <Ionicons name={icon} size={32} color={colors.primary} />
        </View>
        <Text style={styles.title}>{title}</Text>
        <Text style={styles.description}>{description}</Text>
        <Badge label={roadmapStep} variant="neutral" />
      </Card>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
    padding: spacing.xl,
    justifyContent: 'center',
  },
  card: {
    padding: spacing.xxl,
    alignItems: 'center',
  },
  iconCircle: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: colors.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: spacing.lg,
  },
  title: {
    ...typography.title,
    textAlign: 'center',
    marginBottom: spacing.sm,
  },
  description: {
    ...typography.body,
    textAlign: 'center',
    marginBottom: spacing.lg,
  },
});
