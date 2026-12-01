import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { api } from '../api';
import LogoInteliPro from '../componentes/LogoInteliPro';

const ACCESOS_RAPIDOS = [
    {
        etiqueta: 'Cliente',
        datosSesion: {
            usuario: 'cliente_demo',
            nombre: 'Cliente Prueba',
            rol: 'cliente',
            correo: 'correo.prueba@intelipro.mx',
            inicio: '/catalogo',
        },
    },
    {
        etiqueta: 'Vendedor',
        datosSesion: {
            usuario: 'vendedor_02',
            nombre: 'Vendedor Sucursal',
            rol: 'vendedor',
            idTienda: 'T1',
            inicio: '/catalogo',
        },
    },
    {
        etiqueta: 'Gerente',
        datosSesion: {
            usuario: 'gerente_t1',
            nombre: 'Gerente Sucursal T1',
            rol: 'gerente',
            idTienda: 'T1',
            inicio: '/dashboard',
        },
    },
    {
        etiqueta: 'Admin',
        datosSesion: {
            usuario: 'admin_13',
            nombre: 'Administrador Global',
            rol: 'administrativo',
            inicio: '/dashboard',
        },
    },
];

export default function Login({ onLoginExitoso }) {
    const [usuario, setUsuario] = useState('');
    const [contrasena, setContrasena] = useState('');
    const [mostrarContrasena, setMostrarContrasena] = useState(false);
    const [error, setError] = useState('');
    const [cargando, setCargando] = useState(false);
    const navigate = useNavigate();

    const manejarSubmit = async (e) => {
        e.preventDefault();
        setError('');

        if (!usuario.trim() || !contrasena.trim()) {
            setError('Por favor ingresa tu usuario y contraseña para continuar.');
            return;
        }

        try {
            setCargando(true);
            const respuesta = await api('/auth/login', {
                method: 'POST',
                body: JSON.stringify({ usuario: usuario.trim(), contrasena }),
            });

            const datosUsuario = respuesta?.usuario || respuesta;
            if (!datosUsuario || !datosUsuario.rol) {
                throw new Error('La respuesta del servidor no contiene un rol válido.');
            }

            onLoginExitoso?.(datosUsuario);
            navigate(datosUsuario.inicio || '/catalogo', { replace: true });
        } catch (err) {
            setError(err.message || 'No se pudo iniciar sesión.');
        } finally {
            setCargando(false);
        }
    };

    const entrarAccesoRapido = (perfil) => {
        setError('');
        onLoginExitoso?.(perfil.datosSesion);
        navigate(perfil.datosSesion.inicio, { replace: true });
    };

    return (
        <div className="login-wrapper">
            <div className="login-card">
                <div className="login-brand">
                    <LogoInteliPro size={54} />
                    <h1>InteliPro</h1>
                    <p>Sistema Comercial y Gestión Multi-Sucursal</p>
                </div>

                <form onSubmit={manejarSubmit} noValidate>
                    <div className="form-group">
                        <label htmlFor="usuario">Usuario o correo electrónico</label>
                        <input
                            id="usuario"
                            type="text"
                            className="form-control"
                            placeholder="Ej. cliente_demo, vendedor_02, gerente_t1"
                            value={usuario}
                            onChange={(e) => setUsuario(e.target.value)}
                        />
                    </div>

                    <div className="form-group">
                        <label htmlFor="contrasena">Contraseña</label>
                        <div className="input-wrapper">
                            <input
                                id="contrasena"
                                type={mostrarContrasena ? 'text' : 'password'}
                                className="form-control"
                                placeholder="Ingresa tu contraseña"
                                value={contrasena}
                                onChange={(e) => setContrasena(e.target.value)}
                            />
                            <button
                                type="button"
                                className="btn-toggle-pass"
                                onClick={() => setMostrarContrasena((prev) => !prev)}
                            >
                                {mostrarContrasena ? 'Ocultar' : 'Ver'}
                            </button>
                        </div>
                    </div>

                    {error && (
                        <div className="alert-warning-soft" role="alert">
                            {error}
                        </div>
                    )}

                    <button type="submit" className="btn-login-guinda" disabled={cargando}>
                        {cargando ? 'Ingresando...' : 'Iniciar sesión'}
                    </button>
                </form>

                <div className="login-demo-box">
                    <p className="login-demo-titulo">Acceso rápido de prueba por rol:</p>
                    <div className="login-demo-grid">
                        {ACCESOS_RAPIDOS.map((perfil) => (
                            <button
                                key={perfil.etiqueta}
                                type="button"
                                className="btn-demo-rol"
                                onClick={() => entrarAccesoRapido(perfil)}
                            >
                                {perfil.etiqueta}
                            </button>
                        ))}
                    </div>
                </div>

                <div className="login-footer">
                    Acceso autorizado · MongoDB Atlas Cloud
                </div>
            </div>
        </div>
    );
}