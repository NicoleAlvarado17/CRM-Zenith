// Funciones puras que arman los reportes del Sprint 4 (HU-12 a HU-15).
// Reciben listas de documentos ya leidos de la base de datos y devuelven el
// resumen que consume el frontend. Al no depender de Mongoose se pueden probar
// con conjuntos grandes de datos y medir su tiempo de respuesta (T-06).

const DAY_MS = 24 * 60 * 60 * 1000;

const OPEN_STAGES = ["Contacto Inicial", "Cotizado", "En Negociacion"];

/**
 * Convierte los parametros ?from=AAAA-MM-DD&to=AAAA-MM-DD en un rango de fechas.
 * Devuelve { from, to } (Date o null) o { error } si el valor no es valido.
 */
function parseDateRange(query = {}) {
  const parse = (value, endOfDay) => {
    if (value === undefined || value === "") return { date: null };
    if (!/^\d{4}-\d{2}-\d{2}$/.test(String(value))) return { error: true };
    const date = new Date(`${value}T${endOfDay ? "23:59:59.999" : "00:00:00.000"}Z`);
    if (Number.isNaN(date.getTime()) || date.toISOString().slice(0, 10) !== String(value)) return { error: true };
    return { date };
  };

  const from = parse(query.from, false);
  const to = parse(query.to, true);
  if (from.error || to.error) {
    return { error: "Las fechas deben tener el formato AAAA-MM-DD" };
  }
  if (from.date && to.date && from.date > to.date) {
    return { error: "La fecha inicial no puede ser posterior a la fecha final" };
  }
  return { from: from.date, to: to.date };
}

function inRange(date, range) {
  if (!range) return true;
  const time = new Date(date).getTime();
  if (range.from && time < range.from.getTime()) return false;
  if (range.to && time > range.to.getTime()) return false;
  return true;
}

// Fecha en que una oportunidad paso a una etapa: ultima entrada del historial
// con esa etapa; si no existe, la ultima actualizacion del documento.
function stageDate(opportunity, stage) {
  const entries = (opportunity.history || []).filter((h) => h.stage === stage);
  if (entries.length > 0) return new Date(entries[entries.length - 1].date);
  return new Date(opportunity.updatedAt || opportunity.createdAt || Date.now());
}

function monthKey(date) {
  const d = new Date(date);
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}`;
}

function groupBy(items, keyFn, valueFn = () => 0) {
  const map = new Map();
  for (const item of items) {
    const key = keyFn(item);
    const current = map.get(key) || { cantidad: 0, monto: 0 };
    current.cantidad += 1;
    current.monto += valueFn(item);
    map.set(key, current);
  }
  return map;
}

const round1 = (n) => Math.round(n * 10) / 10;

// ---------------------------------------------------------------- HU-13
/**
 * Reporte de ventas: oportunidades ganadas dentro del rango.
 * wonOpportunities / lostOpportunities son documentos (lean) con sus historiales.
 */
function buildSalesReport(wonOpportunities, lostOpportunities = [], range = null) {
  const won = wonOpportunities
    .map((op) => ({ op, closedAt: stageDate(op, "Ganado") }))
    .filter(({ closedAt }) => inRange(closedAt, range));
  const lost = lostOpportunities.filter((op) => inRange(stageDate(op, "Perdido"), range));

  const montoTotal = won.reduce((sum, { op }) => sum + (op.amount || 0), 0);
  const totalVentas = won.length;
  const cerradas = totalVentas + lost.length;

  const porServicio = [...groupBy(won, ({ op }) => op.serviceType, ({ op }) => op.amount || 0)]
    .map(([serviceType, v]) => ({ serviceType, cantidad: v.cantidad, monto: v.monto }))
    .sort((a, b) => b.monto - a.monto);

  const porMes = [...groupBy(won, ({ closedAt }) => monthKey(closedAt), ({ op }) => op.amount || 0)]
    .map(([mes, v]) => ({ mes, cantidad: v.cantidad, monto: v.monto }))
    .sort((a, b) => a.mes.localeCompare(b.mes));

  const opportunities = won
    .sort((a, b) => b.closedAt - a.closedAt)
    .map(({ op, closedAt }) => ({ ...op, closedAt }));

  return {
    message: totalVentas === 0 ? "No hay ventas registradas en el periodo seleccionado" : undefined,
    totalVentas,
    montoTotal,
    ticketPromedio: totalVentas ? Math.round(montoTotal / totalVentas) : 0,
    tasaConversion: cerradas ? round1((totalVentas / cerradas) * 100) : null,
    oportunidadesPerdidas: lost.length,
    porServicio,
    porMes,
    opportunities,
  };
}

// ---------------------------------------------------------------- HU-14
/**
 * Reporte de mantenimientos: estado de los contratos y proximos vencimientos.
 */
function buildMaintenanceReport(contracts, now = new Date()) {
  const rows = contracts
    .map((c) => ({
      ...c,
      daysLeft: Math.ceil((new Date(c.dueDate) - now) / DAY_MS),
    }))
    .sort((a, b) => new Date(a.dueDate) - new Date(b.dueDate));

  const count = (status) => rows.filter((c) => c.status === status).length;
  const resumen = {
    activos: count("Activo"),
    porVencer: count("Por Vencer"),
    vencidos: count("Vencido"),
    renovados: count("Renovado"),
  };

  const cierre = resumen.renovados + resumen.vencidos;
  const proximosVencimientos = rows
    .filter((c) => ["Activo", "Por Vencer"].includes(c.status) && c.daysLeft >= 0 && c.daysLeft <= 30)
    .slice(0, 10);

  return {
    message: rows.length === 0 ? "No hay mantenimientos registrados" : undefined,
    total: rows.length,
    resumen,
    tasaRenovacion: cierre ? round1((resumen.renovados / cierre) * 100) : null,
    proximosVencimientos,
    contracts: rows,
  };
}

// ---------------------------------------------------------------- HU-15
/**
 * Reporte de oportunidades activas (las que no estan Ganadas ni Perdidas).
 */
function buildActiveOpportunitiesReport(opportunities) {
  const active = opportunities.filter((op) => OPEN_STAGES.includes(op.stage));
  const valorTotal = active.reduce((sum, op) => sum + (op.amount || 0), 0);

  const byStage = groupBy(active, (op) => op.stage, (op) => op.amount || 0);
  const porEtapa = OPEN_STAGES.map((etapa) => {
    const v = byStage.get(etapa) || { cantidad: 0, monto: 0 };
    return { etapa, cantidad: v.cantidad, monto: v.monto };
  });

  const porServicio = [...groupBy(active, (op) => op.serviceType, (op) => op.amount || 0)]
    .map(([serviceType, v]) => ({ serviceType, cantidad: v.cantidad, monto: v.monto }))
    .sort((a, b) => b.monto - a.monto);

  return {
    message: active.length === 0 ? "No hay oportunidades activas" : undefined,
    total: active.length,
    valorTotal,
    valorPromedio: active.length ? Math.round(valorTotal / active.length) : 0,
    porEtapa,
    porServicio,
    opportunities: [...active].sort((a, b) => (b.amount || 0) - (a.amount || 0)),
  };
}

// ---------------------------------------------------------------- HU-12
/**
 * Reporte de alertas de mantenimiento para medir renovaciones: cuantas alertas
 * se generaron, cuantas se atendieron, cuanto tardo la atencion y como termino
 * cada contrato (renovado o vencido).
 */
function buildAlertsReport(alerts, contracts = [], now = new Date(), range = null) {
  const inPeriod = alerts.filter((a) => inRange(a.createdAt, range));
  const atendidas = inPeriod.filter((a) => a.status === "Atendida");
  const pendientes = inPeriod.filter((a) => a.status === "Pendiente");
  const vencidasSinAtender = pendientes.filter((a) => new Date(a.dueDate) < now).length;

  const tiempos = atendidas.map((a) => (new Date(a.updatedAt) - new Date(a.createdAt)) / DAY_MS);
  const tiempoPromedio = tiempos.length ? round1(tiempos.reduce((s, t) => s + t, 0) / tiempos.length) : null;

  const meses = new Map();
  for (const a of inPeriod) {
    const key = monthKey(a.createdAt);
    const current = meses.get(key) || { generadas: 0, atendidas: 0 };
    current.generadas += 1;
    if (a.status === "Atendida") current.atendidas += 1;
    meses.set(key, current);
  }
  const porMes = [...meses]
    .map(([mes, v]) => ({ mes, ...v }))
    .sort((a, b) => a.mes.localeCompare(b.mes));

  const renovados = contracts.filter((c) => c.status === "Renovado").length;
  const vencidos = contracts.filter((c) => c.status === "Vencido").length;
  const cierre = renovados + vencidos;

  const rows = inPeriod
    .map((a) => ({ ...a, daysToDue: Math.ceil((new Date(a.dueDate) - now) / DAY_MS) }))
    .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));

  return {
    message: inPeriod.length === 0 ? "No hay alertas en el periodo seleccionado" : undefined,
    total: inPeriod.length,
    pendientes: pendientes.length,
    atendidas: atendidas.length,
    vencidasSinAtender,
    porcentajeAtencion: inPeriod.length ? round1((atendidas.length / inPeriod.length) * 100) : null,
    tiempoPromedioAtencionDias: tiempoPromedio,
    renovaciones: {
      renovados,
      vencidos,
      tasaRenovacion: cierre ? round1((renovados / cierre) * 100) : null,
    },
    porMes,
    alerts: rows,
  };
}

module.exports = {
  OPEN_STAGES,
  parseDateRange,
  buildSalesReport,
  buildMaintenanceReport,
  buildActiveOpportunitiesReport,
  buildAlertsReport,
};
