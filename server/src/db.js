require("dotenv").config();
const { MongoClient } = require("mongodb");

function exigir(nombre) {
  const valor = process.env[nombre];
  if (!valor) throw new Error("Falta la variable " + nombre + " en el archivo .env");
  return valor;
}

let cliente = null;

async function conectar() {
  if (cliente) return cliente;
  const uri = process.env.MONGO_URI ||
    "mongodb+srv://" + encodeURIComponent(exigir("MONGO_USER")) + ":" + encodeURIComponent(exigir("MONGO_PASSWORD")) +
    "@" + exigir("MONGO_HOST") + "/?retryWrites=true&w=majority";
  const nuevo = new MongoClient(uri, { serverSelectionTimeoutMS: 15000 });
  await nuevo.connect();
  cliente = nuevo;
  return cliente;
}

async function obtenerBd() {
  const c = await conectar();
  return c.db(process.env.MONGO_DB || "intelipro");
}

async function cerrar() {
  if (cliente) { await cliente.close(); cliente = null; }
}

function explicarError(e) {
  const msg = String(e && e.message ? e.message : e);
  if (msg.startsWith("Falta la variable")) return msg;
  if (/ENOTFOUND|querySrv/i.test(msg)) return "No se encontró el servidor de Atlas. Revisa MONGO_HOST.";
  if (e && e.name === "MongoServerSelectionError") return "No se pudo llegar al clúster de Atlas. Revisa internet, MONGO_HOST y Network Access.";
  if (/bad auth|Authentication failed/i.test(msg)) return "Atlas rechazó el usuario o la contraseña.";
  return msg;
}

module.exports = { conectar, obtenerBd, cerrar, explicarError };
