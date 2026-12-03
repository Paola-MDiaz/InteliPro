import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api';
import { useCarrito } from '../estado/carrito';

const mxn = new Intl.NumberFormat('es-MX', { style: 'currency', currency: 'MXN' });

function formatearFecha(iso) {
    if (!iso) return '';
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return iso;
    return d.toLocaleString('es-MX', {
        dateStyle: 'medium',
        timeStyle: 'short',
    });
}

export default function MisCompras() {
    const [ventas, setVentas] = useState([]);
    const [cargando, setCargando] = useState(true);
    const [error, setError] = useState('');
    const { obtenerEntregaDeFolio } = useCarrito();

    useEffect(() => {
        let activo = true;
        setCargando(true);
        api('/ventas/mias')
            .then((res) => {
                if (!activo) return;
                setVentas(Array.isArray(res?.ventas) ? res.ventas : []);
            })
            .catch((err) => {
                if (!activo) return;
                setError(err.message || 'No se pudo cargar tu historial de compras.');
            })
            .finally(() => {
                if (activo) setCargando(false);
            });

        return () => {
            activo = false;
        };
    }, []);

    return (
        <div className="page-section">
            <div className="page-header">
                <div>
                    <h2>Mis Compras ({ventas.length})</h2>
                    <p className="text-muted">Historial oficial de compras realizadas con tu cuenta</p>
                </div>
            </div>

            {error && <div className="alert-warning-soft">{error}</div>}

            {cargando ? (
                <div className="empty-card">
                    <p style={{ color: '#72143e', fontWeight: 600 }}>Cargando historial de compras...</p>
                </div>
            ) : ventas.length === 0 ? (
                <div className="empty-card">
                    <h3>Aún no tienes compras registradas</h3>
                    <p style={{ marginBottom: '1rem' }}>Explora el catálogo y realiza tu primera compra en línea.</p>
                    <Link
                        to="/catalogo"
                        className="btn-guinda-solido"
                        style={{ display: 'inline-block', textDecoration: 'none' }}
                    >
                        Ir al catálogo
                    </Link>
                </div>
            ) : (
                <div style={{ display: 'grid', gap: '1rem' }}>
                    {ventas.map((v) => {
                        const entrega = obtenerEntregaDeFolio(v.folio);
                        const esEnvio = entrega?.tipoEntrega === 'envio';

                        return (
                            <div
                                key={v.folio}
                                className="chart-card"
                                style={{
                                    display: 'flex',
                                    justifyContent: 'space-between',
                                    flexWrap: 'wrap',
                                    gap: '1rem',
                                    alignItems: 'center',
                                }}
                            >
                                <div>
                                    <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center', marginBottom: '0.25rem' }}>
                                        <strong style={{ fontSize: '1.05rem', color: '#72143e' }}>Folio {v.folio}</strong>
                                        <span className="tag-cercania">
                                            {esEnvio ? 'Envío a domicilio' : 'Recolección en tienda'}
                                        </span>
                                    </div>
                                    <p className="text-muted" style={{ fontSize: '0.84rem' }}>
                                        Fecha: {formatearFecha(v.fecha)} · Sucursal: <strong>{v.tienda}</strong>
                                    </p>
                                </div>

                                <div style={{ textAlign: 'right' }}>
                                    <div style={{ fontSize: '1.15rem', fontWeight: 700, color: '#111827', marginBottom: '0.5rem' }}>
                                        {mxn.format(v.total)}
                                    </div>
                                    <Link
                                        to={`/comprobante/${v.folio}`}
                                        className="btn-guinda-solido"
                                        style={{ display: 'inline-block', textDecoration: 'none' }}
                                    >
                                        Ver comprobante
                                    </Link>
                                </div>
                            </div>
                        );
                    })}
                </div>
            )}
        </div>
    );
}