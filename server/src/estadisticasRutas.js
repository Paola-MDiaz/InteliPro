const express = require("express");
const { requiereSesion } = require("./auth");
const { puede } = require("./permisos");
const { generarEstadisticas, periodosDelAnio } = require("./estadisticas");

const ANIOS = [2024, 2025, 2026, 2027];

function leerAnio(valor) {
  const anio = Number(valor);
  return ANIOS.includes(anio) ? anio : null;
}


function tiendaObjetivo(usuario, pedida) {
  if (puede(usuario.rol, "estadisticas:ver-todas")) {
    const id = pedida === undefined || pedida === "" ? usuario.idTienda : Number(pedida);
    return Number.isInteger(id) && id >= 1 ? id : null;
  }
  return Number.isInteger(usuario.idTienda) ? usuario.idTienda : null;
}

function crearEstadisticas(obtenerBd) {
  const router = express.Router();
  const sesion = requiereSesion(obtenerBd);

  router.get("/estadisticas/anios", sesion, (req, res) => {
    res.json({ ok: true, anios: ANIOS });
  });

  router.get("/estadisticas", sesion, async (req, res, next) => {
    try {
      if (!puede(req.usuario.rol, "estadisticas:ver-tienda") && !puede(req.usuario.rol, "estadisticas:ver-todas")) {
        return res.status(403).json({ ok: false, error: "No tienes permiso para esta acción" });
      }
      const anio = leerAnio(req.query.anio);
      if (!anio) return res.status(400).json({ ok: false, error: "Año no válido" });
      const idTienda = tiendaObjetivo(req.usuario, req.query.idTienda);
      if (!idTienda) return res.status(400).json({ ok: false, error: "Tienda no válida" });

      const bd = await obtenerBd();
      const tienda = await bd.collection("tienda").findOne({ idTienda });
      if (!tienda) return res.status(404).json({ ok: false, error: "La tienda no existe" });

      const inicio = new Date(Date.UTC(anio, 0, 1));
      const fin = new Date(Date.UTC(anio + 1, 0, 1));
      const estadistica = await bd.collection("estadisticas").findOne(
        { idTienda, "periodo.tipo": "Anual", "periodo.inicio": inicio }, { projection: { _id: 0 } });

      const porMes = await bd.collection("venta").aggregate([
        { $match: { idTienda, fechaVenta: { $gte: inicio, $lt: fin } } },
        { $group: { _id: { $month: "$fechaVenta" }, monto: { $sum: "$monto" }, cantidadVentas: { $sum: 1 } } }
      ]).toArray();
      const meses = Array.from({ length: 12 }, (_, i) => {
        const m = porMes.find(x => x._id === i + 1);
        return { mes: i + 1, monto: m ? Math.round(m.monto * 100) / 100 : 0, cantidadVentas: m ? m.cantidadVentas : 0 };
      });

      res.json({ ok: true, anio, idTienda, nombreTienda: tienda.nombre, estadistica: estadistica || null, meses });
    } catch (e) { next(e); }
  });

  router.post("/estadisticas/generar", sesion, async (req, res, next) => {
    try {
      if (!puede(req.usuario.rol, "estadisticas:generar-tienda") && !puede(req.usuario.rol, "estadisticas:generar-todas")) {
        return res.status(403).json({ ok: false, error: "No tienes permiso para esta acción" });
      }
      const cuerpo = req.body || {};
      const anio = leerAnio(cuerpo.anio);
      if (!anio) return res.status(400).json({ ok: false, error: "Año no válido" });
      const idTienda = tiendaObjetivo(req.usuario, cuerpo.idTienda);
      if (!idTienda) return res.status(400).json({ ok: false, error: "Tienda no válida" });

      const bd = await obtenerBd();
      const tienda = await bd.collection("tienda").findOne({ idTienda });
      if (!tienda) return res.status(404).json({ ok: false, error: "La tienda no existe" });

      const r = await generarEstadisticas(bd, periodosDelAnio("Anual", anio)[0], { usuario: req.usuario.email, idTienda });
      const { _id, ...estadistica } = r.documentos[0];
      res.json({ ok: true, estadistica });
    } catch (e) { next(e); }
  });

  return router;
}

module.exports = { crearEstadisticas };
