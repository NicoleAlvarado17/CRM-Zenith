// Generador de datos de demostracion realistas para CRM Zenith (T-06).
// Produce clientes, oportunidades, contratos, alertas y bitacoras con nombres,
// telefonos, montos (colones) y fechas verosimiles repartidas en los ultimos
// 12 meses. Es determinista: la misma semilla produce siempre los mismos datos,
// lo que permite repetir pruebas de rendimiento y comparar resultados.
// Se usa tanto en el seed de la base de datos (seedDemo.js) como en las pruebas.

const DAY_MS = 24 * 60 * 60 * 1000;
const DEMO_EMAIL_SUFFIX = ".test"; // dominio reservado: nunca corresponde a un correo real

const SERVICE_TYPES = ["Pagina Web", "Sistema a la Medida", "Codigo QR", "Hosting", "Mantenimiento"];
const STAGES = ["Contacto Inicial", "Cotizado", "En Negociacion", "Ganado", "Perdido"];

// Rango de montos (colones) por tipo de servicio
const AMOUNT_RANGE = {
  "Pagina Web": [350000, 1200000],
  "Sistema a la Medida": [2500000, 9000000],
  "Codigo QR": [60000, 180000],
  Hosting: [90000, 300000],
  Mantenimiento: [45000, 250000],
};

const BUSINESS_KINDS = [
  ["Retail", "Ferreteria"],
  ["Retail", "Libreria"],
  ["Salud", "Clinica Dental"],
  ["Hoteleria", "Hotel"],
  ["Alimentos", "Panaderia"],
  ["Alimentos", "Restaurante"],
  ["Agro", "Agroexportadora"],
  ["Servicios", "Taller Mecanico"],
  ["Educacion", "Academia"],
  ["Transporte", "Transportes"],
  ["Construccion", "Constructora"],
  ["Belleza", "Salon de Belleza"],
];
const PLACE_NAMES = [
  "Los Volcanes", "La Esperanza", "Pura Vida", "Valle Central", "San Rafael", "Monteverde",
  "Arenal", "Tortuguero", "Cartago", "Escazu", "Heredia", "Alajuela", "Liberia", "Turrialba",
  "Orotina", "Zarcero", "San Carlos", "Irazu", "Chirripo", "Tarcoles",
];
const FIRST_NAMES = [
  "Maria", "Jose", "Ana", "Luis", "Carmen", "Carlos", "Laura", "Andres", "Daniela", "Diego",
  "Fernanda", "Jorge", "Paola", "Roberto", "Sofia", "Mauricio", "Karla", "Esteban", "Gabriela", "Ricardo",
];
const LAST_NAMES = [
  "Rojas", "Mora", "Jimenez", "Vargas", "Solano", "Araya", "Chaves", "Quesada", "Campos", "Alfaro",
  "Salazar", "Brenes", "Calderon", "Umana", "Villalobos", "Cordero", "Barrantes", "Zuniga", "Segura", "Fallas",
];
const CONTRACT_SERVICES = [
  "Mantenimiento preventivo mensual",
  "Soporte tecnico anual",
  "Hosting administrado",
  "Actualizacion de sitio web",
  "Monitoreo de servidor",
];
const OPPORTUNITY_TITLES = {
  "Pagina Web": ["Sitio web corporativo", "Rediseno de sitio web", "Tienda en linea"],
  "Sistema a la Medida": ["Sistema de inventario", "Sistema de citas", "Sistema de facturacion"],
  "Codigo QR": ["Menu digital con codigo QR", "Codigos QR para catalogo"],
  Hosting: ["Hosting anual", "Migracion de hosting"],
  Mantenimiento: ["Plan de mantenimiento anual", "Soporte tecnico mensual"],
};
const BITACORA_TEXT = {
  Reunion: ["Reunion de seguimiento sobre el avance del proyecto.", "Reunion para levantar requerimientos con el equipo del cliente."],
  Llamada: ["Llamada para confirmar la fecha de entrega.", "Llamada de soporte por una consulta del cliente."],
  Correo: ["Se envio la cotizacion actualizada por correo.", "Se respondio una consulta sobre el contrato."],
  Requerimiento: ["El cliente solicita un ajuste en el formulario de contacto.", "El cliente pide agregar un nuevo reporte."],
  Otro: ["Se actualizaron los datos de contacto del cliente."],
};

// Generador pseudoaleatorio con semilla (mulberry32)
function createRng(seed) {
  let a = seed >>> 0;
  return function rng() {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const slugify = (text) =>
  text
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");

function generateDemoDataset({ seed = 2026, clients: clientCount = 60, now = new Date() } = {}) {
  const rng = createRng(seed);
  const pick = (list) => list[Math.floor(rng() * list.length)];
  const between = (min, max) => min + Math.floor(rng() * (max - min + 1));
  const digits = (n) => Array.from({ length: n }, () => between(0, 9)).join("");
  const daysAgo = (n) => new Date(now.getTime() - n * DAY_MS);
  const daysFrom = (date, n) => new Date(date.getTime() + n * DAY_MS);
  const clamp = (date) => (date > now ? new Date(now) : date);

  // ---- Clientes (nombres unicos)
  const combos = [];
  for (const [type, kind] of BUSINESS_KINDS) for (const place of PLACE_NAMES) combos.push({ type, name: `${kind} ${place}` });
  for (let i = combos.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [combos[i], combos[j]] = [combos[j], combos[i]];
  }
  const clients = [];
  for (let i = 0; i < clientCount; i++) {
    const base = combos[i % combos.length];
    const name = i < combos.length ? base.name : `${base.name} ${Math.floor(i / combos.length) + 1}`;
    const createdAt = daysAgo(between(30, 400));
    const services = [...SERVICE_TYPES].filter(() => rng() < 0.4);
    clients.push({
      name,
      contactName: `${pick(FIRST_NAMES)} ${pick(LAST_NAMES)} ${pick(LAST_NAMES)}`,
      email: `contacto@${slugify(name)}${DEMO_EMAIL_SUFFIX}`,
      phone: `${pick(["2", "6", "8"])}${digits(3)}-${digits(4)}`,
      businessType: base.type,
      servicesContracted: services.length ? services : ["Hosting"],
      notes: "Cliente de demostracion generado automaticamente.",
      createdAt,
      updatedAt: createdAt,
    });
  }

  // ---- Oportunidades (2 a 4 por cliente aprox.)
  const stageWeights = [
    ["Contacto Inicial", 0.2], ["Cotizado", 0.2], ["En Negociacion", 0.15], ["Ganado", 0.3], ["Perdido", 0.15],
  ];
  const pickStage = () => {
    let r = rng();
    for (const [stage, w] of stageWeights) {
      if (r < w) return stage;
      r -= w;
    }
    return "Perdido";
  };
  const opportunities = [];
  clients.forEach((client, clientIndex) => {
    const n = between(1, 4);
    for (let k = 0; k < n; k++) {
      const serviceType = pick(SERVICE_TYPES);
      const [min, max] = AMOUNT_RANGE[serviceType];
      const amount = Math.round(between(min, max) / 5000) * 5000;
      const stage = pickStage();
      const createdAt = daysAgo(between(5, 360));
      const path = ["Contacto Inicial", "Cotizado", "En Negociacion"];
      const reached = stage === "Ganado" || stage === "Perdido" ? [...path, stage] : path.slice(0, path.indexOf(stage) + 1);
      let cursor = createdAt;
      const history = reached.map((s, i) => {
        if (i > 0) cursor = clamp(daysFrom(cursor, between(2, 30)));
        return { stage: s, date: cursor };
      });
      opportunities.push({
        clientIndex,
        title: `${pick(OPPORTUNITY_TITLES[serviceType])} - ${client.name}`,
        serviceType,
        stage,
        amount,
        history,
        createdAt,
        updatedAt: history[history.length - 1].date,
      });
    }
  });

  // ---- Contratos de mantenimiento y sus alertas
  const contracts = [];
  const alerts = [];
  clients.forEach((client, clientIndex) => {
    const n = rng() < 0.8 ? (rng() < 0.25 ? 2 : 1) : 0;
    for (let k = 0; k < n; k++) {
      const service = pick(CONTRACT_SERVICES);
      const renewed = rng() < 0.35;
      let status;
      let dueDate;
      let alertDue = null;
      if (renewed) {
        status = "Renovado";
        dueDate = daysFrom(now, between(30, 300));
        alertDue = daysAgo(between(5, 120)); // vencimiento original que genero la alerta
      } else {
        const offset = between(-75, 150);
        dueDate = daysFrom(now, offset);
        status = offset < 0 ? "Vencido" : offset <= 15 ? "Por Vencer" : "Activo";
        if (status !== "Activo") alertDue = dueDate;
      }
      const startDate = daysFrom(dueDate, -365);
      const contractIndex = contracts.length;
      contracts.push({ clientIndex, service, startDate, dueDate, status, createdAt: startDate > now ? now : startDate, updatedAt: clamp(startDate) });

      if (alertDue) {
        const createdAt = daysFrom(alertDue, -15);
        const attended = status === "Renovado" ? true : status === "Vencido" ? rng() < 0.55 : rng() < 0.3;
        const updatedAt = attended ? clamp(daysFrom(createdAt, between(1, 12))) : createdAt;
        const daysLeft = Math.ceil((alertDue - createdAt) / DAY_MS);
        alerts.push({
          contractIndex,
          clientIndex,
          message: daysLeft >= 0 ? `El servicio "${service}" vence en ${daysLeft} dia(s).` : `El servicio "${service}" ya se encuentra vencido.`,
          dueDate: alertDue,
          status: attended ? "Atendida" : "Pendiente",
          createdAt,
          updatedAt,
        });
      }
    }
  });

  // ---- Bitacora tecnica (3 a 6 entradas por cliente)
  const bitacora = [];
  clients.forEach((client, clientIndex) => {
    const n = between(3, 6);
    for (let k = 0; k < n; k++) {
      const type = pick(Object.keys(BITACORA_TEXT));
      const createdAt = daysAgo(between(1, 300));
      bitacora.push({ clientIndex, type, description: pick(BITACORA_TEXT[type]), createdAt, updatedAt: createdAt });
    }
  });

  return { clients, opportunities, contracts, alerts, bitacora };
}

// Convierte el conjunto en documentos "como los devuelve Mongoose con populate":
// con _id y con el cliente (y contrato) embebidos. Sirve para las pruebas.
function toPopulated(dataset) {
  const clients = dataset.clients.map((c, i) => ({ ...c, _id: `cli${String(i).padStart(5, "0")}` }));
  const ref = (i) => ({ _id: clients[i]._id, name: clients[i].name });
  const contracts = dataset.contracts.map((c, i) => ({ ...c, _id: `con${String(i).padStart(5, "0")}`, client: ref(c.clientIndex) }));
  return {
    clients,
    contracts,
    opportunities: dataset.opportunities.map((o, i) => ({ ...o, _id: `opp${String(i).padStart(5, "0")}`, client: ref(o.clientIndex), assignedTo: null })),
    alerts: dataset.alerts.map((a, i) => ({
      ...a,
      _id: `ale${String(i).padStart(5, "0")}`,
      client: ref(a.clientIndex),
      contract: { _id: contracts[a.contractIndex]._id, service: contracts[a.contractIndex].service },
    })),
    bitacora: dataset.bitacora.map((b, i) => ({ ...b, _id: `bit${String(i).padStart(5, "0")}`, client: ref(b.clientIndex) })),
  };
}

module.exports = { generateDemoDataset, toPopulated, createRng, DEMO_EMAIL_SUFFIX, SERVICE_TYPES, STAGES };
