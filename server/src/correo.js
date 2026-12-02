// Envío del recibo de compra por correo (SMTP con nodemailer). Si no está configurado, no hace nada.
const nodemailer = require("nodemailer");

function configurado() { return !!(process.env.SMTP_HOST && process.env.SMTP_USER && process.env.SMTP_PASS); }

let transporte = null;
function obtenerTransporte() {
  if (!transporte) {
    const puerto = Number(process.env.SMTP_PORT) || 465;
    transporte = nodemailer.createTransport({
      host: process.env.SMTP_HOST, port: puerto, secure: puerto === 465,
      auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS }
    });
  }
  return transporte;
}

const esc = t => String(t).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
const mxn = n => "$" + Number(n).toLocaleString("es-MX", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

function armarCorreo(c) {
  const filas = c.lineas.map(l => `<tr><td>${esc(l.nombre)}</td><td align="center">${l.cantidad}</td><td align="right">${mxn(l.precioUnitario)}</td><td align="right">${mxn(l.subtotal)}</td></tr>`).join("");
  const pago = c.pago ? `<p>Pago: ${esc(c.pago.marca)}${c.pago.last4 ? " terminación " + esc(c.pago.last4) : ""}</p>` : "";
  const html = `<div style="font-family:Arial,sans-serif;max-width:560px">
<h2>Gracias por tu compra en InteliPro</h2>
<p>Folio: <b>${esc(c.folio)}</b><br>Fecha: ${esc(new Date(c.fecha).toLocaleString("es-MX", { timeZone: "America/Mexico_City" }))}<br>Tienda: ${esc(c.tienda)}</p>
<table width="100%" cellspacing="0" cellpadding="6" border="1" style="border-collapse:collapse">
<tr><th align="left">Producto</th><th>Cant.</th><th align="right">Precio</th><th align="right">Subtotal</th></tr>${filas}</table>
<p align="right">Subtotal: ${mxn(c.subtotal)}<br>IVA/Impuesto (4.3 %): ${mxn(c.impuesto)}<br><b>Total: ${mxn(c.total)}</b></p>${pago}
<p style="color:#666;font-size:12px">Este correo es un comprobante de tu compra.</p></div>`;
  const texto = `Gracias por tu compra en InteliPro\nFolio: ${c.folio}\nTienda: ${c.tienda}\n` +
    c.lineas.map(l => `- ${l.nombre} x${l.cantidad}: ${mxn(l.subtotal)}`).join("\n") + `\nTotal: ${mxn(c.total)}`;
  return { html, texto };
}

// Nunca lanza error: devuelve { enviado, motivo }.
async function enviarRecibo(destino, comprobante) {
  if (!configurado()) return { enviado: false, motivo: "SMTP no configurado" };
  if (typeof destino !== "string" || !destino.includes("@")) return { enviado: false, motivo: "Sin correo destino" };
  try {
    const { html, texto } = armarCorreo(comprobante);
    await obtenerTransporte().sendMail({
      from: process.env.SMTP_FROM || ("InteliPro <" + process.env.SMTP_USER + ">"),
      to: destino, subject: "Recibo de tu compra " + comprobante.folio, text: texto, html
    });
    return { enviado: true };
  } catch (e) {
    console.error("No se pudo enviar el recibo:", e.message);
    return { enviado: false, motivo: e.message };
  }
}

module.exports = { configurado, enviarRecibo, armarCorreo };