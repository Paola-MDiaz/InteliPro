import { useNavigate } from 'react-router-dom';
import { useCarrito } from '../estado/carrito';

const mxn = new Intl.NumberFormat('es-MX', { style: 'currency', currency: 'MXN' });

export default function MisCompras() {
    const { ventasRealizadas, setUltimaVenta } = useCarrito();
    const navigate = useNavigate();

    const abrirTicket = (venta) => {
        setUltimaVenta(venta);
        navigate('/comprobante');
    };

    return (
        <div className="page-section">
            <div className="page-header">
                <div>
                    <h2>Mis Compras ({ventasRealizadas.length})</h2>
                    <p className="text-muted">Historial de pedidos realizados, envío de tickets por correo y seguimiento</p>
                </div>
            </div>

            <div style={{ display: 'grid', gap: '1rem' }}>
                {ventasRealizadas.map((v) => (
                    <div key={v.folio} className="chart-card" style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: '1rem', alignItems: 'center' }}>
                        <div>
                            <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center', marginBottom: '0.25rem' }}>
                                <strong style={{ fontSize: '1.05rem', color: '#72143e' }}>Folio {v.folio}</strong>
                                <span className="tag-cercania">{v.modalidad}</span>
                            </div>
                            <p className="text-muted" style={{ fontSize: '0.84rem' }}>
                                Fecha: {v.fecha} · Sucursal: <strong>{v.tienda.nombre}</strong>
                            </p>
                            <p className="text-muted" style={{ fontSize: '0.82rem' }}>
                                Artículos: {v.items.map((i) => `${i.cantidad}x ${i.nombre}`).join(', ')}
                            </p>
                            <p style={{ fontSize: '0.8rem', color: '#15803d', marginTop: '0.25rem' }}>
                                Comprobante enviado a: <strong>{v.correoDestino}</strong>
                            </p>
                        </div>

                        <div style={{ textAlign: 'right' }}>
                            <div style={{ fontSize: '1.15rem', fontWeight: 700, color: '#111827' }}>
                                {mxn.format(v.precioNeto)}
                            </div>
                            <div className="text-muted" style={{ fontSize: '0.78rem', marginBottom: '0.5rem' }}>
                                {v.banco} ****{v.last4} · {v.meses > 1 ? `${v.meses} MSI` : 'Contado'}
                            </div>
                            <button
                                type="button"
                                className="btn-guinda-solido"
                                onClick={() => abrirTicket(v)}
                            >
                                Ver comprobante / Ticket
                            </button>
                        </div>
                    </div>
                ))}
            </div>
        </div>
    );
}