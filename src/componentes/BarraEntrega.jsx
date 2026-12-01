import { useState } from 'react';
import datos from '../mocks/productos.json';
import { useCarrito } from '../estado/carrito';

export default function BarraEntrega() {
    const {
        modalidadEntrega,
        setModalidadEntrega,
        tiendaSeleccionada,
        setTiendaSeleccionada,
        tiendaActualObj,
        direccionEnvio,
        setDireccionEnvio,
        fechaTentativa,
    } = useCarrito();

    const [editandoDir, setEditandoDir] = useState(false);

    return (
        <div className="entrega-panel-compacto">
            {/* Apartado dedicado para escoger la sucursal */}
            <div className="entrega-bloque-sucursal">
                <label htmlFor="selector-sucursal" className="entrega-label-mini">
                    Sucursal activa (Inventario y descuentos locales):
                </label>
                <select
                    id="selector-sucursal"
                    className="select-sucursal-guinda"
                    value={tiendaSeleccionada}
                    onChange={(e) => setTiendaSeleccionada(e.target.value)}
                >
                    {datos.tiendas.map((t) => (
                        <option key={t.id} value={t.id}>
                            {t.nombre} ({t.distancia})
                        </option>
                    ))}
                </select>
                <small className="text-muted">{tiendaActualObj.direccion}</small>
            </div>

            {/* Apartado de modalidad Pickup / Envío */}
            <div className="entrega-bloque-modo">
                <div style={{ display: 'flex', gap: '0.45rem', alignItems: 'center', flexWrap: 'wrap' }}>
                    <button
                        type="button"
                        className={`btn-modo-guinda ${modalidadEntrega === 'pickup' ? 'active' : ''}`}
                        onClick={() => {
                            setModalidadEntrega('pickup');
                            setEditandoDir(false);
                        }}
                    >
                        Pickup en tienda
                    </button>
                    <button
                        type="button"
                        className={`btn-modo-guinda ${modalidadEntrega === 'envio' ? 'active' : ''}`}
                        onClick={() => setModalidadEntrega('envio')}
                    >
                        Envío a domicilio
                    </button>
                    <span className="tag-cercania">
                        {modalidadEntrega === 'pickup'
                            ? `Listo hoy (${fechaTentativa})`
                            : `Entrega aprox. ${fechaTentativa}`}
                    </span>
                </div>

                {modalidadEntrega === 'envio' && (
                    <div style={{ marginTop: '0.45rem', fontSize: '0.82rem' }}>
                        {!editandoDir ? (
                            <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', flexWrap: 'wrap' }}>
                                <span className="text-muted">
                                    Enviar a: <strong>{direccionEnvio.calle}, {direccionEnvio.ciudad}</strong> (CP {direccionEnvio.cp})
                                </span>
                                <button
                                    type="button"
                                    className="link-accion"
                                    onClick={() => setEditandoDir(true)}
                                >
                                    Cambiar dirección
                                </button>
                            </div>
                        ) : (
                            <div style={{ display: 'flex', gap: '0.4rem', flexWrap: 'wrap', marginTop: '0.35rem' }}>
                                <input
                                    className="form-control"
                                    style={{ flex: '2 1 200px', padding: '0.4rem 0.65rem' }}
                                    placeholder="Calle, número y colonia"
                                    value={direccionEnvio.calle}
                                    onChange={(e) => setDireccionEnvio({ ...direccionEnvio, calle: e.target.value })}
                                />
                                <input
                                    className="form-control"
                                    style={{ flex: '1 1 140px', padding: '0.4rem 0.65rem' }}
                                    placeholder="Ciudad"
                                    value={direccionEnvio.ciudad}
                                    onChange={(e) => setDireccionEnvio({ ...direccionEnvio, ciudad: e.target.value })}
                                />
                                <input
                                    className="form-control"
                                    style={{ width: '90px', padding: '0.4rem 0.65rem' }}
                                    placeholder="CP"
                                    value={direccionEnvio.cp}
                                    onChange={(e) => setDireccionEnvio({ ...direccionEnvio, cp: e.target.value })}
                                />
                                <button
                                    type="button"
                                    className="btn-guinda-solido"
                                    onClick={() => setEditandoDir(false)}
                                >
                                    Guardar
                                </button>
                            </div>
                        )}
                    </div>
                )}
            </div>
        </div>
    );
}