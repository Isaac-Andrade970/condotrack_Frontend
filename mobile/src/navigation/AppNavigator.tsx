import React from 'react';
import { View, ActivityIndicator, Button, StyleSheet } from 'react-native';

import { NavigationContainer, useNavigation } from '@react-navigation/native';
import type { NavigationProp } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';

import { useAuth } from '../context/AuthContext';
import LoginScreen from '../screens/LoginScreen';
import {
  ReporteDetalleScreen,
  ReporteFormularioScreen,
  ReportesScreen,
} from './pantallasReportes';
import { MetricasRoute } from './pantallasMetricas';
import { RootStackParamList } from './tipos';

const Stack = createNativeStackNavigator<RootStackParamList>();

function BotonCerrarSesion() {
  const { logout } = useAuth();

  return (
    <Button
      title="Cerrar sesión"
      color="#c0392b"
      onPress={() => {
        logout();
      }}
    />
  );
}

// Componente estable: evita crear un nuevo headerRight en cada render.
function AccionesEncabezadoReportes() {
  const { user } = useAuth();
  const navigation = useNavigation<NavigationProp<RootStackParamList>>();
  const esAdministrador = user?.rol === 'administrador';

  return (
    <View style={styles.headerActions}>
      {esAdministrador && (
        <Button title="Métricas" onPress={() => navigation.navigate('Metricas')} />
      )}
      <BotonCerrarSesion />
    </View>
  );
}

export default function AppNavigator() {
  const { isLoggedIn, loading, user } = useAuth();
  const esAdministrador = user?.rol === 'administrador';

  if (loading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" />
      </View>
    );
  }

  return (
    <NavigationContainer>
      <Stack.Navigator>
        {isLoggedIn ? (
          <>
            <Stack.Screen
              name="Reportes"
              component={ReportesScreen}
              options={{ title: 'CondoTrack', headerRight: AccionesEncabezadoReportes }}
            />
            <Stack.Screen
              name="ReporteDetalle"
              component={ReporteDetalleScreen}
              options={{ title: 'Detalle del reporte' }}
            />
            <Stack.Screen
              name="ReporteForm"
              component={ReporteFormularioScreen}
              options={{ title: 'Reporte' }}
            />
            {esAdministrador && (
              <Stack.Screen
                name="Metricas"
                component={MetricasRoute}
                options={{ title: 'Métricas de reportes' }}
              />
            )}
          </>
        ) : (
          <Stack.Screen
            name="Login"
            component={LoginScreen}
            options={{ headerShown: false }}
          />
        )}
      </Stack.Navigator>
    </NavigationContainer>
  );
}

const styles = StyleSheet.create({
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  headerActions: { flexDirection: 'row', alignItems: 'center', gap: 6 },
});
