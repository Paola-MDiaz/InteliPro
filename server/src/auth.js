const express = require("express");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const { ObjectId } = require("mongodb");
const { puede, inicioDe } = require("./permisos");

const NOMBRE_COOKIE = "sesion";
const HORAS_SESION = 2;
const MAX_INTENTOS = 5;
const BLOQUEO_MS = 5 * 60 * 1000;
const HASH_FALSO = bcrypt.hashSync("contrasena-falsa-para-igualar-tiempos", 10);
const intentos = new Map();

function secreto() {
  if (!process.env.JWT_SECRET) throw new Error("Falta la variable JWT_SECRET en el archivo .env");
  return process.env.JWT_SECRET;
}

function opcionesCookie() {
  return { httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", maxAge: HORAS_SESION * 3600 * 1000, path: "/" };
}

function bloqueado(email) {
  const r = intentos.get(email);
  if (!r) return false;
  if (r.hasta && r.hasta > Date.now()) return true;
  if (r.hasta && r.hasta <= Date.now()) intentos.delete(email);
  return false;
}

function registrarFallo(email) {
  const r = intentos.get(email) || { n: 0, hasta: 0 };
  r.n += 1;
  if (r.n >= MAX_INTENTOS) { r.hasta = Date.now() + BLOQUEO_MS; r.n = 0; }
  intentos.set(email, r);
}

function datosPublicos(u) {
  return { nombre: u.nombre, rol: u.rol, idTienda: u.idTienda === undefined ? null : u.idTienda,
    idCliente: u.idCliente === undefined ? null : u.idCliente, idEmpleado: u.idEmpleado === undefined ? null : u.idEmpleado,
    inicio: inicioDe(u.rol) };
}

function crearAuth(obtenerBd) {
  const router = express.Router();

  router.post("/login", async (req, res, next) => {
    try {
      const { email, password } = req.body || {};
      if (typeof email !== "string" || typeof password !== "string" || !email || !password || email.length > 120 || password.length > 100) {
        return res.status(400).json({ ok: false, error: "Escribe tu correo y tu contraseña" });
      }
      const correo = email.trim().toLowerCase();
      if (bloqueado(correo)) {
        return res.status(429).json({ ok: false, error: "Demasiados intentos. Espera unos minutos e inténtalo de nuevo" });
      }
      const bd = await obtenerBd();
      const usuario = await bd.collection("usuarios").findOne({ email: correo });
      const correcto = await bcrypt.compare(password, usuario ? usuario.passwordHash : HASH_FALSO);
      if (!usuario || !usuario.activo || !correcto) {
        registrarFallo(correo);
        return res.status(401).json({ ok: false, error: "Correo o contraseña incorrectos" });
      }
      intentos.delete(correo);
      const token = jwt.sign({ sub: String(usuario._id) }, secreto(), { expiresIn: HORAS_SESION + "h" });
      res.cookie(NOMBRE_COOKIE, token, opcionesCookie());
      res.json({ ok: true, usuario: datosPublicos(usuario) });
    } catch (e) { next(e); }
  });

  router.post("/logout", (req, res) => {
    res.clearCookie(NOMBRE_COOKIE, { path: "/" });
    res.json({ ok: true });
  });

  router.get("/yo", requiereSesion(obtenerBd), (req, res) => {
    res.json({ ok: true, usuario: datosPublicos(req.usuario) });
  });

  return router;
}

function requiereSesion(obtenerBd) {
  return async (req, res, next) => {
    try {
      const token = req.cookies && req.cookies[NOMBRE_COOKIE];
      if (!token) return res.status(401).json({ ok: false, error: "Inicia sesión para continuar" });
      let carga;
      try { carga = jwt.verify(token, secreto()); }
      catch (e) { return res.status(401).json({ ok: false, error: "Tu sesión expiró. Inicia sesión de nuevo" }); }
      const bd = await obtenerBd();
      const usuario = await bd.collection("usuarios").findOne({ _id: new ObjectId(carga.sub) });
      if (!usuario || !usuario.activo) return res.status(401).json({ ok: false, error: "Inicia sesión para continuar" });
      req.usuario = usuario;
      next();
    } catch (e) { next(e); }
  };
}

function requiereAccion(accion) {
  return (req, res, next) => {
    if (!req.usuario || !puede(req.usuario.rol, accion)) {
      return res.status(403).json({ ok: false, error: "No tienes permiso para esta acción" });
    }
    next();
  };
}

module.exports = { crearAuth, requiereSesion, requiereAccion, NOMBRE_COOKIE };
