# CRM Zenith

Sistema de Gestión de Relaciones con el Cliente desarrollado para **Zenith Soluciones Digitales**, como parte de los cursos SC-702 (Diseño y Desarrollo de Sistemas) y SC-803 (Implantación de Sistemas) de la Universidad Fidélitas.

**Autora:** Nicole Alvarado Meoño

Este repositorio implementa técnicamente la arquitectura definida en el Documento de Arquitectura (Escenario 2: Node.js + Express + MongoDB Atlas + Vue.js), construida a partir de los requerimientos funcionales y no funcionales definidos en el documento AN01.

## Módulos implementados

| Módulo | Historias de Usuario | Sprint | Estado |
|---|---|---|---|
| Gestión de Clientes | HU-01, HU-02, HU-03 | 1 | ✅ Entregado |
| Pipeline Comercial | HU-04, HU-05, HU-06 | 2 | ✅ Entregado |
| Bitácora Técnica | HU-07, HU-08, HU-09 | 3 | ✅ Entregado |
| Alertas de Mantenimiento | HU-10, HU-11 | 3 | ✅ Entregado |
| Reporte de alertas | HU-12 | 4 | ✅ Entregado |
| Reportes | HU-13, HU-14, HU-15 | 4 | ✅ Entregado |
| Pruebas de integración y rendimiento, datos de prueba | T-06 | 4 | ✅ Entregado |
| Respaldos, credenciales de ejemplo y manual de usuario | T-07 | 4 | ✅ Entregado |

> El código base del repositorio incluye un primer borrador de todos los módulos para validar la arquitectura de forma temprana, pero cada módulo se revisa, prueba y documenta formalmente en el sprint que le corresponde según la Tabla de planificación del proyecto. El estado de esta tabla refleja ese avance formal por sprint, no el código presente en el repositorio.

## Estructura del proyecto

```
crm-zenith/
├── backend/          # API REST (Node.js + Express + MongoDB)
│   ├── config/        # Conexión a la base de datos
│   ├── models/        # Esquemas de Mongoose (Cliente, Oportunidad, Bitácora, etc.)
│   ├── routes/        # Endpoints de la API organizados por módulo
│   ├── middleware/     # Autenticación (JWT), autorización por roles, manejo de errores
│   ├── utils/          # Token, auditoría, alertas automáticas, seed, datos de demostración y cálculo de reportes
│   ├── scripts/        # Respaldo y restauración de la base de datos (mongodump / mongorestore)
│   ├── tests/          # Pruebas automatizadas de la API (Jest + Supertest)
│   ├── app.js          # Configuración de Express (rutas y middlewares)
│   └── server.js       # Arranque: conexión a la base de datos y puerto
├── frontend/          # Interfaz web (Vue 3 + Bootstrap 5, sin build step)
│   ├── css/
│   ├── js/             # Componentes Vue por módulo + conexión a la API
│   └── index.html
├── docs/              # Manual de usuario, guía de respaldos y credenciales de ejemplo
└── README.md
```

## Requisitos previos

- [Node.js](https://nodejs.org/) 18 LTS o superior
- Una base de datos MongoDB, ya sea:
  - Local (instalada en su computadora), o
  - En la nube mediante [MongoDB Atlas](https://www.mongodb.com/atlas) (plan gratuito, recomendado)
- Un navegador moderno (Chrome o Edge)

## Instalación y ejecución

### 1. Clonar el repositorio

```bash
git clone <URL-del-repositorio>
cd crm-zenith
```

### 2. Configurar el backend

```bash
cd backend
npm install
cp .env.example .env
```

Abra el archivo `.env` y complete al menos:

- `MONGO_URI`: su cadena de conexión a MongoDB (local o Atlas)
- `JWT_SECRET`: cualquier cadena larga y secreta de su elección

### 3. Cargar datos de ejemplo (usuarios y registros de prueba)

```bash
npm run seed
```

Esto crea automáticamente:

| Rol | Correo | Contraseña |
|---|---|---|
| Administrador | admin@zenith.com | Admin123! |
| Técnico | tecnico@zenith.com | Tecnico123! |
| Comercial | comercial@zenith.com | Comercial123! |

También crea un cliente, una oportunidad y un contrato de mantenimiento de ejemplo (con vencimiento en 10 días, para poder probar de inmediato el módulo de alertas).

Para cargar además un conjunto grande de datos de demostración realistas (60 clientes con oportunidades, contratos, alertas y bitácora repartidos en los últimos 12 meses):

```bash
npm run seed:demo            # carga los datos si aún no existen
npm run seed:demo -- --reset # borra los datos demo y los vuelve a crear
```

Los clientes demo usan correos `.test`, así que nunca se mezclan con datos reales. En Render, que no ofrece consola en el plan gratuito, defina la variable de entorno `SEED_DEMO_ON_START=true` y el servidor cargará los usuarios y los datos de demostración una sola vez al arrancar (es idempotente).

### 4. Iniciar el servidor backend

```bash
npm start
```

El servidor quedará disponible en `http://localhost:4000`. Puede verificar que está activo visitando `http://localhost:4000/api/health`.

### 5. Abrir el frontend

El frontend no requiere instalación ni build: es HTML/CSS/JS puro que consume la API mediante `fetch`. Solo abra el archivo `frontend/index.html` en su navegador (recomendado usar la extensión **Live Server** de VS Code, o cualquier servidor estático local, para evitar restricciones del navegador con archivos locales).

Si su servidor backend corre en un puerto distinto a 4000, actualice la constante `API_BASE_URL` en `frontend/js/api.js`.

## Pruebas automatizadas

El backend incluye pruebas de la API escritas con Jest y Supertest. Los modelos de Mongoose se simulan dentro de las pruebas, por lo que no hace falta una base de datos ni conexión a internet para ejecutarlas.

```bash
cd backend
npm test
```

| Archivo | Qué verifica |
|---|---|
| `tests/auth.test.js` | Inicio de sesión, credenciales inválidas y acceso sin token |
| `tests/clients.test.js` | Registro de clientes, permisos por rol y correo duplicado (HU-01, HU-02) |
| `tests/bitacora.test.js` | Registro, filtro por cliente y consulta de interacciones (HU-07, HU-08, HU-09) |
| `tests/alerts.test.js` | Generación de alertas, alertas duplicadas y marcar como atendida (HU-10, HU-11) |
| `tests/reportBuilders.test.js` | Cálculo de los reportes: totales, promedios, tasas, filtros de fecha y casos vacíos (HU-12 a HU-15) |
| `tests/reports.test.js` | Rutas de reportes: permisos por rol, validación de fechas y servicio, respuesta (HU-12 a HU-15) |
| `tests/demoData.test.js` | Los datos de demostración son reproducibles, realistas y válidos contra los esquemas (T-06) |
| `tests/performance.test.js` | Los reportes responden en menos de 2 s con unos 1 200 registros, cinco veces los datos de demostración (T-06) |
| `tests/backup.test.js` | Scripts de respaldo y restauración, sin exponer la contraseña (T-07) |

## Roles y permisos (RNF01 / Seguridad)

| Acción | Administrador | Técnico | Comercial |
|---|---|---|---|
| Ver / crear / editar clientes | ✅ | Solo lectura | ✅ |
| Eliminar clientes | ✅ | ❌ | ❌ |
| Pipeline comercial | ✅ | ❌ | ✅ |
| Bitácora técnica | ✅ | ✅ | ❌ |
| Alertas de mantenimiento y su reporte (HU-12) | ✅ | ✅ | ❌ |
| Generar alertas manualmente | ✅ | ❌ | ❌ |
| Reportes de ventas, mantenimientos y oportunidades (HU-13 a HU-15) | ✅ | ❌ | ❌ |

## Generación automática de alertas (RF04 / HU-10)

El servidor revisa automáticamente, cada 6 horas, los contratos de mantenimiento próximos a vencer (ventana de 15 días) y genera las alertas correspondientes. También puede dispararse manualmente desde el módulo de Alertas (botón "Generar alertas ahora", disponible solo para el rol Administrador).

## Rendimiento

Cada respuesta de la API incluye el encabezado `X-Response-Time` (milisegundos en el servidor) y la pantalla de Reportes muestra el tiempo total de carga. El requisito del proyecto es responder en menos de 2 segundos; la prueba `tests/performance.test.js` lo verifica con 300 clientes (unos 1 200 registros entre oportunidades, contratos y alertas), cinco veces los datos de demostración. Los reportes usan consultas `lean()` e índices por estado y fecha.

## Respaldos, credenciales y manual

- [Manual de usuario](docs/MANUAL_DE_USUARIO.md)
- [Respaldo y restauración (`npm run backup` / `npm run restore`)](docs/RESPALDOS.md)
- [Credenciales de ejemplo](docs/CREDENCIALES_DE_EJEMPLO.md)

## Seguridad implementada

- Contraseñas cifradas con `bcryptjs` (nunca se almacenan en texto plano).
- Autenticación mediante JSON Web Tokens (JWT) con expiración configurable.
- Autorización por roles en cada endpoint de la API (middleware `checkRole`).
- Validación de datos en el backend, independientemente de las validaciones del frontend.
- Bitácora interna de auditoría (`AuditLog`) que registra las acciones CRUD relevantes del sistema.

## Próximos pasos sugeridos

- Ampliar las pruebas automatizadas al módulo de Pipeline Comercial.
- Automatizar los respaldos con una tarea programada.
- Incorporar recuperación de contraseña y confirmación por correo electrónico.

## Referencias

Ver el Documento de Arquitectura del proyecto para el detalle completo de las decisiones técnicas, restricciones y estándares seguidos en esta implementación.
