import React from 'react';
import { useIsFocused } from '@react-navigation/native';
import { useAuth } from '../context/AuthContext';
import MetricasScreen from '../metricas/MetricasScreen';
import { metricasService } from '../metricas/servicio';

export function MetricasRoute() {
  const { user } = useAuth();
  const activa = useIsFocused();
  return (
    <MetricasScreen service={metricasService} rol={user?.rol} activa={activa} />
  );
}
