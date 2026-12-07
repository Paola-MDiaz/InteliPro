const express = require("express");
const { requiereSesion, requiereAccion } = require("./auth");
const { impuestoDeVenta, comisionDe } = require("./estadisticas");

const ANIOS = [2024, 2025, 2026, 2027];
const centavos = x => Math.round(x * 100);
const pesos = c => c / 100;

function leerEntero(valor, min, max) {
  if (valor === undefined || valor === "") return { valor: null };
  if (typeof valor !== "string" || !/^\d{1,6}$/.test(valor)) return { error: true };
  const n = Number(valor);
  return n < min || n > max ? { error: true } : { valor: n };
}

function crearDashboard(obtenerBd) {
  const router = express.Router();

  router.get("/dashboard", requiereSesion(obtenerBd), requiereAccion("dashboard:ver"), async (req, res, next) => {
    try {
      const u = req.usuario;
      const q = req.query;
      const lecturas = {
        anio: leerEntero(q.anio, ANIOS[0], ANIOS[ANIOS.length - 1]),
        trimestre: leerEntero(q.trimestre, 1, 4),
        idCategoria: leerEntero(q.idCategoria, 1, 999999),
        idTienda: leerEntero(q.idTienda, 1, 999999),
        idEmpleado: leerEntero(q.idEmpleado, 1, 999999),
        idFormaPago: leerEntero(q.idFormaPago, 1, 999999)
      };
      for (const [nombre, l] of Object.entries(lecturas)) {
        if (l.error) return res.status(400).json({ ok: false, error: "Filtro no válido: " + nombre });
      }
      if (lecturas.anio.valor === null) return res.status(400).json({ ok: false, error: "Falta el año" });
      const anio = lecturas.anio.valor;
      const trimestre = lecturas.trimestre.valor;
      const idCategoria = lecturas.idCategoria.valor;
      const idFormaPago = lecturas.idFormaPago.valor;

      let alcance, idTienda = lecturas.idTienda.valor, idEmpleado = lecturas.idEmpleado.valor, idCliente = null;
      if (u.rol === "cliente") { alcance = "cliente"; idCliente = u.idCliente; idEmpleado = null; }
      else if (u.rol === "vendedor") { alcance = "vendedor"; idTienda = u.idTienda; idEmpleado = u.idEmpleado; }
      else if (u.rol === "gerente") { alcance = "tienda"; idTienda = u.idTienda; }
      else { alcance = "global"; }
      if (alcance !== "cliente" && !Number.isInteger(idTienda) && alcance !== "global") {
        return res.status(403).json({ ok: false, error: "Tu cuenta no tiene tienda asignada" });
      }
      if (alcance === "cliente" && !Number.isInteger(idCliente)) {
        return res.status(403).json({ ok: false, error: "Tu cuenta no está ligada a un cliente" });
      }

      const inicio = new Date(Date.UTC(anio, trimestre ? (trimestre - 1) * 3 : 0, 1));
      const fin = new Date(Date.UTC(anio, trimestre ? trimestre * 3 : 12, 1));
      const filtroVenta = { fechaVenta: { $gte: inicio, $lt: fin } };
      if (idCliente !== null) filtroVenta.idCliente = idCliente;
      if (idTienda !== null) filtroVenta.idTienda = idTienda;
      if (idEmpleado !== null) filtroVenta.idEmpleado = idEmpleado;
      if (idFormaPago !== null) filtroVenta.idFormaPago = idFormaPago;

      const bd = await obtenerBd();
      const [categorias, productos, tiendas, ciudades, empleados, formasPago] = await Promise.all([
        bd.collection("categoria").find({}).sort({ idCategoria: 1 }).toArray(),
        bd.collection("producto").find({}).toArray(),
        bd.collection("tienda").find({}).sort({ idTienda: 1 }).toArray(),
        bd.collection("ciudad").find({}).toArray(),
        bd.collection("empleado").find({}).sort({ idEmpleado: 1 }).toArray(),
        bd.collection("formaPago").find({}).sort({ idFormaPago: 1 }).toArray()
      ]);

      // Etapas comunes: filtrar ventas, separar cada línea de detalle y, si hay categoría, dejar solo sus productos
      const etapas = [{ $match: filtroVenta }, { $unwind: "$detalles" }];
      if (idCategoria !== null) {
        const idsDeLaCategoria = productos.filter(p => p.idCategoria === idCategoria).map(p => p.idProducto);
        etapas.push({ $match: { "detalles.idProducto": { $in: idsDeLaCategoria } } });
      }
      // Una fila por venta (suma de sus líneas) y una fila por producto
      const [ventasAgrupadas, productosAgrupados] = await Promise.all([
        bd.collection("venta").aggregate([...etapas,
          { $group: { _id: { idVenta: "$idVenta", idTienda: "$idTienda", idEmpleado: "$idEmpleado", idFormaPago: "$idFormaPago", fecha: "$fechaVenta" },
                      monto: { $sum: "$detalles.subtotal" } } },
          { $sort: { "_id.idVenta": 1 } }
        ]).toArray(),
        bd.collection("venta").aggregate([...etapas,
          { $group: { _id: "$detalles.idProducto", monto: { $sum: "$detalles.subtotal" }, unidades: { $sum: "$detalles.cantidad" } } }
        ]).toArray()
      ]);
      // Ventas por categoría: se arma sumando los productos de cada categoría
      const categoriaDeProducto = new Map(productos.map(p => [p.idProducto, p.idCategoria]));
      const porCategoriaMap = new Map();
      for (const x of productosAgrupados) {
        const cat = categoriaDeProducto.get(x._id);
        const g = porCategoriaMap.get(cat) || { monto: 0, unidades: 0 };
        g.monto += centavos(x.monto); g.unidades += x.unidades;
        porCategoriaMap.set(cat, g);
      }
      const r = { porCategoria: [...porCategoriaMap.entries()].map(([cat, g]) => ({ _id: cat, monto: pesos(g.monto), unidades: g.unidades })),
                  porProducto: productosAgrupados };

      const nombreCategoria = new Map(categorias.map(c => [c.idCategoria, c.nombre]));
      const nombreProducto = new Map(productos.map(p => [p.idProducto, p.nombre]));
      const nombreTienda = new Map(tiendas.map(t => [t.idTienda, t.nombre]));
      const nombreEmpleado = new Map(empleados.map(e => [e.idEmpleado, e.nombre + " " + e.apellidos]));
      const nombrePago = new Map(formasPago.map(f => [f.idFormaPago, f.nombre]));
      const zonaDe = new Map(ciudades.map(c => [c.idCiudad, c.zona]));
      const porcentajeDeTienda = new Map(tiendas.map(t => [t.idTienda, zonaDe.get(t.idCiudad) ? zonaDe.get(t.idCiudad).porcentaje : 0]));

      const filas = ventasAgrupadas.map(v => ({
        idVenta: v._id.idVenta, montoC: centavos(v.monto), idTienda: v._id.idTienda,
        idEmpleado: v._id.idEmpleado === undefined ? null : v._id.idEmpleado, idFormaPago: v._id.idFormaPago,
        mes: new Date(v._id.fecha).getUTCMonth() + 1 }));
      const totalC = filas.reduce((s, f) => s + f.montoC, 0);
      const n = filas.length;

      const impuestoPorVenta = filas.map(f => ({ idVenta: f.idVenta, monto: pesos(f.montoC), impuesto: impuestoDeVenta(pesos(f.montoC)) }));
      const impuestoTotalC = impuestoPorVenta.reduce((s, l) => s + centavos(l.impuesto), 0);

      const agrupar = (clave, extra) => {
        const m = new Map();
        for (const f of filas) {
          const k = clave(f);
          if (k === null || k === undefined) continue;
          const g = m.get(k) || { montoC: 0, cantidadVentas: 0 };
          g.montoC += f.montoC; g.cantidadVentas += 1;
          m.set(k, g);
        }
        return [...m.entries()].sort((a, b) => a[0] - b[0]).map(([k, g]) => ({ ...extra(k), monto: pesos(g.montoC), cantidadVentas: g.cantidadVentas }));
      };

      const porMes = Array.from({ length: 12 }, (_, i) => {
        const delMes = filas.filter(f => f.mes === i + 1);
        return { mes: i + 1, monto: pesos(delMes.reduce((s, f) => s + f.montoC, 0)), cantidadVentas: delMes.length };
      });
      const porSucursal = agrupar(f => f.idTienda, k => ({ idTienda: k, nombre: nombreTienda.get(k) || "Tienda " + k }));
      const porMetodoPago = agrupar(f => f.idFormaPago, k => ({ idFormaPago: k, nombre: nombrePago.get(k) || "Forma de pago " + k }));
      const porCategoria = (r ? r.porCategoria : []).map(c => ({ idCategoria: c._id, nombre: nombreCategoria.get(c._id) || "Sin categoría",
        monto: pesos(centavos(c.monto)), unidades: c.unidades })).sort((a, b) => a.idCategoria - b.idCategoria);

      const lista = (r ? r.porProducto : []).map(p => ({ idProducto: p._id, nombre: nombreProducto.get(p._id) || "Producto " + p._id,
        unidades: p.unidades, monto: pesos(centavos(p.monto)) }));
      const maxU = lista.length ? Math.max(...lista.map(p => p.unidades)) : 0;
      const minU = lista.length ? Math.min(...lista.map(p => p.unidades)) : 0;
      const elegir = unidades => lista.filter(p => p.unidades === unidades).sort((a, b) => a.idProducto - b.idProducto)[0];
      const topProductos = [...lista].sort((a, b) => b.unidades - a.unidades || a.idProducto - b.idProducto).slice(0, 5);

      let comisiones = [];
      let comisionTotal = null;
      if (alcance !== "cliente") {
        const porVendedor = new Map();
        for (const f of filas) {
          if (f.idEmpleado === null) continue;
          const g = porVendedor.get(f.idEmpleado) || { montoC: 0, ventas: 0, idTienda: f.idTienda };
          g.montoC += f.montoC; g.ventas += 1;
          porVendedor.set(f.idEmpleado, g);
        }
        comisiones = [...porVendedor.entries()].sort((a, b) => a[0] - b[0]).map(([id, g]) => {
          const porcentaje = porcentajeDeTienda.get(g.idTienda) || 0;
          return { idEmpleado: id, nombre: nombreEmpleado.get(id) || "(sin datos)", idTienda: g.idTienda, ventas: g.ventas,
                   monto: pesos(g.montoC), porcentaje, comision: comisionDe(pesos(g.montoC), porcentaje) };
        });
        comisionTotal = pesos(comisiones.reduce((s, c) => s + centavos(c.comision), 0));
      }

      const sucursalesPermitidas = (alcance === "global" || alcance === "cliente") ? tiendas : tiendas.filter(t => t.idTienda === idTienda);
      const vendedoresPermitidos = alcance === "global" ? empleados.filter(e => e.esVendedor)
        : alcance === "tienda" ? empleados.filter(e => e.esVendedor && e.idTienda === idTienda) : [];

      res.json({
        ok: true, rol: u.rol, alcance,
        filtros: { anio, trimestre, idCategoria, idTienda: alcance === "cliente" ? lecturas.idTienda.valor : idTienda,
                   idEmpleado: alcance === "global" || alcance === "tienda" ? idEmpleado : (alcance === "vendedor" ? idEmpleado : null), idFormaPago },
        habilitados: { anio: true, trimestre: true, categoria: true, sucursal: alcance === "global" || alcance === "cliente",
                       vendedor: alcance === "global" || alcance === "tienda", metodoPago: true },
        opciones: {
          anios: ANIOS, trimestres: [1, 2, 3, 4],
          categorias: categorias.map(c => ({ idCategoria: c.idCategoria, nombre: c.nombre })),
          sucursales: sucursalesPermitidas.map(t => ({ idTienda: t.idTienda, nombre: t.nombre })),
          vendedores: vendedoresPermitidos.map(e => ({ idEmpleado: e.idEmpleado, nombre: e.nombre + " " + e.apellidos, idTienda: e.idTienda })),
          metodosPago: formasPago.map(f => ({ idFormaPago: f.idFormaPago, nombre: f.nombre }))
        },
        kpis: { montoTotal: pesos(totalC), cantidadVentas: n, ticketPromedio: n ? pesos(Math.round(totalC / n)) : 0,
                impuestoTotal: pesos(impuestoTotalC), comisionTotal },
        ventaMayor: n ? pesos(Math.max(...filas.map(f => f.montoC))) : null,
        ventaMenor: n ? pesos(Math.min(...filas.map(f => f.montoC))) : null,
        porMes, porCategoria, porSucursal, porMetodoPago, topProductos,
        productoMasVendido: lista.length ? elegir(maxU) : null,
        productoMenosVendido: lista.length ? elegir(minU) : null,
        comisiones,
        impuestoPorVenta: impuestoPorVenta.slice(-200)
      });
    } catch (e) { next(e); }
  });

  return router;
}

module.exports = { crearDashboard };
