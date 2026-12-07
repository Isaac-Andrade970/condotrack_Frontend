import { http } from '../api/http';
import { crearMetricasService } from './metricasService';

// Reutiliza Axios, la URL de .env y el JWT almacenado en Keychain.
export const metricasService = crearMetricasService(http);
