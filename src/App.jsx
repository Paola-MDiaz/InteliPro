import { useState } from 'react';
import { BrowserRouter, Routes, Route, Navigate, NavLink } from 'react-router-dom';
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
        return <Navigate to="/dashboard" replace />;
    }
    return children;
}

function ContenidoApp({ sesion, cerrarSesion, setSesion }) {
    const { totalArticulos, notificacion, setNotificacion } = useCarrito();

    if (!sesion) {
        return (
            <Routes>
                <Route path="/login" element={<Login onLoginExitoso={setSesion} />} />
                <Route path="*" element={<Navigate to="/login" replace />} />
            </Routes>
        );
    }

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

                        <NavLink to="/dashboard" className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}>
                            {sesion.rol === 'cliente' ? 'Mi resumen' : 'Estadísticas'}
                        </NavLink>
                    </nav>
                </div>

                <div className="topbar-right">
                    <span className="user-badge">
                        {sesion.nombre || sesion.usuario}
                        <span className="role-tag">{sesion.rol}</span>
                    </span>
                    <button type="button" className="btn-logout" onClick={cerrarSesion}>
                        Salir
                    </button>
                </div>
            </header>

            <main className="main-container">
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
                            <RutaPorRol sesion={sesion} rolesPermitidos={['cliente', 'vendedor', 'gerente', 'administrativo']}>
                                <Dashboard sesion={sesion} />
                            </RutaPorRol>
                        }
                    />
                    <Route
                        path="*"
                        element={
                            <Navigate
                                to={sesion.rol === 'gerente' || sesion.rol === 'administrativo' ? '/dashboard' : '/catalogo'}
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
    const [sesion, setSesion] = useState(() => {
        try {
            const guardada = sessionStorage.getItem('intelipro_sesion');
            return guardada ? JSON.parse(guardada) : null;
        } catch {
            return null;
        }
    });

    const manejarLogin = (datosUsuario) => {
        setSesion(datosUsuario);
        sessionStorage.setItem('intelipro_sesion', JSON.stringify(datosUsuario));
    };

    const cerrarSesion = () => {
        setSesion(null);
        sessionStorage.removeItem('intelipro_sesion');
    };

    return (
        <ProveedorCarrito>
            <BrowserRouter>
                <ContenidoApp sesion={sesion} cerrarSesion={cerrarSesion} setSesion={manejarLogin} />
            </BrowserRouter>
        </ProveedorCarrito>
    );
}