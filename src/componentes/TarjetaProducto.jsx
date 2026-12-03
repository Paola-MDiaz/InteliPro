const SIN_IMAGEN = '/productos/sin-imagen.svg';
const mxn = new Intl.NumberFormat('es-MX', { style: 'currency', currency: 'MXN' });

function resolverImagen(producto) {
    if (!producto || typeof producto !== 'object') return SIN_IMAGEN;

    const raw =
        producto.imagenUrl ||
        producto.imagen ||
        producto.foto ||
        producto.urlImagen ||
        producto.img;

    if (typeof raw === 'string' && raw.trim()) {
        const archivo = raw.split('/').pop().replace(/^p(?=\d+\.)/, '');
        if (archivo) return `/productos/${archivo}`;
    }

    const numId = producto.idProducto ?? producto.id ?? producto.codigo;
    if (typeof numId === 'number' || (typeof numId === 'string' && /^\d+$/.test(numId))) {
        return `/productos/${numId}.jpg`;
    }

    return SIN_IMAGEN;
}

export default function TarjetaProducto({ producto, nombreSucursal, onAgregar, onVerDetalle }) {
    const agotado = producto.existencia <= 0;
    const pocasPiezas = !agotado && producto.existencia <= 5;
    const srcImagen = resolverImagen(producto);

    return (
        <article className="tarjeta">
            <div className="tarjeta__imagen-contenedor" onClick={() => onVerDetalle?.(producto)}>
                {producto.descuento && (
                    <span className="tarjeta__badge-descuento">
                        {producto.etiquetaPromo || 'Rebaja'} -{producto.descuento}%
                    </span>
                )}
                <img
                    src={srcImagen}
                    alt={producto.nombre}
                    className="tarjeta__imagen"
                    onError={(e) => {
                        e.currentTarget.onerror = null;
                        e.currentTarget.src = SIN_IMAGEN;
                    }}
                />
            </div>

            <div className="tarjeta__cuerpo">
                <span className="tarjeta__categoria">{producto.categoria}</span>
                <h3 className="tarjeta__titulo" onClick={() => onVerDetalle?.(producto)}>
                    {producto.nombre}
                </h3>

                <div className="tarjeta__precios">
                    <span className="tarjeta__precio">{mxn.format(producto.precio)}</span>
                    {producto.precioAnterior && (
                        <span className="tarjeta__precio-anterior">{mxn.format(producto.precioAnterior)}</span>
                    )}
                </div>

                <span
                    className={`tarjeta__stock ${agotado ? 'tarjeta__stock--agotado' : pocasPiezas ? 'tarjeta__stock--bajo' : ''
                        }`}
                >
                    {agotado
                        ? `Agotado en ${nombreSucursal || 'sucursal'}`
                        : `Disponibles en sucursal: ${producto.existencia}`}
                </span>

                <span
                    style={{
                        fontSize: '0.75rem',
                        fontWeight: 600,
                        color: producto.soloPickup ? '#92400e' : '#475569',
                    }}
                >
                    {producto.soloPickup ? 'Solo Pickup en tienda' : 'Envío o Pickup'}
                </span>

                <button
                    type="button"
                    className="tarjeta__boton"
                    disabled={agotado}
                    onClick={() => onAgregar?.(producto)}
                >
                    {agotado ? 'Sin existencia' : 'Agregar al carrito'}
                </button>
            </div>
        </article>
    );
}