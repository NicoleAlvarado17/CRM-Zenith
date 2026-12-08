require("dotenv").config();
const connectDB = require("./config/db");
const checkMaintenanceAlerts = require("./utils/checkMaintenanceAlerts");
const app = require("./app");

// Conexion a la base de datos (MongoDB Atlas o local, ver seccion 4.1.1 del Documento de Arquitectura)
// Con SEED_DEMO_ON_START=true se cargan (una sola vez) los usuarios de ejemplo y los datos
// de demostracion; es la forma de poblar la base de pruebas en Render, que no ofrece consola
// en el plan gratuito. Con SEED_DEMO_RESET_ON_START=true ademas se borran los datos de
// demostracion anteriores y se vuelven a crear (usar una sola vez y volver a poner false).
connectDB().then(async () => {
  if (String(process.env.SEED_DEMO_ON_START).toLowerCase() !== "true") return;
  try {
    const { ensureUsers } = require("./utils/seed");
    const { seedDemoData } = require("./utils/seedDemo");
    const reset = String(process.env.SEED_DEMO_RESET_ON_START).toLowerCase() === "true";
    await seedDemoData({ users: await ensureUsers(), reset });
  } catch (e) {
    console.error("[seed:demo] No se pudieron cargar los datos de demostracion:", e.message);
  }
});

const PORT = process.env.PORT || 4000;

app.listen(PORT, () => {
  console.log(`CRM Zenith API corriendo en http://localhost:${PORT}`);

  // Genera alertas de mantenimiento automaticamente cada 6 horas (RF04 / HU-10)
  checkMaintenanceAlerts().catch((e) => console.error("Error al revisar alertas:", e.message));
  setInterval(() => {
    checkMaintenanceAlerts().catch((e) => console.error("Error al revisar alertas:", e.message));
  }, 6 * 60 * 60 * 1000);
});
