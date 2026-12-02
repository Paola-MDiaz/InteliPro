const API_BASE_URL = '/api';

export async function api(endpoint, opciones = {}) {
    const respuesta = await fetch(`${API_BASE_URL}${endpoint}`, {
        credentials: 'include',
        headers: {
            'Content-Type': 'application/json',
            ...(opciones.headers || {}),
        },
        ...opciones,
    });

    const data = await respuesta.json().catch(() => ({}));
    if (!respuesta.ok) {
        throw new Error(data.error || data.mensaje || 'Error al conectar con el servidor');
    }

    return data;
}