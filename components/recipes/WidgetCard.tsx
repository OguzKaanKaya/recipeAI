import React, { useCallback, useRef } from 'react';
import { StyleSheet, Text, View, ViewStyle, LayoutRectangle } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { colors } from '../../constants/colors';
import { spacing, radius } from '../../constants/spacing';
import { typography } from '../../constants/typography';
import { shadows } from '../../constants/shadows';
import { Recipe } from '../../types/recipe';
import { useStrings } from '../../hooks/useStrings';
import AnimatedPressable from '../shared/AnimatedPressable';
import RecipeImage from '../shared/RecipeImage';

interface Props {
  title: string;
  icon: keyof typeof MaterialCommunityIcons.glyphMap;
  variant?: 'small' | 'large';
  recipes?: Recipe[];
  onExpand?: (layout: LayoutRectangle, recipes?: Recipe[]) => void;
  style?: ViewStyle;
  accessibilityLabel?: string;
}

/**
 * Recipes ekranındaki fotoğraflı widget kartı. Kapakta listenin ilk tarifi görünür;
 * liste boşsa düz yeşil zemin kalır.
 * Basıldığında koordinatlarını ölçüp onExpand callback'ine iletir.
 */
const WidgetCard = React.memo(({
  title,
  icon,
  variant = 'small',
  recipes,
  onExpand,
  style,
  accessibilityLabel,
}: Props) => {
  const s = useStrings();
  const cardRef = useRef<React.ComponentRef<typeof View>>(null);
  const isLarge = variant === 'large';
  const cover = recipes?.[0];

  const handlePress = useCallback(() => {
    cardRef.current?.measure((x, y, width, height, pageX, pageY) => {
      onExpand?.({ x: pageX, y: pageY, width, height }, recipes);
    });
  }, [onExpand, recipes]);

  return (
    <View ref={cardRef} collapsable={false} style={isLarge ? styles.fullWidth : styles.flex1}>
      <AnimatedPressable
        onPress={handlePress}
        style={[
          styles.container,
          isLarge ? styles.largeContainer : styles.smallContainer,
          ...(style ? [style] : []),
        ]}
        accessibilityLabel={accessibilityLabel ?? s.recipes.openList(title)}
      >
        <View style={styles.clip}>
          {cover && (
            <>
              <RecipeImage imageUrl={cover.imageUrl} style={styles.cover} iconSize={48} />
              <LinearGradient
                colors={[colors.photoShadeStart, colors.photoShadeEnd]}
                locations={[0.3, 1]}
                style={StyleSheet.absoluteFill}
              />
            </>
          )}

          {isLarge ? (
            <>
              <View style={styles.badge}>
                <MaterialCommunityIcons name={icon} size={15} color={colors.accent} />
                <Text style={styles.badgeText}>{title}</Text>
              </View>
              {cover && (
                <View style={styles.footer}>
                  <Text style={styles.title} numberOfLines={1}>{cover.name}</Text>
                  <Text style={styles.meta}>{s.common.minutes(cover.prepTime)} · {cover.calories} kcal</Text>
                </View>
              )}
            </>
          ) : (
            <View style={[styles.footer, styles.footerRow]}>
              <MaterialCommunityIcons name={icon} size={20} color={colors.onAccent} />
              <Text style={styles.title} numberOfLines={1}>{title}</Text>
            </View>
          )}
        </View>
      </AnimatedPressable>
    </View>
  );
});

WidgetCard.displayName = 'WidgetCard';

const styles = StyleSheet.create({
  flex1: {
    flex: 1,
  },
  fullWidth: {
    width: '100%',
  },
  container: {
    backgroundColor: colors.accent,
    borderRadius: radius.xl,
    ...shadows.medium,
  },
  smallContainer: {
    aspectRatio: 1,
  },
  largeContainer: {
    width: '100%',
    height: 200,
  },
  // Gölge dıştaki kartta kalsın diye kırpma ayrı katmanda yapılır (iOS).
  clip: {
    flex: 1,
    borderRadius: radius.xl,
    overflow: 'hidden',
  },
  cover: {
    ...StyleSheet.absoluteFill,
    width: '100%',
    height: '100%',
  },
  badge: {
    position: 'absolute',
    top: spacing.lg,
    left: spacing.lg,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    paddingHorizontal: spacing.md,
    paddingVertical: 6,
    borderRadius: radius.pill,
    backgroundColor: colors.plate,
  },
  badgeText: {
    fontFamily: typography.bodyFontBold,
    fontSize: typography.label,
    color: colors.accent,
  },
  footer: {
    position: 'absolute',
    left: spacing.lg,
    right: spacing.lg,
    bottom: spacing.lg,
  },
  footerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  title: {
    flexShrink: 1,
    fontFamily: typography.bodyFontBold,
    fontSize: typography.subheading,
    color: colors.onAccent,
  },
  meta: {
    fontFamily: typography.bodyFont,
    fontSize: typography.label,
    color: colors.plate,
    marginTop: 2,
  },
});

export default WidgetCard;
