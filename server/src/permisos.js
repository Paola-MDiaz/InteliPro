const ROLES = {
  cliente: {
    inicio: "/catalogo",
    atlas: "rol_cliente",
    acciones: ["catalogo:ver", "venta:crear", "venta:ver-propias", "evaluacion:crear", "dashboard:ver"]
  },
  
  vendedor: {
    inicio: "/catalogo",
    atlas: "rol_vendedor_t{tienda}",
    acciones: ["catalogo:ver", "venta:ver-tienda", "dashboard:ver"]
  },
  gerente: {
    inicio: "/dashboard",
    atlas: "rol_gerente_t{tienda}",
    acciones: ["catalogo:ver", "venta:ver-tienda", "estadisticas:ver-tienda", "estadisticas:generar-tienda", "dashboard:ver"]
  },
  administrativo: {
    inicio: "/dashboard",
    atlas: "rol_administrativo",
    acciones: ["catalogo:ver", "venta:ver-todas", "estadisticas:ver-todas", "estadisticas:generar-todas", "dashboard:ver"]
  }
};

function existeRol(rol) {
  return Object.prototype.hasOwnProperty.call(ROLES, rol);
}

function puede(rol, accion) {
  return existeRol(rol) && ROLES[rol].acciones.includes(accion);
}

function inicioDe(rol) {
  return existeRol(rol) ? ROLES[rol].inicio : "/login";
}

module.exports = { ROLES, existeRol, puede, inicioDe };
