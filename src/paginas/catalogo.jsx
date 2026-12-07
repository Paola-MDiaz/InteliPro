import { useEffect, useState } from 'react';
import { api } from '../api';
import BarraEntrega from '../componentes/BarraEntrega';
import TarjetaProducto from '../componentes/TarjetaProducto';
import DetalleProductoModal from '../componentes/DetalleProductoModal';
import { useCarrito } from '../estado/carrito';

export default function Catalogo() {
    const [categorias, setCategorias] = useState([]);
    const [categoriaActiva, setCategoriaActiva] = useState('');
    const [disponibilidad, setDisponibilidad] = useState('');
    const [busqueda, setBusqueda] = useState('');
    const [pagina, setPagina] = useState(1);

    const [resultado, setResultado] = useState({
        clave: null,
        productos: [],
        total: 0,
        porPagina: 8,
        error: '',
    });
    const [productoActivo, setProductoActivo] = useState(null);
    const [avisoCarrito, setAvisoCarrito] = useState('');

    const { agregarProducto, tiendaSeleccionada, tiendaActualObj } = useCarrito();

    // 1. Cargar categorías reales desde MongoDB Atlas
    useEffect(() => {
        let activo = true;
        api('/categories')
            .then((res) => {
                if (!activo) return;
                const listaCats = Array.isArray(res?.categorias)
                    ? res.categorias
                    : Array.isArray(res)
                        ? res
                        : [];
                setCategorias(listaCats);
            })
            .catch(() => {
                api('/categorias')
                    .then((res) => {
                        if (!activo) return;
                        setCategorias(Array.isArray(res?.categorias) ? res.categorias : []);
                    })
                    .catch(() => { });
            });

        return () => {
            activo = false;
        };
    }, []);

    // 2. Parámetros de consulta para /api/productos
    const params = new URLSearchParams({
        idTienda: String(tiendaSeleccionada || 1),
        pagina: String(pagina),
    });
    if (categoriaActiva) params.set('categoria', String(categoriaActiva));
    if (disponibilidad) params.set('disponibilidad', disponibilidad);
    if (busqueda.trim()) params.set('buscar', busqueda.trim());
    const claveConsulta = params.toString();

    // 3. Consultar productos reales desde MongoDB Atlas (/api/productos)
    useEffect(() => {
        let activo = true;

        api(`/productos?${claveConsulta}`)
            .then((res) => {
                if (!activo) return;
                const lista = Array.isArray(res?.productos)
                    ? res.productos.filter(Boolean)
                    : Array.isArray(res)
                        ? res.filter(Boolean)
                        : [];
                setResultado({
                    clave: claveConsulta,
                    productos: lista,
                    total: Number(res?.total ?? lista.length),
                    porPagina: Number(res?.porPagina || 8),
                    error: '',
                });
            })
            .catch((err) => {
                if (!activo) return;
                setResultado({
                    clave: claveConsulta,
                    productos: [],
                    total: 0,
                    porPagina: 8,
                    error: err?.message || 'No se pudieron cargar los productos del catálogo.',
                });
            });

        return () => {
            activo = false;
        };
    }, [claveConsulta]);

    const cargando = resultado.clave !== claveConsulta;
    const productos = resultado.productos;
    const totalProductos = resultado.total;
    const error = resultado.error;
    const totalPaginas = Math.max(1, Math.ceil(totalProductos / (resultado.porPagina || 8)));

    const manejarAgregar = (producto) => {
        if (!producto) return;
        agregarProducto(producto);
        setAvisoCarrito(`"${producto.nombre}" se agregó al carrito.`);
        window.clearTimeout(manejarAgregar._t);
        manejarAgregar._t = window.setTimeout(() => setAvisoCarrito(''), 2200);
    };

    return (
        <div className="page-section">
            <BarraEntrega />

            <div className="filtros-bar">
                <input
                    type="search"
                    className="form-control filtros-bar__buscar"
                    placeholder="Buscar producto por nombre..."
                    value={busqueda}
                    onChange={(e) => {
                        setBusqueda(e.target.value);
                        setPagina(1);
                    }}
                />
                <select
                    className="form-control"
                    style={{ maxWidth: '210px' }}
                    value={disponibilidad}
                    onChange={(e) => {
                        setDisponibilidad(e.target.value);
                        setPagina(1);
                    }}
                >
                    <option value="">Todos (disponibilidad)</option>
                    <option value="disponible">Solo disponibles</option>
                    <option value="agotado">Solo agotados</option>
                </select>
                <span className="text-muted" style={{ fontSize: '0.86rem' }}>
                    {cargando ? 'Cargando...' : `${totalProductos} productos encontrados`}
                </span>
            </div>

            <div className="chips-categoria">
                <button
                    type="button"
                    className={`chip-cat ${categoriaActiva === '' ? 'active' : ''}`}
                    onClick={() => {
                        setCategoriaActiva('');
                        setPagina(1);
                    }}
                >
                    Todas
                </button>
                {categorias.map((cat) => (
                    <button
                        key={cat.idCategoria}
                        type="button"
                        className={`chip-cat ${String(categoriaActiva) === String(cat.idCategoria) ? 'active' : ''}`}
                        onClick={() => {
                            setCategoriaActiva(cat.idCategoria);
                            setPagina(1);
                        }}
                    >
                        {cat.nombre}
                    </button>
                ))}
            </div>

            {avisoCarrito && (
                <div className="toast-aviso" role="status">
                    {avisoCarrito}
                </div>
            )}

            {error && (
                <div className="alert-warning-soft" style={{ marginBottom: '1rem' }}>
                    {error}
                </div>
            )}

            {cargando ? (
                <div className="empty-card">
                    <p style={{ color: '#72143e', fontWeight: 600 }}>Cargando productos...</p>
                </div>
            ) : productos.length === 0 ? (
                <div className="empty-card">
                    <h3>No se encontraron productos</h3>
                    <p>Prueba con otra búsqueda, categoría o sucursal.</p>
                </div>
            ) : (
                <div className="grid-productos">
                    {productos.map((prod) => (
                        <TarjetaProducto
                            key={prod.idProducto}
                            producto={prod}
                            nombreSucursal={tiendaActualObj?.nombre}
                            onAgregar={manejarAgregar}
                            onVerDetalle={(p) => setProductoActivo(p)}
                        />
                    ))}
                </div>
            )}

            {totalPaginas > 1 && (
                <div className="paginacion-bar">
                    <button
                        type="button"
                        className="btn-secundario"
                        disabled={pagina <= 1}
                        onClick={() => setPagina((p) => Math.max(1, p - 1))}
                    >
                        ← Anterior
                    </button>
                    <span className="text-muted" style={{ fontSize: '0.88rem' }}>
                        Página <strong>{pagina}</strong> de <strong>{totalPaginas}</strong>
                    </span>
                    <button
                        type="button"
                        className="btn-secundario"
                        disabled={pagina >= totalPaginas}
                        onClick={() => setPagina((p) => Math.min(totalPaginas, p + 1))}
                    >
                        Siguiente →
                    </button>
                </div>
            )}

            <DetalleProductoModal
                producto={productoActivo}
                onCerrar={() => setProductoActivo(null)}
                onAgregar={manejarAgregar}
            />
        </div>
    );
}