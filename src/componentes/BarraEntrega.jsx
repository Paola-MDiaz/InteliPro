import { useEffect } from 'react';
import { useCarrito } from '../estado/carrito';

export default function BarraEntrega() {
    const {
        tiendas,
        recargarTiendas,
        tiendaSeleccionada,
        setTiendaSeleccionada,
        tiendaActualObj,
        tipoEntrega,
        setTipoEntrega,
    } = useCarrito();

    useEffect(() => {
        if (tiendas.length === 0) {
            recargarTiendas();
        }
    }, []);

    return (
        <div
            className="chart-card"
            style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                flexWrap: 'wrap',
                gap: '0.75rem',
                marginBottom: '1rem',
                borderLeft: '4px solid #72143e',
            }}
        >
            <div>
                <strong style={{ color: '#72143e' }}>
                    Sucursal activa: {tiendaActualObj.nombre}
                </strong>
                <p className="text-muted" style={{ fontSize: '0.82rem', marginTop: '0.15rem' }}>
                    {tiendaActualObj.direccion}
                    {tiendaActualObj.ciudad ? ` · ${tiendaActualObj.ciudad}` : ''} ·{' '}
                    {tipoEntrega === 'envio' ? 'Envío a domicilio' : 'Recolección en tienda (Pickup)'}
                </p>
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', flexWrap: 'wrap' }}>
                <div style={{ display: 'flex', gap: '0.35rem' }}>
                    <button
                        type="button"
                        className={`btn-modo-guinda ${tipoEntrega === 'pickup' ? 'active' : ''}`}
                        onClick={() => setTipoEntrega('pickup')}
                    >
                        Pickup
                    </button>
                    <button
                        type="button"
                        className={`btn-modo-guinda ${tipoEntrega === 'envio' ? 'active' : ''}`}
                        onClick={() => setTipoEntrega('envio')}
                    >
                        Envío
                    </button>
                </div>

                <label htmlFor="selector-tienda-catalogo" className="text-muted" style={{ fontSize: '0.82rem', fontWeight: 600 }}>
                    Tienda:
                </label>
                <select
                    id="selector-tienda-catalogo"
                    className="form-control"
                    style={{ width: 'auto', minWidth: '220px' }}
                    value={tiendaSeleccionada}
                    onChange={(e) => setTiendaSeleccionada(Number(e.target.value))}
                >
                    {tiendas.map((t) => (
                        <option key={t.idTienda} value={t.idTienda}>
                            {t.nombre} ({t.ciudad})
                        </option>
                    ))}
                </select>
            </div>
        </div>
    );
}