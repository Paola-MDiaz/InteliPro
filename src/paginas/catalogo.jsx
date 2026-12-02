import { useEffect, useState } from 'react';
import { api } from '../api';
import BarraEntrega from '../componentes/BarraEntrega';
import TarjetaProducto from '../componentes/TarjetaProducto';
import DetalleProductoModal from '../componentes/DetalleProductoModal';
import { useCarrito } from '../estado/carrito';

export default function Catalogo() {
    const [categorias, setCategorias] = useState([]);
    const [categoriaActiva, setCategoriaActiva] = useState('');
    const [busqueda, setBusqueda] = useState('');
    const [pagina, setPagina] = useState(1);

    const [productos, setProductos] = useState([]);
    const [totalProductos, setTotalProductos] = useState(0);
    const [porPagina, setPorPagina] = useState(8);
    const [cargando, setCargando] = useState(true);
    const [error, setError] = useState('');
    const [productoActivo, setProductoActivo] = useState(null);

    const { agregarProducto, tiendaSeleccionada, tiendaActualObj } = useCarrito();

    useEffect(() => {
        let activo = true;
        api('/categories')
            .then((res) => {
                if (!activo) return;
                setCategorias(Array.isArray(res?.categorias) ? res.categorias : []);
            })
            .catch(() => {
                // Se maneja en la carga principal si falla la sesión
            });
        return () => {
            activo = false;
        };
    }, []);

    useEffect(() => {
        setPagina(1);
    }, [tiendaSeleccionada, categoriaActiva, busqueda]);

    useEffect(() => {
        let activo = true;
        setCargando(true);
        setError('');

        const params = new URLSearchParams({
            idTienda: String(tiendaSeleccionada),
            pagina: String(pagina),
        });
        if (categoriaActiva) params.set('categoria', String(categoriaActiva));
        if (busqueda.trim()) params.set('buscar', busqueda.trim());

        api(`/productos?${params.toString()}`)
            .then((res) => {
                if (!activo) return;
                setProductos(Array.isArray(res?.productos) ? res.productos : []);
                setTotalProductos(Number(res?.total || 0));
                setPorPagina(Number(res?.porPagina || 8));
            })
            .catch((err) => {
                if (!activo) return;
                setError(err.message || 'No se pudo cargar el catálogo.');
            })
            .finally(() => {
                if (activo) setCargando(false);
            });

        return () => {
            activo = false;
        };
    }, [tiendaSeleccionada, categoriaActiva, busqueda, pagina]);

    const totalPaginas = Math.max(1, Math.ceil(totalProductos / porPagina));

    const manejarAgregar = (prod) => {
        agregarProducto({
            ...prod,
            id: prod.idProducto,
        });
    };

    return (
        <section style={{ padding: '4px 0' }}>
            <BarraEntrega />

            <div
                style={{
                    display: 'flex',
                    gap: '0.75rem',
                    flexWrap: 'wrap',
                    alignItems: 'center',
                    marginBottom: '0.75rem',
                }}
            >
                <input
                    type="search"
                    className="form-control"
                    style={{ maxWidth: '340px' }}
                    placeholder="Buscar producto por nombre..."
                    value={busqueda}
                    onChange={(e) => setBusqueda(e.target.value)}
                />
                <span className="text-muted" style={{ fontSize: '0.84rem' }}>
                    {totalProductos} {totalProductos === 1 ? 'producto encontrado' : 'productos encontrados'}
                </span>
            </div>

            <div className="filtros-categorias-scroll">
                <button
                    type="button"
                    className="filtro-btn"
                    onClick={() => setCategoriaActiva('')}
                    disabled={categoriaActiva === ''}
                >
                    Todas
                </button>

                {categorias.map((c) => (
                    <button
                        key={c.idCategoria}
                        type="button"
                        className="filtro-btn"
                        onClick={() => setCategoriaActiva(c.idCategoria)}
                        disabled={categoriaActiva === c.idCategoria}
                    >
                        {c.nombre}
                    </button>
                ))}
            </div>

            {error && (
                <div className="alert-warning-soft" style={{ marginBottom: '1rem' }}>
                    {error}
                </div>
            )}

            {cargando ? (
                <div className="empty-card">
                    <p style={{ color: '#72143e', fontWeight: 600 }}>Cargando productos de {tiendaActualObj.nombre}...</p>
                </div>
            ) : productos.length === 0 ? (
                <div className="empty-card">
                    <h3>Sin productos disponibles con ese filtro</h3>
                    <p className="text-muted">Prueba cambiando la categoría o el término de búsqueda.</p>
                </div>
            ) : (
                <>
                    <div
                        style={{
                            display: 'grid',
                            gridTemplateColumns: 'repeat(auto-fill, minmax(220px, 1fr))',
                            gap: '16px',
                        }}
                    >
                        {productos.map((p) => (
                            <TarjetaProducto
                                key={p.idProducto}
                                producto={p}
                                nombreSucursal={tiendaActualObj.nombre}
                                onAgregar={manejarAgregar}
                                onVerDetalle={setProductoActivo}
                            />
                        ))}
                    </div>

                    {totalPaginas > 1 && (
                        <div
                            style={{
                                display: 'flex',
                                justifyContent: 'center',
                                alignItems: 'center',
                                gap: '0.75rem',
                                marginTop: '1.25rem',
                            }}
                        >
                            <button
                                type="button"
                                className="btn-secundario"
                                disabled={pagina <= 1}
                                onClick={() => setPagina((prev) => Math.max(1, prev - 1))}
                            >
                                ← Anterior
                            </button>
                            <span style={{ fontSize: '0.88rem', fontWeight: 600 }}>
                                Página {pagina} de {totalPaginas}
                            </span>
                            <button
                                type="button"
                                className="btn-secundario"
                                disabled={pagina >= totalPaginas}
                                onClick={() => setPagina((prev) => Math.min(totalPaginas, prev + 1))}
                            >
                                Siguiente →
                            </button>
                        </div>
                    )}
                </>
            )}

            <DetalleProductoModal
                producto={productoActivo}
                onCerrar={() => setProductoActivo(null)}
                onAgregar={manejarAgregar}
            />
        </section>
    );
}