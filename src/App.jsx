import { useEffect, useState } from 'react';
import { BrowserRouter, Routes, Route, Navigate, NavLink } from 'react-router-dom';
import { api } from './api';
import { ProveedorCarrito, useCarrito } from './estado/carrito';
import LogoInteliPro from './componentes/LogoInteliPro';
import Login from './paginas/Login';
import Catalogo from './paginas/Catalogo';
import Carrito from './paginas/Carrito';
import Pago from './paginas/Pago';
import Comprobante from './paginas/Comprobante';
import MisCompras from './paginas/MisCompras';
import Dashboard from './paginas/Dashboard';

function RutaPorRol({ sesion, rolesPermitidos, children }) {
    if (!sesion) return <Navigate to="/login" replace />;
    if (rolesPermitidos && !rolesPermitidos.includes(sesion.rol)) {
        const rutaSegura = sesion.rol === 'cliente' ? '/catalogo' : (sesion.inicio || '/dashboard');
        return <Navigate to={rutaSegura} replace />;
    }
    return children;
}

function ContenidoApp({ sesion, cerrarSesion, setSesion, bienvenida, cerrarBienvenida }) {
    const { totalArticulos, notificacion, setNotificacion } = useCarrito();

    if (!sesion) {
        return (
            <Routes>
                <Route path="/login" element={<Login onLoginExitoso={setSesion} />} />
                <Route path="*" element={<Navigate to="/login" replace />} />
            </Routes>
        );
    }

    const puedeVerEstadisticas = ['vendedor', 'gerente', 'administrativo'].includes(sesion.rol);

    return (
        <div className="app-shell">
            {notificacion && (
                <div className="toast-notificacion" role="status">
                    <div>
                        <strong>{notificacion.titulo}</strong>
                        <div style={{ fontSize: '0.8rem', opacity: 0.92 }}>{notificacion.detalle}</div>
                    </div>
                    <button
                        type="button"
                        onClick={() => setNotificacion(null)}
                        style={{ background: 'transparent', border: 'none', color: '#fff', cursor: 'pointer', fontWeight: 700 }}
                    >
                        ✕
                    </button>
                </div>
            )}

            <header className="topbar">
                <div className="topbar-left">
                    <div className="brand-title">
                        <LogoInteliPro size={34} />
                        <span>InteliPro</span>
                    </div>

                    <nav className="nav-links">
                        {(sesion.rol === 'cliente' || sesion.rol === 'vendedor') && (
                            <>
                                <NavLink to="/catalogo" className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}>
                                    {sesion.rol === 'vendedor' ? 'Catálogo POS' : 'Catálogo'}
                                </NavLink>
                                <NavLink to="/carrito" className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}>
                                    {sesion.rol === 'vendedor' ? `Venta actual (${totalArticulos})` : `Carrito (${totalArticulos})`}
                                </NavLink>
                            </>
                        )}

                        {sesion.rol === 'cliente' && (
                            <NavLink to="/mis-compras" className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}>
                                Mis compras
                            </NavLink>
                        )}

                        {puedeVerEstadisticas && (
                            <NavLink to="/dashboard" className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}>
                                Estadísticas
                            </NavLink>
                        )}
                    </nav>
                </div>

                <div className="topbar-right">
                    <span className="user-badge">
                        {sesion.nombre}
                        <span className="role-tag">{sesion.rol}</span>
                    </span>
                    <button type="button" className="btn-logout" onClick={cerrarSesion}>
                        Salir
                    </button>
                </div>
            </header>

            <main className="main-container">
                {bienvenida && (
                    <div
                        role="status"
                        style={{
                            background: '#fdf2f8',
                            border: '1px solid #fbcfe8',
                            borderLeft: '4px solid #72143e',
                            color: '#72143e',
                            padding: '0.75rem 1rem',
                            borderRadius: '10px',
                            marginBottom: '1rem',
                            display: 'flex',
                            justifyContent: 'space-between',
                            alignItems: 'center',
                            gap: '0.75rem',
                        }}
                    >
                        <span>
                            <strong>¡Bienvenido(a), {sesion.nombre}!</strong> Has iniciado sesión como{' '}
                            <strong>{sesion.rol}</strong>.
                        </span>
                        <button
                            type="button"
                            onClick={cerrarBienvenida}
                            style={{
                                background: 'transparent',
                                border: 'none',
                                color: '#72143e',
                                cursor: 'pointer',
                                fontWeight: 700,
                                fontSize: '0.95rem',
                            }}
                        >
                            ✕
                        </button>
                    </div>
                )}

                <Routes>
                    <Route
                        path="/catalogo"
                        element={
                            <RutaPorRol sesion={sesion} rolesPermitidos={['cliente', 'vendedor']}>
                                <Catalogo />
                            </RutaPorRol>
                        }
                    />
                    <Route
                        path="/carrito"
                        element={
                            <RutaPorRol sesion={sesion} rolesPermitidos={['cliente', 'vendedor']}>
                                <Carrito sesion={sesion} />
                            </RutaPorRol>
                        }
                    />
                    <Route
                        path="/pago"
                        element={
                            <RutaPorRol sesion={sesion} rolesPermitidos={['cliente', 'vendedor']}>
                                <Pago sesion={sesion} />
                            </RutaPorRol>
                        }
                    />
                    <Route
                        path="/comprobante"
                        element={
                            <RutaPorRol sesion={sesion} rolesPermitidos={['cliente', 'vendedor']}>
                                <Comprobante />
                            </RutaPorRol>
                        }
                    />
                    <Route
                        path="/comprobante/:folio"
                        element={
                            <RutaPorRol sesion={sesion} rolesPermitidos={['cliente', 'vendedor']}>
                                <Comprobante />
                            </RutaPorRol>
                        }
                    />
                    <Route
                        path="/mis-compras"
                        element={
                            <RutaPorRol sesion={sesion} rolesPermitidos={['cliente']}>
                                <MisCompras />
                            </RutaPorRol>
                        }
                    />
                    <Route
                        path="/dashboard"
                        element={
                            <RutaPorRol sesion={sesion} rolesPermitidos={['vendedor', 'gerente', 'administrativo']}>
                                <Dashboard sesion={sesion} />
                            </RutaPorRol>
                        }
                    />
                    <Route
                        path="*"
                        element={
                            <Navigate
                                to={sesion.rol === 'cliente' ? '/catalogo' : (sesion.inicio || '/dashboard')}
                                replace
                            />
                        }
                    />
                </Routes>
            </main>
        </div>
    );
}

export default function App() {
    const [sesion, setSesion] = useState(null);
    const [verificandoSesion, setVerificandoSesion] = useState(true);
    const [bienvenida, setBienvenida] = useState(false);

    useEffect(() => {
        let activo = true;
        api('/auth/yo')
            .then((res) => {
                if (!activo) return;
                setSesion(res?.usuario || null);
            })
            .catch(() => {
                if (!activo) return;
                setSesion(null);
            })
            .finally(() => {
                if (activo) setVerificandoSesion(false);
            });

        return () => {
            activo = false;
        };
    }, []);

    useEffect(() => {
        if (!bienvenida) return;
        const timer = window.setTimeout(() => setBienvenida(false), 6000);
        return () => window.clearTimeout(timer);
    }, [bienvenida]);

    const manejarLogin = (datosUsuario) => {
        setSesion(datosUsuario);
        setBienvenida(true);
    };

    const cerrarSesion = async () => {
        try {
            await api('/auth/logout', { method: 'POST' });
        } catch {
            // Limpiar estado local incluso si el servidor ya expiró la sesión
        } finally {
            setSesion(null);
            setBienvenida(false);
            sessionStorage.removeItem('intelipro_sesion');
        }
    };

    if (verificandoSesion) {
        return (
            <div className="login-wrapper">
                <div className="login-card" style={{ textAlign: 'center' }}>
                    <p style={{ color: '#72143e', fontWeight: 600 }}>Verificando sesión...</p>
                </div>
            </div>
        );
    }

    return (
        <ProveedorCarrito>
            <BrowserRouter>
                <ContenidoApp
                    sesion={sesion}
                    cerrarSesion={cerrarSesion}
                    setSesion={manejarLogin}
                    bienvenida={bienvenida}
                    cerrarBienvenida={() => setBienvenida(false)}
                />
            </BrowserRouter>
        </ProveedorCarrito>
    );
}