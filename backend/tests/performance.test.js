// T-06: prueba de rendimiento. Los reportes deben responder en menos de 2 segundos
// (requisito no funcional del proyecto). Se mide con 300 clientes, unas cinco veces
// los datos de demostracion (60 clientes), que es un volumen realista para una pyme
// con margen de crecimiento.
const request = require("supertest");
const { fakeQuery, mockAuthUser } = require("./mocks");
const Opportunity = require("../models/Opportunity");
const MaintenanceContract = require("../models/MaintenanceContract");
const MaintenanceAlert = require("../models/MaintenanceAlert");
const { generateDemoDataset, toPopulated } = require("../utils/demoData");
const app = require("../app");

const LIMITE_MS = 2000;
let datos;

beforeAll(() => {
  datos = toPopulated(generateDemoDataset({ seed: 7, clients: 300 }));
  Opportunity.find.mockImplementation((filter = {}) => {
    const lista = datos.opportunities.filter((o) => {
      if (filter.stage === "Ganado" || filter.stage === "Perdido") return o.stage === filter.stage;
      if (filter.stage && filter.stage.$nin) return !filter.stage.$nin.includes(o.stage);
      return true;
    });
    return fakeQuery(lista);
  });
  MaintenanceContract.find.mockReturnValue(fakeQuery(datos.contracts));
  MaintenanceAlert.find.mockReturnValue(fakeQuery(datos.alerts));
});

async function medir(url) {
  const token = mockAuthUser({ role: "administrador" });
  const inicio = process.hrtime.bigint();
  const res = await request(app).get(url).set("Authorization", `Bearer ${token}`);
  const ms = Number(process.hrtime.bigint() - inicio) / 1e6;
  return { res, ms };
}

describe("Rendimiento de reportes con un volumen realista de datos (T-06)", () => {
  it("el conjunto de prueba supera varias veces los datos de demostracion", () => {
    const total = datos.opportunities.length + datos.contracts.length + datos.alerts.length;
    expect(total).toBeGreaterThan(900);
  });

  it.each([
    ["HU-13 ventas", "/api/reports/sales"],
    ["HU-13 ventas con filtros", "/api/reports/sales?from=2026-01-01&to=2026-12-31&serviceType=Pagina%20Web"],
    ["HU-14 mantenimientos", "/api/reports/maintenance"],
    ["HU-15 oportunidades activas", "/api/reports/opportunities"],
    ["HU-12 alertas y renovaciones", "/api/reports/alerts"],
  ])("%s responde en menos de 2 segundos", async (_nombre, url) => {
    const { res, ms } = await medir(url);
    expect(res.statusCode).toBe(200);
    expect(ms).toBeLessThan(LIMITE_MS);
    // El encabezado permite repetir esta medicion desde el navegador en el sitio publicado
    expect(res.headers["x-response-time"]).toMatch(/^\d+(\.\d+)?ms$/);
  });
});
