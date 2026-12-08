# Credenciales de ejemplo

Estas credenciales son **solo para pruebas y demostración**. Las crean `npm run seed` y `npm run seed:demo`; no corresponden a personas reales. En un uso real deben cambiarse de inmediato.

| Rol | Correo | Contraseña |
|---|---|---|
| Administrador | admin@zenith.com | Admin123! |
| Técnico | tecnico@zenith.com | Tecnico123! |
| Comercial | comercial@zenith.com | Comercial123! |

Los clientes de demostración usan correos que terminan en `.test` (dominio reservado que nunca existe en internet), por lo que no pueden confundirse con datos reales y se pueden eliminar de forma selectiva con `npm run seed:demo -- --reset`.

Las claves reales de producción (`JWT_SECRET`, `MONGO_URI`) **nunca** se guardan en el repositorio: se configuran como variables de entorno en Render y en el archivo `.env` local, que está excluido por `.gitignore`.
