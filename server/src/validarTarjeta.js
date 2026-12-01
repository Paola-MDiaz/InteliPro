const PRUEBA_RECHAZADA = "4000000000000002";

function limpiar(numero) {
  return String(numero).replace(/[\s-]/g, "");
}

function pasaLuhn(numero) {
  let suma = 0;
  let duplicar = false;
  for (let i = numero.length - 1; i >= 0; i--) {
    let digito = Number(numero[i]);
    if (duplicar) {
      digito *= 2;
      if (digito > 9) digito -= 9;
    }
    suma += digito;
    duplicar = !duplicar;
  }
  return suma % 10 === 0;
}

function marcaDe(numero) {
  if (/^4/.test(numero)) return "Visa";
  if (/^(5[1-5]|2[2-7])/.test(numero)) return "Mastercard";
  if (/^3[47]/.test(numero)) return "American Express";
  return null;
}

function validarTarjeta(tarjeta, ahora = new Date()) {
  if (!tarjeta || typeof tarjeta !== "object") return { ok: false, error: "Captura los datos de la tarjeta" };
  const { numero, vencimiento, cvv, titular } = tarjeta;
  if (typeof numero !== "string" && typeof numero !== "number") return { ok: false, error: "Número de tarjeta no válido" };

  const num = limpiar(numero);
  if (!/^\d{15,16}$/.test(num)) return { ok: false, error: "Número de tarjeta no válido" };
  const marca = marcaDe(num);
  if (!marca) return { ok: false, error: "Solo se aceptan Visa, Mastercard y American Express" };
  const largo = marca === "American Express" ? 15 : 16;
  if (num.length !== largo || !pasaLuhn(num)) return { ok: false, error: "Número de tarjeta no válido" };

  const m = typeof vencimiento === "string" ? vencimiento.trim().match(/^(\d{2})\/(\d{2})$/) : null;
  if (!m) return { ok: false, error: "Vencimiento no válido, usa el formato MM/AA" };
  const mes = Number(m[1]);
  const anio = 2000 + Number(m[2]);
  if (mes < 1 || mes > 12) return { ok: false, error: "Vencimiento no válido, usa el formato MM/AA" };
  if (anio * 12 + mes < ahora.getFullYear() * 12 + (ahora.getMonth() + 1)) return { ok: false, error: "La tarjeta está vencida" };

  const largoCvv = marca === "American Express" ? 4 : 3;
  if (typeof cvv !== "string" || !new RegExp("^\\d{" + largoCvv + "}$").test(cvv)) return { ok: false, error: "CVV no válido" };

  if (typeof titular !== "string" || titular.trim().length < 3 || titular.length > 60) return { ok: false, error: "Escribe el nombre del titular" };

  if (num === PRUEBA_RECHAZADA) return { ok: false, error: "El banco rechazó la tarjeta (simulación)" };

  return { ok: true, marca, last4: num.slice(-4) };
}

module.exports = { validarTarjeta };