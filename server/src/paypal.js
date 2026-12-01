// Cliente mínimo de PayPal Orders v2 (sandbox por defecto). Solo corre en el servidor.
const BASE = () => process.env.PAYPAL_BASE || "https://api-m.sandbox.paypal.com";
let token = null, vence = 0;

function configurado() { return !!(process.env.PAYPAL_CLIENT_ID && process.env.PAYPAL_CLIENT_SECRET); }

async function obtenerToken() {
  if (token && Date.now() < vence) return token;
  const basico = Buffer.from(process.env.PAYPAL_CLIENT_ID + ":" + process.env.PAYPAL_CLIENT_SECRET).toString("base64");
  const r = await fetch(BASE() + "/v1/oauth2/token", {
    method: "POST", headers: { Authorization: "Basic " + basico, "Content-Type": "application/x-www-form-urlencoded" },
    body: "grant_type=client_credentials"
  });
  const d = await r.json();
  if (!r.ok) throw new Error("PayPal rechazó las credenciales: " + (d.error_description || r.status));
  token = d.access_token; vence = Date.now() + (d.expires_in - 60) * 1000;
  return token;
}

async function llamar(ruta, cuerpo, extraHeaders) {
  const r = await fetch(BASE() + ruta, {
    method: "POST",
    headers: { Authorization: "Bearer " + await obtenerToken(), "Content-Type": "application/json", ...(extraHeaders || {}) },
    body: cuerpo ? JSON.stringify(cuerpo) : undefined
  });
  const d = await r.json().catch(() => ({}));
  return { ok: r.ok, estado: r.status, datos: d };
}

// monto en pesos (número). Devuelve { id }.
async function crearOrden(monto, referencia) {
  const r = await llamar("/v2/checkout/orders", {
    intent: "CAPTURE",
    purchase_units: [{ reference_id: referencia, description: "Compra InteliPro",
      amount: { currency_code: "MXN", value: monto.toFixed(2) } }]
  });
  if (!r.ok) throw new Error("PayPal no creó la orden: " + JSON.stringify(r.datos).slice(0, 200));
  return { id: r.datos.id };
}

// Captura una orden ya aprobada por el comprador. Devuelve { ok, captureId, monto, estado }.
async function capturarOrden(idOrden) {
  const r = await llamar("/v2/checkout/orders/" + encodeURIComponent(idOrden) + "/capture", null, { "PayPal-Request-Id": "cap-" + idOrden });
  if (!r.ok) return { ok: false, error: (r.datos.details && r.datos.details[0] && r.datos.details[0].issue) || "No se pudo capturar el pago" };
  const cap = r.datos.purchase_units && r.datos.purchase_units[0].payments && r.datos.purchase_units[0].payments.captures[0];
  if (!cap) return { ok: false, error: "PayPal no devolvió la captura" };
  return { ok: cap.status === "COMPLETED", captureId: cap.id, monto: Number(cap.amount.value), moneda: cap.amount.currency_code, estado: cap.status };
}

async function reembolsar(captureId) {
  const r = await llamar("/v2/payments/captures/" + encodeURIComponent(captureId) + "/refund", {});
  return r.ok;
}

module.exports = { configurado, crearOrden, capturarOrden, reembolsar };
