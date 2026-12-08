# Seguridad — CondoTrack Frontend y móvil

## Objetivo

Prevenir que credenciales, claves privadas, tokens u otros secretos ingresen al repositorio y a su historial. El workflow `.github/workflows/gitleaks.yml` ejecuta Gitleaks v3 en `push`, `pull_request` y bajo demanda (`workflow_dispatch`), sobre el historial Git (`fetch-depth: 0`).

## Configuración y buenas prácticas

- No subir `.env`, `.env.local`, tokens JWT, claves privadas ni credenciales. Los archivos de configuración locales deben permanecer ignorados por Git.
- `.env.example` y `mobile/.env.example` pueden contener **solo valores públicos de ejemplo**, nunca tokens, contraseñas ni claves reales.
- `VITE_API_URL` (web) y `API_URL` (móvil) son direcciones de la API, no credenciales. No confundir una URL pública con un secreto.
- Nunca insertar JWT de usuarios, contraseñas, claves ni encabezados `Authorization` en capturas, logs o evidencias de pruebas.
- El backend es responsable de las claves de firma, credenciales de base de datos y cualquier secreto del servidor.

## Validación de SCRUM-242

1. Abrir un PR desde una rama que incluya el workflow.
2. Revisar el check **Gitleaks - Escaneo de secretos / Escanear historial Git**.
3. Si el escaneo informa un hallazgo, revisar su ubicación y severidad sin publicar el valor del secreto en comentarios o capturas.
4. No hacer merge de una alerta no investigada. No añadir excepciones o allowlists para ocultar alertas reales.
5. Documentar evidencia del check y URL del PR en Jira SCRUM-242.

## Respuesta a un secreto expuesto

1. **Revocar o rotar la credencial** en el proveedor correspondiente; asumir que fue comprometida.
2. Eliminar su uso en el código y migrarla al mecanismo de variables o secretos apropiado.
3. Investigar el historial Git y los accesos; borrar una línea en un commit nuevo **no** revoca ni elimina lo ya publicado del historial.
4. Coordinar con el equipo antes de reescribir historial compartido y registrar la incidencia sin copiar el secreto.
5. Volver a ejecutar Gitleaks y confirmar el resultado del PR.

## Riesgos abiertos y seguimiento

- La auditoría de dependencias de SCRUM-241, el 7 de diciembre de 2026, dejó **26 hallazgos moderados** relacionados con dependencias transitivas (incluida `glob`). No son hallazgos de Gitleaks y requieren una revisión posterior con actualizaciones compatibles.
- La ausencia de alertas del escáner no garantiza ausencia de vulnerabilidades ni sustituye controles de acceso y rotación de credenciales.
- Estado del escaneo Gitleaks: validado el 7 de diciembre de 2026.
- Evidencia: https://github.com/Isaac-Andrade970/condotrack_Frontend/actions/runs/47866932982
- Resultado: 34 commits examinados, sin secretos detectados.
- Alcance: historial alcanzable desde la rama feature/scrum-242-gitleaks.
