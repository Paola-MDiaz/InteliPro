import { useEffect } from 'react';

const SIN_IMAGEN = '/productos/sin-imagen.svg';
const mxn = new Intl.NumberFormat('es-MX', { style: 'currency', currency: 'MXN' });

function resolverImagen(url) {
    if (!url || typeof url !== 'string') return SIN_IMAGEN;
    const archivo = url.split('/').pop().replace(/^p(?=\d+\.)/, '');
    if (!archivo) return SIN_IMAGEN;
    return `/productos/${archivo}`;
}

export default function DetalleProductoModal({ producto, onCerrar, onAgregar }) {
    useEffect(() => {
        if (!producto) return;
        const manejarTecla = (e) => {
            if (e.key === 'Escape') onCerrar?.();
        };
        window.addEventListener('keydown', manejarTecla);
        return () => window.removeEventListener('keydown', manejarTecla);
    }, [producto, onCerrar]);

    if (!producto) return null;

    const agotado = (producto.existencia ?? 0) <= 0;
    const srcImagen = resolverImagen(producto.imagenUrl);
    const specs = Array.isArray(producto.especificaciones)
        ? producto.especificaciones
        : producto.especificaciones && typeof producto.especificaciones === 'object'
            ? Object.entries(producto.especificaciones).map(([k, v]) => `${k}: ${v}`)
            : [];

    return (
        <div className="modal-backdrop" onClick={onCerrar}>
            <div className="modal-detalle" onClick={(e) => e.stopPropagation()}>
                <button type="button" className="modal-cerrar" onClick={onCerrar} aria-label="Cerrar">
                    ✕
                </button>

                <div className="modal-detalle__grid">
                    <div className="modal-detalle__media">
                        {producto.descuento && (
                            <span className="tarjeta__badge-descuento">
                                {producto.etiquetaPromo || 'Rebaja'} -{producto.descuento}%
                            </span>
                        )}
                        <img
                            src={srcImagen}
                            alt={producto.nombre}
                            onError={(e) => {
                                e.currentTarget.onerror = null;
                                e.currentTarget.src = SIN_IMAGEN;
                            }}
                        />
                    </div>

                    <div>
                        <span className="tarjeta__categoria">
                            {producto.categoria} {producto.marca ? `· ${producto.marca}` : ''}
                        </span>
                        <h2 className="modal-detalle__titulo">{producto.nombre}</h2>

                        <div className="tarjeta__precios">
                            <span className="modal-detalle__precio">{mxn.format(producto.precio)}</span>
                            {producto.precioAnterior && (
                                <span className="tarjeta__precio-anterior">
                                    {mxn.format(producto.precioAnterior)}
                                </span>
                            )}
                        </div>

                        <span
                            className={`tarjeta__stock ${agotado
                                    ? 'tarjeta__stock--agotado'
                                    : producto.existencia <= 5
                                        ? 'tarjeta__stock--bajo'
                                        : ''
                                }`}
                        >
                            {agotado ? 'Sin existencia' : `Disponibles: ${producto.existencia}`}
                        </span>

                        {producto.descripcion && (
                            <p className="modal-detalle__desc">{producto.descripcion}</p>
                        )}

                        {specs.length > 0 && (
                            <div className="modal-detalle__specs">
                                <strong style={{ fontSize: '0.84rem' }}>Especificaciones:</strong>
                                <ul>
                                    {specs.map((item, idx) => (
                                        <li key={idx}>{item}</li>
                                    ))}
                                </ul>
                            </div>
                        )}

                        <div className="modal-detalle__acciones">
                            <button
                                type="button"
                                className="btn-guinda-solido"
                                disabled={agotado}
                                onClick={() => {
                                    onAgregar?.(producto);
                                    onCerrar?.();
                                }}
                            >
                                {agotado ? 'Sin existencia' : 'Agregar al carrito'}
                            </button>
                            <button type="button" className="btn-secundario" onClick={onCerrar}>
                                Cerrar
                            </button>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
}