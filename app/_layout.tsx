import { useEffect } from 'react';
import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import {
  useFonts,
  PlayfairDisplay_700Bold,
  PlayfairDisplay_700Bold_Italic,
} from '@expo-google-fonts/playfair-display';
import {
  DMSans_400Regular,
  DMSans_500Medium,
  DMSans_700Bold,
} from '@expo-google-fonts/dm-sans';
import { Ionicons, AntDesign } from '@expo/vector-icons';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { StyleSheet } from 'react-native';
import { useSettingsReady, useSettingsStore } from '../store/settingsStore';

SplashScreen.preventAutoHideAsync();
// Dark icons on the cream background. Calling it here also loads the native module early;
// otherwise the first recipe detail opens before its icons turn white.
StatusBar.setStyle('dark');

/**
 * Kök layout — font yükleme, splash ekran yönetimi ve provider sarmalayıcıları.
 * İlk açılışta yalnızca `welcome` açılır; tamamlanınca sekmelere geçilir.
 * GestureHandlerRootView: gesture-handler için zorunlu.
 * SafeAreaProvider: safe area hook'ları için zorunlu.
 */
export default function RootLayout() {
  const [fontsLoaded, fontError] = useFonts({
    ...Ionicons.font,
    ...AntDesign.font,
    PlayfairDisplay_700Bold,
    PlayfairDisplay_700Bold_Italic,
    DMSans_400Regular,
    DMSans_500Medium,
    DMSans_700Bold,
  });

  const settingsReady = useSettingsReady((state) => state.ready);
  const onboarded = useSettingsStore((state) => state.onboarded);
  const ready = (fontsLoaded || !!fontError) && settingsReady;

  useEffect(() => {
    if (ready) {
      SplashScreen.hideAsync();
    }
  }, [ready]);

  if (!ready) {
    return null;
  }

  return (
    <GestureHandlerRootView style={styles.root}>
      <SafeAreaProvider>
        <Stack screenOptions={{ headerShown: false }}>
          <Stack.Protected guard={!onboarded}>
            <Stack.Screen name="welcome" />
          </Stack.Protected>
          <Stack.Protected guard={onboarded}>
            <Stack.Screen name="(tabs)" />
            <Stack.Screen name="preferences" />
            <Stack.Screen name="calorie-goal" />
            <Stack.Screen name="privacy" />
            <Stack.Screen name="about" />
          </Stack.Protected>
        </Stack>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
  },
});
