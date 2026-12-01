import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import datos from '../mocks/productos.json';
import { useCarrito } from '../estado/carrito';

const SIN_IMAGEN = '/productos/sin-imagen.svg';
const mxn = new Intl.NumberFormat('es-MX', { style: 'currency', currency: 'MXN' });

function PanelLogistica({
    modalidadEntrega,
    setModalidadEntrega,
    tiendaSeleccionada,
    setTiendaSeleccionada,
    tiendaActualObj,
    direccionEnvio,
    setDireccionEnvio,
    haySoloPickup,
    fechaTentativa,
}) {
    const [editandoEntrega, setEditandoEntrega] = useState(false);

    const esPickup = modalidadEntrega === 'pickup' || haySoloPickup;
    const nombreTienda = tiendaActualObj?.nombre || 'Sucursal seleccionada';
    const direccionTienda = tiendaActualObj?.direccion || '';

    const tituloLogistica = esPickup
        ? `${modalidadEntrega === 'pickup' && !haySoloPickup ? 'Recoger en tienda' : 'Recolección en tienda'}: ${nombreTienda}`
        : 'Envío a domicilio por paquetería';

    const descripcionLogistica = esPickup
        ? `${direccionTienda} · Listo ${fechaTentativa}`
        : `${direccionEnvio.calle}, ${direccionEnvio.ciudad} (CP ${direccionEnvio.cp}) · Entrega estimada: ${fechaTentativa}`;

    const textoBotonEditar = editandoEntrega
        ? 'Listo'
        : esPickup
            ? 'Cambiar sucursal'
            : 'Editar dirección';

    const actualizarCampoDireccion = (campo, valor) => {
        setDireccionEnvio({ ...direccionEnvio, [campo]: valor });
    };

    return (
        <div className="chart-card" style={{ borderLeft: '4px solid #72143e' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.75rem', alignItems: 'center' }}>
                <div>
                    <strong>{tituloLogistica}</strong>
                    <p className="text-muted" style={{ fontSize: '0.84rem', marginTop: '0.2rem' }}>
                        {descripcionLogistica}
                    </p>
                    {haySoloPickup && modalidadEntrega === 'envio' && (
                        <small style={{ color: '#991b1b', fontWeight: 600 }}>
                            Uno o más artículos de tu carrito son voluminosos y aplican únicamente para recolección en tienda.
                        </small>
                    )}
                </div>

                <div style={{ display: 'flex', gap: '0.45rem', flexWrap: 'wrap', alignItems: 'center' }}>
                    {!haySoloPickup && (
                        <>
                            <button
                                type="button"
                                className={`btn-modo-guinda ${modalidadEntrega === 'pickup' ? 'active' : ''}`}
                                onClick={() => setModalidadEntrega('pickup')}
                            >
                                Pickup
                            </button>
                            <button
                                type="button"
                                className={`btn-modo-guinda ${modalidadEntrega === 'envio' ? 'active' : ''}`}
                                onClick={() => setModalidadEntrega('envio')}
                            >
                                Envío
                            </button>
                        </>
                    )}
                    <button
                        type="button"
                        className="btn-secundario"
                        onClick={() => setEditandoEntrega((prev) => !prev)}
                    >
                        {textoBotonEditar}
                    </button>
                </div>
            </div>

            {editandoEntrega && (
                <div style={{ marginTop: '0.85rem', paddingTop: '0.85rem', borderTop: '1px solid var(--border)' }}>
                    {esPickup ? (
                        <div style={{ display: 'grid', gap: '0.4rem' }}>
                            <label className="text-muted" style={{ fontSize: '0.8rem', fontWeight: 600 }}>
                                Selecciona la sucursal de recolección:
                            </label>
                            <select
                                className="form-control"
                                value={tiendaSeleccionada}
                                onChange={(e) => setTiendaSeleccionada(e.target.value)}
                            >
                                {(datos.tiendas || []).map((t) => (
                                    <option key={t.id} value={t.id}>
                                        {t.nombre} — {t.direccion}
                                    </option>
                                ))}
                            </select>
                        </div>
                    ) : (
                        <div style={{ display: 'grid', gap: '0.5rem' }}>
                            <label className="text-muted" style={{ fontSize: '0.8rem', fontWeight: 600 }}>
                                Dirección de entrega por paquetería:
                            </label>
                            <input
                                className="form-control"
                                placeholder="Calle, número y colonia"
                                value={direccionEnvio.calle}
                                onChange={(e) => actualizarCampoDireccion('calle', e.target.value)}
                            />
                            <div style={{ display: 'grid', gridTemplateColumns: '1fr 120px', gap: '0.5rem' }}>
                                <input
                                    className="form-control"
                                    placeholder="Ciudad y Estado"
                                    value={direccionEnvio.ciudad}
                                    onChange={(e) => actualizarCampoDireccion('ciudad', e.target.value)}
                                />
                                <input
                                    className="form-control"
                                    placeholder="CP"
                                    value={direccionEnvio.cp}
                                    onChange={(e) => actualizarCampoDireccion('cp', e.target.value)}
                                />
                            </div>
                            <input
                                className="form-control"
                                placeholder="Referencias de domicilio"
                                value={direccionEnvio.referencias}
                                onChange={(e) => actualizarCampoDireccion('referencias', e.target.value)}
                            />
                        </div>
                    )}
                </div>
            )}
        </div>
    );
}

function ItemCarrito({ item, onIrCatalogo, onCambiarCantidad, onEliminar }) {
    const brutoLinea = item.precio * item.cantidad;

    return (
        <div className="carrito-item">
            <img
                src={item.imagenUrl || SIN_IMAGEN}
                alt={item.nombre}
                className="carrito-item__img"
                onClick={onIrCatalogo}
                onError={(e) => {
                    e.currentTarget.onerror = null;
                    e.currentTarget.src = SIN_IMAGEN;
                }}
            />

            <div className="carrito-item__info">
                <span className="tarjeta__categoria">
                    {item.categoria} {item.marca ? `· ${item.marca}` : ''}
                </span>
                <h3 className="carrito-item__titulo" onClick={onIrCatalogo}>
                    {item.nombre}
                </h3>
                <p className="text-muted" style={{ fontSize: '0.82rem' }}>
                    Precio unitario: <strong>{mxn.format(item.precio)}</strong>{' '}
                    {item.precioAnterior && (
                        <span style={{ textDecoration: 'line-through', marginLeft: '4px' }}>
                            {mxn.format(item.precioAnterior)}
                        </span>
                    )}
                </p>
                <div className="carrito-item__links">
                    <button
                        type="button"
                        className="link-accion link-accion--peligro"
                        onClick={() => onEliminar(item.id)}
                    >
                        Eliminar
                    </button>
                </div>
            </div>

            <div className="carrito-item__cantidad">
                <div className="qty-stepper">
                    <button type="button" onClick={() => onCambiarCantidad(item.id, item.cantidad - 1)}>
                        −
                    </button>
                    <span>{item.cantidad}</span>
                    <button
                        type="button"
                        disabled={item.cantidad >= item.existencia}
                        onClick={() => onCambiarCantidad(item.id, item.cantidad + 1)}
                    >
                        +
                    </button>
                </div>
            </div>

            <div className="carrito-item__totales">
                <span className="text-muted" style={{ fontSize: '0.75rem', display: 'block' }}>
                    Precio bruto
                </span>
                <strong style={{ fontSize: '1.05rem', color: '#111827' }}>
                    {mxn.format(brutoLinea)}
                </strong>
            </div>
        </div>
    );
}

function ResumenCompra({
    esVendedor,
    tiendaActualObj,
    esPickup,
    ahorroRebajas,
    precioBruto,
    impuesto,
    costoEnvio,
    precioNeto,
}) {
    return (
        <aside className="carrito-resumen">
            <h3>{esVendedor ? 'Resumen de Venta POS' : 'Resumen de compra'}</h3>
            <div className="resumen-fila" style={{ fontSize: '0.82rem' }}>
                <span>Sucursal</span>
                <strong>{tiendaActualObj?.nombre || 'Sucursal seleccionada'}</strong>
            </div>
            <div className="resumen-fila" style={{ fontSize: '0.82rem' }}>
                <span>Entrega</span>
                <span>{esPickup ? 'Pickup en tienda' : 'Envío a domicilio'}</span>
            </div>
            <hr style={{ border: 'none', borderTop: '1px solid var(--border)', margin: '0.6rem 0' }} />

            {ahorroRebajas > 0 && (
                <div className="resumen-fila" style={{ color: '#15803d', fontWeight: 600 }}>
                    <span>Ahorro por rebajas</span>
                    <span>−{mxn.format(ahorroRebajas)}</span>
                </div>
            )}

            <div className="resumen-fila">
                <span>Subtotal (Precio Bruto)</span>
                <strong>{mxn.format(precioBruto)}</strong>
            </div>
            <div className="resumen-fila">
                <span>IVA (16%)</span>
                <span>{mxn.format(impuesto)}</span>
            </div>
            <div className="resumen-fila">
                <span>Costo de entrega</span>
                <span>{costoEnvio === 0 ? 'GRATIS' : mxn.format(costoEnvio)}</span>
            </div>

            <hr style={{ border: 'none', borderTop: '1px solid var(--border)', margin: '0.75rem 0' }} />
            <div className="resumen-fila resumen-total" style={{ color: '#72143e' }}>
                <span>Total a pagar (Neto)</span>
                <span>{mxn.format(precioNeto)}</span>
            </div>
            <p className="text-muted" style={{ fontSize: '0.75rem', marginTop: '0.45rem' }}>
                Hasta 12 MSI disponibles al pagar con tarjeta de crédito participante.
            </p>

            <Link
                to="/pago"
                className="btn-guinda-solido"
                style={{ display: 'block', textAlign: 'center', textDecoration: 'none', marginTop: '0.9rem', padding: '0.75rem' }}
            >
                {esVendedor ? 'Cobrar en caja →' : 'Proceder al pago →'}
            </Link>
        </aside>
    );
}

export default function Carrito({ sesion }) {
    const {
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
        cambiarCantidad,
        eliminarProducto,
        vaciarCarrito,
        totalArticulos,
        ahorroRebajas,
        precioBruto,
        costoEnvio,
        impuesto,
        precioNeto,
    } = useCarrito();

    const navigate = useNavigate();
    const esVendedor = sesion?.rol === 'vendedor';
    const esPickup = modalidadEntrega === 'pickup' || haySoloPickup;

    return (
        <div className="page-section">
            <div className="page-header">
                <div>
                    <h2>
                        {esVendedor ? 'Venta Actual POS' : 'Mi Carrito'} ({totalArticulos}{' '}
                        {totalArticulos === 1 ? 'artículo' : 'artículos'})
                    </h2>
                    <p className="text-muted">Revisa tus productos, modalidad de entrega e importes</p>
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
                    <Link to="/catalogo" className="btn-guinda-solido" style={{ display: 'inline-block', textDecoration: 'none' }}>
                        Ir al catálogo
                    </Link>
                </div>
            ) : (
                <div className="carrito-layout">
                    <div className="carrito-lista">
                        <PanelLogistica
                            modalidadEntrega={modalidadEntrega}
                            setModalidadEntrega={setModalidadEntrega}
                            tiendaSeleccionada={tiendaSeleccionada}
                            setTiendaSeleccionada={setTiendaSeleccionada}
                            tiendaActualObj={tiendaActualObj}
                            direccionEnvio={direccionEnvio}
                            setDireccionEnvio={setDireccionEnvio}
                            haySoloPickup={haySoloPickup}
                            fechaTentativa={fechaTentativa}
                        />

                        {items.map((item) => (
                            <ItemCarrito
                                key={item.id}
                                item={item}
                                onIrCatalogo={() => navigate('/catalogo')}
                                onCambiarCantidad={cambiarCantidad}
                                onEliminar={eliminarProducto}
                            />
                        ))}
                    </div>

                    <ResumenCompra
                        esVendedor={esVendedor}
                        tiendaActualObj={tiendaActualObj}
                        esPickup={esPickup}
                        ahorroRebajas={ahorroRebajas}
                        precioBruto={precioBruto}
                        impuesto={impuesto}
                        costoEnvio={costoEnvio}
                        precioNeto={precioNeto}
                    />
                </div>
            )}
        </div>
    );
}