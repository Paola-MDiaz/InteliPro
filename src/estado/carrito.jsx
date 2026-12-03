import { createContext, useContext, useEffect, useState } from 'react';
import { api } from '../api';

const CarritoContexto = createContext(null);
const STORAGE_KEY = 'intelipro_carrito_api_v1';
const TIENDA_KEY = 'intelipro_tienda_id_v1';
const COMPROBANTE_KEY = 'intelipro_ultimo_comprobante_v1';
const ENTREGA_KEY = 'intelipro_entrega_actual_v1';
const ENTREGAS_FOLIO_KEY = 'intelipro_entregas_por_folio_v1';

const centavos = (x) => Math.round(Number(x || 0) * 100);
const pesos = (c) => c / 100;
const impuestoEnCentavos = (subtotalCentavos) => Math.round((subtotalCentavos * 43) / 1000);

function leerJsonStorage(storage, clave, fallback) {
    try {
        const raw = storage.getItem(clave);
        return raw ? JSON.parse(raw) : fallback;
    } catch {
        return fallback;
    }
}

export function ProveedorCarrito({ children }) {
    const [tiendas, setTiendas] = useState([]);
    const [tiendaSeleccionada, setTiendaSeleccionadaState] = useState(() => {
        const guardada = Number(localStorage.getItem(TIENDA_KEY));
        return Number.isInteger(guardada) && guardada >= 1 ? guardada : 1;
    });

    const [items, setItems] = useState(() => {
        const lista = leerJsonStorage(localStorage, STORAGE_KEY, []);
        return Array.isArray(lista) ? lista : [];
    });

    const [tipoEntrega, setTipoEntrega] = useState(() => {
        const guardado = leerJsonStorage(localStorage, ENTREGA_KEY, null);
        return guardado?.tipoEntrega === 'envio' ? 'envio' : 'pickup';
    });

    const [direccionEnvio, setDireccionEnvio] = useState(() => {
        const guardado = leerJsonStorage(localStorage, ENTREGA_KEY, null);
        return typeof guardado?.direccionEnvio === 'string' ? guardado.direccionEnvio : '';
    });

    const [entregasPorFolio, setEntregasPorFolio] = useState(() => {
        const mapa = leerJsonStorage(localStorage, ENTREGAS_FOLIO_KEY, {});
        return mapa && typeof mapa === 'object' ? mapa : {};
    });

    const [ultimaVenta, setUltimaVenta] = useState(() =>
        leerJsonStorage(sessionStorage, COMPROBANTE_KEY, null)
    );
    const [notificacion, setNotificacion] = useState(null);

    useEffect(() => {
        let activo = true;
        api('/tiendas')
            .then((res) => {
                if (!activo) return;
                const lista = Array.isArray(res?.tiendas) ? res.tiendas : [];
                setTiendas(lista);
                if (lista.length > 0 && !lista.some((t) => t.idTienda === tiendaSeleccionada)) {
                    setTiendaSeleccionadaState(lista[0].idTienda);
                }
            })
            .catch(() => {
                // Se cargará al iniciar sesión
            });
        return () => {
            activo = false;
        };
    }, []);

    useEffect(() => {
        try {
            localStorage.setItem(STORAGE_KEY, JSON.stringify(items));
        } catch {
            // Ignorar errores de cuota
        }
    }, [items]);

    useEffect(() => {
        try {
            localStorage.setItem(TIENDA_KEY, String(tiendaSeleccionada));
        } catch {
            // Ignorar errores de cuota
        }
    }, [tiendaSeleccionada]);

    useEffect(() => {
        try {
            localStorage.setItem(
                ENTREGA_KEY,
                JSON.stringify({ tipoEntrega, direccionEnvio })
            );
        } catch {
            // Ignorar errores de cuota
        }
    }, [tipoEntrega, direccionEnvio]);

    useEffect(() => {
        try {
            localStorage.setItem(ENTREGAS_FOLIO_KEY, JSON.stringify(entregasPorFolio));
        } catch {
            // Ignorar errores de cuota
        }
    }, [entregasPorFolio]);

    useEffect(() => {
        try {
            if (ultimaVenta) {
                sessionStorage.setItem(COMPROBANTE_KEY, JSON.stringify(ultimaVenta));
            } else {
                sessionStorage.removeItem(COMPROBANTE_KEY);
            }
        } catch {
            // Ignorar errores de cuota
        }
    }, [ultimaVenta]);

    const mostrarNotificacion = (titulo, detalle) => {
        setNotificacion({ titulo, detalle });
        setTimeout(() => {
            setNotificacion(null);
        }, 5000);
    };

    const setTiendaSeleccionada = (nuevoId) => {
        const idNum = Number(nuevoId);
        if (!Number.isInteger(idNum) || idNum < 1) return;
        if (idNum !== tiendaSeleccionada && items.length > 0) {
            setItems([]);
            mostrarNotificacion(
                'Sucursal actualizada',
                'Se vació el carrito porque la disponibilidad depende de cada tienda.'
            );
        }
        setTiendaSeleccionadaState(idNum);
    };

    const recargarTiendas = async () => {
        try {
            const res = await api('/tiendas');
            const lista = Array.isArray(res?.tiendas) ? res.tiendas : [];
            setTiendas(lista);
            return lista;
        } catch {
            return tiendas;
        }
    };

    const tiendaActualObj =
        tiendas.find((t) => t.idTienda === tiendaSeleccionada) || {
            idTienda: tiendaSeleccionada,
            nombre: `Tienda ${tiendaSeleccionada}`,
            direccion: '',
            ciudad: '',
        };

    const agregarProducto = (producto) => {
        const idProducto = Number(producto.idProducto ?? producto.id);
        const existencia = Number(producto.existencia ?? 0);
        if (existencia <= 0) return;

        setItems((prev) => {
            const existente = prev.find((i) => i.idProducto === idProducto);
            if (existente) {
                if (existente.cantidad >= existencia) return prev;
                return prev.map((i) =>
                    i.idProducto === idProducto
                        ? { ...i, cantidad: i.cantidad + 1, existencia }
                        : i
                );
            }
            return [
                ...prev,
                {
                    idProducto,
                    nombre: producto.nombre,
                    categoria: producto.categoria || '',
                    precio: Number(producto.precio),
                    imagenUrl: producto.imagenUrl || '',
                    existencia,
                    cantidad: 1,
                },
            ];
        });

        mostrarNotificacion(
            'Producto agregado al carrito',
            `${producto.nombre} (${tiendaActualObj.nombre})`
        );
    };

    const cambiarCantidad = (idProducto, nuevaCantidad) => {
        if (nuevaCantidad <= 0) {
            setItems((prev) => prev.filter((i) => i.idProducto !== idProducto));
            return;
        }
        setItems((prev) =>
            prev.map((i) =>
                i.idProducto === idProducto
                    ? { ...i, cantidad: Math.min(nuevaCantidad, i.existencia) }
                    : i
            )
        );
    };

    const eliminarProducto = (idProducto) => {
        setItems((prev) => prev.filter((i) => i.idProducto !== idProducto));
    };

    const vaciarCarrito = () => setItems([]);

    const completarCompra = (comprobante) => {
        const infoEntrega = {
            tipoEntrega,
            direccionEnvio: tipoEntrega === 'envio' ? direccionEnvio.trim() : '',
        };

        const comprobanteConEntrega = {
            ...comprobante,
            entrega: infoEntrega,
        };

        if (comprobante?.folio) {
            setEntregasPorFolio((prev) => ({
                ...prev,
                [comprobante.folio]: infoEntrega,
            }));
        }

        setUltimaVenta(comprobanteConEntrega);
        vaciarCarrito();
        mostrarNotificacion(
            `Compra confirmada (${comprobante.folio})`,
            tipoEntrega === 'envio'
                ? `Envío a domicilio desde ${comprobante.tienda}`
                : `Recolección en ${comprobante.tienda}`
        );
    };

    const obtenerEntregaDeFolio = (folio) => {
        if (!folio) return { tipoEntrega: 'pickup', direccionEnvio: '' };
        return entregasPorFolio[folio] || { tipoEntrega: 'pickup', direccionEnvio: '' };
    };

    const totalArticulos = items.reduce((acc, i) => acc + i.cantidad, 0);
    const subtotalCentavos = items.reduce(
        (acc, i) => acc + centavos(i.precio) * i.cantidad,
        0
    );
    const impuestoCentavos = impuestoEnCentavos(subtotalCentavos);
    const totalCentavos = subtotalCentavos + impuestoCentavos;

    const subtotal = pesos(subtotalCentavos);
    const impuesto = pesos(impuestoCentavos);
    const total = pesos(totalCentavos);

    return (
        <CarritoContexto.Provider
            value={{
                tiendas,
                recargarTiendas,
                tiendaSeleccionada,
                setTiendaSeleccionada,
                tiendaActualObj,
                items,
                agregarProducto,
                cambiarCantidad,
                eliminarProducto,
                vaciarCarrito,
                completarCompra,
                tipoEntrega,
                setTipoEntrega,
                direccionEnvio,
                setDireccionEnvio,
                obtenerEntregaDeFolio,
                totalArticulos,
                subtotal,
                impuesto,
                total,
                ultimaVenta,
                setUltimaVenta,
                notificacion,
                setNotificacion,
            }}
        >
            {children}
        </CarritoContexto.Provider>
    );
}

export const useCarrito = () => useContext(CarritoContexto);