import React from 'react';
import { Tabs } from 'expo-router';
import { useStrings } from '../../hooks/useStrings';
import CustomBottomTab from '../../components/navigation/CustomBottomTab';

/**
 * (tabs) grubu için layout tanımı.
 * CustomBottomTab bileşenini kullanarak navigasyon barını özelleştirir.
 */
export default function TabLayout() {
  const s = useStrings();

  return (
    <Tabs
      tabBar={(props) => <CustomBottomTab {...props} />}
      screenOptions={{
        headerShown: false,
      }}
    >
      <Tabs.Screen
        name="recipes"
        options={{
          title: s.tabs.recipes,
        }}
      />
      <Tabs.Screen
        name="index"
        options={{
          title: s.tabs.home,
        }}
      />
      <Tabs.Screen
        name="settings"
        options={{
          title: s.tabs.settings,
        }}
      />
    </Tabs>
  );
}
