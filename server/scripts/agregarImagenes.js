const { obtenerBd, cerrar, explicarError } = require("../src/db");

const DESCRIPCIONES = {
  1: "Teléfono inteligente de gama media con pantalla grande, buena batería y cámara dual para el uso diario.",
  2: "Teléfono de gama alta con procesador rápido, pantalla de alta resolución y cámara avanzada.",
  3: "Laptop profesional de 14 pulgadas, ligera y potente, pensada para trabajo y diseño.",
  4: "Laptop de 15 pulgadas para estudio y oficina, con buen rendimiento a un precio accesible.",
  5: "Audífonos inalámbricos Bluetooth con micrófono integrado y batería para todo el día.",
  6: "Bocina portátil inalámbrica con sonido nítido, fácil de llevar a cualquier lugar.",
  7: "Cable USB-C de un metro para carga y transferencia de datos.",
  8: "Funda protectora para celular que absorbe golpes y cuida la pantalla.",
  9: "Mouse inalámbrico cómodo y preciso para computadora de escritorio o laptop.",
  10: "Licuadora de 1.5 litros con vaso resistente y varias velocidades.",
  11: "Cafetera programable para dejar el café listo a la hora que elijas.",
  12: "Teclado mecánico con teclas de respuesta firme, ideal para escribir y jugar.",
  13: "Reloj inteligente con monitor de actividad física y notificaciones del celular."
};

(async () => {
  try {
    const bd = await obtenerBd();
    let actualizados = 0;
    for (const [id, descripcion] of Object.entries(DESCRIPCIONES)) {
      const r = await bd.collection("producto").updateOne(
        { idProducto: Number(id) },
        { $set: { imagenUrl: "/img/p" + id + ".jpg", descripcion } }
      );
      actualizados += r.matchedCount;
    }
    console.log("Productos actualizados: " + actualizados + " de " + Object.keys(DESCRIPCIONES).length);
  } catch (e) {
    console.error(explicarError(e));
    process.exitCode = 1;
  } finally {
    await cerrar();
  }
})();