import React from 'react';
import { StyleSheet, Text } from 'react-native';
import Animated, { FadeInUp, Layout } from 'react-native-reanimated';
import { colors } from '../../constants/colors';
import { spacing, radius } from '../../constants/spacing';
import { typography } from '../../constants/typography';
import { shadows } from '../../constants/shadows';

interface Props {
  message: string;
}

/** Error box of the home screen, for recipe suggestions and calorie analysis. */
const ErrorMessage = React.memo(({ message }: Props) => (
  <Animated.View
    entering={FadeInUp.springify()}
    layout={Layout.springify()}
    style={styles.container}
    accessibilityRole="alert"
  >
    <Text style={styles.text}>{message}</Text>
  </Animated.View>
));

ErrorMessage.displayName = 'ErrorMessage';

const styles = StyleSheet.create({
  container: {
    marginTop: spacing.md,
    backgroundColor: colors.errorBg,
    borderRadius: radius.md,
    padding: spacing.lg,
    borderWidth: 1,
    borderColor: colors.errorBorder,
    ...shadows.medium,
  },
  text: {
    fontFamily: typography.bodyFont,
    fontSize: typography.caption,
    color: colors.errorText,
    lineHeight: typography.caption * 1.4,
  },
});

export default ErrorMessage;
