import { StatusBar } from 'expo-status-bar';
import { Stack } from 'expo-router';
import { DefaultTheme, ThemeProvider } from 'expo-router/react-navigation';
import { SQLiteProvider } from 'expo-sqlite';
import { DATABASE_NAME, initializeDatabase } from '../db/database';

export default function RootLayout() {
  return (
    <SQLiteProvider databaseName={DATABASE_NAME} onInit={initializeDatabase}>
      <ThemeProvider value={DefaultTheme}>
      <StatusBar style="dark" />
      <Stack
        screenOptions={{
          headerStyle: { backgroundColor: '#FFFFFF' },
          headerTintColor: '#2563EB',
          headerTitleStyle: {
            fontWeight: '600',
            color: '#0F172A',
          },
          headerShadowVisible: false,
          headerBackButtonDisplayMode: 'minimal',
        }}
      >
        <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
        <Stack.Screen
          name="finance/debts"
          options={{ title: 'Utang & Piutang' }}
        />
        <Stack.Screen
          name="finance/expenses"
          options={{ title: 'Quick Expense' }}
        />
        <Stack.Screen
          name="finance/subscriptions"
          options={{ title: 'Subscriptions & Tagihan' }}
        />
        <Stack.Screen
          name="finance/sinking-funds"
          options={{ title: 'Sinking Funds' }}
        />
        <Stack.Screen
          name="finance/wishlist"
          options={{ title: 'Wishlist & Cooler' }}
        />
        <Stack.Screen
          name="daily/habits"
          options={{ title: 'Habit Tracker' }}
        />
        <Stack.Screen
          name="daily/maintenance"
          options={{ title: 'Servis & Oli Motor' }}
        />
        <Stack.Screen
          name="daily/notes"
          options={{ title: 'Quick Notes' }}
        />
      </Stack>
    </ThemeProvider>
    </SQLiteProvider>
  );
}
