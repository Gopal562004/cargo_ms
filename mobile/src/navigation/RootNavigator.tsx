import React from 'react';
import { NavigationContainer, DarkTheme, DefaultTheme } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { Ionicons } from '@expo/vector-icons';
import { useThemeStore } from '../store/themeStore';
import { useAuthStore } from '../store/authStore';
import { LoginScreen } from '../screens/auth/LoginScreen';
import { RegisterScreen } from '../screens/auth/RegisterScreen';
import { DashboardScreen } from '../screens/dashboard/DashboardScreen';
import { DocumentsScreen } from '../screens/documents/DocumentsScreen';
import { NewDocumentScreen } from '../screens/documents/NewDocumentScreen';
import { DocumentDetailScreen } from '../screens/documents/DocumentDetailScreen';
import { BillingHubScreen } from '../screens/billing/BillingHubScreen';
import { LedgersScreen } from '../screens/billing/LedgersScreen';
import { TemplatesPartiesScreen } from '../screens/billing/TemplatesPartiesScreen';
import { MasterUsersScreen } from '../screens/admin/MasterUsersScreen';
import { SettingsScreen } from '../screens/settings/SettingsScreen';
import { LoadingView } from '../components/ui';

const AuthStack = createNativeStackNavigator();
const RootStack = createNativeStackNavigator();
const Tab = createBottomTabNavigator();

function MainTabs() {
  const { colors } = useThemeStore();

  return (
    <Tab.Navigator
      screenOptions={({ route }) => ({
        headerShown: false,
        tabBarActiveTintColor: colors.primaryText,
        tabBarInactiveTintColor: colors.textMuted,
        tabBarStyle: {
          backgroundColor: colors.tabBarBg,
          borderTopColor: colors.border,
          height: 62,
          paddingBottom: 8,
          paddingTop: 6,
        },
        tabBarLabelStyle: {
          fontSize: 11,
          fontWeight: '700',
        },
        tabBarIcon: ({ color, size, focused }) => {
          let icon: keyof typeof Ionicons.glyphMap = 'grid-outline';
          if (route.name === 'Dashboard') icon = focused ? 'grid' : 'grid-outline';
          else if (route.name === 'Documents') icon = focused ? 'documents' : 'documents-outline';
          else if (route.name === 'Billing') icon = focused ? 'receipt' : 'receipt-outline';
          else if (route.name === 'Settings') icon = focused ? 'sync-circle' : 'sync-circle-outline';
          return <Ionicons name={icon} size={size - 1} color={color} />;
        },
      })}
    >
      <Tab.Screen name="Dashboard" component={DashboardScreen} />
      <Tab.Screen name="Documents" component={DocumentsScreen} />
      <Tab.Screen name="Billing" component={BillingHubScreen} />
      <Tab.Screen name="Settings" component={SettingsScreen} options={{ title: 'Sync & Settings' }} />
    </Tab.Navigator>
  );
}

export function RootNavigator() {
  const { mode, colors } = useThemeStore();
  const { isAuthenticated, isLoading } = useAuthStore();

  if (isLoading) {
    return <LoadingView message="Starting CargoMS Mobile..." />;
  }

  const navTheme = {
    ...(mode === 'dark' ? DarkTheme : DefaultTheme),
    colors: {
      ...(mode === 'dark' ? DarkTheme.colors : DefaultTheme.colors),
      primary: colors.primary,
      background: colors.bg,
      card: colors.card,
      text: colors.text,
      border: colors.border,
      notification: colors.danger,
    },
  };

  return (
    <NavigationContainer theme={navTheme}>
      {isAuthenticated ? (
        <RootStack.Navigator
          screenOptions={{
            headerStyle: { backgroundColor: colors.card },
            headerTintColor: colors.text,
            headerTitleStyle: { fontWeight: '700', fontSize: 16 },
            headerShadowVisible: false,
          }}
        >
          <RootStack.Screen name="MainTabs" component={MainTabs} options={{ headerShown: false }} />
          <RootStack.Screen
            name="NewDocument"
            component={NewDocumentScreen}
            options={{ title: 'New Document' }}
          />
          <RootStack.Screen
            name="DocumentDetail"
            component={DocumentDetailScreen}
            options={{ title: 'Document' }}
          />
          <RootStack.Screen
            name="Ledgers"
            component={LedgersScreen}
            options={{ title: 'Accounting Ledgers' }}
          />
          <RootStack.Screen
            name="TemplatesParties"
            component={TemplatesPartiesScreen}
            options={{ title: 'Templates & Parties' }}
          />
          <RootStack.Screen
            name="MasterUsers"
            component={MasterUsersScreen}
            options={{ title: 'Master Administration' }}
          />
        </RootStack.Navigator>
      ) : (
        <AuthStack.Navigator screenOptions={{ headerShown: false }}>
          <AuthStack.Screen name="Login" component={LoginScreen} />
          <AuthStack.Screen name="Register" component={RegisterScreen} />
        </AuthStack.Navigator>
      )}
    </NavigationContainer>
  );
}
