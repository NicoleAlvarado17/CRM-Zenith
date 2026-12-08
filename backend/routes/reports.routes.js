const express = require("express");
const router = express.Router();
const Opportunity = require("../models/Opportunity");
const MaintenanceContract = require("../models/MaintenanceContract");
const MaintenanceAlert = require("../models/MaintenanceAlert");
const { protect } = require("../middleware/auth");
const { checkRole } = require("../middleware/checkRole");
const {
  parseDateRange,
  buildSalesReport,
  buildMaintenanceReport,
  buildActiveOpportunitiesReport,
  buildAlertsReport,
} = require("../utils/reportBuilders");

router.use(protect);

const SERVICE_TYPES = ["Pagina Web", "Sistema a la Medida", "Codigo QR", "Hosting", "Mantenimiento"];

// Devuelve el rango de fechas del query string o responde 400 si es invalido
function readRange(req, res) {
  const range = parseDateRange(req.query);
  if (range.error) {
    res.status(400).json({ message: range.error });
    return null;
  }
  return range;
}

// GET /api/reports/alerts?from=&to= - HU-12: reporte de alertas y renovaciones
// Lo consultan el administrador y el tecnico (el mismo grupo que ve las alertas).
router.get("/alerts", checkRole("administrador", "tecnico"), async (req, res, next) => {
  try {
    const range = readRange(req, res);
    if (!range) return;

    const [alerts, contracts] = await Promise.all([
      MaintenanceAlert.find().populate("client", "name").populate("contract", "service").lean(),
      MaintenanceContract.find().select("status").lean(),
    ]);

    res.json(buildAlertsReport(alerts, contracts, new Date(), range));
  } catch (error) {
    next(error);
  }
});

// Los reportes de ventas, mantenimientos y oportunidades son exclusivos del
// rol gerencial/administrador.

// GET /api/reports/sales?from=&to=&serviceType= - HU-13: reporte de ventas
router.get("/sales", checkRole("administrador"), async (req, res, next) => {
  try {
    const range = readRange(req, res);
    if (!range) return;

    const { serviceType } = req.query;
    if (serviceType && !SERVICE_TYPES.includes(serviceType)) {
      return res.status(400).json({ message: "Tipo de servicio no valido" });
    }
    const extra = serviceType ? { serviceType } : {};

    const [won, lost] = await Promise.all([
      Opportunity.find({ stage: "Ganado", ...extra }).populate("client", "name").lean(),
      Opportunity.find({ stage: "Perdido", ...extra }).select("history updatedAt").lean(),
    ]);

    res.json(buildSalesReport(won, lost, range));
  } catch (error) {
    next(error);
  }
});

// GET /api/reports/maintenance - HU-14: reporte de mantenimientos
router.get("/maintenance", checkRole("administrador"), async (req, res, next) => {
  try {
    const contracts = await MaintenanceContract.find().populate("client", "name").lean();
    res.json(buildMaintenanceReport(contracts, new Date()));
  } catch (error) {
    next(error);
  }
});

// GET /api/reports/opportunities - HU-15: oportunidades activas
router.get("/opportunities", checkRole("administrador"), async (req, res, next) => {
  try {
    const { serviceType } = req.query;
    if (serviceType && !SERVICE_TYPES.includes(serviceType)) {
      return res.status(400).json({ message: "Tipo de servicio no valido" });
    }
    const extra = serviceType ? { serviceType } : {};

    const opportunities = await Opportunity.find({
      stage: { $nin: ["Ganado", "Perdido"] },
      ...extra,
    })
      .populate("client", "name")
      .populate("assignedTo", "name role")
      .lean();

    res.json(buildActiveOpportunitiesReport(opportunities));
  } catch (error) {
    next(error);
  }
});

module.exports = router;
