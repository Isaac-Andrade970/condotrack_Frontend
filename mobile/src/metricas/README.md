# SCRUM-231 — Métricas para administrador en Android

- La opción **Métricas** aparece en la cabecera del listado **solo** si la sesión tiene `user.rol === 'administrador'`.
- La ruta `Metricas` del navegador se registra únicamente para administradores.
- La pantalla vuelve a comprobar el rol antes de solicitar métricas. Esto es una protección de interfaz; la seguridad real la aplica el backend (`GET /metricas`: 401 sin JWT, 403 para residentes).
- La API se consume mediante el cliente HTTP ya existente, con URL `mobile/.env` y token de Keychain. No se escriben contraseñas ni tokens en código.
- Los datos incluyen total de reportes, conteos por estado y conteos por categoría.
- La pantalla admite actualizar, errores y reintento sin bloquear la app.

## Comprobaciones

En `mobile/`:

```powershell
npx.cmd tsc --noEmit
npm.cmd run lint
npm.cmd test -- --ci --runInBand
```

Después, iniciar Android y probar con una cuenta **administradora**; una cuenta residente no debe ver el botón. Confirmar que el backend con `GET /metricas` se encuentre **desplegado**, no solo fusionado en GitHub. No compartir credenciales en capturas.

Dependencia backend: https://github.com/Isaac-Andrade970/condotrack_Backend/pull/64
