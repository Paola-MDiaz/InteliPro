import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { api } from '../api';
import LogoInteliPro from '../componentes/LogoInteliPro';

export default function Login({ onLoginExitoso }) {
    const [email, setEmail] = useState('');
    const [password, setPassword] = useState('');
    const [mostrarPassword, setMostrarPassword] = useState(false);
    const [logoFallo, setLogoFallo] = useState(false);
    const [error, setError] = useState('');
    const [cargando, setCargando] = useState(false);
    const navigate = useNavigate();

    const manejarSubmit = async (e) => {
        e.preventDefault();
        setError('');

        if (!email.trim() || !password) {
            setError('Escribe tu correo y tu contraseña para continuar.');
            return;
        }

        try {
            setCargando(true);
            const respuesta = await api('/auth/login', {
                method: 'POST',
                body: JSON.stringify({
                    email: email.trim().toLowerCase(),
                    password,
                }),
            });

            const datosUsuario = respuesta?.usuario;
            if (!datosUsuario || !datosUsuario.rol) {
                throw new Error('La respuesta del servidor no contiene un usuario válido.');
            }

            onLoginExitoso?.(datosUsuario);
            navigate(datosUsuario.inicio || '/catalogo', { replace: true });
        } catch (err) {
            setError(err.message || 'No se pudo iniciar sesión.');
        } finally {
            setCargando(false);
        }
    };

    return (
        <div className="login-wrapper">
            <div className="login-card">
                <div className="login-brand">
                    {!logoFallo ? (
                        <img
                            src="/productos/logo.png"
                            alt="InteliPro"
                            style={{ width: '74px', height: '74px', objectFit: 'contain', margin: '0 auto 0.35rem' }}
                            onError={() => setLogoFallo(true)}
                        />
                    ) : (
                        <LogoInteliPro size={54} />
                    )}
                    <h1>InteliPro</h1>
                    <p>Sistema Comercial y Gestión Multi-Sucursal</p>
                </div>

                <form onSubmit={manejarSubmit} noValidate>
                    <div className="form-group">
                        <label htmlFor="email">Correo electrónico</label>
                        <input
                            id="email"
                            type="email"
                            autoComplete="email"
                            className="form-control"
                            placeholder="correo@intelipro.mx"
                            value={email}
                            onChange={(e) => setEmail(e.target.value)}
                        />
                    </div>

                    <div className="form-group">
                        <label htmlFor="password">Contraseña</label>
                        <div className="input-wrapper">
                            <input
                                id="password"
                                type={mostrarPassword ? 'text' : 'password'}
                                autoComplete="current-password"
                                className="form-control"
                                placeholder="Ingresa tu contraseña"
                                value={password}
                                onChange={(e) => setPassword(e.target.value)}
                            />
                            <button
                                type="button"
                                className="btn-toggle-pass"
                                onClick={() => setMostrarPassword((prev) => !prev)}
                            >
                                {mostrarPassword ? 'Ocultar' : 'Ver'}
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

                <div className="login-footer">
                    Acceso autorizado · MongoDB Atlas Cloud
                </div>
            </div>
        </div>
    );
}