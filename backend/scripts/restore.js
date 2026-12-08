// T-07: restauracion de un respaldo creado con "npm run backup" (mongorestore).
//
//   npm run restore -- backups/zenith_2026-11-24_153000.gz
//   npm run restore -- backups/zenith_2026-11-24_153000.gz --drop
//
// Sin --drop los documentos del respaldo se agregan a lo que ya exista (los _id
// repetidos se omiten). Con --drop se borra cada coleccion antes de restaurarla,
// por lo que la base queda exactamente como estaba al momento del respaldo; use
// esta opcion solo cuando desee sustituir los datos actuales.
const path = require("path");
const fs = require("fs");
const { spawn } = require("child_process");
const { maskUri, runCommand } = require("./backup");

function buildRestoreArgs({ uri, file, drop = false }) {
  const args = [`--uri=${uri}`, `--archive=${file}`, "--gzip"];
  if (drop) args.push("--drop");
  return args;
}

async function runRestore({ uri = process.env.MONGO_URI, file, drop = false, spawnFn = spawn } = {}) {
  if (!uri) throw new Error("La variable MONGO_URI no esta definida (revise el archivo .env)");
  if (!file) throw new Error("Indique el archivo de respaldo. Ejemplo: npm run restore -- backups/zenith_2026-11-24_153000.gz");

  const resolved = path.resolve(file);
  if (!fs.existsSync(resolved)) throw new Error(`No existe el archivo de respaldo: ${resolved}`);

  console.log(`[restore] Destino: ${maskUri(uri)}`);
  console.log(`[restore] Archivo: ${resolved}`);
  if (drop) console.log("[restore] Modo --drop: las colecciones actuales se reemplazaran.");
  await runCommand("mongorestore", buildRestoreArgs({ uri, file: resolved, drop }), spawnFn);
  console.log("[restore] Restauracion finalizada correctamente.");
  return resolved;
}

if (require.main === module) {
  require("dotenv").config({ path: path.join(__dirname, "..", ".env") });
  const args = process.argv.slice(2);
  runRestore({ file: args.find((a) => !a.startsWith("--")), drop: args.includes("--drop") }).catch((error) => {
    console.error(`[restore] Error: ${error.message}`);
    process.exit(1);
  });
}

module.exports = { buildRestoreArgs, runRestore };
