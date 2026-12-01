# Servidor (API) de InteliPro

## Puesta en marcha
1. `cd server` y `npm install`
2. `copy .env.example .env` y llena `.env` (cuenta de servicio, JWT_SECRET, PASSWORD_DEMO)
3. `npm run ping` -> debe mostrar `{ ok: 1 }`
4. `npm run usuarios` -> crea las cuentas de demostración (colección `usuarios`)
5. `npm start` -> API en http://localhost:3001 (prueba: http://localhost:3001/api/salud)

Contrato de las rutas: ver `CONTRATO-API.md`.
