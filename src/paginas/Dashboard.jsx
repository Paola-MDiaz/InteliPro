import { useMemo, useState } from 'react';
import {
    BarChart,
    Bar,
    XAxis,
    YAxis,
    Tooltip,
    ResponsiveContainer,
    CartesianGrid,
} from 'recharts';
import { useCarrito } from '../estado/carrito';

const mxn = new Intl.NumberFormat('es-MX', { style: 'currency', currency: 'MXN' });

const VENTAS_BASE = [
    { id: 'V-101', anio: '2025', periodo: 'Q1', categoria: 'Celulares', sucursal: 'T1', sucursalNombre: 'Tienda 1 - Sucursal Centro', vendedor: 'vendedor_02', cliente: 'cliente_demo', metodo: 'Tarjeta', monto: 17500 },
    { id: 'V-102', anio: '2025', periodo: 'Q1', categoria: 'Computadoras', sucursal: 'T2', sucursalNombre: 'Tienda 2 - Sucursal Norte', vendedor: 'vendedor_05', cliente: 'otro_cliente', metodo: 'Tarjeta', monto: 24000 },
    { id: 'V-103', anio: '2025', periodo: 'Q2', categoria: 'Audio', sucursal: 'T1', sucursalNombre: 'Tienda 1 - Sucursal Centro', vendedor: 'vendedor_02', cliente: 'cliente_demo', metodo: 'Efectivo', monto: 5600 },
    { id: 'V-104', anio: '2025', periodo: 'Q2', categoria: 'Accesorios', sucursal: 'T3', sucursalNombre: 'Tienda 3 - Sucursal Sur', vendedor: 'vendedor_05', cliente: 'otro_cliente', metodo: 'Tarjeta', monto: 3850 },
    { id: 'V-105', anio: '2025', periodo: 'Q3', categoria: 'Electrodomésticos', sucursal: 'T4', sucursalNombre: 'Tienda 4 - Sucursal Bajío', vendedor: 'vendedor_02', cliente: 'cliente_demo', metodo: 'Transferencia', monto: 8400 },
    { id: 'V-106', anio: '2025', periodo: 'Q3', categoria: 'Celulares', sucursal: 'T2', sucursalNombre: 'Tienda 2 - Sucursal Norte', vendedor: 'vendedor_05', cliente: 'otro_cliente', metodo: 'Tarjeta', monto: 13000 },
    { id: 'V-107', anio: '2025', periodo: 'Q4', categoria: 'Computadoras', sucursal: 'T1', sucursalNombre: 'Tienda 1 - Sucursal Centro', vendedor: 'vendedor_02', cliente: 'cliente_demo', metodo: 'Tarjeta', monto: 30000 },
    { id: 'V-108', anio: '2025', periodo: 'Q4', categoria: 'Juegos', sucursal: 'T3', sucursalNombre: 'Tienda 3 - Sucursal Sur', vendedor: 'vendedor_05', cliente: 'otro_cliente', metodo: 'Tarjeta', monto: 6899 },
];

export default function Dashboard({ sesion }) {
    const { ventasRealizadas } = useCarrito();
    const rol = sesion?.rol || 'cliente';

    const [anio, setAnio] = useState('2025');
    const [periodo, setPeriodo] = useState('TODOS');
    const [categoria, setCategoria] = useState('TODAS');
    const [sucursal, setSucursal] = useState(
        rol === 'gerente' ? sesion?.idTienda || 'T1' : 'TODAS'
    );
    const [vendedorFiltro, setVendedorFiltro] = useState('TODOS');
    const [metodoPago, setMetodoPago] = useState('TODOS');
    const [generadoManual, setGeneradoManual] = useState(false);

    const todasLasVentas = useMemo(() => {
        const dinamico = (ventasRealizadas || []).flatMap((v) =>
            (v.items || []).map((item, idx) => ({
                id: `${v.folio}-${idx + 1}`,
                anio: v.anio || '2026',
                periodo: v.periodo || 'Q4',
                categoria: item.categoria || 'General',
                sucursal: v.tienda?.id || 'T1',
                sucursalNombre: v.tienda?.nombre || 'Tienda 1 - Sucursal Centro',
                vendedor: v.vendedor || null,
                cliente: v.cliente || 'cliente_demo',
                metodo: v.metodoPago || 'Tarjeta',
                monto: +(item.precio * item.cantidad).toFixed(2),
            }))
        );
        return [...dinamico, ...VENTAS_BASE];
    }, [ventasRealizadas]);

    const datosAutorizados = useMemo(() => {
        if (rol === 'cliente') {
            return todasLasVentas.filter(
                (v) => v.cliente === (sesion?.usuario || 'cliente_demo') || v.cliente === 'cliente_mostrador'
            );
        }
        if (rol === 'vendedor') {
            return todasLasVentas.filter((v) => v.vendedor === (sesion?.usuario || 'vendedor_02'));
        }
        if (rol === 'gerente') {
            const tiendaGerente = sesion?.idTienda || 'T1';
            return todasLasVentas.filter((v) => v.sucursal === tiendaGerente);
        }
        return todasLasVentas;
    }, [todasLasVentas, rol, sesion]);

    const ventasFiltradas = useMemo(() => {
        const tieneRegistrosEnAnio = datosAutorizados.some((v) => v.anio === anio);
        if (!tieneRegistrosEnAnio && !generadoManual) return [];

        const baseAnio = tieneRegistrosEnAnio
            ? datosAutorizados.filter((v) => v.anio === anio)
            : datosAutorizados.filter((v) => v.anio === '2025');

        return baseAnio.filter((v) => {
            const okPeriodo = periodo === 'TODOS' || v.periodo === periodo;
            const okCat = categoria === 'TODAS' || v.categoria === categoria;
            const okSuc = sucursal === 'TODAS' || v.sucursal === sucursal;
            const okVend = vendedorFiltro === 'TODOS' || v.vendedor === vendedorFiltro;
            const okMet = metodoPago === 'TODOS' || v.metodo === metodoPago;
            return okPeriodo && okCat && okSuc && okVend && okMet;
        });
    }, [datosAutorizados, anio, periodo, categoria, sucursal, vendedorFiltro, metodoPago, generadoManual]);

    // Solo las ventas realizadas en físico con vendedor asignado generan comisión
    const ventasConComision = useMemo(() => {
        return ventasFiltradas.filter((v) => Boolean(v.vendedor));
    }, [ventasFiltradas]);

    const kpis = useMemo(() => {
        if (ventasFiltradas.length === 0) return null;
        const montos = ventasFiltradas.map((v) => v.monto);
        const totalMonto = montos.reduce((a, b) => a + b, 0);
        return {
            totalMonto,
            cantidadVentas: ventasFiltradas.length,
            promedio: totalMonto / ventasFiltradas.length,
            ventaMayor: Math.max(...montos),
            ventaMenor: Math.min(...montos),
        };
    }, [ventasFiltradas]);

    const datosGrafica = useMemo(() => {
        const mapa = {};
        ventasFiltradas.forEach((v) => {
            mapa[v.categoria] = (mapa[v.categoria] || 0) + v.monto;
        });
        return Object.entries(mapa).map(([nombre, total]) => ({ nombre, total }));
    }, [ventasFiltradas]);

    const titulosPorRol = {
        cliente: 'Resumen de Mis Compras',
        vendedor: `Panel de Ventas y Comisiones (${sesion?.usuario || 'vendedor_02'})`,
        gerente: `Estadísticas de Sucursal (${sesion?.idTienda || 'T1'})`,
        administrativo: 'Dashboard Ejecutivo Global (Todas las Sucursales)',
    };

    return (
        <div className="page-section">
            <div className="page-header">
                <div>
                    <h2>{titulosPorRol[rol]}</h2>
                    <p className="text-muted">
                        Usuario: <strong>{sesion?.nombre || sesion?.usuario}</strong> · Rol: <strong>{rol}</strong>
                    </p>
                </div>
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
                                setGeneradoManual(false);
                            }}
                        >
                            <option value="2024">2024 (Sin datos)</option>
                            <option value="2025">2025 (Histórico)</option>
                            <option value="2026">2026 (Compras recientes)</option>
                            <option value="2027">2027 (Sin datos)</option>
                        </select>
                    </div>

                    <div className="filtro-item">
                        <label>2. Periodo</label>
                        <select className="form-control" value={periodo} onChange={(e) => setPeriodo(e.target.value)}>
                            <option value="TODOS">Todo el año</option>
                            <option value="Q1">1er Trimestre (Ene–Mar)</option>
                            <option value="Q2">2do Trimestre (Abr–Jun)</option>
                            <option value="Q3">3er Trimestre (Jul–Sep)</option>
                            <option value="Q4">4to Trimestre (Oct–Dic)</option>
                        </select>
                    </div>

                    <div className="filtro-item">
                        <label>3. Categoría</label>
                        <select className="form-control" value={categoria} onChange={(e) => setCategoria(e.target.value)}>
                            <option value="TODAS">Todas las categorías</option>
                            <option value="Celulares">Celulares</option>
                            <option value="Computadoras">Computadoras</option>
                            <option value="Audio">Audio</option>
                            <option value="Accesorios">Accesorios</option>
                            <option value="Electrodomésticos">Electrodomésticos</option>
                            <option value="Juegos">Juegos</option>
                            <option value="Hogar y Muebles">Hogar y Muebles</option>
                            <option value="Relojes y Joyería">Relojes y Joyería</option>
                            <option value="Temporada">Temporada</option>
                        </select>
                    </div>

                    {(rol === 'administrativo' || rol === 'gerente') && (
                        <div className="filtro-item">
                            <label>4. Sucursal</label>
                            <select
                                className="form-control"
                                value={sucursal}
                                disabled={rol === 'gerente'}
                                onChange={(e) => setSucursal(e.target.value)}
                            >
                                {rol === 'administrativo' && <option value="TODAS">Todas las sucursales</option>}
                                <option value="T1">T1 - Sucursal Centro</option>
                                <option value="T2">T2 - Sucursal Norte</option>
                                <option value="T3">T3 - Sucursal Sur</option>
                                <option value="T4">T4 - Sucursal Bajío</option>
                            </select>
                        </div>
                    )}

                    {rol === 'administrativo' && (
                        <div className="filtro-item">
                            <label>5. Vendedor</label>
                            <select className="form-control" value={vendedorFiltro} onChange={(e) => setVendedorFiltro(e.target.value)}>
                                <option value="TODOS">Todos los vendedores</option>
                                <option value="vendedor_02">vendedor_02</option>
                                <option value="vendedor_05">vendedor_05</option>
                            </select>
                        </div>
                    )}

                    <div className="filtro-item">
                        <label>6. Método de pago</label>
                        <select className="form-control" value={metodoPago} onChange={(e) => setMetodoPago(e.target.value)}>
                            <option value="TODOS">Todos los métodos</option>
                            <option value="Tarjeta">Tarjeta</option>
                            <option value="Transferencia">Transferencia</option>
                            <option value="Efectivo">Efectivo</option>
                        </select>
                    </div>
                </div>
            </div>

            {!kpis ? (
                <div className="empty-card">
                    <h3>Sin estadísticas registradas para {anio}</h3>
                    <p style={{ marginBottom: '1rem' }}>No hay registros consolidados para esta selección.</p>
                    <button type="button" className="btn-guinda-solido" onClick={() => setGeneradoManual(true)}>
                        Generar proyección {anio}
                    </button>
                </div>
            ) : (
                <>
                    <div className="kpi-grid">
                        <div className="kpi-card">
                            <span>{rol === 'cliente' ? 'Monto total comprado (Bruto)' : 'Monto global de ventas (Bruto)'}</span>
                            <strong>{mxn.format(kpis.totalMonto)}</strong>
                        </div>
                        <div className="kpi-card">
                            <span>{rol === 'cliente' ? 'Líneas de compra' : 'Operaciones registradas'}</span>
                            <strong>{kpis.cantidadVentas}</strong>
                        </div>
                        <div className="kpi-card">
                            <span>Ticket promedio</span>
                            <strong>{mxn.format(kpis.promedio)}</strong>
                        </div>
                        <div className="kpi-card">
                            <span>Operación mayor / menor</span>
                            <strong>
                                {mxn.format(kpis.ventaMayor)} / {mxn.format(kpis.ventaMenor)}
                            </strong>
                        </div>
                    </div>

                    <div className="chart-card">
                        <h3>Distribución por Categoría ({anio})</h3>
                        <div style={{ width: '100%', height: 270 }}>
                            <ResponsiveContainer>
                                <BarChart data={datosGrafica}>
                                    <CartesianGrid strokeDasharray="3 3" vertical={false} />
                                    <XAxis dataKey="nombre" />
                                    <YAxis />
                                    <Tooltip formatter={(valor) => mxn.format(valor)} />
                                    <Bar dataKey="total" fill="#72143e" radius={[6, 6, 0, 0]} />
                                </BarChart>
                            </ResponsiveContainer>
                        </div>
                    </div>

                    {(rol === 'vendedor' || rol === 'gerente' || rol === 'administrativo') && (
                        <div className="chart-card">
                            <h3>
                                {rol === 'vendedor'
                                    ? 'Mis Comisiones Generadas en Ventas Físicas (5%)'
                                    : 'Detalle de Ventas Físicas y Comisiones por Vendedor (5%)'}
                            </h3>
                            {ventasConComision.length === 0 ? (
                                <p className="text-muted">No hay ventas en mostrador con vendedor asignado en este filtro.</p>
                            ) : (
                                <table className="tabla-datos">
                                    <thead>
                                        <tr>
                                            <th>Folio</th>
                                            <th>Sucursal</th>
                                            <th>Categoría</th>
                                            <th>Vendedor</th>
                                            <th>Método</th>
                                            <th>Subtotal Bruto</th>
                                            <th>Comisión (5%)</th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {ventasConComision.map((v) => (
                                            <tr key={v.id}>
                                                <td>{v.id}</td>
                                                <td>{v.sucursalNombre}</td>
                                                <td>{v.categoria}</td>
                                                <td>{v.vendedor}</td>
                                                <td>{v.metodo}</td>
                                                <td>{mxn.format(v.monto)}</td>
                                                <td><strong>{mxn.format(v.monto * 0.05)}</strong></td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            )}
                        </div>
                    )}

                    {(rol === 'administrativo' || rol === 'cliente') && (
                        <div className="chart-card">
                            <h3>
                                {rol === 'cliente'
                                    ? 'Historial Consolidado de Mis Compras'
                                    : 'Desglose Global de Ventas e IVA Recaudado (16%)'}
                            </h3>
                            <table className="tabla-datos">
                                <thead>
                                    <tr>
                                        <th>Folio</th>
                                        <th>Sucursal</th>
                                        <th>Categoría</th>
                                        <th>Canal / Vendedor</th>
                                        <th>Subtotal Bruto</th>
                                        <th>IVA (16%)</th>
                                        <th>Total Neto</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {ventasFiltradas.map((v) => (
                                        <tr key={v.id}>
                                            <td>{v.id}</td>
                                            <td>{v.sucursalNombre}</td>
                                            <td>{v.categoria}</td>
                                            <td>{v.vendedor ? `Mostrador (${v.vendedor})` : 'Compra en línea'}</td>
                                            <td>{mxn.format(v.monto)}</td>
                                            <td>{mxn.format(v.monto * 0.16)}</td>
                                            <td><strong>{mxn.format(v.monto * 1.16)}</strong></td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    )}
                </>
            )}
        </div>
    );
}