const { conectar, obtenerBd, cerrar, explicarError } = require("./db");

(async () => {
  try {
    const bd = await obtenerBd();
    const respuesta = await bd.command({ ping: 1 });
    console.log("db.runCommand({ ping: 1 }) ->", respuesta);
    const colecciones = await bd.listCollections({}, { nameOnly: true }).toArray();
    console.log("Base de datos: " + bd.databaseName + " | colecciones y vistas: " + colecciones.length);
    console.log("Productos: " + await bd.collection("producto").countDocuments() +
      " | Ventas: " + await bd.collection("venta").countDocuments());
  } catch (e) {
    console.log("ERROR: " + explicarError(e));
    process.exitCode = 1;
  } finally {
    await cerrar();
  }
})();
