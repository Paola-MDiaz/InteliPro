import { useState, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { useCarrito } from '../estado/carrito';

const mxn = new Intl.NumberFormat('es-MX', { style: 'currency', currency: 'MXN' });

function validarLuhn(numero) {
    const limpio = numero.replace(/\D/g, '');
    if (limpio.length < 13 || limpio.length > 19) return false;
    let suma = 0;
    let alternar = false;
    for (let i = limpio.length - 1; i >= 0; i--) {
        let n = parseInt(limpio[i], 10);
        if (alternar) {
            n *= 2;
            if (n > 9) n -= 9;
        }
        suma += n;
        alternar = !alternar;
    }
    return suma % 10 === 0;
}

const REGLAS_BANCOS = {
    BBVA: { maxMeses: 12, min3: 1000, min6: 2500, min9: 4500, min12: 7000, beneficio: 'Puntos BBVA dobles en compras a MSI' },
    Citibanamex: { maxMeses: 12, min3: 1200, min6: 3000, min9: 5000, min12: 7500, beneficio: '10% de bonificación en compras mayores a $5,000' },
    Santander: { maxMeses: 9, min3: 1000, min6: 2800, min9: 4800, min12: 999999, beneficio: '5% Cashback en tecnología y hogar' },
    Banorte: { maxMeses: 12, min3: 1500, min6: 3000, min9: 5500, min12: 8000, beneficio: 'Bonificación en estado de cuenta' },
    'Nu / Plata': { maxMeses: 6, min3: 800, min6: 2000, min9: 999999, min12: 999999, beneficio: 'Diferimiento directo sin comisiones ocultas' },
};

export default function Pago({ sesion }) {
    const {
        items,
        modalidadEntrega,
        tiendaActualObj,
        direccionEnvio,
        setDireccionEnvio,
        haySoloPickup,
        fechaTentativa,
        precioBruto,
        costoEnvio,
        impuesto,
        precioNeto,
        registrarVenta,
    } = useCarrito();

    const navigate = useNavigate();
    const esVendedor = sesion?.rol === 'vendedor';

    const [metodoPago, setMetodoPago] = useState('tarjeta');
    const [montoEfectivo, setMontoEfectivo] = useState('');
    const [titular, setTitular] = useState('');
    const [correoDestino, setCorreoDestino] = useState('cliente@intelipro.mx');
    const [tarjeta, setTarjeta] = useState('');
    const [expiracion, setExpiracion] = useState('');
    const [cvv, setCvv] = useState('');
    const [tipoTarjeta, setTipoTarjeta] = useState('credito');
    const [banco, setBanco] = useState('BBVA');
    const [meses, setMeses] = useState(1);
    const [error, setError] = useState('');

    const productosAplicanMSI = useMemo(() => {
        return items.some((i) => i.precio >= 800 || i.categoria !== 'Accesorios');
    }, [items]);

    const reglaBanco = REGLAS_BANCOS[banco] || REGLAS_BANCOS.BBVA;

    const planesDisponibles = useMemo(() => {
        const base = [
            { meses: 1, etiqueta: '1 pago de contado', disponible: true, motivo: '' },
        ];

        if (tipoTarjeta === 'debito') {
            return [
                { meses: 1, etiqueta: '1 pago de contado (Tarjeta de Débito)', disponible: true, motivo: '' },
                { meses: 3, etiqueta: '3 Meses Sin Intereses', disponible: false, motivo: 'Solo tarjetas de crédito' },
                { meses: 6, etiqueta: '6 Meses Sin Intereses', disponible: false, motivo: 'Solo tarjetas de crédito' },
            ];
        }

        if (!productosAplicanMSI) {
            return [
                { meses: 1, etiqueta: '1 pago de contado', disponible: true, motivo: '' },
                { meses: 3, etiqueta: '3 Meses Sin Intereses', disponible: false, motivo: 'Artículos no participantes en MSI' },
            ];
        }

        const candidatos = [
            { m: 3, min: reglaBanco.min3 },
            { m: 6, min: reglaBanco.min6 },
            { m: 9, min: reglaBanco.min9 },
            { m: 12, min: reglaBanco.min12 },
        ];

        candidatos.forEach(({ m, min }) => {
            if (m <= reglaBanco.maxMeses) {
                const ok = precioNeto >= min;
                base.push({
                    meses: m,
                    etiqueta: `${m} Meses Sin Intereses (${banco})`,
                    disponible: ok,
                    motivo: ok ? '' : `Monto mínimo ${mxn.format(min)}`,
                });
            }
        });

        return base;
    }, [tipoTarjeta, productosAplicanMSI, reglaBanco, precioNeto, banco]);

    const efectivoNumerico = parseFloat(montoEfectivo) || 0;
    const cambioEfectivo = Math.max(0, +(efectivoNumerico - precioNeto).toFixed(2));

    const confirmarPago = (e) => {
        e.preventDefault();
        setError('');

        if (!correoDestino.includes('@')) {
            setError('Ingresa un correo electrónico válido para enviar el comprobante.');
            return;
        }

        let datosPago;

        if (metodoPago === 'efectivo') {
            if (efectivoNumerico < precioNeto) {
                setError(`El monto recibido debe ser mayor o igual a ${mxn.format(precioNeto)}.`);
                return;
            }
            datosPago = {
                metodoPago: 'Efectivo',
                banco: 'Caja Sucursal',
                tipoTarjeta: 'Efectivo',
                meses: 1,
                pagoMensual: precioNeto,
                last4: 'EFEC',
                titular: titular.trim() || 'Cliente Mostrador',
            };
        } else {
            const soloDigitos = tarjeta.replace(/\D/g, '');
            if (!validarLuhn(soloDigitos)) {
                setError('El número de tarjeta no es válido (verifica los 16 dígitos).');
                return;
            }
            if (cvv.trim().length < 3) {
                setError('Ingresa un código CVV válido de 3 o 4 dígitos.');
                return;
            }
            datosPago = {
                metodoPago: 'Tarjeta',
                banco,
                tipoTarjeta: tipoTarjeta === 'credito' ? 'Crédito' : 'Débito',
                meses,
                pagoMensual: +(precioNeto / meses).toFixed(2),
                last4: soloDigitos.slice(-4),
                titular,
            };
        }

        const ahora = new Date();
        const trimestre = `Q${Math.floor(ahora.getMonth() / 3) + 1}`;
        const folio = `IP-${Date.now().toString().slice(-6)}`;

        // Solo las ventas registradas en punto de venta físico por un vendedor generan comisión (5%)
        const vendedorAsignado = esVendedor ? (sesion?.usuario || 'vendedor_02') : null;
        const comisionVenta = esVendedor ? +(precioBruto * 0.05).toFixed(2) : 0;

        const venta = {
            folio,
            fecha: ahora.toLocaleString('es-MX'),
            anio: String(ahora.getFullYear()),
            periodo: trimestre,
            canalVenta: esVendedor ? 'Tienda Física (POS)' : 'Tienda en Línea',
            modalidad: modalidadEntrega === 'pickup' || haySoloPickup ? 'Pickup en tienda' : 'Envío a domicilio',
            tienda: tiendaActualObj,
            direccionEnvio,
            fechaTentativa,
            correoDestino,
            cliente: esVendedor ? 'cliente_mostrador' : (sesion?.usuario || 'cliente_demo'),
            vendedor: vendedorAsignado,
            comision: comisionVenta,
            ...datosPago,
            items: [...items],
            precioBruto,
            impuesto,
            costoEnvio,
            precioNeto,
        };

        registrarVenta(venta);
        navigate('/comprobante', { replace: true });
    };

    return (
        <div className="page-section">
            <div className="page-header">
                <div>
                    <h2>{esVendedor ? 'Cobro en Caja POS y Comprobante' : 'Pago y Envío de Comprobante'}</h2>
                    <p className="text-muted">Verifica el método de pago y recibe el ticket electrónico al correo</p>
                </div>
            </div>

            <div className="carrito-layout">
                <form className="chart-card" onSubmit={confirmarPago} style={{ display: 'grid', gap: '1rem' }}>
                    <div style={{ background: '#fdf2f8', padding: '0.95rem 1rem', borderRadius: '10px', border: '1px solid #fbcfe8' }}>
                        <strong style={{ color: '#72143e' }}>
                            {modalidadEntrega === 'pickup' || haySoloPickup
                                ? `Recoger en: ${tiendaActualObj.nombre}`
                                : 'Envío por paquetería a domicilio'}
                        </strong>
                        <p className="text-muted" style={{ fontSize: '0.84rem', marginTop: '0.25rem' }}>
                            {modalidadEntrega === 'pickup' || haySoloPickup
                                ? `${tiendaActualObj.direccion} · Listo: ${fechaTentativa}`
                                : `${direccionEnvio.calle}, ${direccionEnvio.ciudad} (CP ${direccionEnvio.cp}) · Entrega aprox.: ${fechaTentativa}`}
                        </p>
                        {modalidadEntrega === 'envio' && !haySoloPickup && (
                            <input
                                className="form-control"
                                style={{ marginTop: '0.5rem' }}
                                placeholder="Referencias de entrega (color de casa, entre calles)"
                                value={direccionEnvio.referencias}
                                onChange={(e) => setDireccionEnvio({ ...direccionEnvio, referencias: e.target.value })}
                            />
                        )}
                    </div>

                    <h3>Correo para envío de ticket</h3>
                    <div>
                        <label className="text-muted" style={{ fontSize: '0.8rem', fontWeight: 600 }}>
                            Correo electrónico del comprador (se enviará el comprobante digital automáticamente)
                        </label>
                        <input
                            type="email"
                            className="form-control"
                            placeholder="tu-correo@ejemplo.com"
                            value={correoDestino}
                            onChange={(e) => setCorreoDestino(e.target.value)}
                            required
                        />
                    </div>

                    {esVendedor && (
                        <div>
                            <h3 style={{ marginBottom: '0.5rem' }}>Modalidad de cobro en caja</h3>
                            <div style={{ display: 'flex', gap: '0.5rem' }}>
                                <button
                                    type="button"
                                    className={`btn-modo-guinda ${metodoPago === 'tarjeta' ? 'active' : ''}`}
                                    onClick={() => setMetodoPago('tarjeta')}
                                >
                                    Terminal Bancaria (Tarjeta)
                                </button>
                                <button
                                    type="button"
                                    className={`btn-modo-guinda ${metodoPago === 'efectivo' ? 'active' : ''}`}
                                    onClick={() => setMetodoPago('efectivo')}
                                >
                                    Efectivo en Caja
                                </button>
                            </div>
                        </div>
                    )}

                    {metodoPago === 'efectivo' ? (
                        <div style={{ background: '#f8fafc', border: '1px solid var(--border)', padding: '1rem', borderRadius: '10px', display: 'grid', gap: '0.75rem' }}>
                            <strong style={{ color: '#72143e' }}>Cobro en Efectivo — {tiendaActualObj.nombre}</strong>
                            <div>
                                <label className="text-muted" style={{ fontSize: '0.8rem', fontWeight: 600 }}>
                                    Nombre del cliente (opcional)
                                </label>
                                <input
                                    className="form-control"
                                    placeholder="Cliente Mostrador"
                                    value={titular}
                                    onChange={(e) => setTitular(e.target.value)}
                                />
                            </div>
                            <div>
                                <label className="text-muted" style={{ fontSize: '0.8rem', fontWeight: 600 }}>
                                    Efectivo recibido (Total a cobrar: {mxn.format(precioNeto)})
                                </label>
                                <input
                                    type="number"
                                    step="0.01"
                                    className="form-control"
                                    placeholder={String(precioNeto)}
                                    value={montoEfectivo}
                                    onChange={(e) => setMontoEfectivo(e.target.value)}
                                    required
                                />
                            </div>
                            {efectivoNumerico >= precioNeto && (
                                <div style={{ fontSize: '0.92rem', color: '#15803d', fontWeight: 700 }}>
                                    Cambio a entregar: {mxn.format(cambioEfectivo)}
                                </div>
                            )}
                        </div>
                    ) : (
                        <>
                            <h3>Datos de tarjeta</h3>
                            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.75rem' }}>
                                <div>
                                    <label className="text-muted" style={{ fontSize: '0.8rem', fontWeight: 600 }}>Tipo de tarjeta</label>
                                    <select
                                        className="form-control"
                                        value={tipoTarjeta}
                                        onChange={(e) => {
                                            setTipoTarjeta(e.target.value);
                                            setMeses(1);
                                        }}
                                    >
                                        <option value="credito">Tarjeta de Crédito (Aplica MSI)</option>
                                        <option value="debito">Tarjeta de Débito (Contado)</option>
                                    </select>
                                </div>
                                <div>
                                    <label className="text-muted" style={{ fontSize: '0.8rem', fontWeight: 600 }}>Banco emisor</label>
                                    <select
                                        className="form-control"
                                        value={banco}
                                        onChange={(e) => {
                                            setBanco(e.target.value);
                                            setMeses(1);
                                        }}
                                    >
                                        <option value="BBVA">BBVA</option>
                                        <option value="Citibanamex">Citibanamex</option>
                                        <option value="Santander">Santander</option>
                                        <option value="Banorte">Banorte</option>
                                        <option value="Nu / Plata">Nu / Plata Card</option>
                                    </select>
                                </div>
                            </div>

                            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.75rem' }}>
                                <div>
                                    <label className="text-muted" style={{ fontSize: '0.8rem', fontWeight: 600 }}>Nombre del titular</label>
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
                                        Número de tarjeta (Prueba: 4532015112830366)
                                    </label>
                                    <input
                                        className="form-control"
                                        placeholder="4532 0151 1283 0366"
                                        maxLength={19}
                                        value={tarjeta}
                                        onChange={(e) => setTarjeta(e.target.value)}
                                        required
                                    />
                                </div>
                            </div>

                            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.75rem' }}>
                                <div>
                                    <label className="text-muted" style={{ fontSize: '0.8rem', fontWeight: 600 }}>Vencimiento (MM/AA)</label>
                                    <input
                                        className="form-control"
                                        placeholder="08/29"
                                        maxLength={5}
                                        value={expiracion}
                                        onChange={(e) => setExpiracion(e.target.value)}
                                        required
                                    />
                                </div>
                                <div>
                                    <label className="text-muted" style={{ fontSize: '0.8rem', fontWeight: 600 }}>CVV</label>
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

                            <div style={{ background: '#f8fafc', border: '1px solid var(--border)', padding: '1rem', borderRadius: '10px' }}>
                                <strong style={{ color: '#72143e', display: 'block', marginBottom: '0.25rem' }}>
                                    Deducción de Meses Sin Intereses — {banco} ({tipoTarjeta === 'credito' ? 'Crédito' : 'Débito'})
                                </strong>
                                <p className="text-muted" style={{ fontSize: '0.8rem', marginBottom: '0.6rem' }}>
                                    Beneficio del banco: {reglaBanco.beneficio}
                                </p>

                                <div style={{ display: 'grid', gap: '0.45rem' }}>
                                    {planesDisponibles.map((op) => {
                                        const mensualidad = precioNeto / op.meses;
                                        return (
                                            <label
                                                key={op.meses}
                                                style={{
                                                    display: 'flex',
                                                    justifyContent: 'space-between',
                                                    alignItems: 'center',
                                                    padding: '0.5rem 0.75rem',
                                                    borderRadius: '8px',
                                                    background: op.disponible ? '#ffffff' : '#f1f5f9',
                                                    opacity: op.disponible ? 1 : 0.6,
                                                    border: meses === op.meses ? '2px solid #72143e' : '1px solid #e2e8f0',
                                                    cursor: op.disponible ? 'pointer' : 'not-allowed',
                                                }}
                                            >
                                                <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                                                    <input
                                                        type="radio"
                                                        name="msi"
                                                        disabled={!op.disponible}
                                                        checked={meses === op.meses}
                                                        onChange={() => setMeses(op.meses)}
                                                    />
                                                    <span style={{ fontSize: '0.84rem', fontWeight: 600 }}>
                                                        {op.etiqueta} {op.motivo && `(${op.motivo})`}
                                                    </span>
                                                </div>
                                                <strong style={{ color: '#72143e', fontSize: '0.88rem' }}>
                                                    {op.meses === 1 ? mxn.format(precioNeto) : `${op.meses}x ${mxn.format(mensualidad)}`}
                                                </strong>
                                            </label>
                                        );
                                    })}
                                </div>
                            </div>
                        </>
                    )}

                    {error && <div className="alert-warning-soft">{error}</div>}

                    <button type="submit" className="btn-guinda-solido" style={{ padding: '0.8rem' }}>
                        {esVendedor
                            ? `Registrar venta y enviar ticket a ${correoDestino}`
                            : `Confirmar compra y enviar ticket a ${correoDestino}`}
                    </button>
                </form>

                <aside className="carrito-resumen">
                    <h3>Resumen del pedido</h3>
                    <div className="resumen-fila">
                        <span>Subtotal (Bruto)</span>
                        <span>{mxn.format(precioBruto)}</span>
                    </div>
                    <div className="resumen-fila">
                        <span>IVA (16%)</span>
                        <span>{mxn.format(impuesto)}</span>
                    </div>
                    <div className="resumen-fila">
                        <span>Entrega ({modalidadEntrega === 'pickup' || haySoloPickup ? 'Pickup' : 'Paquetería'})</span>
                        <span>{costoEnvio === 0 ? 'GRATIS' : mxn.format(costoEnvio)}</span>
                    </div>
                    {esVendedor && (
                        <div className="resumen-fila" style={{ color: '#15803d', fontSize: '0.82rem' }}>
                            <span>Comisión vendedor (5%)</span>
                            <strong>{mxn.format(precioBruto * 0.05)}</strong>
                        </div>
                    )}
                    <hr style={{ border: 'none', borderTop: '1px solid var(--border)', margin: '0.75rem 0' }} />
                    <div className="resumen-fila resumen-total" style={{ color: '#72143e' }}>
                        <span>Total Neto</span>
                        <span>{mxn.format(precioNeto)}</span>
                    </div>
                    {metodoPago === 'tarjeta' && meses > 1 && (
                        <p style={{ fontSize: '0.82rem', color: '#15803d', fontWeight: 600, marginTop: '0.5rem' }}>
                            Pagas {meses} mensualidades sin intereses de {mxn.format(precioNeto / meses)} con {banco}.
                        </p>
                    )}
                </aside>
            </div>
        </div>
    );
}