// Carga de datos de demostracion realistas (T-06).
//
// Uso desde consola:   npm run seed:demo            (carga si aun no hay datos demo)
//                      npm run seed:demo -- --reset (borra los datos demo y los vuelve a crear)
// Uso en Render:       definir SEED_DEMO_ON_START=true (ver server.js); es idempotente.
//
// Todos los clientes demo usan correos con terminacion ".test" (dominio reservado que
// nunca existe en internet); asi se pueden identificar y borrar sin tocar datos reales.
const mongoose = require("mongoose");

const Client = require("../models/Client");
const Opportunity = require("../models/Opportunity");
const MaintenanceContract = require("../models/MaintenanceContract");
const MaintenanceAlert = require("../models/MaintenanceAlert");
const BitacoraEntry = require("../models/BitacoraEntry");
const { generateDemoDataset, DEMO_EMAIL_SUFFIX } = require("./demoData");

const DEMO_FILTER = { email: new RegExp(`${DEMO_EMAIL_SUFFIX.replace(".", "\\.")}$`, "i") };

// Borra unicamente los datos demo (clientes ".test" y todo lo que cuelga de ellos).
async function removeDemoData() {
  const demoClients = await Client.find(DEMO_FILTER).select("_id").lean();
  const ids = demoClients.map((c) => c._id);
  if (!ids.length) return 0;
  await Promise.all([
    Opportunity.deleteMany({ client: { $in: ids } }),
    MaintenanceContract.deleteMany({ client: { $in: ids } }),
    MaintenanceAlert.deleteMany({ client: { $in: ids } }),
    BitacoraEntry.deleteMany({ client: { $in: ids } }),
  ]);
  await Client.deleteMany({ _id: { $in: ids } });
  return ids.length;
}

// Inserta los datos con el driver nativo (collection.insertMany) para conservar
// exactamente las fechas generadas: con save() Mongoose reemplazaria createdAt/updatedAt
// por la fecha actual y los reportes historicos saldrian vacios.
async function seedDemoData({ users, reset = false, options = {} } = {}) {
  if (reset) {
    const removed = await removeDemoData();
    console.log(`[seed:demo] Datos demo anteriores eliminados (${removed} clientes).`);
  } else if (await Client.exists(DEMO_FILTER)) {
    console.log("[seed:demo] Ya existen datos de demostracion; no se vuelven a crear.");
    return { created: false };
  }

  const { admin, tecnico, comercial } = users;
  const fallbackUser = admin._id;
  const dataset = generateDemoDataset(options);
  const oid = () => new mongoose.Types.ObjectId();

  const clientIds = dataset.clients.map(oid);
  const contractIds = dataset.contracts.map(oid);
  const owners = [admin, comercial, tecnico].filter(Boolean).map((u) => u._id);

  const clientDocs = dataset.clients.map((c, i) => ({
    _id: clientIds[i],
    name: c.name,
    contactName: c.contactName,
    email: c.email,
    phone: c.phone,
    businessType: c.businessType,
    servicesContracted: c.servicesContracted,
    notes: c.notes,
    createdBy: fallbackUser,
    createdAt: c.createdAt,
    updatedAt: c.updatedAt,
    __v: 0,
  }));

  const salesUser = comercial ? comercial._id : fallbackUser;
  const opportunityDocs = dataset.opportunities.map((o) => ({
    client: clientIds[o.clientIndex],
    title: o.title,
    serviceType: o.serviceType,
    stage: o.stage,
    amount: o.amount,
    assignedTo: salesUser,
    history: o.history.map((h) => ({ _id: oid(), stage: h.stage, date: h.date, user: salesUser })),
    createdAt: o.createdAt,
    updatedAt: o.updatedAt,
    __v: 0,
  }));

  const contractDocs = dataset.contracts.map((c, i) => ({
    _id: contractIds[i],
    client: clientIds[c.clientIndex],
    service: c.service,
    startDate: c.startDate,
    dueDate: c.dueDate,
    status: c.status,
    createdAt: c.createdAt,
    updatedAt: c.updatedAt,
    __v: 0,
  }));

  const alertDocs = dataset.alerts.map((a) => ({
    contract: contractIds[a.contractIndex],
    client: clientIds[a.clientIndex],
    message: a.message,
    dueDate: a.dueDate,
    status: a.status,
    createdAt: a.createdAt,
    updatedAt: a.updatedAt,
    __v: 0,
  }));

  const bitacoraDocs = dataset.bitacora.map((b, i) => ({
    client: clientIds[b.clientIndex],
    user: owners[i % owners.length],
    type: b.type,
    description: b.description,
    attachments: [],
    createdAt: b.createdAt,
    updatedAt: b.updatedAt,
    __v: 0,
  }));

  await Client.collection.insertMany(clientDocs);
  await Opportunity.collection.insertMany(opportunityDocs);
  await MaintenanceContract.collection.insertMany(contractDocs);
  await MaintenanceAlert.collection.insertMany(alertDocs);
  await BitacoraEntry.collection.insertMany(bitacoraDocs);

  const summary = {
    created: true,
    clients: clientDocs.length,
    opportunities: opportunityDocs.length,
    contracts: contractDocs.length,
    alerts: alertDocs.length,
    bitacora: bitacoraDocs.length,
  };
  console.log("[seed:demo] Datos de demostracion creados:", summary);
  return summary;
}

// Punto de entrada de "npm run seed:demo"
async function main() {
  require("dotenv").config();
  const connectDB = require("../config/db");
  const { ensureUsers } = require("./seed");
  await connectDB();
  const users = await ensureUsers();
  await seedDemoData({ users, reset: process.argv.includes("--reset") });
  await mongoose.connection.close();
}

if (require.main === module) {
  main().catch((error) => {
    console.error("[seed:demo] Error:", error);
    process.exit(1);
  });
}

module.exports = { seedDemoData, removeDemoData, DEMO_FILTER };
