// T-07: pruebas de los scripts de respaldo y restauracion. mongodump y mongorestore
// se simulan, de modo que la prueba no necesita las MongoDB Database Tools ni una base real.
const fs = require("fs");
const os = require("os");
const path = require("path");
const { EventEmitter } = require("events");
const { maskUri, backupFileName, buildDumpArgs, runBackup } = require("../scripts/backup");
const { buildRestoreArgs, runRestore } = require("../scripts/restore");

const URI = "mongodb+srv://usuario:SuperSecreta123@cluster0.abcde.mongodb.net/zenith?retryWrites=true";

// spawn falso: registra el comando y termina con el codigo indicado (o con error)
function fakeSpawn({ code = 0, error = null } = {}) {
  const calls = [];
  const fn = (command, args) => {
    calls.push({ command, args });
    const child = new EventEmitter();
    setImmediate(() => (error ? child.emit("error", error) : child.emit("close", code)));
    return child;
  };
  fn.calls = calls;
  return fn;
}

describe("utilidades de respaldo", () => {
  it("oculta la contrasena de la URI", () => {
    const masked = maskUri(URI);
    expect(masked).not.toContain("SuperSecreta123");
    expect(masked).toContain("usuario:****@");
  });

  it("nombra el archivo con fecha y hora", () => {
    expect(backupFileName(new Date(2026, 10, 24, 15, 30, 5))).toBe("zenith_2026-11-24_153005.gz");
  });

  it("arma los argumentos de mongodump y mongorestore", () => {
    expect(buildDumpArgs({ uri: "u", file: "f.gz" })).toEqual(["--uri=u", "--archive=f.gz", "--gzip"]);
    expect(buildRestoreArgs({ uri: "u", file: "f.gz" })).toEqual(["--uri=u", "--archive=f.gz", "--gzip"]);
    expect(buildRestoreArgs({ uri: "u", file: "f.gz", drop: true })).toContain("--drop");
  });
});

describe("runBackup", () => {
  let dir;
  beforeEach(() => {
    dir = fs.mkdtempSync(path.join(os.tmpdir(), "zenith-bk-"));
    jest.spyOn(console, "log").mockImplementation(() => {});
  });
  afterEach(() => {
    fs.rmSync(dir, { recursive: true, force: true });
    jest.restoreAllMocks();
  });

  it("ejecuta mongodump con la URI y el archivo de destino", async () => {
    const spawnFn = fakeSpawn();
    const file = await runBackup({ uri: URI, baseDir: dir, now: new Date(2026, 10, 24, 8, 0, 0), spawnFn });
    expect(spawnFn.calls).toHaveLength(1);
    expect(spawnFn.calls[0].command).toBe("mongodump");
    expect(spawnFn.calls[0].args).toContain(`--archive=${file}`);
    expect(path.basename(file)).toBe("zenith_2026-11-24_080000.gz");
  });

  it("no imprime nunca la contrasena en consola", async () => {
    await runBackup({ uri: URI, baseDir: dir, spawnFn: fakeSpawn() });
    const salida = console.log.mock.calls.flat().join("\n");
    expect(salida).not.toContain("SuperSecreta123");
  });

  it("falla con un mensaje util si MONGO_URI no esta definida", async () => {
    await expect(runBackup({ uri: "", baseDir: dir, spawnFn: fakeSpawn() })).rejects.toThrow(/MONGO_URI/);
  });

  it("explica como instalar las herramientas si mongodump no existe", async () => {
    const error = Object.assign(new Error("spawn mongodump ENOENT"), { code: "ENOENT" });
    await expect(runBackup({ uri: URI, baseDir: dir, spawnFn: fakeSpawn({ error }) })).rejects.toThrow(/Database Tools/);
  });

  it("propaga el error cuando mongodump termina con codigo distinto de cero", async () => {
    await expect(runBackup({ uri: URI, baseDir: dir, spawnFn: fakeSpawn({ code: 1 }) })).rejects.toThrow(/codigo 1/);
  });
});

describe("runRestore", () => {
  let dir, archivo;
  beforeEach(() => {
    dir = fs.mkdtempSync(path.join(os.tmpdir(), "zenith-rs-"));
    archivo = path.join(dir, "respaldo.gz");
    fs.writeFileSync(archivo, "datos");
    jest.spyOn(console, "log").mockImplementation(() => {});
  });
  afterEach(() => {
    fs.rmSync(dir, { recursive: true, force: true });
    jest.restoreAllMocks();
  });

  it("ejecuta mongorestore sobre el archivo indicado", async () => {
    const spawnFn = fakeSpawn();
    await runRestore({ uri: URI, file: archivo, spawnFn });
    expect(spawnFn.calls[0].command).toBe("mongorestore");
    expect(spawnFn.calls[0].args).toContain(`--archive=${archivo}`);
    expect(spawnFn.calls[0].args).not.toContain("--drop");
  });

  it("solo usa --drop cuando se pide de forma explicita", async () => {
    const spawnFn = fakeSpawn();
    await runRestore({ uri: URI, file: archivo, drop: true, spawnFn });
    expect(spawnFn.calls[0].args).toContain("--drop");
  });

  it("exige indicar el archivo y que este exista", async () => {
    await expect(runRestore({ uri: URI, spawnFn: fakeSpawn() })).rejects.toThrow(/Indique el archivo/);
    await expect(runRestore({ uri: URI, file: path.join(dir, "no-existe.gz"), spawnFn: fakeSpawn() })).rejects.toThrow(/No existe/);
  });
});
