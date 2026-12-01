import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useCarrito } from '../estado/carrito';

const mxn = new Intl.NumberFormat('es-MX', { style: 'currency', currency: 'MXN' });

export default function Comprobante() {
    const { ultimaVenta } = useCarrito();
    const [reenviado, setReenviado] = useState(false);

    if (!ultimaVenta) {
        return (
            <div className="empty-card">
                <h3>No hay ningún comprobante reciente</h3>
                <Link to="/catalogo" className="btn-guinda-solido" style={{ display: 'inline-block', textDecoration: 'none' }}>
                    Ir al catálogo
                </Link>
            </div>
        );
    }

    return (
        <div className="page-section">
            <div className="page-header">
                <div>
                    <h2>Comprobante de Venta</h2>
                    <p className="text-muted">
                        Ticket digital enviado a <strong>{ultimaVenta.correoDestino}</strong>
                    </p>
                </div>
                <div style={{ display: 'flex', gap: '0.6rem', flexWrap: 'wrap' }}>
                    <button
                        type="button"
                        className="btn-secundario"
                        onClick={() => setReenviado(true)}
                    >
                        {reenviado ? 'Correo reenviado' : 'Reenviar a mi correo'}
                    </button>
                    <button
                        type="button"
                        className="btn-guinda-solido"
                        onClick={() => window.print()}
                    >
                        Imprimir ticket
                    </button>
                </div>
            </div>

            <div className="chart-card" style={{ maxWidth: '680px', margin: '0 auto', width: '100%' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottom: '1px solid var(--border)', paddingBottom: '1rem', marginBottom: '1rem' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                        <img src="/logo-intelipro.png" alt="InteliPro" style={{ width: '54px', height: '54px', objectFit: 'contain' }} />
                        <div>
                            <strong style={{ fontSize: '1.15rem', color: '#72143e' }}>InteliPro</strong>
                            <div className="text-muted" style={{ fontSize: '0.8rem' }}>Comprobante Electrónico Oficial</div>
                        </div>
                    </div>
                    <div style={{ textAlign: 'right', fontSize: '0.82rem' }}>
                        <div><strong>Folio:</strong> {ultimaVenta.folio}</div>
                        <div className="text-muted">{ultimaVenta.fecha}</div>
                    </div>
                </div>

                <div style={{ background: '#f8fafc', padding: '0.85rem 1rem', borderRadius: '8px', marginBottom: '1rem', fontSize: '0.85rem' }}>
                    <div><strong>Correo de envío:</strong> {ultimaVenta.correoDestino}</div>
                    <div><strong>Modalidad:</strong> {ultimaVenta.modalidad}</div>
                    <div><strong>Sucursal que surte:</strong> {ultimaVenta.tienda.nombre} ({ultimaVenta.tienda.direccion})</div>
                    {ultimaVenta.modalidad === 'Envío a domicilio' ? (
                        <div><strong>Dirección de entrega:</strong> {ultimaVenta.direccionEnvio.calle}, {ultimaVenta.direccionEnvio.ciudad} (CP {ultimaVenta.direccionEnvio.cp}) · Entrega aprox.: {ultimaVenta.fechaTentativa}</div>
                    ) : (
                        <div><strong>Indicaciones Pickup:</strong> Presentar folio en módulo de entrega · Disponible: {ultimaVenta.fechaTentativa}</div>
                    )}
                    <div style={{ marginTop: '0.35rem' }}>
                        <strong>Pago:</strong> Tarjeta {ultimaVenta.banco} terminación <code>****{ultimaVenta.last4}</code> ·{' '}
                        {ultimaVenta.meses > 1
                            ? `${ultimaVenta.meses} MSI de ${mxn.format(ultimaVenta.pagoMensual)}`
                            : 'Pago de contado'}
                    </div>
                </div>

                <table className="tabla-datos">
                    <thead>
                        <tr>
                            <th>Producto</th>
                            <th>Cant.</th>
                            <th>Precio Unit.</th>
                            <th>Importe Bruto</th>
                        </tr>
                    </thead>
                    <tbody>
                        {ultimaVenta.items.map((item) => (
                            <tr key={item.id}>
                                <td>{item.nombre}</td>
                                <td>{item.cantidad}</td>
                                <td>{mxn.format(item.precio)}</td>
                                <td>{mxn.format(item.precio * item.cantidad)}</td>
                            </tr>
                        ))}
                    </tbody>
                </table>

                <div style={{ marginTop: '1rem', textAlign: 'right', fontSize: '0.92rem' }}>
                    <div>Subtotal (Bruto): <strong>{mxn.format(ultimaVenta.precioBruto)}</strong></div>
                    <div>IVA (16%): <strong>{mxn.format(ultimaVenta.impuesto)}</strong></div>
                    <div>Envío: <strong>{ultimaVenta.costoEnvio === 0 ? 'GRATIS' : mxn.format(ultimaVenta.costoEnvio)}</strong></div>
                    <div style={{ fontSize: '1.15rem', color: '#72143e', marginTop: '0.35rem' }}>
                        Total Pagado (Neto): <strong>{mxn.format(ultimaVenta.precioNeto)}</strong>
                    </div>
                </div>
            </div>
        </div>
    );
}