import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { api } from '../api';
import LogoInteliPro from '../componentes/LogoInteliPro';
import { useCarrito } from '../estado/carrito';

const mxn = new Intl.NumberFormat('es-MX', { style: 'currency', currency: 'MXN' });

function formatearFechaIso(iso) {
    if (!iso) return '';
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return iso;
    return d.toLocaleString('es-MX', {
        dateStyle: 'medium',
        timeStyle: 'short',
    });
}

export default function Comprobante() {
    const { folio } = useParams();
    const { ultimaVenta, setUltimaVenta, obtenerEntregaDeFolio } = useCarrito();
    const [logoFallo, setLogoFallo] = useState(false);

    const [comprobante, setComprobante] = useState(() => {
        if (folio && ultimaVenta?.folio === folio) return ultimaVenta;
        if (!folio && ultimaVenta) return ultimaVenta;
        return null;
    });
    const [cargando, setCargando] = useState(Boolean(folio));
    const [error, setError] = useState('');

    const [enviandoCorreo, setEnviandoCorreo] = useState(false);
    const [estadoCorreo, setEstadoCorreo] = useState(() =>
        ultimaVenta?.correoEnviado ? 'Comprobante enviado al correo electrónico registrado del cliente.' : ''
    );

    useEffect(() => {
        if (!folio) {
            setComprobante(ultimaVenta || null);
            setCargando(false);
            return;
        }

        if (ultimaVenta?.folio === folio) {
            setComprobante(ultimaVenta);
            setCargando(false);
            return;
        }

        let activo = true;
        setCargando(true);
        setError('');

        api(`/ventas/${encodeURIComponent(folio)}`)
            .then((res) => {
                if (!activo) return;
                setComprobante(res.comprobante);
                setUltimaVenta(res.comprobante);
            })
            .catch((err) => {
                if (!activo) return;
                setError(err.message || 'No se pudo cargar el comprobante.');
            })
            .finally(() => {
                if (activo) setCargando(false);
            });

        return () => {
            activo = false;
        };
    }, [folio]);

    const manejarEnviarCorreo = async () => {
        if (!comprobante?.folio) return;
        setEnviandoCorreo(true);
        setEstadoCorreo('');
        try {
            await api(`/ventas/${encodeURIComponent(comprobante.folio)}/correo`, {
                method: 'POST',
            });
            setEstadoCorreo('Comprobante enviado correctamente al correo electrónico del cliente.');
        } catch (err) {
            setEstadoCorreo(`Error: ${err.message || 'No se pudo enviar el correo.'}`);
        } finally {
            setEnviandoCorreo(false);
        }
    };

    if (cargando) {
        return (
            <div className="empty-card">
                <p style={{ color: '#72143e', fontWeight: 600 }}>Cargando comprobante {folio}...</p>
            </div>
        );
    }

    if (error || !comprobante) {
        return (
            <div className="empty-card">
                <h3>{error || 'No hay ningún comprobante disponible'}</h3>
                <div style={{ display: 'flex', gap: '0.6rem', justifyContent: 'center', marginTop: '1rem' }}>
                    <Link to="/mis-compras" className="btn-secundario" style={{ textDecoration: 'none' }}>
                        Ver mis compras
                    </Link>
                    <Link to="/catalogo" className="btn-guinda-solido" style={{ textDecoration: 'none' }}>
                        Ir al catálogo
                    </Link>
                </div>
            </div>
        );
    }

    const entrega = comprobante.entrega || obtenerEntregaDeFolio(comprobante.folio);
    const esEnvio = entrega?.tipoEntrega === 'envio';

    return (
        <div className="page-section">
            <div className="page-header">
                <div>
                    <h2>Comprobante de Venta</h2>
                    <p className="text-muted">Folio oficial emitido por InteliPro</p>
                </div>
                <div style={{ display: 'flex', gap: '0.6rem', flexWrap: 'wrap' }}>
                    <Link to="/mis-compras" className="btn-secundario" style={{ textDecoration: 'none' }}>
                        Mis compras
                    </Link>
                    <button
                        type="button"
                        className="btn-secundario"
                        disabled={enviandoCorreo}
                        onClick={manejarEnviarCorreo}
                    >
                        {enviandoCorreo ? 'Enviando correo...' : 'Enviar por correo'}
                    </button>
                    <button type="button" className="btn-guinda-solido" onClick={() => window.print()}>
                        Imprimir comprobante
                    </button>
                </div>
            </div>

            {estadoCorreo && (
                <div
                    role="status"
                    style={{
                        maxWidth: '680px',
                        margin: '0 auto 1rem auto',
                        width: '100%',
                        background: estadoCorreo.startsWith('Error:') ? '#fef2f2' : '#ecfdf5',
                        color: estadoCorreo.startsWith('Error:') ? '#991b1b' : '#065f46',
                        border: `1px solid ${estadoCorreo.startsWith('Error:') ? '#fecaca' : '#a7f3d0'}`,
                        padding: '0.75rem 1rem',
                        borderRadius: '8px',
                        fontSize: '0.86rem',
                        fontWeight: 600,
                    }}
                >
                    {estadoCorreo}
                </div>
            )}

            <div className="chart-card" style={{ maxWidth: '680px', margin: '0 auto', width: '100%' }}>
                <div
                    style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        borderBottom: '1px solid var(--border)',
                        paddingBottom: '1rem',
                        marginBottom: '1rem',
                        flexWrap: 'wrap',
                        gap: '0.75rem',
                    }}
                >
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                        {!logoFallo ? (
                            <img
                                src="/productos/logo.png"
                                alt="InteliPro"
                                style={{ width: '56px', height: '56px', objectFit: 'contain' }}
                                onError={() => setLogoFallo(true)}
                            />
                        ) : (
                            <LogoInteliPro size={48} />
                        )}
                        <div>
                            <strong style={{ fontSize: '1.15rem', color: '#72143e' }}>InteliPro</strong>
                            <div className="text-muted" style={{ fontSize: '0.8rem' }}>
                                Comprobante Oficial de Venta
                            </div>
                        </div>
                    </div>
                    <div style={{ textAlign: 'right', fontSize: '0.84rem' }}>
                        <div>
                            <strong>Folio:</strong> {comprobante.folio}
                        </div>
                        <div className="text-muted">{formatearFechaIso(comprobante.fecha)}</div>
                    </div>
                </div>

                <div
                    style={{
                        background: '#f8fafc',
                        padding: '0.85rem 1rem',
                        borderRadius: '8px',
                        marginBottom: '1rem',
                        fontSize: '0.85rem',
                        display: 'grid',
                        gap: '0.25rem',
                    }}
                >
                    <div>
                        <strong>Cliente:</strong> {comprobante.cliente}
                    </div>
                    <div>
                        <strong>{esEnvio ? 'Sucursal de despacho:' : 'Sucursal de recolección:'}</strong>{' '}
                        {comprobante.tienda}
                    </div>
                    <div>
                        <strong>Modalidad:</strong>{' '}
                        {esEnvio
                            ? 'Venta en línea · Envío a domicilio'
                            : 'Venta en línea · Recolección en tienda (Pickup)'}
                    </div>
                    {esEnvio && entrega?.direccionEnvio && (
                        <div>
                            <strong>Dirección de envío:</strong> {entrega.direccionEnvio}
                        </div>
                    )}
                    {comprobante.pago && (
                        <div>
                            <strong>Método de pago:</strong>{' '}
                            {comprobante.pago.last4
                                ? `${comprobante.pago.marca} terminación ****${comprobante.pago.last4}`
                                : comprobante.pago.marca}
                        </div>
                    )}
                    {typeof comprobante.saldoRestante === 'number' && (
                        <div style={{ color: '#15803d', marginTop: '0.2rem' }}>
                            <strong>Saldo disponible en tarjeta después de la compra:</strong>{' '}
                            {mxn.format(comprobante.saldoRestante)}
                        </div>
                    )}
                </div>

                <table className="tabla-datos">
                    <thead>
                        <tr>
                            <th>Producto</th>
                            <th>Cant.</th>
                            <th>Precio Unit.</th>
                            <th>Subtotal</th>
                        </tr>
                    </thead>
                    <tbody>
                        {(comprobante.lineas || []).map((linea, idx) => (
                            <tr key={`${linea.idProducto}-${idx}`}>
                                <td>{linea.nombre}</td>
                                <td>{linea.cantidad}</td>
                                <td>{mxn.format(linea.precioUnitario)}</td>
                                <td>{mxn.format(linea.subtotal)}</td>
                            </tr>
                        ))}
                    </tbody>
                </table>

                <div style={{ marginTop: '1rem', textAlign: 'right', fontSize: '0.92rem' }}>
                    <div>
                        Subtotal: <strong>{mxn.format(comprobante.subtotal)}</strong>
                    </div>
                    <div>
                        Impuesto (4.3 %): <strong>{mxn.format(comprobante.impuesto)}</strong>
                    </div>
                    <div style={{ fontSize: '1.15rem', color: '#72143e', marginTop: '0.35rem' }}>
                        Total Pagado: <strong>{mxn.format(comprobante.total)}</strong>
                    </div>
                </div>
            </div>
        </div>
    );
}