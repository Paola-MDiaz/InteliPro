import { useEffect, useState } from 'react';
import {
    BarChart,
    Bar,
    XAxis,
    YAxis,
    Tooltip,
    ResponsiveContainer,
    CartesianGrid,
} from 'recharts';
import { api } from '../api';

const mxn = new Intl.NumberFormat('es-MX', { style: 'currency', currency: 'MXN' });
const MESES = ['Ene', 'Feb', 'Mar', 'Abr', 'May', 'Jun', 'Jul', 'Ago', 'Sep', 'Oct', 'Nov', 'Dic'];

export default function Dashboard({ sesion }) {
    const rol = sesion?.rol || 'cliente';

    const [anio, setAnio] = useState('2025');
    const [trimestre, setTrimestre] = useState('');
    const [idCategoria, setIdCategoria] = useState('');
    const [idTienda, setIdTienda] = useState('');
    const [idEmpleado, setIdEmpleado] = useState('');
    const [idFormaPago, setIdFormaPago] = useState('');

    const [datos, setDatos] = useState(null);
    const [cargando, setCargando] = useState(true);
    const [generando, setGenerando] = useState(false);
    const [mensajeGenerar, setMensajeGenerar] = useState('');
    const [error, setError] = useState('');
    const [recargaKey, setRecargaKey] = useState(0);

    useEffect(() => {
        let activo = true;
        setCargando(true);
        setError('');

        const params = new URLSearchParams({ anio });
        if (trimestre) params.set('trimestre', trimestre);
        if (idCategoria) params.set('idCategoria', idCategoria);
        if (idTienda) params.set('idTienda', idTienda);
        if (idEmpleado) params.set('idEmpleado', idEmpleado);
        if (idFormaPago) params.set('idFormaPago', idFormaPago);

        api(`/dashboard?${params.toString()}`)
            .then((res) => {
                if (!activo) return;
                setDatos(res);
            })
            .catch((err) => {
                if (!activo) return;
                setError(err.message || 'No se pudieron cargar las estadísticas.');
            })
            .finally(() => {
                if (activo) setCargando(false);
            });

        return () => {
            activo = false;
        };
    }, [anio, trimestre, idCategoria, idTienda, idEmpleado, idFormaPago, recargaKey]);

    const manejarGenerarEstadisticas = async () => {
        setGenerando(true);
        setMensajeGenerar('');
        setError('');
        try {
            const cuerpo = { anio: Number(anio) };
            if (idTienda) cuerpo.idTienda = Number(idTienda);
            await api('/estadisticas/generar', {
                method: 'POST',
                body: JSON.stringify(cuerpo),
            });
            setMensajeGenerar(`Estadísticas generadas correctamente para ${anio}.`);
            setRecargaKey((k) => k + 1);
        } catch (err) {
            setError(err.message || 'No se pudieron generar las estadísticas.');
        } finally {
            setGenerando(false);
        }
    };

    const opciones = datos?.opciones || {};
    const habilitados = datos?.habilitados || {};
    const kpis = datos?.kpis || {};
    const hayVentas = Number(kpis.cantidadVentas || 0) > 0;

    const graficaMensual = (datos?.porMes || []).map((m) => ({
        nombre: MESES[(m.mes || 1) - 1] || `M${m.mes}`,
        monto: m.monto,
        ventas: m.cantidadVentas,
    }));

    const graficaCategorias = (datos?.porCategoria || []).map((c) => ({
        nombre: c.nombre,
        monto: c.monto,
    }));

    const graficaMetodosPago = (datos?.porMetodoPago || []).map((p) => ({
        nombre: p.nombre,
        monto: p.monto,
        ventas: p.cantidadVentas,
    }));

    const titulosPorRol = {
        cliente: 'Resumen de Mis Compras',
        vendedor: 'Panel de Ventas y Comisiones por Zona',
        gerente: 'Estadísticas de Sucursal',
        administrativo: 'Dashboard Ejecutivo Global',
    };

    return (
        <div className="page-section">
            <div className="page-header">
                <div>
                    <h2>{titulosPorRol[rol] || 'Dashboard'}</h2>
                    <p className="text-muted">
                        Usuario: <strong>{sesion?.nombre || sesion?.email}</strong> · Rol: <strong>{rol}</strong>
                    </p>
                </div>

                {(rol === 'gerente' || rol === 'administrativo') && (
                    <button
                        type="button"
                        className="btn-guinda-solido"
                        disabled={generando}
                        onClick={manejarGenerarEstadisticas}
                    >
                        {generando ? 'Generando...' : `Generar estadísticas ${anio}`}
                    </button>
                )}
            </div>

            <div className="filtros-dashboard-card">
                <div className="filtros-dashboard-grid">
                    <div className="filtro-item">
                        <label>1. Año</label>
                        <select
                            className="form-control"
                            value={anio}
                            onChange={(e) => {
                                setAnio(e.target.value);
                                setMensajeGenerar('');
                            }}
                        >
                            {(opciones.anios || [2024, 2025, 2026, 2027]).map((a) => (
                                <option key={a} value={String(a)}>
                                    {a}
                                </option>
                            ))}
                        </select>
                    </div>

                    <div className="filtro-item">
                        <label>2. Trimestre</label>
                        <select
                            className="form-control"
                            value={trimestre}
                            onChange={(e) => setTrimestre(e.target.value)}
                        >
                            <option value="">Todo el año</option>
                            <option value="1">1er Trimestre (Ene–Mar)</option>
                            <option value="2">2do Trimestre (Abr–Jun)</option>
                            <option value="3">3er Trimestre (Jul–Sep)</option>
                            <option value="4">4to Trimestre (Oct–Dic)</option>
                        </select>
                    </div>

                    <div className="filtro-item">
                        <label>3. Categoría</label>
                        <select
                            className="form-control"
                            value={idCategoria}
                            onChange={(e) => setIdCategoria(e.target.value)}
                        >
                            <option value="">Todas las categorías</option>
                            {(opciones.categorias || []).map((c) => (
                                <option key={c.idCategoria} value={String(c.idCategoria)}>
                                    {c.nombre}
                                </option>
                            ))}
                        </select>
                    </div>

                    {(habilitados.sucursal || (opciones.sucursales || []).length > 0) && (
                        <div className="filtro-item">
                            <label>4. Sucursal</label>
                            <select
                                className="form-control"
                                value={habilitados.sucursal ? idTienda : String(datos?.filtros?.idTienda || '')}
                                disabled={!habilitados.sucursal}
                                onChange={(e) => {
                                    setIdTienda(e.target.value);
                                    setIdEmpleado('');
                                }}
                            >
                                {habilitados.sucursal && <option value="">Todas las sucursales</option>}
                                {(opciones.sucursales || []).map((t) => (
                                    <option key={t.idTienda} value={String(t.idTienda)}>
                                        {t.nombre}
                                    </option>
                                ))}
                            </select>
                        </div>
                    )}

                    {habilitados.vendedor && (
                        <div className="filtro-item">
                            <label>5. Vendedor</label>
                            <select
                                className="form-control"
                                value={idEmpleado}
                                onChange={(e) => setIdEmpleado(e.target.value)}
                            >
                                <option value="">Todos los vendedores</option>
                                {(opciones.vendedores || [])
                                    .filter((v) => !idTienda || String(v.idTienda) === idTienda)
                                    .map((v) => (
                                        <option key={v.idEmpleado} value={String(v.idEmpleado)}>
                                            {v.nombre}
                                        </option>
                                    ))}
                            </select>
                        </div>
                    )}

                    <div className="filtro-item">
                        <label>6. Método de pago</label>
                        <select
                            className="form-control"
                            value={idFormaPago}
                            onChange={(e) => setIdFormaPago(e.target.value)}
                        >
                            <option value="">Todos los métodos</option>
                            {(opciones.metodosPago || []).map((f) => (
                                <option key={f.idFormaPago} value={String(f.idFormaPago)}>
                                    {f.nombre}
                                </option>
                            ))}
                        </select>
                    </div>
                </div>
            </div>

            {mensajeGenerar && (
                <div
                    style={{
                        background: '#ecfdf5',
                        color: '#065f46',
                        border: '1px solid #a7f3d0',
                        padding: '0.75rem 1rem',
                        borderRadius: '8px',
                        marginBottom: '1rem',
                        fontWeight: 600,
                    }}
                >
                    {mensajeGenerar}
                </div>
            )}

            {error && (
                <div className="alert-warning-soft" style={{ marginBottom: '1rem' }}>
                    {error}
                </div>
            )}

            {cargando ? (
                <div className="empty-card">
                    <p style={{ color: '#72143e', fontWeight: 600 }}>Consultando métricas en MongoDB Atlas...</p>
                </div>
            ) : !hayVentas ? (
                <div className="empty-card">
                    <h3>Sin registros para los filtros seleccionados en {anio}</h3>
                    <p style={{ marginBottom: '1rem' }}>
                        Prueba seleccionando el año 2025 o ajusta los filtros superiores.
                    </p>
                    {(rol === 'gerente' || rol === 'administrativo') && (
                        <button
                            type="button"
                            className="btn-guinda-solido"
                            disabled={generando}
                            onClick={manejarGenerarEstadisticas}
                        >
                            {generando ? 'Generando...' : `Generar estadísticas ${anio}`}
                        </button>
                    )}
                </div>
            ) : (
                <>
                    <div className="kpi-grid">
                        <div className="kpi-card">
                            <span>{rol === 'cliente' ? 'Monto comprado (Subtotal)' : 'Monto de ventas (Subtotal)'}</span>
                            <strong>{mxn.format(kpis.montoTotal || 0)}</strong>
                        </div>
                        <div className="kpi-card">
                            <span>{rol === 'cliente' ? 'Compras realizadas' : 'Operaciones registradas'}</span>
                            <strong>{kpis.cantidadVentas || 0}</strong>
                        </div>
                        <div className="kpi-card">
                            <span>Ticket promedio</span>
                            <strong>{mxn.format(kpis.ticketPromedio || 0)}</strong>
                        </div>
                        <div className="kpi-card">
                            <span>Impuesto total (4.3 %)</span>
                            <strong>{mxn.format(kpis.impuestoTotal || 0)}</strong>
                        </div>
                        {rol !== 'cliente' && (
                            <div className="kpi-card">
                                <span>Comisión total por zona</span>
                                <strong>{mxn.format(kpis.comisionTotal || 0)}</strong>
                            </div>
                        )}
                        <div className="kpi-card">
                            <span>Venta mayor / menor</span>
                            <strong>
                                {mxn.format(datos?.ventaMayor || 0)} / {mxn.format(datos?.ventaMenor || 0)}
                            </strong>
                        </div>
                    </div>

                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))', gap: '1rem' }}>
                        <div className="chart-card">
                            <h3>Comportamiento Mensual ({anio})</h3>
                            <div style={{ width: '100%', height: 260 }}>
                                <ResponsiveContainer>
                                    <BarChart data={graficaMensual}>
                                        <CartesianGrid strokeDasharray="3 3" vertical={false} />
                                        <XAxis dataKey="nombre" />
                                        <YAxis />
                                        <Tooltip formatter={(valor) => mxn.format(valor)} />
                                        <Bar dataKey="monto" fill="#72143e" radius={[6, 6, 0, 0]} />
                                    </BarChart>
                                </ResponsiveContainer>
                            </div>
                        </div>

                        <div className="chart-card">
                            <h3>Ventas por Categoría ({anio})</h3>
                            <div style={{ width: '100%', height: 260 }}>
                                <ResponsiveContainer>
                                    <BarChart data={graficaCategorias}>
                                        <CartesianGrid strokeDasharray="3 3" vertical={false} />
                                        <XAxis dataKey="nombre" />
                                        <YAxis />
                                        <Tooltip formatter={(valor) => mxn.format(valor)} />
                                        <Bar dataKey="monto" fill="#9d174d" radius={[6, 6, 0, 0]} />
                                    </BarChart>
                                </ResponsiveContainer>
                            </div>
                        </div>

                        <div className="chart-card">
                            <h3>Ventas por Método de Pago ({anio})</h3>
                            <div style={{ width: '100%', height: 260 }}>
                                <ResponsiveContainer>
                                    <BarChart data={graficaMetodosPago}>
                                        <CartesianGrid strokeDasharray="3 3" vertical={false} />
                                        <XAxis dataKey="nombre" />
                                        <YAxis />
                                        <Tooltip
                                            formatter={(valor, name) =>
                                                name === 'monto' ? [mxn.format(valor), 'Monto'] : [valor, 'Ventas']
                                            }
                                        />
                                        <Bar dataKey="monto" fill="#be185d" radius={[6, 6, 0, 0]} />
                                    </BarChart>
                                </ResponsiveContainer>
                            </div>
                        </div>
                    </div>

                    {datos?.productoMasVendido && (
                        <div className="chart-card" style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: '1rem' }}>
                            <div>
                                <span className="text-muted" style={{ fontSize: '0.8rem' }}>Producto más vendido</span>
                                <div>
                                    <strong>{datos.productoMasVendido.nombre}</strong> ({datos.productoMasVendido.unidades} uds · {mxn.format(datos.productoMasVendido.monto)})
                                </div>
                            </div>
                            {datos?.productoMenosVendido && (
                                <div>
                                    <span className="text-muted" style={{ fontSize: '0.8rem' }}>Producto menos vendido</span>
                                    <div>
                                        <strong>{datos.productoMenosVendido.nombre}</strong> ({datos.productoMenosVendido.unidades} uds · {mxn.format(datos.productoMenosVendido.monto)})
                                    </div>
                                </div>
                            )}
                        </div>
                    )}

                    {rol !== 'cliente' && (
                        <div className="chart-card">
                            <h3>Comisiones por Vendedor (Porcentaje según Zona de Sucursal)</h3>
                            {(datos?.comisiones || []).length === 0 ? (
                                <p className="text-muted">No hay ventas físicas con vendedor en este filtro (las ventas en línea no generan comisión).</p>
                            ) : (
                                <table className="tabla-datos">
                                    <thead>
                                        <tr>
                                            <th>ID Empleado</th>
                                            <th>Vendedor</th>
                                            <th>Sucursal</th>
                                            <th>Ventas Físicas</th>
                                            <th>Monto Vendido</th>
                                            <th>% Zona</th>
                                            <th>Comisión</th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {datos.comisiones.map((c) => (
                                            <tr key={c.idEmpleado}>
                                                <td>{c.idEmpleado}</td>
                                                <td>{c.nombre}</td>
                                                <td>Tienda {c.idTienda}</td>
                                                <td>{c.ventas}</td>
                                                <td>{mxn.format(c.monto)}</td>
                                                <td>{c.porcentaje} %</td>
                                                <td><strong>{mxn.format(c.comision)}</strong></td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            )}
                        </div>
                    )}
                </>
            )}
        </div>
    );
}