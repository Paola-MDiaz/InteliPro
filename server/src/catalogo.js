const express = require("express");
const { requiereSesion, requiereAccion } = require("./auth");

const POR_PAGINA = 8;

function escaparRegex(texto) {
  return texto.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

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
      const lista = await bd.collection("tienda").find({}).sort({ idTienda: 1 }).toArray();
      const ciudades = await bd.collection("ciudad").find({}).toArray();
      const nombreCiudad = new Map(ciudades.map(c => [c.idCiudad, c.nombre]));
      const tiendas = lista.map(t => ({ idTienda: t.idTienda, nombre: t.nombre, direccion: t.direccion, ciudad: nombreCiudad.get(t.idCiudad) }));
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

      const bd = await obtenerBd();
      // 1) Productos vigentes (con los filtros de categoría y búsqueda), 2) existencia de ESA tienda, 3) nombres de categoría
      const productos = await bd.collection("producto").find(filtro).sort({ idProducto: 1 }).toArray();
      const inventario = await bd.collection("inventario").find({ idTienda }).toArray();
      const categorias = await bd.collection("categoria").find({}).toArray();
      const existenciaDe = new Map(inventario.map(i => [i.idProducto, i.existencia]));
      const categoriaDe = new Map(categorias.map(c => [c.idCategoria, c.nombre]));

      // Se une en JavaScript: a cada producto se le agrega su existencia y su etiqueta
      let lista = productos.map(p => {
        const existencia = existenciaDe.has(p.idProducto) ? existenciaDe.get(p.idProducto) : 0;
        let etiqueta = "Disponible";
        if (existencia <= 0) etiqueta = "Agotado";
        else if (existencia <= p.stockMinimo) etiqueta = "Últimas piezas";
        return { idProducto: p.idProducto, nombre: p.nombre, descripcion: p.descripcion, precio: p.precio, idCategoria: p.idCategoria,
                 categoria: categoriaDe.get(p.idCategoria), imagenUrl: p.imagenUrl, existencia, etiqueta };
      });

      // Filtro opcional: solo disponibles (hay piezas) o solo agotados
      if (req.query.disponibilidad === "disponible") lista = lista.filter(p => p.existencia > 0);
      else if (req.query.disponibilidad === "agotado") lista = lista.filter(p => p.existencia <= 0);
      else if (req.query.disponibilidad !== undefined && req.query.disponibilidad !== "") {
        return res.status(400).json({ ok: false, error: "Disponibilidad no válida (usa disponible o agotado)" });
      }

      // Paginación
      const pagina = Math.max(1, parseInt(req.query.pagina, 10) || 1);
      const desde = (pagina - 1) * POR_PAGINA;
      res.json({ ok: true, pagina, porPagina: POR_PAGINA, total: lista.length, productos: lista.slice(desde, desde + POR_PAGINA) });
    } catch (e) { next(e); }
  });

  return router;
}

module.exports = { crearCatalogo };
