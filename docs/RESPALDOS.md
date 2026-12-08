# Respaldo y restauración de la base de datos

Los respaldos se hacen con `mongodump` y se restauran con `mongorestore`, ambos incluidos en las [MongoDB Database Tools](https://www.mongodb.com/try/download/database-tools). Los scripts del proyecto los ejecutan con la cadena `MONGO_URI` del archivo `backend/.env`, sin mostrar nunca la contraseña en pantalla.

## Respaldar

```bash
cd backend
npm run backup
```

Crea `backend/backups/zenith_AAAA-MM-DD_HHMMSS.gz`, un archivo comprimido con todas las colecciones. La carpeta `backups/` está en `.gitignore` porque los respaldos contienen datos de clientes y no deben subirse al repositorio. Para elegir otra ruta:

```bash
npm run backup -- D:/respaldos/zenith_manual.gz
```

## Restaurar

```bash
cd backend
npm run restore -- backups/zenith_2026-11-24_153000.gz
```

Sin opciones, los documentos del respaldo se agregan a la base y los que ya existen (mismo `_id`) se omiten. Para dejar la base exactamente como estaba en el respaldo, reemplazando lo actual, agregue `--drop`:

```bash
npm run restore -- backups/zenith_2026-11-24_153000.gz --drop
```

`--drop` borra cada colección antes de restaurarla: úselo solo cuando quiera sustituir los datos actuales.

## Recomendaciones

- Haga un respaldo antes de cada despliegue importante y al menos una vez por semana.
- Guarde copias fuera del equipo (disco externo o nube privada).
- Pruebe la restauración periódicamente sobre una base vacía o de pruebas, no sobre la de producción.
- En MongoDB Atlas el plan gratuito no incluye copias automáticas, por lo que este procedimiento manual es la protección principal.

## Si falla

- *No se encontró "mongodump"*: instale las Database Tools y reabra la terminal.
- *MONGO_URI no está definida*: revise `backend/.env`.
- *Error de autenticación o de red*: confirme el usuario/contraseña de Atlas y que su IP esté permitida en *Network Access*.
