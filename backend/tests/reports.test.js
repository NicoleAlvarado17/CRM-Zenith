// Pruebas de las rutas de reportes del Sprint 4 (HU-12, HU-13, HU-14, HU-15):
// permisos por rol, validacion de parametros y forma de la respuesta.
const request = require("supertest");
const { fakeQuery, mockAuthUser } = require("./mocks");
const Opportunity = require("../models/Opportunity");
const MaintenanceContract = require("../models/MaintenanceContract");
const MaintenanceAlert = require("../models/MaintenanceAlert");
const app = require("../app");

afterEach(() => jest.resetAllMocks());

const get = (url, token) => request(app).get(url).set("Authorization", `Bearer ${token}`);

describe("GET /api/reports/sales (HU-13)", () => {
  const ganadas = [
    { _id: "1", title: "Sitio", serviceType: "Pagina Web", amount: 600000, client: { name: "Cliente A" }, history: [{ stage: "Ganado", date: new Date("2026-05-10T12:00:00Z") }] },
    { _id: "2", title: "Sistema", serviceType: "Sistema a la Medida", amount: 2400000, client: { name: "Cliente B" }, history: [{ stage: "Ganado", date: new Date("2026-06-12T12:00:00Z") }] },
  ];

  beforeEach(() => {
    Opportunity.find.mockImplementation((filter) => fakeQuery(filter.stage === "Ganado" ? ganadas : []));
  });

  it("el administrador obtiene el resumen de ventas", async () => {
    const res = await get("/api/reports/sales", mockAuthUser({ role: "administrador" }));
    expect(res.statusCode).toBe(200);
    expect(res.body.totalVentas).toBe(2);
    expect(res.body.montoTotal).toBe(3000000);
    expect(res.body.ticketPromedio).toBe(1500000);
    expect(res.body.porMes).toHaveLength(2);
  });

  it("aplica el filtro de fechas", async () => {
    const res = await get("/api/reports/sales?from=2026-06-01&to=2026-06-30", mockAuthUser({ role: "administrador" }));
    expect(res.statusCode).toBe(200);
    expect(res.body.totalVentas).toBe(1);
    expect(res.body.montoTotal).toBe(2400000);
  });

  it("devuelve un mensaje claro cuando el periodo no tiene ventas", async () => {
    const res = await get("/api/reports/sales?from=2020-01-01&to=2020-01-31", mockAuthUser({ role: "administrador" }));
    expect(res.statusCode).toBe(200);
    expect(res.body.totalVentas).toBe(0);
    expect(res.body.message).toMatch(/No hay ventas/i);
  });

  it("filtra por tipo de servicio y lo envia a la consulta", async () => {
    await get("/api/reports/sales?serviceType=Hosting", mockAuthUser({ role: "administrador" }));
    expect(Opportunity.find).toHaveBeenCalledWith(expect.objectContaining({ stage: "Ganado", serviceType: "Hosting" }));
  });

  it("rechaza fechas con formato invalido (400)", async () => {
    const res = await get("/api/reports/sales?from=10-05-2026", mockAuthUser({ role: "administrador" }));
    expect(res.statusCode).toBe(400);
    expect(Opportunity.find).not.toHaveBeenCalled();
  });

  it("rechaza una fecha inicial posterior a la final (400)", async () => {
    const res = await get("/api/reports/sales?from=2026-06-30&to=2026-06-01", mockAuthUser({ role: "administrador" }));
    expect(res.statusCode).toBe(400);
  });

  it("rechaza un tipo de servicio inexistente (400)", async () => {
    const res = await get("/api/reports/sales?serviceType=Inventado", mockAuthUser({ role: "administrador" }));
    expect(res.statusCode).toBe(400);
  });

  it("un comercial no puede ver el reporte de ventas (403)", async () => {
    const res = await get("/api/reports/sales", mockAuthUser({ role: "comercial" }));
    expect(res.statusCode).toBe(403);
  });

  it("sin token la ruta responde 401", async () => {
    const res = await request(app).get("/api/reports/sales");
    expect(res.statusCode).toBe(401);
  });
});

describe("GET /api/reports/maintenance (HU-14)", () => {
  it("devuelve el estado de los contratos y los proximos vencimientos", async () => {
    const dias = (n) => new Date(Date.now() + n * 24 * 60 * 60 * 1000);
    MaintenanceContract.find.mockReturnValue(
      fakeQuery([
        { _id: "1", service: "Soporte", status: "Activo", dueDate: dias(120), client: { name: "A" } },
        { _id: "2", service: "Hosting", status: "Por Vencer", dueDate: dias(9), client: { name: "B" } },
        { _id: "3", service: "Sitio", status: "Vencido", dueDate: dias(-4), client: { name: "C" } },
        { _id: "4", service: "Monitoreo", status: "Renovado", dueDate: dias(300), client: { name: "D" } },
      ])
    );

    const res = await get("/api/reports/maintenance", mockAuthUser({ role: "administrador" }));
    expect(res.statusCode).toBe(200);
    expect(res.body.total).toBe(4);
    expect(res.body.resumen).toEqual({ activos: 1, porVencer: 1, vencidos: 1, renovados: 1 });
    expect(res.body.proximosVencimientos).toHaveLength(1);
  });

  it("un tecnico no puede ver este reporte (403)", async () => {
    const res = await get("/api/reports/maintenance", mockAuthUser({ role: "tecnico" }));
    expect(res.statusCode).toBe(403);
  });
});

describe("GET /api/reports/opportunities (HU-15)", () => {
  it("resume las oportunidades abiertas y excluye las cerradas desde la consulta", async () => {
    Opportunity.find.mockReturnValue(
      fakeQuery([
        { _id: "1", title: "A", stage: "Cotizado", serviceType: "Pagina Web", amount: 500000, client: { name: "A" } },
        { _id: "2", title: "B", stage: "En Negociacion", serviceType: "Hosting", amount: 150000, client: { name: "B" } },
      ])
    );
    const res = await get("/api/reports/opportunities", mockAuthUser({ role: "administrador" }));
    expect(res.statusCode).toBe(200);
    expect(res.body.total).toBe(2);
    expect(res.body.valorTotal).toBe(650000);
    expect(Opportunity.find).toHaveBeenCalledWith(expect.objectContaining({ stage: { $nin: ["Ganado", "Perdido"] } }));
  });

  it("un comercial no puede ver este reporte (403)", async () => {
    const res = await get("/api/reports/opportunities", mockAuthUser({ role: "comercial" }));
    expect(res.statusCode).toBe(403);
  });
});

describe("GET /api/reports/alerts (HU-12)", () => {
  const alertas = [
    { _id: "1", status: "Atendida", dueDate: new Date(Date.now() - 20 * 86400000), createdAt: new Date(Date.now() - 35 * 86400000), updatedAt: new Date(Date.now() - 31 * 86400000), message: "m", client: { name: "A" }, contract: { service: "S" } },
    { _id: "2", status: "Pendiente", dueDate: new Date(Date.now() - 2 * 86400000), createdAt: new Date(Date.now() - 17 * 86400000), updatedAt: new Date(Date.now() - 17 * 86400000), message: "m", client: { name: "B" }, contract: { service: "S" } },
  ];

  beforeEach(() => {
    MaintenanceAlert.find.mockReturnValue(fakeQuery(alertas));
    MaintenanceContract.find.mockReturnValue(fakeQuery([{ status: "Renovado" }, { status: "Vencido" }]));
  });

  it("el administrador y el tecnico pueden consultarlo", async () => {
    for (const role of ["administrador", "tecnico"]) {
      const res = await get("/api/reports/alerts", mockAuthUser({ role }));
      expect(res.statusCode).toBe(200);
      expect(res.body.total).toBe(2);
      expect(res.body.atendidas).toBe(1);
      expect(res.body.vencidasSinAtender).toBe(1);
      expect(res.body.renovaciones.tasaRenovacion).toBe(50);
    }
  });

  it("un comercial no tiene acceso (403)", async () => {
    const res = await get("/api/reports/alerts", mockAuthUser({ role: "comercial" }));
    expect(res.statusCode).toBe(403);
  });

  it("valida el rango de fechas (400)", async () => {
    const res = await get("/api/reports/alerts?to=2026-13-45", mockAuthUser({ role: "administrador" }));
    expect(res.statusCode).toBe(400);
  });
});
