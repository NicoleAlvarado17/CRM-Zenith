// Pruebas unitarias de las funciones que arman los reportes (HU-12 a HU-15).
const {
  parseDateRange,
  buildSalesReport,
  buildMaintenanceReport,
  buildActiveOpportunitiesReport,
  buildAlertsReport,
} = require("../utils/reportBuilders");

const NOW = new Date("2026-11-20T12:00:00Z");
const days = (n) => new Date(NOW.getTime() + n * 24 * 60 * 60 * 1000);

describe("parseDateRange", () => {
  it("acepta un rango valido y lo extiende hasta el final del dia", () => {
    const r = parseDateRange({ from: "2026-01-01", to: "2026-01-31" });
    expect(r.error).toBeUndefined();
    expect(r.from.toISOString()).toBe("2026-01-01T00:00:00.000Z");
    expect(r.to.toISOString()).toBe("2026-01-31T23:59:59.999Z");
  });

  it("acepta que no vengan fechas", () => {
    expect(parseDateRange({})).toEqual({ from: null, to: null });
  });

  it("rechaza formatos incorrectos y fechas imposibles", () => {
    expect(parseDateRange({ from: "01/02/2026" }).error).toBeDefined();
    expect(parseDateRange({ to: "2026-02-30" }).error).toBeDefined();
    expect(parseDateRange({ from: "abc" }).error).toBeDefined();
  });

  it("rechaza una fecha inicial posterior a la final", () => {
    expect(parseDateRange({ from: "2026-05-01", to: "2026-04-01" }).error).toMatch(/inicial/);
  });
});

describe("buildSalesReport (HU-13)", () => {
  const won = [
    { _id: "1", title: "Sitio A", serviceType: "Pagina Web", amount: 500000, client: { name: "Cliente A" }, history: [{ stage: "Ganado", date: new Date("2026-03-10T10:00:00Z") }] },
    { _id: "2", title: "Sistema B", serviceType: "Sistema a la Medida", amount: 3000000, client: { name: "Cliente B" }, history: [{ stage: "Ganado", date: new Date("2026-04-15T10:00:00Z") }] },
    { _id: "3", title: "Hosting C", serviceType: "Hosting", amount: 100000, client: { name: "Cliente C" }, history: [{ stage: "Ganado", date: new Date("2026-04-20T10:00:00Z") }] },
  ];
  const lost = [{ history: [{ stage: "Perdido", date: new Date("2026-04-01T10:00:00Z") }] }];

  it("calcula total, monto, ticket promedio y tasa de conversion", () => {
    const r = buildSalesReport(won, lost, null);
    expect(r.totalVentas).toBe(3);
    expect(r.montoTotal).toBe(3600000);
    expect(r.ticketPromedio).toBe(1200000);
    expect(r.tasaConversion).toBe(75);
    expect(r.oportunidadesPerdidas).toBe(1);
  });

  it("agrupa por servicio y por mes", () => {
    const r = buildSalesReport(won, lost, null);
    expect(r.porServicio.find((s) => s.serviceType === "Pagina Web").monto).toBe(500000);
    expect(r.porMes.map((m) => m.mes)).toEqual(["2026-03", "2026-04"]);
    expect(r.porMes[1].cantidad).toBe(2);
  });

  it("filtra por rango de fechas segun la fecha de cierre", () => {
    const range = parseDateRange({ from: "2026-04-01", to: "2026-04-30" });
    const r = buildSalesReport(won, lost, range);
    expect(r.totalVentas).toBe(2);
    expect(r.montoTotal).toBe(3100000);
  });

  it("devuelve un mensaje cuando no hay ventas en el periodo", () => {
    const range = parseDateRange({ from: "2025-01-01", to: "2025-01-31" });
    const r = buildSalesReport(won, lost, range);
    expect(r.totalVentas).toBe(0);
    expect(r.montoTotal).toBe(0);
    expect(r.tasaConversion).toBeNull(); // sin ventas ni perdidas no hay base para calcular el porcentaje
    expect(r.message).toMatch(/No hay ventas/i);
  });
});

describe("buildMaintenanceReport (HU-14)", () => {
  const contracts = [
    { _id: "1", service: "Soporte", status: "Activo", dueDate: days(90), client: { name: "A" } },
    { _id: "2", service: "Hosting", status: "Por Vencer", dueDate: days(10), client: { name: "B" } },
    { _id: "3", service: "Monitoreo", status: "Vencido", dueDate: days(-5), client: { name: "C" } },
    { _id: "4", service: "Sitio", status: "Renovado", dueDate: days(200), client: { name: "D" } },
  ];

  it("cuenta los contratos por estado y calcula la tasa de renovacion", () => {
    const r = buildMaintenanceReport(contracts, NOW);
    expect(r.total).toBe(4);
    expect(r.resumen).toEqual({ activos: 1, porVencer: 1, vencidos: 1, renovados: 1 });
    expect(r.tasaRenovacion).toBe(50);
  });

  it("lista solo los proximos vencimientos de los siguientes 30 dias", () => {
    const r = buildMaintenanceReport(contracts, NOW);
    expect(r.proximosVencimientos).toHaveLength(1);
    expect(r.proximosVencimientos[0].service).toBe("Hosting");
  });

  it("funciona sin contratos", () => {
    const r = buildMaintenanceReport([], NOW);
    expect(r.total).toBe(0);
    expect(r.tasaRenovacion).toBeNull();
    expect(r.message).toMatch(/No hay mantenimientos/i);
  });
});

describe("buildActiveOpportunitiesReport (HU-15)", () => {
  const opps = [
    { _id: "1", title: "A", stage: "Cotizado", serviceType: "Pagina Web", amount: 400000 },
    { _id: "2", title: "B", stage: "Cotizado", serviceType: "Hosting", amount: 100000 },
    { _id: "3", title: "C", stage: "En Negociacion", serviceType: "Pagina Web", amount: 900000 },
  ];

  it("totaliza el valor del pipeline y lo agrupa por etapa", () => {
    const r = buildActiveOpportunitiesReport(opps);
    expect(r.total).toBe(3);
    expect(r.valorTotal).toBe(1400000);
    expect(r.valorPromedio).toBe(466667);
    expect(r.porEtapa.find((e) => e.etapa === "Cotizado")).toMatchObject({ cantidad: 2, monto: 500000 });
    expect(r.porEtapa.find((e) => e.etapa === "Contacto Inicial").cantidad).toBe(0);
  });

  it("ordena las oportunidades de mayor a menor monto", () => {
    const r = buildActiveOpportunitiesReport(opps);
    expect(r.opportunities.map((o) => o._id)).toEqual(["3", "1", "2"]);
  });
});

describe("buildAlertsReport (HU-12)", () => {
  const alerts = [
    { _id: "1", status: "Atendida", dueDate: days(-20), createdAt: days(-35), updatedAt: days(-31), message: "m", client: { name: "A" }, contract: { service: "S" } },
    { _id: "2", status: "Pendiente", dueDate: days(-3), createdAt: days(-18), updatedAt: days(-18), message: "m", client: { name: "B" }, contract: { service: "S" } },
    { _id: "3", status: "Pendiente", dueDate: days(7), createdAt: days(-8), updatedAt: days(-8), message: "m", client: { name: "C" }, contract: { service: "S" } },
  ];
  const contracts = [{ status: "Renovado" }, { status: "Renovado" }, { status: "Vencido" }, { status: "Activo" }];

  it("resume alertas pendientes, atendidas y vencidas sin atender", () => {
    const r = buildAlertsReport(alerts, contracts, NOW, null);
    expect(r.total).toBe(3);
    expect(r.pendientes).toBe(2);
    expect(r.atendidas).toBe(1);
    expect(r.vencidasSinAtender).toBe(1);
    expect(r.porcentajeAtencion).toBe(33.3);
  });

  it("calcula el tiempo promedio de atencion y la tasa de renovacion", () => {
    const r = buildAlertsReport(alerts, contracts, NOW, null);
    expect(r.tiempoPromedioAtencionDias).toBe(4);
    expect(r.renovaciones).toEqual({ renovados: 2, vencidos: 1, tasaRenovacion: 66.7 });
  });

  it("filtra las alertas por rango de fechas de creacion", () => {
    const range = parseDateRange({ from: "2026-11-10", to: "2026-11-30" });
    const r = buildAlertsReport(alerts, contracts, NOW, range);
    expect(r.total).toBe(1);
    expect(r.alerts[0]._id).toBe("3");
  });
});
