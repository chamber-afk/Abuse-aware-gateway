import React from 'react';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { useAuthStore } from '../store/useAuthStore';

import LoginScreen from '../screens/LoginScreen';
import GatewayDashboardScreen from '../screens/GatewayDashboardScreen';
import RiskMonitorScreen from '../screens/RiskMonitorScreen';
import SimulationScreen from '../screens/SimulationScreen';
import AttackerStudioScreen from '../screens/AttackerStudioScreen';
import ProductCatalogScreen from '../screens/ProductCatalogScreen';
import ProductDetailsScreen from '../screens/ProductDetailsScreen';
import CartScreen from '../screens/CartScreen';

const Stack = createNativeStackNavigator();

export default function AppNavigator() {
  const { token } = useAuthStore();

  return (
    <Stack.Navigator screenOptions={{ headerShown: false }}>
      {token == null ? (
        <Stack.Screen name="Login" component={LoginScreen} />
      ) : (
        <>
          <Stack.Screen name="Dashboard" component={GatewayDashboardScreen} />
          <Stack.Screen name="RiskMonitor" component={RiskMonitorScreen} />
          <Stack.Screen name="Simulation" component={SimulationScreen} />
          <Stack.Screen name="AttackerStudio" component={AttackerStudioScreen} />
          <Stack.Screen name="Catalog" component={ProductCatalogScreen} />
          <Stack.Screen name="ProductDetails" component={ProductDetailsScreen} />
          <Stack.Screen name="Cart" component={CartScreen} />
        </>
      )}
    </Stack.Navigator>
  );
}
