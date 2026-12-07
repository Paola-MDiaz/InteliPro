import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { api } from '../api';
import { useCarrito } from '../estado/carrito';

const mxn = new Intl.NumberFormat('es-MX', { style: 'currency', currency: 'MXN' });

function generarClaveEnvio() {
    if (typeof crypto !== 'undefined' && crypto.randomUUID) {
        return crypto.randomUUID();
    }
    return `env-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

export default function Pago({ sesion }) {
    const {
        items,
        tiendaSeleccionada,
        tiendaActualObj,
        tipoEntrega,
        direccionEnvio,
        subtotal,
        impuesto,
        total,
        completarCompra,
    } = useCarrito();

    const navigate = useNavigate();
    const claveEnvioRef = useRef(generarClaveEnvio());

    const [procesando, setProcesando] = useState(false);
    const [error, setError] = useState('');

    const [tarjetaBanco, setTarjetaBanco] = useState(null);
    const [cargandoTarjeta, setCargandoTarjeta] = useState(true);

    const [titular, setTitular] = useState(sesion?.nombre || '');
    const [numero, setNumero] = useState('');
    const [vencimiento, setVencimiento] = useState('');
    const [cvv, setCvv] = useState('');

    // Consultar tarjeta y saldo del cliente en bancoSimulado
    useEffect(() => {
        let activo = true;
        api('/tarjetas/mia')
            .then((res) => {
                if (!activo) return;
                const t = Array.isArray(res?.tarjetas) ? res.tarjetas[0] : null;
                setTarjetaBanco(t);
                if (t) {
                    setTitular(t.titular || sesion?.nombre || '');
                    setVencimiento(t.vencimiento || '12/28');
                }
            })
            .catch(() => {
                // Si el cliente no tiene tarjeta registrada, dejar formulario manual
            })
            .finally(() => {
                if (activo) setCargandoTarjeta(false);
            });
        return () => {
            activo = false;
        };
    }, [sesion?.nombre]);

    const pagarConTarjeta = async (e) => {
        e.preventDefault();
        setError('');

        const soloDigitos = numero.replace(/\s+/g, '');
        if (soloDigitos.length < 13) {
            setError('Ingresa un número de tarjeta válido (16 dígitos).');
            return;
        }
        if (!/^\d{2}\/\d{2}$/.test(vencimiento.trim())) {
            setError('El vencimiento debe tener formato MM/AA (ej. 12/28).');
            return;
        }
        if (cvv.trim().length < 3) {
            setError('Ingresa un código CVV de 3 o 4 dígitos.');
            return;
        }
        if (!titular.trim()) {
            setError('Ingresa el nombre del titular de la tarjeta.');
            return;
        }

        try {
            setProcesando(true);
            const res = await api('/ventas', {
                method: 'POST',
                body: JSON.stringify({
                    idTienda: tiendaSeleccionada,
                    claveEnvio: claveEnvioRef.current,
                    productos: items.map((i) => ({
                        idProducto: i.idProducto,
                        cantidad: i.cantidad,
                    })),
                    tarjeta: {
                        numero: soloDigitos,
                        vencimiento: vencimiento.trim(),
                        cvv: cvv.trim(),
                        titular: titular.trim(),
                    },
                }),
            });

            completarCompra({
                ...res.comprobante,
                saldoRestante: res.saldoRestante,
                correoEnviado: Boolean(res.correo),
            });
            navigate(`/comprobante/${res.comprobante.folio}`, { replace: true });
        } catch (err) {
            setError(err.message || 'El pago fue rechazado.');
        } finally {
            setProcesando(false);
        }
    };

    if (items.length === 0) {
        return (
            <div className="empty-card">
                <h3>No hay productos pendientes de pago</h3>
                <Link
                    to="/catalogo"
                    className="btn-guinda-solido"
                    style={{ display: 'inline-block', textDecoration: 'none', marginTop: '0.75rem' }}
                >
                    Volver al catálogo
                </Link>
            </div>
        );
    }

    return (
        <div className="page-section">
            <div className="page-header">
                <div>
                    <h2>Finalizar Compra</h2>
                    <p className="text-muted">Paga de forma segura con tu tarjeta bancaria</p>
                </div>
                <Link to="/carrito" className="btn-secundario" style={{ textDecoration: 'none' }}>
                    ← Volver al carrito
                </Link>
            </div>

            <div className="carrito-layout">
                <div className="chart-card" style={{ display: 'grid', gap: '1rem' }}>
                    <div
                        style={{
                            background: '#fdf2f8',
                            padding: '0.95rem 1rem',
                            borderRadius: '10px',
                            border: '1px solid #fbcfe8',
                        }}
                    >
                        <strong style={{ color: '#72143e' }}>
                            {tipoEntrega === 'envio'
                                ? `Envío a domicilio (despachado desde ${tiendaActualObj.nombre})`
                                : `Recolección en sucursal (Pickup): ${tiendaActualObj.nombre}`}
                        </strong>
                        <p className="text-muted" style={{ fontSize: '0.84rem', marginTop: '0.2rem' }}>
                            {tipoEntrega === 'envio'
                                ? `Dirección de entrega: ${direccionEnvio || 'Domicilio registrado por el cliente'}`
                                : `${tiendaActualObj.direccion}${tiendaActualObj.ciudad ? ` · ${tiendaActualObj.ciudad}` : ''}`}
                        </p>
                    </div>

                    <div>
                        <h3 style={{ marginBottom: '0.25rem' }}>Pago con tarjeta bancaria</h3>
                        <p className="text-muted" style={{ fontSize: '0.82rem' }}>
                            Verificación de titular y saldo en línea mediante el banco simulado
                        </p>
                    </div>

                    <form onSubmit={pagarConTarjeta} style={{ display: 'grid', gap: '0.85rem' }}>
                        {!cargandoTarjeta && tarjetaBanco && (
                            <div
                                style={{
                                    background: '#f8fafc',
                                    border: '1px solid #cbd5e1',
                                    padding: '0.85rem 1rem',
                                    borderRadius: '10px',
                                    display: 'flex',
                                    justifyContent: 'space-between',
                                    alignItems: 'center',
                                    flexWrap: 'wrap',
                                    gap: '0.5rem',
                                }}
                            >
                                <div style={{ fontSize: '0.85rem' }}>
                                    <strong>
                                        {tarjetaBanco.marca} •••• {tarjetaBanco.last4}
                                    </strong>{' '}
                                    · Vence {tarjetaBanco.vencimiento}
                                    <div className="text-muted" style={{ fontSize: '0.78rem' }}>
                                        Titular registrado: {tarjetaBanco.titular}
                                    </div>
                                </div>
                                <div style={{ textAlign: 'right' }}>
                                    <span className="text-muted" style={{ fontSize: '0.74rem', display: 'block' }}>
                                        Saldo disponible antes de comprar
                                    </span>
                                    <strong style={{ color: '#15803d', fontSize: '1.05rem' }}>
                                        {mxn.format(tarjetaBanco.saldo)}
                                    </strong>
                                </div>
                            </div>
                        )}

                        <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
                            <button
                                type="button"
                                className="btn-secundario"
                                style={{ fontSize: '0.78rem' }}
                                onClick={() => {
                                    setNumero(
                                        tarjetaBanco?.last4 === '4242'
                                            ? '4242 4242 4242 4242'
                                            : `4242 4242 4242 ${tarjetaBanco?.last4 || '4242'}`
                                    );
                                    setVencimiento(tarjetaBanco?.vencimiento || '12/28');
                                    setCvv('123');
                                    setTitular(tarjetaBanco?.titular || sesion?.nombre || '');
                                    setError('');
                                }}
                            >
                                Autocompletar datos de mi tarjeta
                            </button>
                            <button
                                type="button"
                                className="btn-secundario"
                                style={{ fontSize: '0.78rem' }}
                                onClick={() => {
                                    setNumero('4000 0000 0000 0002');
                                    setVencimiento('12/28');
                                    setCvv('123');
                                    setTitular(sesion?.nombre || 'Cliente Prueba');
                                    setError('');
                                }}
                            >
                                Probar tarjeta no registrada
                            </button>
                        </div>

                        <div>
                            <label className="text-muted" style={{ fontSize: '0.8rem', fontWeight: 600 }}>
                                Nombre del titular
                            </label>
                            <input
                                className="form-control"
                                placeholder="Como aparece en la tarjeta"
                                value={titular}
                                onChange={(e) => setTitular(e.target.value)}
                                required
                            />
                        </div>

                        <div>
                            <label className="text-muted" style={{ fontSize: '0.8rem', fontWeight: 600 }}>
                                Número de tarjeta
                            </label>
                            <input
                                className="form-control"
                                placeholder="4242 4242 4242 4242"
                                maxLength={19}
                                value={numero}
                                onChange={(e) => setNumero(e.target.value)}
                                required
                            />
                        </div>

                        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.75rem' }}>
                            <div>
                                <label className="text-muted" style={{ fontSize: '0.8rem', fontWeight: 600 }}>
                                    Vencimiento (MM/AA)
                                </label>
                                <input
                                    className="form-control"
                                    placeholder="12/28"
                                    maxLength={5}
                                    value={vencimiento}
                                    onChange={(e) => setVencimiento(e.target.value)}
                                    required
                                />
                            </div>
                            <div>
                                <label className="text-muted" style={{ fontSize: '0.8rem', fontWeight: 600 }}>
                                    CVV
                                </label>
                                <input
                                    type="password"
                                    className="form-control"
                                    placeholder="123"
                                    maxLength={4}
                                    value={cvv}
                                    onChange={(e) => setCvv(e.target.value)}
                                    required
                                />
                            </div>
                        </div>

                        <button
                            type="submit"
                            className="btn-guinda-solido"
                            style={{ padding: '0.8rem' }}
                            disabled={procesando}
                        >
                            {procesando ? 'Procesando pago...' : `Pagar ${mxn.format(total)}`}
                        </button>
                    </form>

                    {error && (
                        <div className="alert-warning-soft" role="alert">
                            {error}
                        </div>
                    )}
                </div>

                <aside className="carrito-resumen">
                    <h3>Resumen del pedido</h3>
                    <div className="resumen-fila" style={{ fontSize: '0.82rem' }}>
                        <span>Sucursal</span>
                        <strong>{tiendaActualObj.nombre}</strong>
                    </div>
                    <div className="resumen-fila" style={{ fontSize: '0.82rem' }}>
                        <span>Entrega</span>
                        <span>{tipoEntrega === 'envio' ? 'Envío a domicilio' : 'Recolección en tienda'}</span>
                    </div>
                    <hr style={{ border: 'none', borderTop: '1px solid var(--border)', margin: '0.6rem 0' }} />

                    <div className="resumen-fila">
                        <span>Subtotal</span>
                        <span>{mxn.format(subtotal)}</span>
                    </div>
                    <div className="resumen-fila">
                        <span>Impuesto (4.3 %)</span>
                        <span>{mxn.format(impuesto)}</span>
                    </div>
                    {tipoEntrega === 'envio' && (
                        <div className="resumen-fila">
                            <span>Costo de envío</span>
                            <span style={{ color: '#15803d', fontWeight: 600 }}>Gratis ($0.00)</span>
                        </div>
                    )}

                    <hr style={{ border: 'none', borderTop: '1px solid var(--border)', margin: '0.75rem 0' }} />
                    <div className="resumen-fila resumen-total" style={{ color: '#72143e' }}>
                        <span>Total a pagar</span>
                        <span>{mxn.format(total)}</span>
                    </div>
                </aside>
            </div>
        </div>
    );
}