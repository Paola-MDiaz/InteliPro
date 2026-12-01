const POR_PAGINA = 8;

function escaparRegex(texto) {
  return texto.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}
const express = require("express");
const { requiereSesion, requiereAccion } = require("./auth");


function crearCatalogo(obtenerBd) {
  const router = express.Router();
  const permiso = [requiereSesion(obtenerBd), requiereAccion("catalogo:ver")];

  router.get("/categories", permiso, async (req, res, next) => {
    try {
      const bd = await obtenerBd();
      const categorias = await bd.collection("categoria")
        .find({}, { projection: { _id: 0, idCategoria: 1, nombre: 1 } })
        .sort({ idCategoria: 1 })
        .toArray();
      res.json({ ok: true, categorias });
    } catch (e) { next(e); }
  });

    router.get("/tiendas", permiso, async (req, res, next) => {
    try {
      const bd = await obtenerBd();
      const tiendas = await bd.collection("tienda").aggregate([
        { $lookup: { from: "ciudad", localField: "idCiudad", foreignField: "idCiudad", as: "ciudad" } },
        { $unwind: "$ciudad" },
        { $project: { _id: 0, idTienda: 1, nombre: 1, direccion: 1, ciudad: "$ciudad.nombre" } },
        { $sort: { idTienda: 1 } }
      ]).toArray();
      res.json({ ok: true, tiendas });
    } catch (e) { next(e); }
  });

    router.get("/productos", permiso, async (req, res, next) => {
    try {
      const idTienda = Number(req.query.idTienda || req.usuario.idTienda);
      if (!Number.isInteger(idTienda) || idTienda < 1) {
        return res.status(400).json({ ok: false, error: "Elige una tienda" });
      }
      const filtro = { activo: true };
      if (req.query.categoria) {
        const c = Number(req.query.categoria);
        if (!Number.isInteger(c)) return res.status(400).json({ ok: false, error: "Categoría no válida" });
        filtro.idCategoria = c;
      }
      if (typeof req.query.buscar === "string" && req.query.buscar.trim()) {
        filtro.nombre = { $regex: escaparRegex(req.query.buscar.trim().slice(0, 50)), $options: "i" };
      }
      const pagina = Math.max(1, parseInt(req.query.pagina, 10) || 1);

      const bd = await obtenerBd();
      const [r] = await bd.collection("producto").aggregate([
        { $match: filtro },
        { $lookup: { from: "categoria", localField: "idCategoria", foreignField: "idCategoria", as: "cat" } },
        { $lookup: {
            from: "inventario",
            let: { p: "$idProducto" },
            pipeline: [{ $match: { $expr: { $and: [{ $eq: ["$idProducto", "$$p"] }, { $eq: ["$idTienda", idTienda] }] } } }],
            as: "inv" } },
        { $addFields: {
            categoria: { $first: "$cat.nombre" },
            existencia: { $ifNull: [{ $first: "$inv.existencia" }, 0] } } },
        { $addFields: {
            etiqueta: { $switch: { branches: [
              { case: { $lte: ["$existencia", 0] }, then: "Agotado" },
              { case: { $lte: ["$existencia", "$stockMinimo"] }, then: "Últimas piezas" }
            ], default: "Disponible" } } } },
        { $sort: { idProducto: 1 } },
        { $facet: {
            total: [{ $count: "n" }],
            productos: [
              { $skip: (pagina - 1) * POR_PAGINA },
              { $limit: POR_PAGINA },
              { $project: { _id: 0, idProducto: 1, nombre: 1, descripcion: 1, precio: 1, idCategoria: 1,
                            categoria: 1, imagenUrl: 1, existencia: 1, etiqueta: 1 } }
            ] } }
      ]).toArray();

      res.json({ ok: true, pagina, porPagina: POR_PAGINA,
                 total: r.total.length ? r.total[0].n : 0, productos: r.productos });
    } catch (e) { next(e); }
  });

  return router;
}

module.exports = { crearCatalogo };