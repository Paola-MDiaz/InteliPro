import { useState } from 'react';
import datos from '../mocks/productos.json';
import BarraEntrega from '../componentes/BarraEntrega';
import TarjetaProducto from '../componentes/TarjetaProducto';
import DetalleProductoModal from '../componentes/DetalleProductoModal';
import { useCarrito } from '../estado/carrito';

const PROMO_EXCLUSIVA_SUCURSAL = {
    T1: [2, 4],
    T2: [9, 21],
};

export default function Catalogo() {
    const [filtro, setFiltro] = useState('TODAS');
    const [productoActivo, setProductoActivo] = useState(null);
    const {
        agregarProducto,
        tiendaSeleccionada,
        tiendaActualObj,
        obtenerStockDisponible,
    } = useCarrito();

    const productosConSucursal = datos.productos.map((p) => {
        const stockSucursal = obtenerStockDisponible(p, tiendaSeleccionada);
        const tienePromoLocal = (PROMO_EXCLUSIVA_SUCURSAL[tiendaSeleccionada] || []).includes(
            p.idProducto
        );

        if (tienePromoLocal && !p.descuento) {
            return {
                ...p,
                existencia: stockSucursal,
                precioAnterior: p.precio,
                precio: Math.round(p.precio * 0.9),
                descuento: 10,
                etiquetaPromo: `Exclusivo ${tiendaSeleccionada}`,
            };
        }

        return {
            ...p,
            existencia: stockSucursal,
        };
    });

    const visibles = productosConSucursal.filter((p) => {
        if (filtro === 'TODAS') return true;
        if (filtro === 'NUEVO') return p.nuevo === true;
        if (filtro === 'REBAJAS') return Boolean(p.descuento);
        if (filtro === 'PROMOCIONES') {
            return (
                p.etiquetaPromo === 'Promoción' ||
                String(p.etiquetaPromo || '').startsWith('Exclusivo')
            );
        }
        return p.idCategoria === filtro;
    });

    const manejarAgregar = (prod) => {
        agregarProducto({
            ...prod,
            id: prod.idProducto,
        });
    };

    return (
        <section style={{ padding: '4px 0' }}>
            <BarraEntrega />

            <div className="filtros-categorias-scroll">
                <button
                    className="filtro-btn"
                    onClick={() => setFiltro('TODAS')}
                    disabled={filtro === 'TODAS'}
                >
                    Todas
                </button>
                <button
                    className="filtro-btn filtro-btn--destacado"
                    onClick={() => setFiltro('NUEVO')}
                    disabled={filtro === 'NUEVO'}
                >
                    Nuevo
                </button>
                <button
                    className="filtro-btn filtro-btn--rebaja"
                    onClick={() => setFiltro('REBAJAS')}
                    disabled={filtro === 'REBAJAS'}
                >
                    Rebajas y Descuentos
                </button>
                <button
                    className="filtro-btn filtro-btn--destacado"
                    onClick={() => setFiltro('PROMOCIONES')}
                    disabled={filtro === 'PROMOCIONES'}
                >
                    Promociones
                </button>

                {datos.categorias.map((c) => (
                    <button
                        key={c.idCategoria}
                        className="filtro-btn"
                        onClick={() => setFiltro(c.idCategoria)}
                        disabled={filtro === c.idCategoria}
                    >
                        {c.nombre}
                    </button>
                ))}
            </div>

            <div
                style={{
                    display: 'grid',
                    gridTemplateColumns: 'repeat(auto-fill, minmax(220px, 1fr))',
                    gap: '16px',
                }}
            >
                {visibles.map((p) => (
                    <TarjetaProducto
                        key={p.idProducto}
                        producto={p}
                        nombreSucursal={tiendaActualObj.nombre}
                        onAgregar={manejarAgregar}
                        onVerDetalle={setProductoActivo}
                    />
                ))}
            </div>

            <DetalleProductoModal
                producto={productoActivo}
                onCerrar={() => setProductoActivo(null)}
                onAgregar={manejarAgregar}
            />
        </section>
    );
}