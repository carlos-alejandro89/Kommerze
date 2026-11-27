# Flujo de crédito y cobranza

## Fuente única del saldo

El crédito utilizado se obtiene de `cuentas_por_cobrar.importe_original` menos las aplicaciones de cobros no cancelados. El disponible es `max(cliente.credito_maximo - saldo pendiente, 0)`.

El saldo a favor se conserva en `cobros_cliente.saldo_disponible`; no aumenta el límite autorizado ni se resta implícitamente del saldo. Durante la transición, la validación también contempla ventas históricas sin cuenta. Al abrir Cobranza se ejecuta un backfill idempotente y después `cuentas_por_cobrar` queda como fuente canónica.

## Venta a crédito

1. La venta se guarda localmente como `Pendiente` y `sync=false`.
2. Los pagos recibidos se registran normalmente; el monto financiado conserva `forma_id=NULL`.
3. En la misma transacción se crea una `CuentaPorCobrar` por el importe financiado, con vencimiento `pedido.fecha + cliente.dias_credito`.
4. La validación bloquea al cliente y compara el saldo pendiente más el nuevo crédito contra `credito_maximo`.
5. Al cancelar la venta también se cancela su cuenta, por lo que deja de consumir crédito.

Esto hace que una nota local pendiente reduzca el disponible de inmediato, incluso antes de sincronizarse con Cloud, y evita otorgamientos concurrentes por encima del límite.

## Cobranza

1. Se elige un cliente con pendientes y se consultan sus cuentas abiertas.
2. Se capturan una o varias formas de pago y sus referencias.
3. El backend crea `CobroCliente` y `CobroFormaPago` en una transacción.
4. El importe se aplica por FIFO: vencimiento, emisión y folio. Las cuentas bloqueadas se omiten.
5. Cada asignación crea una `AplicacionVentaCobro`. El excedente se guarda como saldo a favor.
6. Los estatus se recalculan como `Pendiente`, `Vencida`, `Parcial` o `Liquidada`.
7. Después del commit se intenta sincronizar. Una falla de red no revierte el cobro local; conserva `sync=false` para reintento.

## Payload Cloud

`POST /cobranza/sincronizar` envía:

- `cuentasPorCobrar`: GUID de cuenta, pedido, cliente y estatus; importe, fechas y bloqueo.
- `cobros`: GUID de cobro, sucursal, cliente, usuario, monto, saldo a favor, referencia y cancelación.
- `formasPago`: GUID propio, cobro, forma SAT, monto y referencia.
- `aplicaciones`: GUID propio, cobro, cuenta, monto aplicado y fecha.

Los GUID nacen localmente y permanecen estables en reintentos. Con una respuesta HTTP 2xx, el lote enviado se marca `sync=true`.

## Servidor Local y Caja

El Servidor Local opera contra PostgreSQL y sincroniza con Cloud. Una Caja llama los mismos métodos Wails, pero estos viajan a `/local/cobranza/...` en el Servidor Local; la Caja no accede directamente a la base ni al API Cloud.
