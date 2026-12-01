import { createContext, useContext, useEffect, useState } from 'react';
import datos from '../mocks/productos.json';

const CarritoContexto = createContext(null);
const STORAGE_KEY = 'intelipro_carrito_v7';
const VENTAS_KEY = 'intelipro_ventas_v7';
const STOCK_DESC_KEY = 'intelipro_stock_desc_v7';
export const TASA_IVA = 0.16;

const TIENDAS_SEGURAS = Array.isArray(datos?.tiendas) && datos.tiendas.length > 0
    ? datos.tiendas
    : [
        { id: 'T1', nombre: 'Tienda 1 - Sucursal Centro', direccion: 'Av. Sur #115, Zona Centro' },
        { id: 'T2', nombre: 'Tienda 2 - Sucursal Norte', direccion: 'Blvd. Norte #420' },
        { id: 'T3', nombre: 'Tienda 3 - Sucursal Sur', direccion: 'Calz. de los Héroes #88' },
        { id: 'T4', nombre: 'Tienda 4 - Sucursal Bajío', direccion: 'Carr. Querétaro Km 4' },
    ];

const COMPRAS_INICIALES = [
    {
        folio: 'IP-842910',
        fecha: '28/11/2026, 14:35:00',
        anio: '2026',
        periodo: 'Q4',
        canalVenta: 'Tienda en Línea',
        modalidad: 'Pickup en tienda',
        tienda: TIENDAS_SEGURAS[0],
        direccionEnvio: {
            cp: '37800',
            ciudad: 'Dolores Hidalgo, Gto.',
            calle: 'Calle Hidalgo #42, Col. Centro',
            referencias: 'Portón azul frente al parque',
        },
        fechaTentativa: 'sábado, 28 de noviembre',
        correoDestino: 'correo.prueba@intelipro.mx',
        cliente: 'cliente_demo',
        vendedor: null,
        comision: 0,
        metodoPago: 'Tarjeta',
        banco: 'BBVA',
        tipoTarjeta: 'Crédito',
        meses: 6,
        pagoMensual: 1740.0,
        last4: '0366',
        titular: 'Cliente Prueba',
        items: [
            { id: 1, nombre: 'Samsung Galaxy A15', categoria: 'Celulares', cantidad: 2, precio: 4500 },
        ],
        precioBruto: 9000,
        impuesto: 1440,
        costoEnvio: 0,
        precioNeto: 10440,
    },
    {
        folio: 'IP-791045',
        fecha: '24/11/2026, 18:12:00',
        anio: '2026',
        periodo: 'Q4',
        canalVenta: 'Tienda Física (POS)',
        modalidad: 'Envío a domicilio',
        tienda: TIENDAS_SEGURAS[1] || TIENDAS_SEGURAS[0],
        direccionEnvio: {
            cp: '37800',
            ciudad: 'Dolores Hidalgo, Gto.',
            calle: 'Av. Norte #218, Col. Centro',
            referencias: 'Casa blanca dos pisos',
        },
        fechaTentativa: 'viernes, 27 de noviembre',
        correoDestino: 'correo.prueba@intelipro.mx',
        cliente: 'cliente_demo',
        vendedor: 'vendedor_05',
        comision: 145,
        metodoPago: 'Tarjeta',
        banco: 'Citibanamex',
        tipoTarjeta: 'Crédito',
        meses: 3,
        pagoMensual: 1121.33,
        last4: '8812',
        titular: 'Cliente Prueba',
        items: [
            { id: 5, nombre: 'Sony WH-CH520', categoria: 'Audio', cantidad: 1, precio: 800 },
            { id: 19, nombre: 'Freidora de Aire Ninja AF101 3.8L', categoria: 'Electrodomésticos', cantidad: 1, precio: 1800 },
            { id: 7, nombre: 'Cable UGREEN USB-C a USB-C 1m', categoria: 'Accesorios', cantidad: 2, precio: 150 },
        ],
        precioBruto: 2900,
        impuesto: 464,
        costoEnvio: 0,
        precioNeto: 3364,
    },
];

function leerStorageArray(clave, fallback) {
    try {
        const raw = localStorage.getItem(clave);
        if (!raw) return fallback;
        const parsed = JSON.parse(raw);
        return Array.isArray(parsed) ? parsed : fallback;
    } catch {
        return fallback;
    }
}

function leerStorageObjeto(clave, fallback) {
    try {
        const raw = localStorage.getItem(clave);
        if (!raw) return fallback;
        const parsed = JSON.parse(raw);
        return parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? parsed : fallback;
    } catch {
        return fallback;
    }
}

export function ProveedorCarrito({ children }) {
    const [items, setItems] = useState(() => leerStorageArray(STORAGE_KEY, []));
    const [ventasRealizadas, setVentasRealizadas] = useState(() =>
        leerStorageArray(VENTAS_KEY, COMPRAS_INICIALES)
    );
    const [descuentosStock, setDescuentosStock] = useState(() =>
        leerStorageObjeto(STOCK_DESC_KEY, {})
    );
    const [ultimaVenta, setUltimaVenta] = useState(() => {
        const lista = leerStorageArray(VENTAS_KEY, COMPRAS_INICIALES);
        return lista[0] || COMPRAS_INICIALES[0];
    });
    const [notificacion, setNotificacion] = useState(null);

    const [modalidadEntrega, setModalidadEntrega] = useState('pickup');
    const [tiendaSeleccionada, setTiendaSeleccionada] = useState('T1');
    const [direccionEnvio, setDireccionEnvio] = useState({
        cp: '37800',
        ciudad: 'Dolores Hidalgo, Gto.',
        calle: 'Calle Hidalgo #42, Col. Centro',
        referencias: 'Portón azul frente al parque',
    });

    useEffect(() => {
        try {
            localStorage.setItem(STORAGE_KEY, JSON.stringify(items));
        } catch {
            // Ignorar si el almacenamiento está lleno
        }
    }, [items]);

    useEffect(() => {
        try {
            localStorage.setItem(VENTAS_KEY, JSON.stringify(ventasRealizadas));
        } catch {
            // Ignorar si el almacenamiento está lleno
        }
    }, [ventasRealizadas]);

    useEffect(() => {
        try {
            localStorage.setItem(STOCK_DESC_KEY, JSON.stringify(descuentosStock));
        } catch {
            // Ignorar si el almacenamiento está lleno
        }
    }, [descuentosStock]);

    const mostrarNotificacion = (titulo, detalle) => {
        setNotificacion({ titulo, detalle });
        setTimeout(() => {
            setNotificacion(null);
        }, 5500);
    };

    const tiendaActualObj =
        TIENDAS_SEGURAS.find((t) => t.id === tiendaSeleccionada) || TIENDAS_SEGURAS[0];

    const obtenerStockDisponible = (producto, tiendaId = tiendaSeleccionada) => {
        const id = producto.id ?? producto.idProducto;
        const base = producto.existenciasPorTienda?.[tiendaId] ?? producto.existencia ?? 0;
        const descontado = descuentosStock[`${tiendaId}_${id}`] || 0;
        return Math.max(0, base - descontado);
    };

    const haySoloPickup = items.some((i) => Boolean(i.soloPickup));

    const agregarProducto = (producto) => {
        const id = producto.id ?? producto.idProducto;
        const stockEnSucursal = obtenerStockDisponible(producto, tiendaSeleccionada);

        if (stockEnSucursal <= 0) return;

        setItems((prev) => {
            const existente = prev.find((i) => i.id === id);
            if (existente) {
                if (existente.cantidad >= stockEnSucursal) return prev;
                return prev.map((i) =>
                    i.id === id ? { ...i, cantidad: i.cantidad + 1, existencia: stockEnSucursal } : i
                );
            }
            return [...prev, { ...producto, id, existencia: stockEnSucursal, cantidad: 1 }];
        });

        mostrarNotificacion(
            'Producto agregado al carrito',
            `${producto.nombre} (${tiendaActualObj.nombre})`
        );
    };

    const cambiarCantidad = (id, nuevaCantidad) => {
        if (nuevaCantidad <= 0) {
            setItems((prev) => prev.filter((i) => i.id !== id));
            return;
        }
        setItems((prev) =>
            prev.map((i) =>
                i.id === id ? { ...i, cantidad: Math.min(nuevaCantidad, i.existencia) } : i
            )
        );
    };

    const eliminarProducto = (id) => {
        setItems((prev) => prev.filter((i) => i.id !== id));
    };

    const vaciarCarrito = () => setItems([]);

    const registrarVenta = (venta) => {
        const tiendaId = venta.tienda?.id || tiendaSeleccionada;
        setDescuentosStock((prev) => {
            const copia = { ...prev };
            (venta.items || []).forEach((item) => {
                const clave = `${tiendaId}_${item.id}`;
                copia[clave] = (copia[clave] || 0) + item.cantidad;
            });
            return copia;
        });

        setUltimaVenta(venta);
        setVentasRealizadas((prev) => [venta, ...prev]);
        vaciarCarrito();
        mostrarNotificacion(
            `Operación confirmada (${venta.folio})`,
            `Comprobante enviado a ${venta.correoDestino}`
        );
    };

    const totalArticulos = items.reduce((acc, i) => acc + i.cantidad, 0);

    const ahorroRebajas = +items
        .reduce((acc, i) => {
            if (i.precioAnterior && i.precioAnterior > i.precio) {
                return acc + (i.precioAnterior - i.precio) * i.cantidad;
            }
            return acc;
        }, 0)
        .toFixed(2);

    const precioBruto = +items.reduce((acc, i) => acc + i.precio * i.cantidad, 0).toFixed(2);
    const costoEnvio =
        modalidadEntrega === 'envio' && !haySoloPickup && precioBruto > 0 && precioBruto < 999
            ? 99
            : 0;
    const impuesto = +(precioBruto * TASA_IVA).toFixed(2);
    const precioNeto = +(precioBruto + impuesto + costoEnvio).toFixed(2);

    const fechaTentativa = (() => {
        const d = new Date();
        d.setDate(d.getDate() + (modalidadEntrega === 'pickup' || haySoloPickup ? 0 : 3));
        return d.toLocaleDateString('es-MX', {
            weekday: 'long',
            day: 'numeric',
            month: 'long',
        });
    })();

    return (
        <CarritoContexto.Provider
            value={{
                items,
                modalidadEntrega,
                setModalidadEntrega,
                tiendaSeleccionada,
                setTiendaSeleccionada,
                tiendaActualObj,
                direccionEnvio,
                setDireccionEnvio,
                haySoloPickup,
                fechaTentativa,
                obtenerStockDisponible,
                agregarProducto,
                cambiarCantidad,
                eliminarProducto,
                vaciarCarrito,
                registrarVenta,
                ventasRealizadas,
                totalArticulos,
                ahorroRebajas,
                subtotal: precioBruto,
                precioBruto,
                costoEnvio,
                impuesto,
                total: precioNeto,
                precioNeto,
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