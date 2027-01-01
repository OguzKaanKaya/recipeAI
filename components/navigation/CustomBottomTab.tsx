import React, { useCallback } from 'react';
import { View, StyleSheet, TouchableOpacity, Dimensions } from 'react-native';
import { BottomTabBarProps } from 'expo-router/js-tabs';
import { Feather } from '@expo/vector-icons';
import Animated, { useAnimatedStyle, withSpring } from 'react-native-reanimated';
import { colors } from '../../constants/colors';
import { spacing, radius } from '../../constants/spacing';
import { shadows } from '../../constants/shadows';

const { width } = Dimensions.get('window');

/**
 * Özelleştirilmiş Bottom Tab Bar bileşeni.
 * Floating (yüzen) yapıdadır; koyu yeşil zemin üzerinde bej simgeler kullanır.
 */
const CustomBottomTab = ({ state, descriptors, emitter, navigateToTab }: BottomTabBarProps) => {
  return (
    <View style={styles.outerContainer}>
      <View style={styles.container}>
        {state.routes.map((route, index) => {
          const { options } = descriptors[route.key];
          const isFocused = state.index === index;

          const onPress = () => {
            const event = emitter.emit({
              type: 'tabPress',
              target: route.key,
              canPreventDefault: true,
            });

            if (!isFocused && !event.defaultPrevented) {
              navigateToTab(route.key);
            }
          };

          // İkon seçimi
          let iconName: React.ComponentProps<typeof Feather>['name'] = 'home';
          if (route.name === 'recipes') iconName = 'book-open';
          else if (route.name === 'index') iconName = 'home';
          else if (route.name === 'settings') iconName = 'settings';

          return (
            <TabItem
              key={route.key}
              isFocused={isFocused}
              label={options.title ?? route.name}
              iconName={iconName}
              onPress={onPress}
            />
          );
        })}
      </View>
    </View>
  );
};

interface TabItemProps {
  label: string;
  isFocused: boolean;
  iconName: React.ComponentProps<typeof Feather>['name'];
  onPress: () => void;
}

/**
 * Her bir tab öğesi ve animasyonları.
 */
const TabItem = React.memo(({ label, isFocused, iconName, onPress }: TabItemProps) => {
  const animatedIconStyle = useAnimatedStyle(() => ({
    transform: [{ scale: withSpring(isFocused ? 1.15 : 1) }],
  }));

  const animatedDotStyle = useAnimatedStyle(() => ({
    opacity: withSpring(isFocused ? 1 : 0),
    transform: [{ scale: withSpring(isFocused ? 1 : 0) }],
  }));

  return (
    <TouchableOpacity
      onPress={onPress}
      style={styles.tabItem}
      activeOpacity={0.7}
      accessibilityRole="tab"
      accessibilityLabel={label}
      accessibilityState={{ selected: isFocused }}
    >
      <Animated.View style={animatedIconStyle}>
        <Feather name={iconName} size={24} color={isFocused ? colors.plate : colors.onAccentMuted} />
      </Animated.View>
      <Animated.View style={[styles.dot, animatedDotStyle]} />
    </TouchableOpacity>
  );
});

TabItem.displayName = 'TabItem';

const styles = StyleSheet.create({
  outerContainer: {
    position: 'absolute',
    bottom: 16,
    left: 24,
    right: 24,
    alignItems: 'center',
  },
  container: {
    flexDirection: 'row',
    height: 68,
    borderRadius: radius.xl,
    paddingHorizontal: spacing.xl,
    justifyContent: 'space-around',
    alignItems: 'center',
    width: '100%',
    backgroundColor: colors.bottomNavBg,
    ...shadows.card,
  },
  tabItem: {
    alignItems: 'center',
    justifyContent: 'center',
    flex: 1,
    height: '100%',
  },
  dot: {
    width: 4,
    height: 4,
    borderRadius: 2,
    backgroundColor: colors.plate,
    position: 'absolute',
    bottom: 12,
  },
});

export default CustomBottomTab;
