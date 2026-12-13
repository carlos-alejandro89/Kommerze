/**
 * usePosService — Punto único de contacto entre el POS y el backend Go.
 *
 * Este hook centraliza TODAS las llamadas al backend para la Terminal POS.
 * Funciona de forma transparente en ambos modos del dispositivo:
 *   - Servidor Local → acceso directo a la base de datos PostgreSQL.
 *   - Caja           → proxy HTTP al Servidor Local en la red LAN.
 *
 * El modo es seleccionado automáticamente en Go (app.go / services.go).
 * Aquí solo importamos, nunca sabemos ni nos importa cuál es el modo activo.
 *
 * ────────────────────────────────────────────────────────────────────────────
 * CÓMO AGREGAR NUEVAS FUNCIONALIDADES:
 * ────────────────────────────────────────────────────────────────────────────
 * 1. Agrega el método público en app.go (nombre con mayúscula).
 * 2. wails dev lo detecta y regenera App.js / App.d.ts automáticamente.
 * 3. Importa la función aquí y expónla en el objeto retornado.
 * 4. Sigue el patrón de los 5 pasos en Go (ver análisis patron_dual_analisis.md).
 *
 * Busca las secciones "TODO (futuras implementaciones)" para ver
 * los placeholders listos para completar.
 * ────────────────────────────────────────────────────────────────────────────
 */

import {
    ServiceConsultaProductos,
    ServiceBuscarClientes,
    ServiceBuscarEntidadesFacturacion,
    ServiceConsultarExistenciaProductos,
    ServiceConfirmarTransaccion,
    ServiceCrearSolicitudProductos,
    ServiceCrearCompra,
    ServiceConsultarHistorialCompras,
    ServiceObtenerTiposPedido,
    ServiceGetSucursales,
    ServiceGetSatFormasPago,
    ServiceConsultaTransacciones,
    ServiceCancelarVenta,
    ServiceGenerateSaleDocument,
    ServiceConsultarTransferencias,
    ServiceCotizacionSolicitarAutorizacion,
    ServiceCotizacionConvertirAVenta,
    ServiceCotizacionObtenerDetalle,
    ServiceGetTiposAutorizacion,
    ServicePrintReceipt,
    ServiceEmailReceipt,
    ServiceGeneratePurchaseReport,
    ServiceBuscarEntidadFiscalProveedor,
    ServiceBuscarProveedores,
    ServicePrepararFacturacion,
    ServiceEmitirFacturacion,
    ServiceObtenerFacturaPDF,
    ServiceObtenerAcuseCancelacionPDF,
    ServiceEnviarFacturaCorreo,
    ServiceObtenerMotivosCancelacionCFDI,
    ServiceCancelarCFDIVenta,
    ServiceOpenInvoiceLocation,
    ServiceConsultarProductosConvertibles,
    ServiceEjecutarConversion,
    ServiceConsultarConversiones,
    ServiceCancelarConversion,
    ServiceGenerateConversionReport,
    ServiceGetKommerzConfig,
	ServiceCobranzaDashboard,
	ServiceCobranzaDetalle,
	ServiceRegistrarCobro,
	ServiceGetSucursalGuid,
} from '../../../wailsjs/go/main/App';

export function usePosService() {

    // ── Productos ─────────────────────────────────────────────────────────────

    /**
     * Busca productos por descripción, SKU o código de barras.
     * @param {string} q — término de búsqueda
     * @returns {Promise<ProductoDto[]>}
     */
    const buscarProductos = (q, conExistencia = false) => ServiceConsultaProductos(q, conExistencia);

    /**
     * Consulta la existencia actual de una lista de productos por sus GUIDs.
     * @param {string[]} guids — array de GUIDs de nivel de empaque
     * @returns {Promise<InventarioDto[]>}
     */
    const consultarExistencias = (guids) =>
        ServiceConsultarExistenciaProductos(guids);

    // ── Clientes ──────────────────────────────────────────────────────────────

    /**
     * Busca clientes por razón social, RFC o teléfono.
     * @param {string} q — término de búsqueda
     * @returns {Promise<ClienteDto[]>}
     */
    const buscarClientes = (q) => ServiceBuscarClientes(q);
    const buscarEntidadesFacturacion = (termino = '') => ServiceBuscarEntidadesFacturacion(termino);
    const buscarProveedorPorRFC = (rfc) => ServiceBuscarEntidadFiscalProveedor(rfc);
    const buscarProveedores = (termino = '') => ServiceBuscarProveedores(termino);

    // ── Catálogos POS ─────────────────────────────────────────────────────────

    /**
     * Retorna los tipos de pedido disponibles (Venta, Cotización, Traspaso...).
     * @returns {Promise<TipoPedido[]>}
     */
    const obtenerTiposPedido = () => ServiceObtenerTiposPedido();

    /**
     * Retorna las sucursales registradas (para traspasos).
     * @returns {Promise<ResponseDto>}
     */
    const obtenerSucursales = () => ServiceGetSucursales();

    /**
     * Retorna el catálogo SAT de formas de pago.
     * @returns {Promise<ResponseDto>}
     */
    const obtenerFormasPago = () => ServiceGetSatFormasPago();

    // ── Transacciones ─────────────────────────────────────────────────────────

    /**
     * Consulta el historial de transacciones registradas.
     * Devuelve ResponseDto cuyo campo `data` es un array de TransaccionDto.
     * @returns {Promise<ResponseDto>}
     */
    /**
     * Consulta el historial de transacciones con filtros opcionales.
     * @param {number|null} tipoPedidoID — 1=Venta, 2=Cotizacion, 3=Transferencia, null=Todos
     * @param {number|null} sucursalID — ID de sucursal origen, null=Todas
     */
    const consultarTransacciones = (tipoPedidoID = null, sucursalID = null) =>
        ServiceConsultaTransacciones(tipoPedidoID, sucursalID);

    const consultarTransferencias = () => ServiceConsultarTransferencias();
    const resolverTransferencia = (pedidoGuid, sucursalGuid, estatusGuid) =>
        window.go.main.App.ServiceResolverTransferencia(pedidoGuid, sucursalGuid, estatusGuid);
    const generarReporteTransferencia = (pedidoGuid) =>
        window.go.main.App.ServiceGenerateTransferReport(pedidoGuid);
    const generarReporteBajaMercancia = (pedidoGuid) =>
        window.go.main.App.ServiceGenerateMerchandiseWriteOffReport(pedidoGuid);
    const cancelarVenta = (pedidoGuid) => ServiceCancelarVenta(pedidoGuid);
    const generarDocumentoVenta = (pedidoGuid) => ServiceGenerateSaleDocument(pedidoGuid);

    /**
     * Confirma y registra la transacción en la base de datos.
     * @param {number} tipoOperacion — ID del tipo de pedido
     * @param {PagosAplicadosDto[]} pagosAplicados
     * @param {PedidoProductoDto[]} itemsPedido
     * @param {number} sucursalOrigen — ID de la sucursal que origina la transacción
     * @param {number|null} sucursalDestino — ID de sucursal destino (traspasos)
     * @param {number|null} operacionCajeroID — ID del turno activo del cajero
     * @returns {Promise<ResponseDto>}
     */
    const confirmarTransaccion = (tipoOperacion, pagosAplicados, itemsPedido, sucursalOrigen, sucursalDestino, operacionCajeroID = null, clienteGuid = '') =>
        ServiceConfirmarTransaccion(tipoOperacion, pagosAplicados, itemsPedido, sucursalOrigen, sucursalDestino, operacionCajeroID, clienteGuid);

    const crearSolicitudProductos = (solicitud) => ServiceCrearSolicitudProductos(solicitud);
    const crearCompra = (datos) => ServiceCrearCompra(datos);
    const consultarHistorialCompras = () => ServiceConsultarHistorialCompras();
	const cancelarCompra = (pedidoGuid) => window.go.main.App.ServiceCancelarCompra(pedidoGuid);

    const imprimirRecibo = (pedidoGuid) => ServicePrintReceipt(pedidoGuid);
    const enviarRecibo = (pedidoGuid, correo) => ServiceEmailReceipt(pedidoGuid, correo);
    const generarReporteCompra = (pedidoGuid) => ServiceGeneratePurchaseReport(pedidoGuid);
    const prepararFacturacion = (pedidoGuid) => ServicePrepararFacturacion(pedidoGuid);
    const emitirFacturacion = (datos) => ServiceEmitirFacturacion(datos);
    const obtenerFacturaPDF = (pedidoGuid) => ServiceObtenerFacturaPDF(pedidoGuid);
    const obtenerAcuseCancelacionPDF = (pedidoGuid) => ServiceObtenerAcuseCancelacionPDF(pedidoGuid);
    const generarFacturacionGlobal = (operacionID) =>
        window.go.main.App.ServiceGenerarFacturacionGlobal(operacionID);
    const obtenerFacturasGlobalesOperacion = (operacionID) =>
        window.go.main.App.ServiceObtenerFacturasGlobalesOperacion(operacionID);
    const enviarFacturaCorreo = (datos) => ServiceEnviarFacturaCorreo(datos);
    const obtenerMotivosCancelacionCFDI = () => ServiceObtenerMotivosCancelacionCFDI();
    const cancelarCFDIVenta = (datos) => ServiceCancelarCFDIVenta(datos);
    const abrirUbicacionFactura = (ruta) => ServiceOpenInvoiceLocation(ruta);
    const consultarProductosConvertibles = (termino = '') => ServiceConsultarProductosConvertibles(termino);
    const ejecutarConversion = (datos) => ServiceEjecutarConversion(datos);
    const consultarConversiones = () => ServiceConsultarConversiones();
    const cancelarConversion = (pedidoGuid) => ServiceCancelarConversion(pedidoGuid);
    const generarReporteConversion = (pedidoGuid) => ServiceGenerateConversionReport(pedidoGuid);
    const obtenerConfiguracionDispositivo = () => ServiceGetKommerzConfig();
	const obtenerCobranza = () => ServiceCobranzaDashboard();
	const obtenerDetalleCobranza = clienteGuid => ServiceCobranzaDetalle(clienteGuid);
	const registrarCobro = datos => ServiceRegistrarCobro(datos);
	const generarComprobanteCobro = cobroGuid => window.go.main.App.ServiceGenerateCobranzaReceipt(cobroGuid);
	const imprimirComprobanteCobro = cobroGuid => window.go.main.App.ServicePrintCobranzaReceipt(cobroGuid);
	const enviarComprobanteCobro = (cobroGuid, correo) => window.go.main.App.ServiceEmailCobranzaReceipt(cobroGuid, correo);
	const obtenerSucursalGuid = () => ServiceGetSucursalGuid();

    // ── Cotizaciones ────────────────────────────────────────────────────────────────────

    /**
     * Solicita autorización de descuentos al sistema central para una cotización.
     * @param {string} pedidoGuid
     * @param {string} sucursalGuid
     * @param {string} tipoAutorizacionGuid
     * @param {string} usuarioSolicitanteGuid
     * @param {string} comentarios
     * @param {ItemDescuentoDto[]} items
     */
    const solicitarAutorizacion = (pedidoGuid, sucursalGuid, tipoAutorizacionGuid, usuarioSolicitanteGuid, comentarios, items) =>
        ServiceCotizacionSolicitarAutorizacion(pedidoGuid, sucursalGuid, tipoAutorizacionGuid, usuarioSolicitanteGuid, comentarios, items);

    /**
     * Convierte una cotización autorizada (o sin descuento especial) en una venta real.
     * @param {number} pedidoID
     * @param {PagosAplicadosDto[]} pagos
     * @param {number|null} sucursalOrigenID
     * @param {string} clienteGuid
     */
    const convertirCotizacionAVenta = (pedidoID, pagos, sucursalOrigenID = null, clienteGuid = '') =>
        ServiceCotizacionConvertirAVenta(pedidoID, pagos, sucursalOrigenID, clienteGuid);

    /**
     * Obtiene el detalle completo de una cotización incluyendo estado de autorización.
     * @param {number} pedidoID
     */
    const obtenerDetalleCotizacion = (pedidoID) =>
        ServiceCotizacionObtenerDetalle(pedidoID);

    /**
     * Retorna el catálogo de tipos de autorización disponibles en el cloud.
     * @returns {Promise<TipoAutorizacionDto[]>}
     */
    const obtenerTiposAutorizacion = () => ServiceGetTiposAutorizacion();

    // ── TODO (futuras implementaciones) ────────────────────────────────────────
    // const abrirCajon = () => ServiceAbrirCajon();
    // const emitirFactura = (pedidoGuid, receptorFiscal) => ServiceEmitirFactura(pedidoGuid, receptorFiscal);
    // ─────────────────────────────────────────────────────────────────────────

    return {
        // Productos
        buscarProductos,
        consultarExistencias,
        // Clientes
        buscarClientes,
        buscarEntidadesFacturacion,
        buscarProveedorPorRFC,
        buscarProveedores,
        // Catálogos
        obtenerTiposPedido,
        obtenerSucursales,
        obtenerFormasPago,
        // Transacciones
        confirmarTransaccion,
        crearSolicitudProductos,
        crearCompra,
        consultarHistorialCompras,
		cancelarCompra,
        consultarTransacciones,
        consultarTransferencias,
        resolverTransferencia,
        generarReporteTransferencia,
        generarReporteBajaMercancia,
        cancelarVenta,
        generarDocumentoVenta,
        imprimirRecibo,
        enviarRecibo,
        generarReporteCompra,
        prepararFacturacion,
        emitirFacturacion,
        obtenerFacturaPDF,
        obtenerAcuseCancelacionPDF,
        generarFacturacionGlobal,
        obtenerFacturasGlobalesOperacion,
        enviarFacturaCorreo,
        obtenerMotivosCancelacionCFDI,
        cancelarCFDIVenta,
        abrirUbicacionFactura,
        consultarProductosConvertibles,
        ejecutarConversion,
        consultarConversiones,
        cancelarConversion,
        generarReporteConversion,
        obtenerConfiguracionDispositivo,
		obtenerCobranza,
		obtenerDetalleCobranza,
		registrarCobro,
		generarComprobanteCobro,
		imprimirComprobanteCobro,
		enviarComprobanteCobro,
		obtenerSucursalGuid,
        // Cotizaciones
        solicitarAutorizacion,
        convertirCotizacionAVenta,
        obtenerDetalleCotizacion,
        obtenerTiposAutorizacion,
    };
}
