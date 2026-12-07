const express = require("express");
const { requiereSesion, requiereAccion } = require("./auth");
const { validarTarjeta } = require("./validarTarjeta");
const { registrarVenta } = require("./ventas");
const { puede } = require("./permisos");
const paypal = require("./paypal");
const { enviarRecibo } = require("./correo");
const crypto = require("crypto");

const NOMBRE_BANCO = process.env.BANCO_DB || "bancoSimulado";
const hashDeTarjeta = numero => crypto.createHash("sha256").update(String(numero).replace(/[\s-]/g, "")).digest("hex");

// Correo del cliente: se busca en la colección cliente; si no tiene, se usa el de la cuenta
async function correoDelCliente(bd, idCliente, respaldo) {
  const cliente = await bd.collection("cliente").findOne({ idCliente });
  return cliente && cliente.email ? cliente.email : respaldo;
}

const ID_FORMA_PAGO_TARJETA = 2;
const MAX_PRODUCTOS = 30;
const MAX_CANTIDAD = 99;
const centavos = x => Math.round(x * 100);
const pesos = c => c / 100;
const impuestoEnCentavos = subtotalCentavos => Math.round(subtotalCentavos * 43 / 1000);

let indiceListo = false;
async function asegurarIndice(bd) {
  if (indiceListo) return;
  await bd.collection("venta").createIndex({ claveEnvio: 1 }, { unique: true, sparse: true });
  indiceListo = true;
}

function folioDe(venta) {
  return (venta.comprobante && venta.comprobante.folio) || "V-" + String(venta.idVenta).padStart(6, "0");
}

function totalesDe(venta) {
  const subtotalC = centavos(venta.monto);
  const impuesto = venta.impuesto !== undefined ? venta.impuesto : pesos(impuestoEnCentavos(subtotalC));
  const total = venta.total !== undefined ? venta.total : pesos(subtotalC + centavos(impuesto));
  return { impuesto, total };
}

function puedeVer(usuario, venta) {
  if (usuario.rol === "cliente") return venta.idCliente === usuario.idCliente;
  if (puede(usuario.rol, "venta:ver-todas")) return true;
  if (puede(usuario.rol, "venta:ver-tienda")) return venta.idTienda === usuario.idTienda;
  return false;
}

async function armarComprobante(bd, venta) {
  const tienda = await bd.collection("tienda").findOne({ idTienda: venta.idTienda });
  const { impuesto, total } = totalesDe(venta);
  const comprobante = {
    idVenta: venta.idVenta,
    folio: folioDe(venta),
    fecha: new Date(venta.fechaVenta).toISOString(),
    tienda: tienda ? tienda.nombre : "Tienda " + venta.idTienda,
    cliente: venta.nombreCliente || "Cliente " + venta.idCliente,
    lineas: (venta.detalles || []).map(d => ({ idProducto: d.idProducto, nombre: d.nombreProducto || "Producto " + d.idProducto, cantidad: d.cantidad,
      precioUnitario: d.precioUnitario, subtotal: d.subtotal })),
    subtotal: venta.monto,
    impuesto,
    total
  };
  if (venta.pago) comprobante.pago = { marca: venta.pago.marca, last4: venta.pago.last4 };
  return comprobante;
}

function validarCuerpo(cuerpo) {
  if (!cuerpo || typeof cuerpo !== "object") return "Datos de compra no válidos";
  if (!Number.isInteger(cuerpo.idTienda) || cuerpo.idTienda < 1) return "Elige una tienda";
  if (typeof cuerpo.claveEnvio !== "string" || cuerpo.claveEnvio.length < 8 || cuerpo.claveEnvio.length > 64) return "Falta la clave de envío";
  if (!Array.isArray(cuerpo.productos) || cuerpo.productos.length === 0) return "El carrito está vacío";
  if (cuerpo.productos.length > MAX_PRODUCTOS) return "El carrito tiene demasiados productos";
  for (const p of cuerpo.productos) {
    if (!p || !Number.isInteger(p.idProducto) || !Number.isInteger(p.cantidad) || p.cantidad < 1 || p.cantidad > MAX_CANTIDAD) {
      return "Producto o cantidad no válidos en el carrito";
    }
  }
  return null;
}

async function calcularTotal(bd, productos) {
  const cantidades = new Map();
  for (const p of productos) cantidades.set(p.idProducto, (cantidades.get(p.idProducto) || 0) + p.cantidad);
  const existentes = await bd.collection("producto").find({ idProducto: { $in: [...cantidades.keys()] } }).toArray();
  let subtotalC = 0;
  for (const p of existentes) subtotalC += centavos(p.precio) * cantidades.get(p.idProducto);
  const impuestoC = impuestoEnCentavos(subtotalC);
  return { subtotalC, impuestoC, totalC: subtotalC + impuestoC };
}

// Monto que se cobra en PayPal. Si PAYPAL_MONTO_SIMBOLICO está definido (p. ej. 2), se cobra ese monto simbólico.
function montoPaypal(totalC) {
  const s = Number(process.env.PAYPAL_MONTO_SIMBOLICO);
  return s > 0 ? s : pesos(totalC);
}

function crearVentas(obtenerBd) {
  const router = express.Router();

  router.post("/pagos/paypal/orden", requiereSesion(obtenerBd), requiereAccion("venta:crear"), async (req, res, next) => {
    try {
      if (!paypal.configurado()) return res.status(503).json({ ok: false, error: "PayPal no está configurado en el servidor" });
      const falla = validarCuerpo({ ...req.body, claveEnvio: req.body && req.body.claveEnvio });
      if (falla) return res.status(400).json({ ok: false, error: falla });
      const bd = await obtenerBd();
      const { totalC } = await calcularTotal(bd, req.body.productos);
      const monto = montoPaypal(totalC);
      const orden = await paypal.crearOrden(monto, req.body.claveEnvio);
      res.json({ ok: true, orderId: orden.id, total: pesos(totalC), montoPaypal: monto });
    } catch (e) { next(e); }
  });

  router.post("/ventas", requiereSesion(obtenerBd), requiereAccion("venta:crear"), async (req, res, next) => {
    try {
      const falla = validarCuerpo(req.body);
      if (falla) return res.status(400).json({ ok: false, error: falla });
      if (!Number.isInteger(req.usuario.idCliente)) {
        return res.status(403).json({ ok: false, error: "Tu cuenta no está ligada a un cliente" });
      }
      const { idTienda, claveEnvio, productos, tarjeta, paypalOrderId } = req.body;
      const bd = await obtenerBd();
      await asegurarIndice(bd);

      const previa = await bd.collection("venta").findOne({ claveEnvio, idCliente: req.usuario.idCliente });
      if (previa) return res.json({ ok: true, repetida: true, comprobante: await armarComprobante(bd, previa) });

      const { subtotalC, impuestoC, totalC } = await calcularTotal(bd, productos);
      let pago, captura = null, tarjetaBanco = null;
      if (paypalOrderId !== undefined) {
        if (typeof paypalOrderId !== "string" || !paypal.configurado()) return res.status(400).json({ ok: false, error: "Pago con PayPal no válido" });
        captura = await paypal.capturarOrden(paypalOrderId);
        if (!captura.ok) return res.status(422).json({ ok: false, tipo: "paypal", error: "PayPal no completó el pago" + (captura.error ? ": " + captura.error : "") });
        if (captura.moneda !== "MXN" || Math.abs(captura.monto - montoPaypal(totalC)) > 0.001) {
          await paypal.reembolsar(captura.captureId);
          return res.status(422).json({ ok: false, tipo: "paypal", error: "El monto pagado no coincide con la compra; se reembolsó" });
        }
        pago = { ok: true, marca: "PayPal", last4: null };
      } else {
        pago = validarTarjeta(tarjeta);
        if (!pago.ok) return res.status(422).json({ ok: false, tipo: "tarjeta", error: pago.error });
        // El banco simulado: la tarjeta debe existir, ser de este cliente y estar vigente con esos datos
        const enBanco = await bd.client.db(NOMBRE_BANCO).collection("tarjetas").findOne({ numeroHash: hashDeTarjeta(tarjeta.numero) });
        if (!enBanco) return res.status(422).json({ ok: false, tipo: "tarjeta", error: "El banco no reconoce esta tarjeta" });
        if (enBanco.idCliente !== req.usuario.idCliente || enBanco.vencimiento !== tarjeta.vencimiento.trim()) {
          return res.status(422).json({ ok: false, tipo: "tarjeta", error: "Los datos no coinciden con el titular de la tarjeta" });
        }
        if (enBanco.saldoCentavos < totalC) {
          return res.status(422).json({ ok: false, tipo: "saldo", error: "Saldo insuficiente en la tarjeta" });
        }
        tarjetaBanco = { idTarjeta: enBanco._id };
      }

      const extra = {
        claveEnvio,
        impuesto: pesos(impuestoC),
        total: pesos(subtotalC + impuestoC),
        pago: { marca: pago.marca, last4: pago.last4, estado: "Aprobado", ...(captura ? { paypalCaptureId: captura.captureId, montoCobrado: captura.monto } : {}) }
      };

      let r;
      try {
        r = await registrarVenta(bd, {
          idCliente: req.usuario.idCliente, idTienda, idFormaPago: ID_FORMA_PAGO_TARJETA, canal: "En linea",
          productos: productos.map(p => ({ idProducto: p.idProducto, cantidad: p.cantidad })), extra, tarjetaBanco
        }, { cliente: bd.client });
      } catch (e) {
        if (captura) await paypal.reembolsar(captura.captureId);
        if (e && e.code === 11000) {
          const repetida = await bd.collection("venta").findOne({ claveEnvio, idCliente: req.usuario.idCliente });
          if (repetida) return res.json({ ok: true, repetida: true, comprobante: await armarComprobante(bd, repetida) });
        }
        throw e;
      }

      if (!r.ok) {
        if (captura) await paypal.reembolsar(captura.captureId);
        const existencia = r.errores.some(m => m.startsWith("Existencia insuficiente"));
        const saldo = r.errores.some(m => m.startsWith("Saldo insuficiente"));
        return res.status(422).json({ ok: false, tipo: existencia ? "existencia" : (saldo ? "saldo" : "validacion"), error: r.errores.join(". ") });
      }
      const comprobante = await armarComprobante(bd, r.venta);
      // El recibo por correo no bloquea ni cancela la compra si falla.
      const destino = await correoDelCliente(bd, req.usuario.idCliente, req.usuario.email);
      const correo = await enviarRecibo(destino, comprobante);
      res.status(201).json({ ok: true, comprobante, correo: correo.enviado, saldoRestante: r.saldoRestante });
    } catch (e) { next(e); }
  });

  router.get("/ventas/mias", requiereSesion(obtenerBd), requiereAccion("venta:ver-propias"), async (req, res, next) => {
    try {
      const bd = await obtenerBd();
      const ventas = await bd.collection("venta").find({ idCliente: req.usuario.idCliente }).sort({ idVenta: -1 }).limit(50).toArray();
      const tiendas = await bd.collection("tienda").find({}).toArray();
      const nombreDe = new Map(tiendas.map(t => [t.idTienda, t.nombre]));
      res.json({ ok: true, ventas: ventas.map(v => ({
        idVenta: v.idVenta, folio: folioDe(v), fecha: new Date(v.fechaVenta).toISOString(),
        tienda: nombreDe.get(v.idTienda) || "Tienda " + v.idTienda, total: totalesDe(v).total })) });
    } catch (e) { next(e); }
  });

  router.get("/ventas/:folio", requiereSesion(obtenerBd), async (req, res, next) => {
    try {
      if (!/^V-\d{6}$/.test(req.params.folio)) return res.status(400).json({ ok: false, error: "Folio no válido" });
      const bd = await obtenerBd();
      const venta = await bd.collection("venta").findOne({ idVenta: Number(req.params.folio.slice(2)) });
      if (!venta || !puedeVer(req.usuario, venta)) return res.status(404).json({ ok: false, error: "Comprobante no encontrado" });
      res.json({ ok: true, comprobante: await armarComprobante(bd, venta) });
    } catch (e) { next(e); }
  });

  // Reenvía el comprobante al correo del cliente de esa venta (botón "Enviar por correo")
  router.post("/ventas/:folio/correo", requiereSesion(obtenerBd), async (req, res, next) => {
    try {
      if (!/^V-\d{6}$/.test(req.params.folio)) return res.status(400).json({ ok: false, error: "Folio no válido" });
      const bd = await obtenerBd();
      const venta = await bd.collection("venta").findOne({ idVenta: Number(req.params.folio.slice(2)) });
      if (!venta || !puedeVer(req.usuario, venta)) return res.status(404).json({ ok: false, error: "Comprobante no encontrado" });
      const destino = await correoDelCliente(bd, venta.idCliente, null);
      const correo = await enviarRecibo(destino, await armarComprobante(bd, venta));
      if (!correo.enviado) return res.status(502).json({ ok: false, error: "No se pudo enviar el correo" });
      res.json({ ok: true, correo: true });
    } catch (e) { next(e); }
  });

  // Tarjeta del cliente en el banco simulado, con su saldo (para ver el saldo antes y después de comprar)
  router.get("/tarjetas/mia", requiereSesion(obtenerBd), requiereAccion("venta:crear"), async (req, res, next) => {
    try {
      const bd = await obtenerBd();
      const tarjetas = await bd.client.db(NOMBRE_BANCO).collection("tarjetas")
        .find({ idCliente: req.usuario.idCliente }, { projection: { _id: 0, marca: 1, last4: 1, titular: 1, vencimiento: 1, saldoCentavos: 1 } })
        .toArray();
      res.json({ ok: true, tarjetas: tarjetas.map(t => ({ marca: t.marca, last4: t.last4, titular: t.titular,
        vencimiento: t.vencimiento, saldo: t.saldoCentavos / 100 })) });
    } catch (e) { next(e); }
  });

  return router;
}

module.exports = { crearVentas, armarComprobante, impuestoEnCentavos };
