# Contrato de la API de InteliPro

Base: `http://localhost:3001/api` (en Vite: proxy `/api` hacia `http://localhost:3001`).
Todas las respuestas son JSON con `ok: true|false`. En error: `{ ok: false, error: "mensaje" }`.
La sesión va en una cookie httpOnly: en `fetch` usar `credentials: "include"`.
Los importes van en pesos (MXN) con 2 decimales.

Códigos: 400 datos mal enviados, 401 sin sesión o sesión vencida, 403 sin permiso, 404 no existe, 422 regla de negocio, 429 demasiados intentos.

## Fase 1 (lista)
| Método y ruta | Entrada | Respuesta |
|---|---|---|
| GET /salud | - | `{ ok, baseDeDatos }` |
| POST /auth/login | `{ email, password }` | `{ ok, usuario }` |
| POST /auth/logout | - | `{ ok }` |
| GET /auth/yo | - | `{ ok, usuario }` |

`usuario` = `{ nombre, rol, idTienda, idCliente, idEmpleado, inicio }`
- `rol`: `cliente`, `vendedor`, `gerente` o `administrativo`.
- `inicio`: pantalla a la que redirigir (`/catalogo` o `/dashboard`).
- `idTienda`: tienda del empleado; `null` para clientes.

## Fase 2 (propuesta)
| Ruta | Respuesta |
|---|---|
| GET /categories | `{ ok, categorias: [{ idCategoria, nombre }] }` |
| GET /tiendas | `{ ok, tiendas: [{ idTienda, nombre, ciudad }] }` |
| GET /productos?categoria=&buscar=&idTienda=&pagina= | `{ ok, pagina, porPagina, total, productos: [{ idProducto, nombre, descripcion, precio, idCategoria, categoria, imagenUrl, existencia, etiqueta }] }` |

`etiqueta`: `Disponible`, `Últimas piezas` (existencia <= stock mínimo) o `Agotado` (0, no se puede agregar).

## Fase 3 (propuesta)
POST /ventas (rol cliente)
```json
{ "idTienda": 1, "claveEnvio": "uuid-generado-en-el-navegador",
  "productos": [ { "idProducto": 1, "cantidad": 2 } ],
  "tarjeta": { "numero": "4242424242424242", "vencimiento": "12/28", "cvv": "123", "titular": "Ana López" } }
```
Respuesta 201: `{ ok, comprobante }`
```json
{ "idVenta": 30, "folio": "V-000030", "fecha": "ISO", "tienda": "InteliPro León", "cliente": "Ana López Martínez",
  "pago": { "marca": "Visa", "last4": "4242" },
  "lineas": [ { "idProducto": 1, "nombre": "…", "cantidad": 2, "precioUnitario": 4500, "subtotal": 9000 } ],
  "subtotal": 9000, "impuesto": 387, "total": 9387 }
```
Error 422: `{ ok:false, tipo: "tarjeta" | "existencia" | "validacion", error }`. Si falla, el carrito no se pierde y no se crea venta.
- GET /ventas/mias -> `{ ok, ventas: [{ idVenta, folio, fecha, tienda, total }] }`
- GET /ventas/:folio -> `{ ok, comprobante }` (solo el dueño, o vendedor/gerente de esa tienda, o administrativo)

## Fase 4 (lista)
Solo `gerente` (su tienda) y `administrativo` (la tienda que elija). Vendedor y cliente reciben 403.
- GET /estadisticas/anios -> `{ ok, anios: [2024, 2025, 2026, 2027] }`
- GET /estadisticas?anio=2025&idTienda=1 -> `{ ok, anio, idTienda, nombreTienda, estadistica, meses }`
  - `idTienda` solo lo respeta el administrativo; el gerente siempre ve la de su sesión.
  - `estadistica` es `null` si ese año no se ha generado (mostrar "Sin datos" y el botón Generar).
  - `meses`: siempre 12 elementos `{ mes: 1..12, monto, cantidadVentas }`, calculados de las ventas reales (sirven para la gráfica aunque no se haya generado).
- POST /estadisticas/generar `{ anio, idTienda? }` -> `{ ok, estadistica }` (gerente: siempre su tienda; administrativo: la que mande)

`estadistica`: `idTienda, nombreTienda, periodo{tipo,inicio,fin}, fechaGeneracion, usuario, montoVentaGlobal, cantidadVentas, promedioVenta, ventaMayor, ventaMenor, porcentajeComision, comisionPorVendedor[{ idEmpleado, nombre, ventas, monto, comision }], comisionVendedores, impuestoPorVenta[{ idVenta, monto, impuesto }], impuestoTotal, productoMasVendido{ idProducto, nombre, unidades }, productoMenosVendido, ventasPorCategoria[{ idCategoria, nombre, monto }]`
`ventaMayor`, `ventaMenor`, `productoMasVendido`, `productoMenosVendido` no existen si el año no tiene ventas.

## Fase 5: Dashboard con filtros y vistas por rol (lista)
`GET /dashboard?anio=2025&trimestre=2&idCategoria=3&idTienda=2&idEmpleado=5&idFormaPago=1`
Todos los roles. Solo `anio` es obligatorio (2024 a 2027); los demás filtros son opcionales y se pueden combinar. El servidor aplica el alcance según el rol, sin importar lo que mande el navegador:

| Rol | Alcance | Filtros que respeta |
|---|---|---|
| administrativo | todas las tiendas | los 6 |
| gerente | solo su tienda | año, trimestre, categoría, vendedor y método de pago (`idTienda` se ignora) |
| vendedor | solo sus ventas | año, trimestre, categoría y método de pago (`idTienda` e `idEmpleado` se ignoran) |
| cliente | solo sus compras | año, trimestre, categoría, sucursal y método de pago (`idEmpleado` se ignora) |

Respuesta `{ ok, rol, alcance, filtros, habilitados, opciones, kpis, ... }`:
- `alcance`: `global`, `tienda`, `vendedor` o `cliente`.
- `filtros`: los filtros que realmente se aplicaron.
- `habilitados`: `{ anio, trimestre, categoria, sucursal, vendedor, metodoPago }` en true/false. Usarlo para bloquear (disabled) los filtros que ese rol no puede cambiar.
- `opciones`: listas para llenar los 6 selectores: `anios`, `trimestres`, `categorias[{idCategoria,nombre}]`, `sucursales[{idTienda,nombre}]`, `vendedores[{idEmpleado,nombre,idTienda}]`, `metodosPago[{idFormaPago,nombre}]`. Ya vienen recortadas según el rol.
- `kpis`: `{ montoTotal, cantidadVentas, ticketPromedio, impuestoTotal, comisionTotal }` (`comisionTotal` es `null` para el cliente).
- `ventaMayor`, `ventaMenor`, `productoMasVendido`, `productoMenosVendido`: `null` si no hay ventas.
- `porMes`: siempre 12 elementos `{ mes, monto, cantidadVentas }`.
- `porCategoria[{ idCategoria, nombre, monto, unidades }]`, `porSucursal[{ idTienda, nombre, monto, cantidadVentas }]`, `porMetodoPago[{ idFormaPago, nombre, monto, cantidadVentas }]`, `topProductos[{ idProducto, nombre, unidades, monto }]` (5).
- `comisiones[{ idEmpleado, nombre, idTienda, ventas, monto, porcentaje, comision }]` (vacío para el cliente).
- `impuestoPorVenta[{ idVenta, monto, impuesto }]` (desglose del 4.3 %, últimas 200).

Cuando se filtra por categoría, los montos son solo de las líneas de esa categoría.
Un año sin ventas (por ejemplo 2026) responde con ceros y `null`, no con error: el dashboard se muestra vacío.
Este endpoint calcula en vivo con consultas de agregación; el botón "Generar" (`POST /estadisticas/generar`) sigue guardando la estadística de la Unidad 2.

## Fase 6. Pago con PayPal (sandbox)

Flujo con el botón de PayPal (SDK de JS, `intent=capture`, `currency=MXN`):

1. `POST /api/pagos/paypal/orden` — body `{ idTienda, claveEnvio, productos:[{idProducto,cantidad}] }` (rol cliente).
   Respuesta: `{ ok, orderId, total, montoPaypal }`. El servidor calcula el total con los precios de MongoDB.
   En el botón: `createOrder: () => fetch(...).then(r => r.json()).then(d => d.orderId)`.
2. Cuando el cliente aprueba (`onApprove`), el front llama a `POST /api/ventas` con el mismo cuerpo, **sin `tarjeta`** y con `paypalOrderId: data.orderID`.
   El servidor captura el pago, verifica monto y moneda, registra la venta y devuelve el comprobante (`pago.marca = "PayPal"`).
   Si la venta falla (p. ej. sin existencia) el pago se reembolsa automáticamente.
3. Errores: 422 `tipo:"paypal"` (pago no completado o monto distinto), 503 si faltan las llaves en el servidor.
4. El pago con `tarjeta` simulada sigue funcionando como respaldo.

Para el SDK, el Client ID (público) lo necesita el front: `https://www.paypal.com/sdk/js?client-id=<CLIENT_ID>&currency=MXN`. Nunca el Secret.

## Fase 7. Banco simulado, histórico de inventario, correo al cliente y filtros

**Pago con tarjeta (ya no es solo validación de formato).** `POST /api/ventas` con `tarjeta` busca la tarjeta en la base `bancoSimulado`
(colección `tarjetas`), comprueba que sea del cliente de la sesión y que el vencimiento coincida, y descuenta el saldo **dentro de la misma
transacción** de la venta. Errores 422: `tipo:"tarjeta"` (el banco no la reconoce / no es del titular / formato) y `tipo:"saldo"` (saldo insuficiente).
Respuesta 201: `{ ok, comprobante, correo, saldoRestante }`.

- `GET /api/tarjetas/mia` (rol cliente): `{ ok, tarjetas:[{ marca, last4, titular, vencimiento, saldo }] }`. Sirve para mostrar el saldo antes y después de comprar.
- `POST /api/ventas/:folio/correo`: reenvía el comprobante al correo del cliente de esa venta (botón "Enviar por correo"). 200 `{ ok, correo:true }`, 404 si no puede verla, 502 si falla el envío.
- El correo se envía solo al comprar, al email del cliente (colección `cliente`); si el cliente no tiene, al de la cuenta.

**Catálogo:** `GET /api/productos` acepta `disponibilidad=disponible|agotado` (opcional). Cada producto ya trae `etiqueta` calculada en el servidor.

**Estadísticas guardadas:** cada documento trae también `ventasPorFormaPago: [{ idFormaPago, nombre, ventas, monto }]`.

**Histórico:** cada venta crea un documento por producto en `movimientoInventario`
(`idVenta, idTienda, idProducto, tipo:"venta", cantidad:-n, existenciaAntes, existenciaDespues, fecha`).
