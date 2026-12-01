require("dotenv").config();
const bcrypt = require("bcryptjs");
const { obtenerBd, cerrar, explicarError } = require("../src/db");

function rolDeEmpleado(e) {
  if (e.puesto === "Gerente") return "gerente";
  if (e.puesto === "Administrativo") return "administrativo";
  if (e.puesto === "Vendedor" && e.esVendedor) return "vendedor";
  return null;
}

(async () => {
  try {
    const clave = process.env.PASSWORD_DEMO;
    if (!clave || clave.length < 8) throw new Error("Falta la variable PASSWORD_DEMO (mínimo 8 caracteres) en el archivo .env");
    const reiniciar = process.argv.includes("--reiniciar");
    const hash = await bcrypt.hash(clave, 10);
    const bd = await obtenerBd();
    const col = bd.collection("usuarios");
    await col.createIndex({ email: 1 }, { unique: true });

    const cuentas = [];
    for (const c of await bd.collection("cliente").find({ activo: true }).sort({ idCliente: 1 }).toArray()) {
      if (!c.email) continue;
      cuentas.push({ email: c.email.toLowerCase(), rol: "cliente", nombre: c.nombre + " " + c.apellidos, idCliente: c.idCliente });
    }
    for (const e of await bd.collection("empleado").find({ activo: true }).sort({ idEmpleado: 1 }).toArray()) {
      const rol = rolDeEmpleado(e);
      if (!rol) continue;
      cuentas.push({ email: rol + "." + e.idEmpleado + "@intelipro.mx", rol, nombre: e.nombre + " " + e.apellidos,
        idEmpleado: e.idEmpleado, idTienda: e.idTienda });
    }

    const ahora = new Date();
    for (const cuenta of cuentas) {
      const cambios = { $set: { ...cuenta, activo: true }, $setOnInsert: { fechaAlta: ahora } };
      if (reiniciar) cambios.$set.passwordHash = hash; else cambios.$setOnInsert.passwordHash = hash;
      await col.updateOne({ email: cuenta.email }, cambios, { upsert: true });
    }
    console.table(cuentas.map(c => ({ Correo: c.email, Rol: c.rol, Nombre: c.nombre, Tienda: c.idTienda === undefined ? "-" : c.idTienda })));
    console.log("Cuentas en la colección usuarios: " + await col.countDocuments() + " (la contraseña es la de PASSWORD_DEMO)");
  } catch (e) {
    console.log("ERROR: " + explicarError(e));
    process.exitCode = 1;
  } finally {
    await cerrar();
  }
})();
