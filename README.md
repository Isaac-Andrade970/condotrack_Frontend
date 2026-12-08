# CondoTrack — Frontend

Interfaz web en React para el sistema de reporte y seguimiento de incidencias de un
condominio (CondoTrack). Permite a los residentes iniciar sesión, crear reportes,
clasificarlos por categoría, ver su estado y comentarlos, y a los administradores gestionar
los casos y revisar métricas. Este repositorio contiene también la aplicación móvil
(React Native) en la carpeta [`mobile/`](mobile/README.md).

## Problema que resuelve

En condominios y edificios, los residentes reportan fallas (ascensores, filtraciones,
luminarias, ruidos molestos, áreas comunes dañadas) por canales informales — WhatsApp,
conversaciones con el conserje, un cuaderno físico — sin trazabilidad ni métricas.
CondoTrack les da una plataforma única donde reportar, hacer seguimiento del estado en
tiempo real, y a conserjería/administración gestionar los casos desde un panel
centralizado. Hay dos roles, `residente` y `administrador`, con permisos distintos
(ver [Permisos por rol](#permisos-por-rol)).

## Arquitectura

El sistema tiene dos clientes (web y móvil) que consumen la misma API REST, la cual es la
única que accede a la base de datos. Ambos clientes envían el token JWT en el header
`Authorization`, y la autorización real (401/403) la decide la API.

```mermaid
flowchart LR
  subgraph Clientes
    W["Web<br/>React + Vite<br/>(este repo)"]
    M["Móvil<br/>React Native<br/>(carpeta mobile/)"]
  end
  W -->|"REST / JSON + JWT"| API["API<br/>Ruby on Rails 8.1<br/>(condotrack_Backend)"]
  M -->|"REST / JSON + JWT"| API
  API --> DB[("PostgreSQL")]
```

Flujo de trabajo y entrega, desde el issue hasta producción:

```mermaid
flowchart LR
  I["Issue"] --> B["Feature branch"] --> PR["Pull Request<br/>+ code review"]
  PR --> CI["GitHub Actions<br/>(lint, seguridad, build)"]
  CI --> MG["Merge a main"] --> PROD["Rama production"]
  PROD --> J["Jenkins<br/>(deploy + health check)"]
```

El token JWT se guarda en `localStorage` (`AuthContext`) y se agrega automáticamente a
cada request vía un interceptor de axios (`src/api/axios.js`). Si la API responde `401`,
el interceptor cierra la sesión y redirige al login.

## Modelo de datos

Consumido tal cual desde la API — ver el detalle completo en el README de
[`condotrack_Backend`](https://github.com/Isaac-Andrade970/condotrack_Backend#modelo-de-datos):
`User` (1:N) `Reporte` (N:1) `Categoria`, `Reporte` (1:N) `Comentario`.

## API consumida

La web usa estos endpoints de la API. Todos, salvo `signup` y `login`, requieren token.

| Endpoint | Uso en la web | Quién puede |
|---|---|---|
| `POST /signup`, `POST /login`, `GET /me` | Registro, inicio de sesión y recarga de la sesión | Público (`/me` con token) |
| `GET /categorias` | Listado y selector de categoría | Todos |
| `POST`, `PATCH`, `DELETE /categorias` | Gestión de categorías | Solo administrador |
| `GET /reportes` | Listado con búsqueda, filtros y paginación opcional (el total viene en el header `X-Total-Count`) | Todos |
| `GET`, `POST`, `PATCH`, `DELETE /reportes` | Detalle, creación, edición y borrado | Dueño del reporte; el administrador solo cambia el estado |
| `GET`, `POST`, `PATCH`, `DELETE /reportes/:id/comentarios` | Comentarios del reporte | Solo el autor edita o borra |
| `GET /metricas` | Dashboard (`/dashboard`) | Solo administrador |

## Stack

- React + Vite
- React Router
- Axios (comunicación con el backend)
- oxlint (linter)
- React Native, en [`mobile/`](mobile/README.md) (Jest, TypeScript y ESLint)

## Requisitos previos

- Node.js 22 (LTS)
- El backend de CondoTrack corriendo (local o la URL de producción)

## Instalación

```bash
npm install
```

## Variables de entorno

La web solo necesita una variable. No es un secreto (queda dentro del bundle público), y
`.env` no se versiona: solo se sube `.env.example`.

| Variable | Descripción | Ejemplo |
|---|---|---|
| `VITE_API_URL` | URL base de la API | `https://apicondotrack.frubilarz.cl` |

Copia `.env.example` a `.env` y ajusta la URL del backend:

```bash
cp .env.example .env
```

```
VITE_API_URL=https://apicondotrack.frubilarz.cl
```

Para desarrollo contra un backend local, usa `VITE_API_URL=http://localhost:3000`. Las
variables de la API (base de datos, claves) están documentadas en el
[README del backend](https://github.com/Isaac-Andrade970/condotrack_Backend#readme) y en su
`.env.example`. La configuración del móvil está en [`mobile/README.md`](mobile/README.md).

## Levantar el proyecto

```bash
npm run dev
```

La app queda disponible en `http://localhost:5173`.

## Build de producción

```bash
npm run build
```

## Lint

```bash
npm run lint
```

La web no tiene tests propios: su CI valida lint, auditoría de dependencias y build. Los
tests del móvil (Jest) están en `mobile/` y los de la API (Rails) en el repo del backend.

## Aplicación móvil

La app móvil vive en [`mobile/`](mobile/README.md) y está hecha con React Native CLI
(requiere Node 22.11 o superior). Usa la misma API que la web y respeta los mismos roles:
listado y detalle de reportes, navegación con login, mensajes claros ante `403` y métricas
para administradores. La instalación, la configuración de la URL de la API y cómo ejecutarla
en emulador o dispositivo están en su propio README.

## Producción

- Frontend: <https://condotrack.frubilarz.cl> (droplet de DigitalOcean, mismo host que el backend)
- Backend (API): <https://apicondotrack.frubilarz.cl>

Ambos sitios se sirven por HTTPS (certificado de Let's Encrypt con certbot, ver
[Configuración del droplet](#configuración-del-droplet-una-sola-vez)).

## CI/CD

El repo usa dos herramientas con roles distintos. **GitHub Actions** valida cada push y
cada pull request (`.github/workflows/`):

| Flujo | Qué hace |
|---|---|
| `ci-web.yml` | Instalación con `npm ci`, linter oxlint, `npm audit` con nivel alto y build de Vite |
| `mobile-ci.yml` | ESLint, Jest, TypeScript y `npm audit` sobre `mobile/` (solo cuando cambia esa carpeta) |
| `gitleaks.yml` | Escaneo de secretos en el historial de Git |

**Jenkins** se mantiene para el despliegue a producción, con el mismo esquema que
`condotrack_Backend`. Job: <https://jenkins.frubilarz.cl/job/condotrack-frontend/>
(Multibranch Pipeline sobre este repo; cada rama y PR obtiene su pipeline a partir del
`Jenkinsfile`). Para que el estado del build aparezca como *check* en los PRs, el job
necesita la misma credencial de GitHub que usa el job del backend.

Etapas de Jenkins que corren en **todas las ramas** (dentro de `node:22-alpine`):

1. **Checkout**
2. **Install deps** - `npm ci`
3. **Lint** - `npm run lint` (oxlint)
4. **Build** - `npm run build`
5. **Build image** - `docker build` (ver `Dockerfile`: build de Vite + nginx sirviendo `dist/`)

Solo en la rama **`production`**:

6. **Deploy** - reemplaza el contenedor `condotrack-frontend`, publicado en `127.0.0.1:4200`
7. **Health Check** - `docker exec condotrack-frontend wget -qO- http://127.0.0.1/health` (Jenkins corre en un
   contenedor y no alcanza el puerto publicado en el host)

`VITE_API_URL` se fija en el `Jenkinsfile` (`https://apicondotrack.frubilarz.cl`) y se
inyecta en el bundle en build-time; no es secreto y no requiere credenciales en Jenkins.
Para desplegar: mergear `main` en `production` y hacer push.

### Configuración del droplet (una sola vez)

1. **Jenkins**: crear el job `condotrack-frontend` (Multibranch Pipeline) apuntando a
   `https://github.com/Isaac-Andrade970/condotrack_Frontend`, con la credencial de GitHub
   y el webhook igual que `condotrack-backend`. Debe existir la red Docker `course-net`
   (ya la usa el backend) y el puerto `4200` libre en el host.
2. **nginx del host**: copiar `docker/condotrack.frubilarz.cl.conf` a
   `/etc/nginx/sites-available/condotrack.frubilarz.cl`, enlazarlo en `sites-enabled`,
   `nginx -t && systemctl reload nginx`.
3. **TLS**: `certbot --nginx -d condotrack.frubilarz.cl` (el DNS ya apunta al droplet).
4. Crear la rama `production` desde `main` y hacer push; Jenkins despliega y el sitio queda
   en <https://condotrack.frubilarz.cl>.

`vercel.json` lo usa solo Vercel (el despliegue de prueba del equipo, <https://condotrackfrontend.vercel.app>):
redirige todas las rutas a `index.html` para que recargar o abrir directo `/reportes` no dé 404. Antes se
llamaba `versel.json` (con "s"), Vercel no lo leía y esas rutas fallaban. El pipeline de Jenkins no lo usa;
nginx ya hace lo mismo en `docker/nginx.conf`.

## Credenciales de prueba

Para probar la web, regístrate desde `/register` (registro abierto, entra como `residente`).
Los usuarios de prueba de cada rol en producción los entrega el equipo en la defensa; no se
publican en el repositorio.

## Funcionalidades

- Registro e inicio de sesión (JWT)
- Roles `residente` y `administrador`: la interfaz muestra u oculta acciones según el rol
- Categorías: listado para todos; crear, editar y eliminar solo para administradores
- CRUD de Reportes, con selector de categoría y estado (pendiente / en_progreso / resuelto)
- Cambio de estado de reportes ajenos para administradores
- Comentarios por reporte
- Mensajes claros cuando la API responde `403` (sin permiso)
- Búsqueda y filtrado avanzado de reportes (texto, estado, categoría, torre/unidad y fechas). La web muestra el listado completo; la paginación de a 20 es de la app móvil
- Dashboard de métricas para administradores (`/dashboard`): total de reportes y conteo por estado y por categoría

## Permisos por rol

La tabla describe lo que ve y puede hacer cada rol en la web. Coincide con las reglas de la
API (ver el [README del backend](https://github.com/Isaac-Andrade970/condotrack_Backend#permisos-por-rol)).

| Acción | Sin sesión | Residente | Administrador |
|---|---|---|---|
| Registrarse / iniciar sesión | Sí | — | — |
| Ver reportes, categorías y comentarios | Redirige a `/login` | Sí | Sí |
| Crear reporte y comentario | Redirige a `/login` | Sí | Sí |
| Editar o eliminar **su** reporte / comentario | Redirige a `/login` | Sí | Sí |
| Editar o eliminar reporte / comentario **ajeno** | Redirige a `/login` | No (botones ocultos) | No (botones ocultos) |
| Cambiar el **estado** de un reporte ajeno | Redirige a `/login` | No (sin selector) | Sí (selector en la lista) |
| Crear, editar o eliminar categorías | Redirige a `/login` | No (formulario y botones ocultos) | Sí |
| Ver el dashboard de métricas (`/dashboard`) | Redirige a `/login` | No (enlace oculto; la API responde `403`) | Sí |

Notas:

- El rol viene en `user.rol` (`login`, `signup` y `/me`). `AuthContext` lo expone como `user.rol` y
  como `isAdmin`, y vuelve a consultar `/me` al cargar la app para que una sesión antigua reciba su rol.
- Ocultar botones es solo experiencia de usuario: la autorización real la hace la API. Si una acción
  no permitida llega igual a la API, responde `403` y la web muestra el mensaje que viene en el
  campo `error` del JSON (por ejemplo, «Esta acción es solo para administradores»).
- Un administrador cambia el estado de un reporte ajeno enviando solo `estado`. La API no le permite
  editar el contenido de ese reporte, eliminarlo ni tocar comentarios ajenos.

## Seguridad

- **Sin secretos en el repositorio**: `.env` no se versiona, solo `.env.example`. El flujo
  `gitleaks.yml` escanea el historial en cada push y pull request.
- **Dependencias**: `npm audit --audit-level=high` corre en cada push y pull request.
- **Autenticación**: JWT en el header `Authorization`; ante un `401` el interceptor de axios
  cierra la sesión.
- **Autorización**: la web oculta acciones según el rol, pero la decisión real la toma la API
  (401 sin token válido, 403 sin permiso). Ver [Permisos por rol](#permisos-por-rol).
- **HTTPS** en producción, con certificado de Let's Encrypt.

La revisión completa de seguridad de la API (strong parameters, validaciones, endpoints
protegidos, análisis con Brakeman y bundler-audit) está en el
[repositorio del backend](https://github.com/Isaac-Andrade970/condotrack_Backend).

## Mejora arquitectónica y performance

La mejora arquitectónica y la optimización de performance de la API están en el repositorio
del backend, con su documentación. La performance se mide con Postman (Collection Runner,
30 iteraciones) antes y después del cambio:

- **Mejora arquitectónica:** reglas de autorización de reportes extraídas del controlador a `ReportePolicy` y filtros a `ReportesQuery`: [`docs/arquitectura/mejora.md`](https://github.com/Isaac-Andrade970/condotrack_Backend/blob/main/docs/arquitectura/mejora.md) (PR [#76](https://github.com/Isaac-Andrade970/condotrack_Backend/pull/76) y [#63](https://github.com/Isaac-Andrade970/condotrack_Backend/pull/63))
- **Performance de `GET /reportes`:** [diagnóstico](https://github.com/Isaac-Andrade970/condotrack_Backend/blob/main/docs/performance/diagnostico.md), [corrección con 5 índices](https://github.com/Isaac-Andrade970/condotrack_Backend/blob/main/docs/performance/correccion.md) (PR [#75](https://github.com/Isaac-Andrade970/condotrack_Backend/pull/75)), [medición ANTES](https://github.com/Isaac-Andrade970/condotrack_Backend/blob/main/docs/performance/antes.md) y [medición DESPUÉS](https://github.com/Isaac-Andrade970/condotrack_Backend/blob/main/docs/performance/despues.md) con capturas del Runner. La mejora es clara en la búsqueda de texto (≈ 18–22 %) y pequeña en el resto con 5.003 reportes.
- [Tiempos ANTES en CSV](https://github.com/Isaac-Andrade970/condotrack_Backend/blob/main/docs/performance/antes_tiempos.csv)
- [Colección de Postman exportada](https://github.com/Isaac-Andrade970/condotrack_Backend/blob/main/docs/postman/CondoTrack_T3_collection.json)
- [Revisión de seguridad con su evidencia](https://github.com/Isaac-Andrade970/condotrack_Backend/blob/main/docs/seguridad.md)

## Decisiones técnicas

- **Dos clientes sobre una sola API**: web y móvil comparten las mismas reglas de negocio y
  de autorización, así que no hay lógica de permisos duplicada ni divergente.
- **La autorización real vive en la API**: la interfaz solo oculta botones para mejorar la
  experiencia; un cliente modificado igual recibe `403`.
- **GitHub Actions para validar, Jenkins para desplegar**: el equipo ya tenía Jenkins
  desplegando a producción; en lugar de reemplazarlo, se agregó GitHub Actions para que cada
  push y pull request tenga validación visible en el propio PR.
- **oxlint como linter de la web**: es el que el proyecto ya traía; el móvil usa ESLint.
- **Paginación opcional en la API**: sin `page` ni `per_page` la API devuelve todo, lo que
  mantiene compatible a los clientes que aún no paginan.
