// T-07: respaldo de la base de datos con mongodump.
//
//   npm run backup                 -> backups/zenith_AAAA-MM-DD_HHMMSS.gz
//   npm run backup -- ruta/mi.gz   -> guarda en la ruta indicada
//
// Requiere tener instaladas las "MongoDB Database Tools" (mongodump). El archivo
// resultante es un respaldo comprimido que se restaura con "npm run restore".
// La cadena de conexion se toma de MONGO_URI (.env) y nunca se imprime completa,
// porque contiene la contrasena de Atlas.
const path = require("path");
const fs = require("fs");
const { spawn } = require("child_process");

// Oculta usuario y contrasena de una URI de MongoDB para mostrarla en consola.
function maskUri(uri) {
  return String(uri).replace(/\/\/([^:@/]+):([^@]+)@/, "//$1:****@");
}

const pad = (n) => String(n).padStart(2, "0");

// Nombre del archivo de respaldo con fecha y hora local: zenith_2026-11-24_153000.gz
function backupFileName(now = new Date()) {
  const fecha = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
  const hora = `${pad(now.getHours())}${pad(now.getMinutes())}${pad(now.getSeconds())}`;
  return `zenith_${fecha}_${hora}.gz`;
}

function buildDumpArgs({ uri, file }) {
  return [`--uri=${uri}`, `--archive=${file}`, "--gzip"];
}

// Ejecuta un comando y resuelve con su codigo de salida; si el programa no esta
// instalado devuelve un mensaje que explica como instalarlo.
function runCommand(command, args, spawnFn = spawn) {
  return new Promise((resolve, reject) => {
    const child = spawnFn(command, args, { stdio: "inherit" });
    child.on("error", (err) => {
      if (err.code === "ENOENT") {
        reject(new Error(`No se encontro "${command}". Instale las MongoDB Database Tools: https://www.mongodb.com/try/download/database-tools`));
      } else {
        reject(err);
      }
    });
    child.on("close", (code) => (code === 0 ? resolve(code) : reject(new Error(`${command} termino con el codigo ${code}`))));
  });
}

async function runBackup({ uri = process.env.MONGO_URI, target, now = new Date(), baseDir = path.join(__dirname, "..", "backups"), spawnFn = spawn } = {}) {
  if (!uri) throw new Error("La variable MONGO_URI no esta definida (revise el archivo .env)");

  const file = target ? path.resolve(target) : path.join(baseDir, backupFileName(now));
  fs.mkdirSync(path.dirname(file), { recursive: true });

  console.log(`[backup] Origen : ${maskUri(uri)}`);
  console.log(`[backup] Destino: ${file}`);
  await runCommand("mongodump", buildDumpArgs({ uri, file }), spawnFn);
  console.log("[backup] Respaldo finalizado correctamente.");
  return file;
}

if (require.main === module) {
  require("dotenv").config({ path: path.join(__dirname, "..", ".env") });
  runBackup({ target: process.argv[2] }).catch((error) => {
    console.error(`[backup] Error: ${error.message}`);
    process.exit(1);
  });
}

module.exports = { maskUri, backupFileName, buildDumpArgs, runCommand, runBackup };
