// =====================================================================
// estadisticas.js - REQUERIMIENTO 8
// Genera la información estadística de cada tienda para un periodo y la guarda en la colección
// estadisticas (un documento por tienda y periodo):
//   - monto de venta global                 - cantidad de ventas        - promedio de venta
//   - comisión a pagar a los vendedores (% distinto según la zona de la tienda)
//   - impuesto (4.3 %) por cada venta y total
//   - producto más vendido y menos vendido  - monto de ventas por categoría
// Además guarda la venta mayor y menor del periodo ($max y $min).
// Los importes se calculan en centavos (enteros) para evitar errores de redondeo.
// opciones.idTienda (opcional): genera y reemplaza solo la estadística de esa tienda.
// =====================================================================

const TASA_IMPUESTO_CENTESIMAS = 43;   // 4.3 % = 43 / 1000

const centavos = x => Math.round(x * 100);
const pesos = c => c / 100;

// Impuesto de una venta: monto x 4.3 %, redondeado a centavos
function impuestoDeVenta(monto) {
  return pesos(Math.round(centavos(monto) * TASA_IMPUESTO_CENTESIMAS / 1000));
}
// Comisión: monto x porcentaje de la zona, redondeada a centavos
function comisionDe(monto, porcentaje) {
  return pesos(Math.round(centavos(monto) * Math.round(porcentaje * 100) / 10000));
}

// Periodos de un año: Anual (1), Trimestral (4) o Mensual (12)
function periodosDelAnio(tipo, anio) {
  const pasos = { "Anual": 12, "Trimestral": 3, "Mensual": 1 }[tipo];
  if (!pasos) throw new Error("Tipo de periodo no válido: " + tipo + " (usa Anual, Trimestral o Mensual)");
  const periodos = [];
  for (let m = 0; m < 12; m += pasos) {
    const nombre = tipo === "Anual" ? String(anio) : (tipo === "Trimestral" ? "T" + (m / 3 + 1) + " " + anio : String(m + 1).padStart(2, "0") + "/" + anio);
    periodos.push({ tipo, nombre, inicio: new Date(Date.UTC(anio, m, 1)), finExclusivo: new Date(Date.UTC(anio, m + pasos, 1)) });
  }
  return periodos;
}

async function generarEstadisticas(bd, periodo, opciones = {}) {
  const usuario = opciones.usuario || "desconocido";
  const rango = { $gte: periodo.inicio, $lt: periodo.finExclusivo };
  const ultimoDia = new Date(periodo.finExclusivo.getTime() - 86400000);

  let tiendas = await bd.collection("tienda").find({}).sort({ idTienda: 1 }).toArray();
  if (opciones.idTienda !== undefined) tiendas = tiendas.filter(t => t.idTienda === opciones.idTienda);
  const ciudades = await bd.collection("ciudad").find({}).toArray();
  const categorias = await bd.collection("categoria").find({}).toArray();
  const productos = await bd.collection("producto").find({}).toArray();
  const empleados = await bd.collection("empleado").find({}).toArray();
  const formasPago = await bd.collection("formaPago").find({}).toArray();
  const zonaDe = new Map(ciudades.map(c => [c.idCiudad, c.zona]));
  const categoriaDe = new Map(categorias.map(c => [c.idCategoria, c.nombre]));
  const productoDe = new Map(productos.map(p => [p.idProducto, p]));
  const empleadoDe = new Map(empleados.map(e => [e.idEmpleado, e]));
  const formaPagoDe = new Map(formasPago.map(f => [f.idFormaPago, f.nombre]));

  // 1) Ventas por tienda: cantidad, monto, promedio, mayor y menor (aggregate con $sum, $avg, $max y $min)
  const porTienda = new Map((await bd.collection("venta").aggregate([
    { $match: { fechaVenta: rango } },
    { $group: { _id: "$idTienda", cantidadVentas: { $sum: 1 }, montoVentaGlobal: { $sum: "$monto" },
                promedioVenta: { $avg: "$monto" }, ventaMayor: { $max: "$monto" }, ventaMenor: { $min: "$monto" } } }
  ]).toArray()).map(r => [r._id, r]));

  // 2) Unidades y monto por producto en cada tienda, con el máximo y el mínimo de unidades por tienda
  const porProducto = new Map((await bd.collection("venta").aggregate([
    { $match: { fechaVenta: rango } },
    { $unwind: "$detalles" },
    { $group: { _id: { idTienda: "$idTienda", idProducto: "$detalles.idProducto" },
                unidades: { $sum: "$detalles.cantidad" }, monto: { $sum: "$detalles.subtotal" } } },
    { $group: { _id: "$_id.idTienda", maxUnidades: { $max: "$unidades" }, minUnidades: { $min: "$unidades" },
                productos: { $push: { idProducto: "$_id.idProducto", unidades: "$unidades", monto: "$monto" } } } }
  ]).toArray()).map(r => [r._id, r]));

  // 3) Ventas con vendedor, por tienda y vendedor (base de la comisión; las ventas en línea no llevan vendedor)
  const porVendedor = await bd.collection("venta").aggregate([
    { $match: { fechaVenta: rango, idEmpleado: { $ne: null } } },
    { $group: { _id: { idTienda: "$idTienda", idEmpleado: "$idEmpleado" }, ventas: { $sum: 1 }, monto: { $sum: "$monto" } } }
  ]).toArray();

  // 4) Ventas por tienda y forma de pago: cantidad y monto (estadística por método de pago)
  const porFormaPago = await bd.collection("venta").aggregate([
    { $match: { fechaVenta: rango } },
    { $group: { _id: { idTienda: "$idTienda", idFormaPago: "$idFormaPago" }, ventas: { $sum: 1 }, monto: { $sum: "$monto" } } }
  ]).toArray();

  // 5) Cada venta del periodo, para el impuesto por venta
  const ventas = await bd.collection("venta").find({ fechaVenta: rango }).sort({ idVenta: 1 }).toArray();

  const ahora = new Date();
  const documentos = [];
  for (const t of tiendas) {
    const v = porTienda.get(t.idTienda);
    const zona = zonaDe.get(t.idCiudad);
    const porcentaje = zona ? zona.porcentaje : 0;
    const doc = {
      periodo: { tipo: periodo.tipo, inicio: periodo.inicio, fin: ultimoDia },
      fechaGeneracion: ahora, usuario, idTienda: t.idTienda, nombreTienda: t.nombre,
      montoVentaGlobal: v ? pesos(centavos(v.montoVentaGlobal)) : 0,
      cantidadVentas: v ? v.cantidadVentas : 0,
      promedioVenta: v ? pesos(Math.round(centavos(v.montoVentaGlobal) / v.cantidadVentas)) : 0
    };
    if (v) { doc.ventaMayor = pesos(centavos(v.ventaMayor)); doc.ventaMenor = pesos(centavos(v.ventaMenor)); }

    // Comisión: monto de las ventas con vendedor x % de la zona de la tienda
    doc.porcentajeComision = porcentaje;
    const lineas = porVendedor.filter(x => x._id.idTienda === t.idTienda).sort((a, b) => a._id.idEmpleado - b._id.idEmpleado);
    doc.comisionPorVendedor = lineas.map(x => {
      const e = empleadoDe.get(x._id.idEmpleado);
      const monto = pesos(centavos(x.monto));
      return { idEmpleado: x._id.idEmpleado, nombre: e ? e.nombre + " " + e.apellidos : "(sin datos)", ventas: x.ventas, monto, comision: comisionDe(monto, porcentaje) };
    });
    doc.comisionVendedores = pesos(doc.comisionPorVendedor.reduce((s, l) => s + centavos(l.comision), 0));

    // Ventas por forma de pago (efectivo, tarjeta, etc.) en esta tienda
    doc.ventasPorFormaPago = porFormaPago.filter(x => x._id.idTienda === t.idTienda)
      .sort((a, b) => a._id.idFormaPago - b._id.idFormaPago)
      .map(x => ({ idFormaPago: x._id.idFormaPago, nombre: formaPagoDe.get(x._id.idFormaPago) || "Forma de pago " + x._id.idFormaPago,
                   ventas: x.ventas, monto: pesos(centavos(x.monto)) }));

    // Impuesto por cada venta y total de la tienda
    doc.impuestoPorVenta = ventas.filter(x => x.idTienda === t.idTienda)
      .map(x => ({ idVenta: x.idVenta, monto: x.monto, impuesto: impuestoDeVenta(x.monto) }));
    doc.impuestoTotal = pesos(doc.impuestoPorVenta.reduce((s, l) => s + centavos(l.impuesto), 0));

    // Producto más y menos vendido (por unidades; en empate, el de menor idProducto)
    const p = porProducto.get(t.idTienda);
    if (p) {
      const elegir = unidades => p.productos.filter(x => x.unidades === unidades).sort((a, b) => a.idProducto - b.idProducto)[0];
      const descripcion = x => ({ idProducto: x.idProducto, nombre: productoDe.has(x.idProducto) ? productoDe.get(x.idProducto).nombre : "(sin datos)", unidades: x.unidades });
      doc.productoMasVendido = descripcion(elegir(p.maxUnidades));
      doc.productoMenosVendido = descripcion(elegir(p.minUnidades));

      // Monto de ventas por categoría en esta tienda
      const porCat = new Map();
      for (const x of p.productos) {
        const idCat = productoDe.has(x.idProducto) ? productoDe.get(x.idProducto).idCategoria : 0;
        porCat.set(idCat, (porCat.get(idCat) || 0) + centavos(x.monto));
      }
      doc.ventasPorCategoria = [...porCat.entries()].sort((a, b) => a[0] - b[0])
        .map(([idCat, c]) => ({ idCategoria: idCat, nombre: categoriaDe.get(idCat) || "Sin categoría", monto: pesos(c) }));
    } else {
      doc.ventasPorCategoria = [];
    }
    documentos.push(doc);
  }

  // Si el periodo ya se había generado, se reemplaza (no se duplica). replaceOne con upsert es UNA operación
  // por tienda: o queda el documento nuevo o queda el anterior, nunca el periodo vacío.
  const col = bd.collection("estadisticas");
  for (const doc of documentos) {
    await col.replaceOne({ idTienda: doc.idTienda, "periodo.tipo": periodo.tipo, "periodo.inicio": periodo.inicio, "periodo.fin": ultimoDia },
                         doc, { upsert: true });
  }
  return { periodo, documentos };
}

module.exports = { generarEstadisticas, periodosDelAnio, impuestoDeVenta, comisionDe };

