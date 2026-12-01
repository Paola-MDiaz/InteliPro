require("dotenv").config();
const express = require("express");
const cookieParser = require("cookie-parser");
const { obtenerBd, cerrar, explicarError } = require("./db");
const { crearAuth } = require("./auth");
const { crearCatalogo } = require("./catalogo");
const { crearVentas } = require("./ventasRutas");
const { crearEstadisticas } = require("./estadisticasRutas");
const { crearDashboard } = require("./dashboardRutas");


function crearApp(bd = obtenerBd) {
  const app = express();
  app.disable("x-powered-by");
  app.use(express.json({ limit: "100kb" }));
  app.use(cookieParser());

  app.get("/api/salud", async (req, res) => {
    try {
      const base = await bd();
      await base.command({ ping: 1 });
      res.json({ ok: true, baseDeDatos: base.databaseName });
    } catch (e) {
      res.status(503).json({ ok: false, error: explicarError(e) });
    }
  });

  app.use("/api/auth", crearAuth(bd));
  app.use("/api", crearCatalogo(bd));
  app.use("/api", crearVentas(bd));
  app.use("/api", crearEstadisticas(bd));
  app.use("/api", crearDashboard(bd));

  app.use("/api", (req, res) => res.status(404).json({ ok: false, error: "Ruta no encontrada" }));
  app.use((err, req, res, next) => {
    if (err.type === "entity.parse.failed") return res.status(400).json({ ok: false, error: "El cuerpo de la petición no es un JSON válido" });
    console.error("Error:", err.message);
    res.status(500).json({ ok: false, error: "Error interno del servidor" });
  });
  return app;
}

if (require.main === module) {
  const puerto = Number(process.env.PORT || 3001);
  crearApp().listen(puerto, () => console.log("API de InteliPro escuchando en http://localhost:" + puerto));
  process.on("SIGINT", async () => { await cerrar(); process.exit(0); });
}

module.exports = { crearApp };
