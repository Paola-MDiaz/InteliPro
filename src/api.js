export const MODO_PRUEBA = true;
const API_BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:3000/api';

const USUARIOS_PRUEBA = {
    cliente: {
        usuario: 'cliente_demo',
        nombre: 'Cliente Prueba',
        rol: 'cliente',
        correo: 'correo.prueba@intelipro.mx',
        inicio: '/catalogo',
    },
    cliente_demo: {
        usuario: 'cliente_demo',
        nombre: 'Cliente Prueba',
        rol: 'cliente',
        correo: 'correo.prueba@intelipro.mx',
        inicio: '/catalogo',
    },
    vendedor: {
        usuario: 'vendedor_02',
        nombre: 'Vendedor Sucursal',
        rol: 'vendedor',
        idTienda: 'T1',
        inicio: '/catalogo',
    },
    vendedor_02: {
        usuario: 'vendedor_02',
        nombre: 'Vendedor Sucursal',
        rol: 'vendedor',
        idTienda: 'T1',
        inicio: '/catalogo',
    },
    gerente: {
        usuario: 'gerente_t1',
        nombre: 'Gerente Sucursal T1',
        rol: 'gerente',
        idTienda: 'T1',
        inicio: '/dashboard',
    },
    gerente_t1: {
        usuario: 'gerente_t1',
        nombre: 'Gerente Sucursal T1',
        rol: 'gerente',
        idTienda: 'T1',
        inicio: '/dashboard',
    },
    admin: {
        usuario: 'admin_13',
        nombre: 'Administrador Global',
        rol: 'administrativo',
        inicio: '/dashboard',
    },
    admin_13: {
        usuario: 'admin_13',
        nombre: 'Administrador Global',
        rol: 'administrativo',
        inicio: '/dashboard',
    },
};

export async function api(endpoint, opciones = {}) {
    if (MODO_PRUEBA && endpoint === '/auth/login') {
        const body = opciones.body ? JSON.parse(opciones.body) : {};
        const clave = String(body.usuario || '').trim().toLowerCase();

        const usuarioEncontrado = USUARIOS_PRUEBA[clave] || {
            usuario: clave || 'cliente_demo',
            nombre: 'Cliente Prueba',
            rol: 'cliente',
            correo: 'correo.prueba@intelipro.mx',
            inicio: '/catalogo',
        };

        return { usuario: usuarioEncontrado };
    }

    const respuesta = await fetch(`${API_BASE_URL}${endpoint}`, {
        headers: {
            'Content-Type': 'application/json',
            ...(opciones.headers || {}),
        },
        ...opciones,
    });

    const data = await respuesta.json().catch(() => ({}));
    if (!respuesta.ok) {
        throw new Error(data.mensaje || data.error || 'Error al conectar con el servidor');
    }

    return data;
}