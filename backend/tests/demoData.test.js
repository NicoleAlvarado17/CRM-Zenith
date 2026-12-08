// T-06: los datos de demostracion deben ser reproducibles, realistas y validos
// contra los esquemas reales de Mongoose (sin necesidad de una base de datos).
const { generateDemoDataset } = require("../utils/demoData");
const Client = require("../models/Client");
const Opportunity = require("../models/Opportunity");
const MaintenanceContract = require("../models/MaintenanceContract");
const MaintenanceAlert = require("../models/MaintenanceAlert");
const BitacoraEntry = require("../models/BitacoraEntry");
const mongoose = require("mongoose");

const id = () => new mongoose.Types.ObjectId();

describe("generateDemoDataset", () => {
  // Fecha de referencia fija: los datos dependen de la semilla y de "hoy"
  const now = new Date("2026-11-20T12:00:00Z");
  const datos = generateDemoDataset({ seed: 2026, now });

  it("es determinista: la misma semilla produce el mismo resultado", () => {
    expect(JSON.stringify(generateDemoDataset({ seed: 2026, now }))).toBe(JSON.stringify(datos));
    expect(JSON.stringify(generateDemoDataset({ seed: 99, now }))).not.toBe(JSON.stringify(datos));
  });

  it("genera volumenes realistas", () => {
    expect(datos.clients).toHaveLength(18);
    expect(datos.opportunities.length).toBeGreaterThan(18);
    expect(datos.contracts.length).toBeGreaterThan(10);
    expect(datos.alerts.length).toBeGreaterThan(5);
    // La bitacora debe caber en unas 6 paginas de 6 entradas
    expect(datos.bitacora.length).toBeLessThanOrEqual(48);
  });

  it("no repite nombres ni correos de clientes y todos usan el dominio .test", () => {
    const nombres = new Set(datos.clients.map((c) => c.name));
    const correos = new Set(datos.clients.map((c) => c.email));
    expect(nombres.size).toBe(datos.clients.length);
    expect(correos.size).toBe(datos.clients.length);
    datos.clients.forEach((c) => expect(c.email).toMatch(/@[a-z0-9-]+\.test$/));
  });

  it("incluye oportunidades en todas las etapas y contratos en todos los estados", () => {
    const etapas = new Set(datos.opportunities.map((o) => o.stage));
    const estados = new Set(datos.contracts.map((c) => c.status));
    ["Contacto Inicial", "Cotizado", "En Negociacion", "Ganado", "Perdido"].forEach((e) => expect(etapas.has(e)).toBe(true));
    ["Activo", "Por Vencer", "Vencido", "Renovado"].forEach((e) => expect(estados.has(e)).toBe(true));
  });

  it("las fechas no estan en el futuro (salvo vencimientos) y el historial es coherente", () => {
    const ahora = now.getTime();
    datos.opportunities.forEach((o) => {
      expect(o.createdAt.getTime()).toBeLessThanOrEqual(ahora);
      expect(o.history[o.history.length - 1].stage).toBe(o.stage);
      for (let i = 1; i < o.history.length; i++) {
        expect(o.history[i].date.getTime()).toBeGreaterThanOrEqual(o.history[i - 1].date.getTime());
      }
    });
  });

  it("todos los documentos cumplen las validaciones de los modelos reales", () => {
    const user = id();
    const clientIds = datos.clients.map(id);
    const contractIds = datos.contracts.map(id);
    const errores = [];
    const validar = (doc) => {
      const e = doc.validateSync();
      if (e) errores.push(e.message);
    };

    datos.clients.forEach((c, i) => validar(new Client({ ...c, _id: clientIds[i], createdBy: user })));
    datos.opportunities.forEach((o) =>
      validar(new Opportunity({ ...o, client: clientIds[o.clientIndex], assignedTo: user, history: o.history.map((h) => ({ ...h, user })) }))
    );
    datos.contracts.forEach((c, i) => validar(new MaintenanceContract({ ...c, _id: contractIds[i], client: clientIds[c.clientIndex] })));
    datos.alerts.forEach((a) => validar(new MaintenanceAlert({ ...a, contract: contractIds[a.contractIndex], client: clientIds[a.clientIndex] })));
    datos.bitacora.forEach((b) => validar(new BitacoraEntry({ ...b, client: clientIds[b.clientIndex], user })));

    expect(errores).toEqual([]);
  });
});
