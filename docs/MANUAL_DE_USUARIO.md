# Manual de usuario - CRM Zenith

Sistema de Gestión de Relaciones con el Cliente de **Zenith Soluciones Digitales**.
Este manual explica cómo usar cada módulo según el rol del usuario.

## 1. Ingreso al sistema

1. Abra la dirección del sistema en el navegador (Chrome o Edge).
2. Escriba su **correo electrónico** y su **contraseña** y presione **Ingresar**.
3. Si los datos son incorrectos, el sistema muestra un mensaje de error y no permite el acceso.
4. Para salir, presione **Salir** en la esquina superior derecha. La sesión también se cierra sola cuando vence.

Las credenciales de ejemplo para probar el sistema están en [CREDENCIALES_DE_EJEMPLO.md](CREDENCIALES_DE_EJEMPLO.md).

## 2. Qué puede hacer cada rol

| Módulo | Administrador | Técnico | Comercial |
|---|---|---|---|
| Clientes | Ver, crear, editar y eliminar | Solo ver | Ver, crear y editar |
| Pipeline comercial | Sí | No | Sí |
| Bitácora técnica | Sí | Sí | No |
| Alertas de mantenimiento y su reporte | Sí | Sí | No |
| Generar alertas manualmente | Sí | No | No |
| Reportes de ventas, mantenimientos y oportunidades | Sí | No | No |

El menú superior solo muestra los módulos que el rol puede usar.

## 3. Clientes

- **Buscar:** escriba parte del nombre en el buscador.
- **Nuevo cliente:** botón **Nuevo cliente**; complete nombre, correo y teléfono (obligatorios) y guarde. Un correo repetido es rechazado.
- **Editar o eliminar:** use los botones de la fila del cliente. Eliminar solo está disponible para el administrador.
- **Historial:** muestra las oportunidades, contratos e interacciones de ese cliente.

## 4. Pipeline comercial

Las oportunidades se organizan por etapa: Contacto Inicial, Cotizado, En Negociación, Ganado y Perdido.
Cree una oportunidad con **Nueva oportunidad** y cambie su etapa desde la tarjeta. Cada cambio queda registrado en el historial de la oportunidad, y la fecha en que pasa a **Ganado** es la que usan los reportes de ventas.

## 5. Bitácora técnica

Registra reuniones, llamadas, correos y requerimientos de cada cliente. Use **Nueva interaccion**, elija el cliente y el tipo, y escriba la descripción. Puede filtrar por cliente y exportarla con **Exportar bitacora**.

## 6. Alertas de mantenimiento

1. Registre los contratos con **Nuevo contrato** (cliente, servicio y fecha de vencimiento).
2. El sistema genera una alerta cuando un contrato vence en 15 días o menos; el administrador puede forzar la revisión con **Generar alertas ahora**.
3. Cuando el trabajo se realiza, presione **Marcar atendida**.

### 6.1 Reporte de alertas y renovaciones (HU-12)

Presione **Ver reporte** en la parte superior del módulo. Muestra:

- Alertas generadas, atendidas y pendientes, con el porcentaje de atención.
- Cuántas alertas pendientes ya están vencidas.
- Tiempo medio de atención, en días.
- Gráfico de alertas por mes y tasa de renovación de los contratos.

Use **Alertas desde / Hasta** y **Aplicar** para limitar el periodo. **Descargar CSV** guarda el detalle para abrirlo en Excel.

## 7. Reportes (solo administrador)

El módulo muestra tres secciones y el tiempo que tardó en cargar. Ese tiempo debe ser menor a 2 segundos.

**Filtros.** Elija un rango de fechas y/o un tipo de servicio y presione **Aplicar**. **Limpiar** restablece los filtros. Si la fecha inicial es posterior a la final, el botón se deshabilita y se muestra un aviso. El periodo aplica a las ventas; el tipo de servicio aplica a ventas y oportunidades activas.

- **Ventas (HU-13):** ventas cerradas, monto total, ticket promedio, tasa de conversión (ganadas frente a perdidas), ventas por mes, ventas por servicio y el detalle. Si el periodo no tiene ventas, el sistema lo indica con un mensaje.
- **Mantenimientos (HU-14):** contratos activos, por vencer, vencidos y renovados, tasa de renovación y los vencimientos de los próximos 30 días.
- **Oportunidades activas (HU-15):** cantidad y valor del pipeline, valor por etapa y detalle ordenado de mayor a menor monto.

Cada tabla tiene buscador, paginación y el botón **Descargar CSV**. Cuando no hay datos suficientes para calcular un porcentaje, se muestra **N/D**.

## 8. Mensajes frecuentes

| Mensaje | Qué significa | Qué hacer |
|---|---|---|
| "No tiene permisos para realizar esta acción" | El rol no puede usar esa función | Pida a un administrador que la realice |
| Vuelve a la pantalla de ingreso | La sesión venció | Ingrese de nuevo |
| "Las fechas deben tener el formato AAAA-MM-DD" | Fecha inválida en un reporte | Elija las fechas con el calendario |
| El sistema tarda en responder la primera vez | El servicio gratuito en la nube "se duerme" tras un rato sin uso | Espere hasta 1 minuto y recargue |
