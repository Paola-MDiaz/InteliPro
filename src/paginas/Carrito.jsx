import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useCarrito } from '../estado/carrito';

const SIN_IMAGEN = '/productos/sin-imagen.svg';
const mxn = new Intl.NumberFormat('es-MX', { style: 'currency', currency: 'MXN' });

export default function Carrito({ sesion }) {
    const {
        tiendas,
        recargarTiendas,
        tiendaSeleccionada,
        setTiendaSeleccionada,
        tiendaActualObj,
        items,
        cambiarCantidad,
        eliminarProducto,
        vaciarCarrito,
        totalArticulos,
        subtotal,
        impuesto,
        total,
    } = useCarrito();

    const [cambiandoSucursal, setCambiandoSucursal] = useState(false);
    const navigate = useNavigate();

    useEffect(() => {
        if (tiendas.length === 0) {
            recargarTiendas();
        }
    }, []);

    const rolActual =
        sesion?.rol ||
        (() => {
            try {
                return JSON.parse(sessionStorage.getItem('intelipro_sesion') || '{}').rol;
            } catch {
                return 'cliente';
            }
        })();

    const esCliente = rolActual === 'cliente';

    return (
        <div className="page-section">
            <div className="page-header">
                <div>
                    <h2>
                        Mi Carrito ({totalArticulos} {totalArticulos === 1 ? 'artículo' : 'artículos'})
                    </h2>
                    <p className="text-muted">Revisa tus productos, sucursal de recolección e importes</p>
                </div>
                <div style={{ display: 'flex', gap: '0.75rem', flexWrap: 'wrap' }}>
                    <Link to="/catalogo" className="btn-secundario" style={{ textDecoration: 'none' }}>
                        + Seguir comprando
                    </Link>
                    {items.length > 0 && (
                        <button type="button" className="btn-logout" onClick={vaciarCarrito}>
                            Vaciar carrito
                        </button>
                    )}
                </div>
            </div>

            {items.length === 0 ? (
                <div className="empty-card">
                    <h3>Tu carrito está vacío</h3>
                    <p style={{ marginBottom: '1rem' }}>Explora nuestro catálogo y agrega artículos a tu compra.</p>
                    <Link
                        to="/catalogo"
                        className="btn-guinda-solido"
                        style={{ display: 'inline-block', textDecoration: 'none' }}
                    >
                        Ir al catálogo
                    </Link>
                </div>
            ) : (
                <div className="carrito-layout">
                    <div className="carrito-lista">
                        <div className="chart-card" style={{ borderLeft: '4px solid #72143e' }}>
                            <div
                                style={{
                                    display: 'flex',
                                    justifyContent: 'space-between',
                                    flexWrap: 'wrap',
                                    gap: '0.75rem',
                                    alignItems: 'center',
                                }}
                            >
                                <div>
                                    <strong>Recolección en tienda: {tiendaActualObj.nombre}</strong>
                                    <p className="text-muted" style={{ fontSize: '0.84rem', marginTop: '0.2rem' }}>
                                        {tiendaActualObj.direccion}
                                        {tiendaActualObj.ciudad ? ` · ${tiendaActualObj.ciudad}` : ''}
                                    </p>
                                </div>

                                <button
                                    type="button"
                                    className="btn-secundario"
                                    onClick={() => setCambiandoSucursal((prev) => !prev)}
                                >
                                    {cambiandoSucursal ? 'Listo' : 'Cambiar sucursal'}
                                </button>
                            </div>

                            {cambiandoSucursal && (
                                <div
                                    style={{
                                        marginTop: '0.85rem',
                                        paddingTop: '0.85rem',
                                        borderTop: '1px solid var(--border)',
                                        display: 'grid',
                                        gap: '0.4rem',
                                    }}
                                >
                                    <label className="text-muted" style={{ fontSize: '0.8rem', fontWeight: 600 }}>
                                        Selecciona la sucursal de recolección (cambiar de tienda reinicia el carrito):
                                    </label>
                                    <select
                                        className="form-control"
                                        value={tiendaSeleccionada}
                                        onChange={(e) => {
                                            setTiendaSeleccionada(Number(e.target.value));
                                            setCambiandoSucursal(false);
                                        }}
                                    >
                                        {tiendas.map((t) => (
                                            <option key={t.idTienda} value={t.idTienda}>
                                                {t.nombre} ({t.ciudad}) — {t.direccion}
                                            </option>
                                        ))}
                                    </select>
                                </div>
                            )}
                        </div>

                        {items.map((item) => (
                            <div key={item.idProducto} className="carrito-item">
                                <img
                                    src={item.imagenUrl || SIN_IMAGEN}
                                    alt={item.nombre}
                                    className="carrito-item__img"
                                    onClick={() => navigate('/catalogo')}
                                    onError={(e) => {
                                        e.currentTarget.onerror = null;
                                        e.currentTarget.src = SIN_IMAGEN;
                                    }}
                                />

                                <div className="carrito-item__info">
                                    <span className="tarjeta__categoria">{item.categoria}</span>
                                    <h3 className="carrito-item__titulo" onClick={() => navigate('/catalogo')}>
                                        {item.nombre}
                                    </h3>
                                    <p className="text-muted" style={{ fontSize: '0.82rem' }}>
                                        Precio unitario: <strong>{mxn.format(item.precio)}</strong> · Disponibles:{' '}
                                        {item.existencia}
                                    </p>
                                    <div className="carrito-item__links">
                                        <button
                                            type="button"
                                            className="link-accion link-accion--peligro"
                                            onClick={() => eliminarProducto(item.idProducto)}
                                        >
                                            Eliminar
                                        </button>
                                    </div>
                                </div>

                                <div className="carrito-item__cantidad">
                                    <div className="qty-stepper">
                                        <button
                                            type="button"
                                            onClick={() => cambiarCantidad(item.idProducto, item.cantidad - 1)}
                                        >
                                            −
                                        </button>
                                        <span>{item.cantidad}</span>
                                        <button
                                            type="button"
                                            disabled={item.cantidad >= item.existencia}
                                            onClick={() => cambiarCantidad(item.idProducto, item.cantidad + 1)}
                                        >
                                            +
                                        </button>
                                    </div>
                                </div>

                                <div className="carrito-item__totales">
                                    <span className="text-muted" style={{ fontSize: '0.75rem', display: 'block' }}>
                                        Subtotal
                                    </span>
                                    <strong style={{ fontSize: '1.05rem', color: '#111827' }}>
                                        {mxn.format(item.precio * item.cantidad)}
                                    </strong>
                                </div>
                            </div>
                        ))}
                    </div>

                    <aside className="carrito-resumen">
                        <h3>Resumen de compra</h3>
                        <div className="resumen-fila" style={{ fontSize: '0.82rem' }}>
                            <span>Sucursal</span>
                            <strong>{tiendaActualObj.nombre}</strong>
                        </div>
                        <div className="resumen-fila" style={{ fontSize: '0.82rem' }}>
                            <span>Entrega</span>
                            <span>Recolección en tienda</span>
                        </div>
                        <hr style={{ border: 'none', borderTop: '1px solid var(--border)', margin: '0.6rem 0' }} />

                        <div className="resumen-fila">
                            <span>Subtotal</span>
                            <strong>{mxn.format(subtotal)}</strong>
                        </div>
                        <div className="resumen-fila">
                            <span>Impuesto (4.3 %)</span>
                            <span>{mxn.format(impuesto)}</span>
                        </div>

                        <hr style={{ border: 'none', borderTop: '1px solid var(--border)', margin: '0.75rem 0' }} />
                        <div className="resumen-fila resumen-total" style={{ color: '#72143e' }}>
                            <span>Total estimado</span>
                            <span>{mxn.format(total)}</span>
                        </div>
                        <p className="text-muted" style={{ fontSize: '0.75rem', marginTop: '0.45rem' }}>
                            El monto definitivo y la existencia se confirman al procesar el pago.
                        </p>

                        {esCliente ? (
                            <Link
                                to="/pago"
                                className="btn-guinda-solido"
                                style={{
                                    display: 'block',
                                    textAlign: 'center',
                                    textDecoration: 'none',
                                    marginTop: '0.9rem',
                                    padding: '0.75rem',
                                }}
                            >
                                Proceder al pago →
                            </Link>
                        ) : (
                            <div className="alert-warning-soft" style={{ marginTop: '0.9rem', fontSize: '0.8rem' }}>
                                Solo las cuentas con rol cliente pueden finalizar compras en línea.
                            </div>
                        )}
                    </aside>
                </div>
            )}
        </div>
    );
}