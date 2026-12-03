import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { api } from '../api';
import { useCarrito } from '../estado/carrito';

const mxn = new Intl.NumberFormat('es-MX', { style: 'currency', currency: 'MXN' });
const PAYPAL_CLIENT_ID = import.meta.env.VITE_PAYPAL_CLIENT_ID || '';

function generarClaveEnvio() {
    if (typeof crypto !== 'undefined' && crypto.randomUUID) {
        return crypto.randomUUID();
    }
    return `env-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

export default function Pago() {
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
    const paypalContenedorRef = useRef(null);

    const [metodo, setMetodo] = useState(PAYPAL_CLIENT_ID ? 'paypal' : 'tarjeta');
    const [sdkListo, setSdkListo] = useState(false);
    const [procesando, setProcesando] = useState(false);
    const [error, setError] = useState('');

    const [titular, setTitular] = useState('');
    const [numero, setNumero] = useState('');
    const [vencimiento, setVencimiento] = useState('');
    const [cvv, setCvv] = useState('');

    useEffect(() => {
        if (!PAYPAL_CLIENT_ID) return;

        if (window.paypal) {
            setSdkListo(true);
            return;
        }

        const scriptId = 'paypal-sdk-intelipro';
        let script = document.getElementById(scriptId);
        if (!script) {
            script = document.createElement('script');
            script.id = scriptId;
            script.src = `https://www.paypal.com/sdk/js?client-id=${encodeURIComponent(PAYPAL_CLIENT_ID)}&currency=MXN`;
            script.async = true;
            script.onload = () => setSdkListo(true);
            script.onerror = () => setError('No se pudo cargar el SDK de PayPal. Usa tarjeta de respaldo.');
            document.body.appendChild(script);
        } else {
            script.onload = () => setSdkListo(true);
        }
    }, []);

    useEffect(() => {
        if (metodo !== 'paypal' || !sdkListo || !window.paypal || !paypalContenedorRef.current || items.length === 0) {
            return;
        }

        paypalContenedorRef.current.innerHTML = '';

        const productosPayload = items.map((i) => ({
            idProducto: i.idProducto,
            cantidad: i.cantidad,
        }));

        const botones = window.paypal.Buttons({
            style: { layout: 'vertical', color: 'gold', shape: 'rect', label: 'paypal' },
            createOrder: async () => {
                setError('');
                try {
                    const res = await api('/pagos/paypal/orden', {
                        method: 'POST',
                        body: JSON.stringify({
                            idTienda: tiendaSeleccionada,
                            claveEnvio: claveEnvioRef.current,
                            productos: productosPayload,
                        }),
                    });
                    return res.orderId;
                } catch (err) {
                    setError(err.message || 'No se pudo iniciar la orden en PayPal.');
                    throw err;
                }
            },
            onApprove: async (data) => {
                setProcesando(true);
                setError('');
                try {
                    const res = await api('/ventas', {
                        method: 'POST',
                        body: JSON.stringify({
                            idTienda: tiendaSeleccionada,
                            claveEnvio: claveEnvioRef.current,
                            productos: productosPayload,
                            paypalOrderId: data.orderID,
                        }),
                    });
                    completarCompra(res.comprobante);
                    navigate(`/comprobante/${res.comprobante.folio}`, { replace: true });
                } catch (err) {
                    setError(err.message || 'No se pudo confirmar la compra con PayPal.');
                } finally {
                    setProcesando(false);
                }
            },
            onError: () => {
                setError('Ocurrió un error en la ventana de PayPal Sandbox.');
            },
        });

        if (botones.isEligible()) {
            botones.render(paypalContenedorRef.current);
        }

        return () => {
            try {
                botones.close();
            } catch {
                // Ignorar cierre si el nodo ya se desmontó
            }
        };
    }, [metodo, sdkListo, items, tiendaSeleccionada]);

    const pagarConTarjeta = async (e) => {
        e.preventDefault();
        setError('');

        const soloDigitos = numero.replace(/\s+/g, '');
        if (soloDigitos.length < 13) {
            setError('Ingresa un número de tarjeta válido (ej. 4242 4242 4242 4242).');
            return;
        }
        if (!/^\d{2}\/\d{2}$/.test(vencimiento.trim())) {
            setError('El vencimiento debe tener formato MM/AA (ej. 08/29).');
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

            completarCompra(res.comprobante);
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
                    <p className="text-muted">Paga de forma segura con PayPal Sandbox o tarjeta de prueba</p>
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
                        <h3 style={{ marginBottom: '0.5rem' }}>Método de pago</h3>
                        <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
                            <button
                                type="button"
                                className={`btn-modo-guinda ${metodo === 'paypal' ? 'active' : ''}`}
                                onClick={() => {
                                    setMetodo('paypal');
                                    setError('');
                                }}
                            >
                                PayPal Sandbox (Principal)
                            </button>
                            <button
                                type="button"
                                className={`btn-modo-guinda ${metodo === 'tarjeta' ? 'active' : ''}`}
                                onClick={() => {
                                    setMetodo('tarjeta');
                                    setError('');
                                }}
                            >
                                Tarjeta de prueba (Respaldo)
                            </button>
                        </div>
                    </div>

                    {metodo === 'paypal' ? (
                        <div
                            style={{
                                background: '#f8fafc',
                                border: '1px solid var(--border)',
                                padding: '1rem',
                                borderRadius: '10px',
                            }}
                        >
                            {!PAYPAL_CLIENT_ID ? (
                                <div className="alert-warning-soft">
                                    Falta configurar <code>VITE_PAYPAL_CLIENT_ID</code> en el archivo <code>.env</code> de la raíz. Puedes usar la pestaña <strong>Tarjeta de prueba</strong> mientras tanto.
                                </div>
                            ) : (
                                <>
                                    <p className="text-muted" style={{ fontSize: '0.84rem', marginBottom: '0.75rem' }}>
                                        Inicia sesión con tu cuenta compradora de PayPal Sandbox para autorizar el pago en MXN.
                                    </p>
                                    <div ref={paypalContenedorRef} style={{ maxWidth: '420px' }} />
                                    {!sdkListo && (
                                        <p className="text-muted" style={{ fontSize: '0.82rem' }}>
                                            Cargando botones de PayPal...
                                        </p>
                                    )}
                                </>
                            )}
                        </div>
                    ) : (
                        <form onSubmit={pagarConTarjeta} style={{ display: 'grid', gap: '0.85rem' }}>
                            <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
                                <button
                                    type="button"
                                    className="btn-secundario"
                                    style={{ fontSize: '0.78rem' }}
                                    onClick={() => {
                                        setNumero('4242 4242 4242 4242');
                                        setVencimiento('08/29');
                                        setCvv('123');
                                        setTitular('Cliente Prueba');
                                        setError('');
                                    }}
                                >
                                    Rellenar tarjeta que aprueba
                                </button>
                                <button
                                    type="button"
                                    className="btn-secundario"
                                    style={{ fontSize: '0.78rem' }}
                                    onClick={() => {
                                        setNumero('4000 0000 0000 0002');
                                        setVencimiento('08/29');
                                        setCvv('123');
                                        setTitular('Cliente Prueba');
                                        setError('');
                                    }}
                                >
                                    Rellenar tarjeta que rechaza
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
                                        placeholder="08/29"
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
                    )}

                    {procesando && metodo === 'paypal' && (
                        <p style={{ color: '#72143e', fontWeight: 600 }}>
                            Confirmando orden con PayPal y generando comprobante...
                        </p>
                    )}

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