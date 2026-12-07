// =====================================================================
// ventas.js - REQUERIMIENTO 10
// Proceso de venta y emisión de comprobante, solicitado por un cliente EN LÍNEA o por un
// vendedor FÍSICO. Recibe un arreglo de productos solicitados y, en UNA SOLA TRANSACCIÓN:
//   1) descuenta la existencia de cada producto en la tienda (si alcanza),
//   2) toma el siguiente folio consecutivo (colección contadores),
//   3) registra la venta con su detalle y su comprobante,
//   4) guarda un movimiento de inventario por cada producto (histórico) y, si se paga con tarjeta del
//      banco simulado, descuenta el saldo de la tarjeta.
// Si algo falla (por ejemplo, un producto sin existencia), no se guarda NADA: ni el descuento
// de los demás productos ni el folio.
// =====================================================================

class ErrorDeVenta extends Error {}

// Base de datos aparte que simula al banco (colección tarjetas con el saldo de cada cliente)
const NOMBRE_BANCO = process.env.BANCO_DB || "bancoSimulado";

const centavos = x => Math.round(x * 100);
const pesos = c => c / 100;

// Folio de texto del comprobante: V-000028
function folioDeComprobante(idVenta) { return "V-" + String(idVenta).padStart(6, "0"); }

// datos = { idCliente, idTienda, idFormaPago, canal: "Fisico" | "En linea", idEmpleado (solo físicas),
//           productos: [ { idProducto, cantidad }, ... ],
//           extra: campos adicionales que se guardan en la venta (pago, impuesto, total, claveEnvio) }
async function registrarVenta(bd, datos, opciones = {}) {
  const clienteMongo = opciones.cliente || bd.client;
  const { idCliente, idTienda, idFormaPago, canal, idEmpleado } = datos;
  const errores = [];

  // ---------- 1) Validaciones (todavía no se escribe nada) ----------
  if (canal !== "Fisico" && canal !== "En linea") errores.push("El canal debe ser 'Fisico' o 'En linea'");
  if (!Array.isArray(datos.productos) || datos.productos.length === 0) {
    errores.push("Indica un arreglo con al menos un producto solicitado");
  } else {
    datos.productos.forEach((x, i) => {
      if (!x || !Number.isInteger(x.idProducto)) errores.push("productos[" + i + "]: idProducto no válido");
      if (!x || !Number.isInteger(x.cantidad) || x.cantidad < 1) errores.push("productos[" + i + "]: la cantidad debe ser un entero mayor o igual a 1");
    });
  }
  if (errores.length > 0) return { ok: false, errores };

  // Si un producto se repite en el arreglo, se suman sus cantidades
  const solicitados = new Map();
  for (const x of datos.productos) solicitados.set(x.idProducto, (solicitados.get(x.idProducto) || 0) + x.cantidad);

  const cliente = await bd.collection("cliente").findOne({ idCliente });
  if (!cliente || cliente.activo === false) errores.push("El cliente " + idCliente + " no existe o no está vigente");
  const tienda = await bd.collection("tienda").findOne({ idTienda });
  if (!tienda) errores.push("La tienda " + idTienda + " no existe");
  const formaPago = await bd.collection("formaPago").findOne({ idFormaPago });
  if (!formaPago) errores.push("La forma de pago " + idFormaPago + " no existe");

  let vendedor = null;
  const traeVendedor = idEmpleado !== undefined && idEmpleado !== null;
  if (canal === "Fisico") {
    if (!traeVendedor) errores.push("Una venta física requiere el vendedor (idEmpleado)");
    else {
      vendedor = await bd.collection("empleado").findOne({ idEmpleado });
      if (!vendedor || !vendedor.esVendedor || !vendedor.activo) errores.push("El empleado " + idEmpleado + " no es un vendedor activo");
      else if (vendedor.idTienda !== idTienda) errores.push("El vendedor " + idEmpleado + " no trabaja en la tienda " + idTienda);
    }
  } else if (canal === "En linea" && traeVendedor) {
    errores.push("Una venta en línea no lleva vendedor");
  }

  const productos = new Map();
  for (const idProducto of solicitados.keys()) {
    const p = await bd.collection("producto").findOne({ idProducto });
    if (!p || p.activo === false) errores.push("El producto " + idProducto + " no existe o no está vigente");
    else productos.set(idProducto, p);
  }
  if (errores.length > 0) return { ok: false, errores };

  // ---------- 2) Transacción: existencia + folio + venta ----------
  const sesion = clienteMongo.startSession();
  let resultado = null;
  try {
    await sesion.withTransaction(async () => {
      const ahora = new Date();
      const detalles = [];
      const movimientos = [];
      let totalCentavos = 0;

      for (const [idProducto, cantidad] of solicitados) {
        const p = productos.get(idProducto);
        // Descuenta SOLO si alcanza la existencia (la condición y el descuento son una sola operación).
        // findOneAndUpdate devuelve el documento ya descontado: de ahí sale la existencia "después".
        const r = await bd.collection("inventario").findOneAndUpdate(
          { idTienda, idProducto, existencia: { $gte: cantidad } },
          { $inc: { existencia: -cantidad }, $set: { fechaActualizacion: ahora } },
          { session: sesion, returnDocument: "after" });
        const inventario = r && r.value !== undefined ? r.value : r;
        if (!inventario) {
          const inv = await bd.collection("inventario").findOne({ idTienda, idProducto }, { session: sesion });
          throw new ErrorDeVenta("Existencia insuficiente de '" + p.nombre + "' en la tienda " + idTienda +
            ": se solicitan " + cantidad + " y hay " + (inv ? inv.existencia : 0));
        }
        movimientos.push({ idTienda, idProducto, tipo: "venta", cantidad: -cantidad,
                           existenciaAntes: inventario.existencia + cantidad, existenciaDespues: inventario.existencia, fecha: ahora });
        const subtotal = pesos(centavos(p.precio) * cantidad);
        totalCentavos += centavos(p.precio) * cantidad;
        detalles.push({ idDetalle: detalles.length + 1, idProducto, nombreProducto: p.nombre,
                        cantidad, precioUnitario: p.precio, subtotal });
      }

      // Pago con tarjeta del banco simulado: descuenta el saldo SOLO si alcanza (misma idea que la existencia)
      let saldoRestante = null;
      if (datos.tarjetaBanco) {
        const aCobrar = centavos(datos.extra.total);
        const t = await clienteMongo.db(NOMBRE_BANCO).collection("tarjetas").findOneAndUpdate(
          { _id: datos.tarjetaBanco.idTarjeta, saldoCentavos: { $gte: aCobrar } },
          { $inc: { saldoCentavos: -aCobrar } },
          { session: sesion, returnDocument: "after" });
        const tarjeta = t && t.value !== undefined ? t.value : t;
        if (!tarjeta) throw new ErrorDeVenta("Saldo insuficiente en la tarjeta");
        saldoRestante = pesos(tarjeta.saldoCentavos);
      }

      // Siguiente folio consecutivo (si la transacción se cancela, el folio también se revierte)
      const r = await bd.collection("contadores").findOneAndUpdate(
        { _id: "venta" }, { $inc: { seq: 1 } }, { upsert: true, returnDocument: "after", session: sesion });
      const idVenta = (r && r.value !== undefined ? r.value : r).seq;

      const venta = { ...(datos.extra || {}), idVenta, idCliente, nombreCliente: cliente.nombre + " " + cliente.apellidos,
        idTienda, idFormaPago, fechaVenta: ahora, monto: pesos(totalCentavos), canal, detalles,
        comprobante: { folio: folioDeComprobante(idVenta), fechaEmision: ahora } };
      if (canal === "Fisico") venta.idEmpleado = idEmpleado;
      await bd.collection("venta").insertOne(venta, { session: sesion });

      // Histórico de inventario: un movimiento por producto vendido, ligado al folio
      for (const m of movimientos) m.idVenta = idVenta;
      await bd.collection("movimientoInventario").insertMany(movimientos, { session: sesion });

      resultado = { venta, tienda, formaPago, vendedor, saldoRestante };
    });
  } catch (e) {
    if (e instanceof ErrorDeVenta) return { ok: false, errores: [e.message] };
    throw e;
  } finally {
    await sesion.endSession();
  }
  return { ok: true, venta: resultado.venta, saldoRestante: resultado.saldoRestante, comprobante: formatearComprobante(resultado) };
}

// Texto del comprobante para imprimir o mostrar al cliente
function formatearComprobante({ venta, tienda, formaPago, vendedor }) {
  const dinero = n => "$" + n.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const lineas = [];
  lineas.push("==============================================");
  lineas.push(" COMERCIALIZADORA INTELIPRO - COMPROBANTE DE VENTA");
  lineas.push("==============================================");
  lineas.push(" Folio:   " + venta.comprobante.folio + "   (venta " + venta.idVenta + ")");
  lineas.push(" Fecha:   " + venta.comprobante.fechaEmision.toISOString().replace("T", " ").slice(0, 19) + " UTC");
  lineas.push(" Tienda:  " + tienda.nombre + "  [" + (venta.canal === "Fisico" ? "venta física" : "venta en línea") + "]");
  lineas.push(" Cliente: " + venta.nombreCliente);
  if (vendedor) lineas.push(" Vendedor: " + vendedor.nombre + " " + vendedor.apellidos);
  lineas.push(" Pago:    " + formaPago.nombre);
  lineas.push("----------------------------------------------");
  for (const d of venta.detalles) {
    lineas.push(" " + String(d.cantidad).padStart(3) + " x " + d.nombreProducto + "  " + dinero(d.precioUnitario) + "  =  " + dinero(d.subtotal));
  }
  lineas.push("----------------------------------------------");
  lineas.push(" TOTAL: " + dinero(venta.monto));
  lineas.push("==============================================");
  return lineas.join("\n");
}

module.exports = { registrarVenta, formatearComprobante, folioDeComprobante };
