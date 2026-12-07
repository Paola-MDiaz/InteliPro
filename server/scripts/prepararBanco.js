// prepararBanco.js - Prepara lo que necesita el histórico de inventario y el banco simulado:
//   1) colección movimientoInventario (en intelipro) con sus índices,
//   2) base bancoSimulado con la colección tarjetas: una tarjeta de prueba con saldo por cada cliente.
// Se ejecuta con:  npm run banco        (si ya existen, NO cambia los saldos)
//                  npm run banco -- --reiniciar   (vuelve a poner el saldo inicial)
// Nunca se guarda el número completo de la tarjeta: solo su hash, los últimos 4 dígitos y el titular.
require("dotenv").config();
const crypto = require("crypto");
const { obtenerBd, cerrar, explicarError } = require("../src/db");

const NOMBRE_BANCO = process.env.BANCO_DB || "bancoSimulado";
const SALDO_INICIAL = 10000;       // pesos
const SALDO_POCO = 100;            // pesos (para mostrar el rechazo por saldo insuficiente)

// Calcula el dígito verificador (algoritmo de Luhn) para que el número de prueba sea válido
function conDigitoVerificador(base15) {
  let suma = 0;
  for (let i = base15.length - 1, doble = true; i >= 0; i--, doble = !doble) {
    let d = Number(base15[i]);
    if (doble) { d *= 2; if (d > 9) d -= 9; }
    suma += d;
  }
  return base15 + String((10 - (suma % 10)) % 10);
}

(async () => {
  try {
    const reiniciar = process.argv.includes("--reiniciar");
    const bd = await obtenerBd();

    // 1) movimientoInventario
    const existentes = await bd.listCollections({ name: "movimientoInventario" }).toArray();
    if (existentes.length === 0) await bd.createCollection("movimientoInventario");
    await bd.collection("movimientoInventario").createIndex({ idVenta: 1 });
    await bd.collection("movimientoInventario").createIndex({ idTienda: 1, idProducto: 1, fecha: 1 });
    console.log("movimientoInventario lista");

    // 2) bancoSimulado.tarjetas
    const tarjetas = bd.client.db(NOMBRE_BANCO).collection("tarjetas");
    await tarjetas.createIndex({ numeroHash: 1 }, { unique: true });
    await tarjetas.createIndex({ idCliente: 1 });

    const clientes = (await bd.collection("cliente").find({ activo: { $ne: false } }).sort({ idCliente: 1 }).toArray()).filter(c => c.email);
    const filas = [];
    for (const c of clientes) {
      // Ana (cliente 1) usa la tarjeta de prueba clásica; las demás reciben un número válido propio
      const numero = c.idCliente === 1 ? "4242424242424242" : conDigitoVerificador("42" + String(c.idCliente).padStart(13, "0"));
      const poco = c.idCliente === clientes[clientes.length - 1].idCliente;   // el último cliente queda con poco saldo
      const saldoCentavos = Math.round((poco ? SALDO_POCO : SALDO_INICIAL) * 100);
      const cambios = {
        $set: { numeroHash: crypto.createHash("sha256").update(numero).digest("hex"), marca: "Visa", last4: numero.slice(-4),
                titular: c.nombre + " " + c.apellidos, vencimiento: "12/28", idCliente: c.idCliente },
        $setOnInsert: { fechaAlta: new Date() }
      };
      if (reiniciar) cambios.$set.saldoCentavos = saldoCentavos; else cambios.$setOnInsert.saldoCentavos = saldoCentavos;
      await tarjetas.updateOne({ idCliente: c.idCliente }, cambios, { upsert: true });
      filas.push({ Cliente: c.idCliente, Titular: c.nombre + " " + c.apellidos, "Número de prueba": numero, Vence: "12/28", "Saldo inicial": poco ? SALDO_POCO : SALDO_INICIAL });
    }
    console.table(filas);
    console.log("Tarjetas en " + NOMBRE_BANCO + ".tarjetas: " + (await tarjetas.countDocuments()));
    console.log("Estos números son de PRUEBA (ficticios). CVV: cualquier valor de 3 dígitos (no se guarda).");
  } catch (e) {
    console.error("ERROR:", explicarError(e));
    process.exitCode = 1;
  } finally {
    await cerrar();
  }
})();