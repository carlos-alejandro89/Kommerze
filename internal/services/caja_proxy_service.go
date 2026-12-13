package services

import (
	"BitComercio/internal/models"
	"BitComercio/internal/repository/dto"
	reportmodels "BitComercio/internal/usecases/reports/models"
	"bytes"
	"context"
	"encoding/json"
	"fmt"
	"log"
	"net/http"
	"net/url"
	"strings"
	"sync/atomic"
	"time"

	"github.com/google/uuid"
	"github.com/gorilla/websocket"
	"github.com/wailsapp/wails/v2/pkg/runtime"
)

// CajaProxyService implementa las mismas firmas de método que PosService,
// AuthService y CatalogosService, pero internamente hace peticiones HTTP
// al Servidor Local. El código de app.go no necesita cambios.
type CajaProxyService struct {
	serverURL   string
	client      *http.Client
	wsConnected atomic.Bool
}

func NewCajaProxyService(serverURL string) *CajaProxyService {
	return &CajaProxyService{
		serverURL: serverURL,
		client:    &http.Client{},
	}
}

func (c *CajaProxyService) BuildSoldProductsReport(fechaInicio, fechaFin string, sucursalID uint) (reportmodels.SoldProductsReport, error) {
	var result struct {
		Data reportmodels.SoldProductsReport `json:"data"`
	}
	path := fmt.Sprintf(
		"/local/reportes/productos-vendidos?fechaInicio=%s&fechaFin=%s&sucursalId=%d",
		url.QueryEscape(fechaInicio),
		url.QueryEscape(fechaFin),
		sucursalID,
	)
	if err := c.get(path, &result); err != nil {
		return reportmodels.SoldProductsReport{}, err
	}
	return result.Data, nil
}

func (c *CajaProxyService) BuildProfitReport(fechaInicio, fechaFin string, sucursalID uint) (reportmodels.ProfitReport, error) {
	var result struct {
		Data reportmodels.ProfitReport `json:"data"`
	}
	path := fmt.Sprintf(
		"/local/reportes/utilidad?fechaInicio=%s&fechaFin=%s&sucursalId=%d",
		url.QueryEscape(fechaInicio),
		url.QueryEscape(fechaFin),
		sucursalID,
	)
	if err := c.get(path, &result); err != nil {
		return reportmodels.ProfitReport{}, err
	}
	return result.Data, nil
}

func (c *CajaProxyService) BuildAuditReport(request reportmodels.AuditReportRequest) (reportmodels.AuditReport, error) {
	var result struct {
		Data reportmodels.AuditReport `json:"data"`
	}
	if err := c.post("/local/reportes/formato-auditoria", request, &result); err != nil {
		return reportmodels.AuditReport{}, err
	}
	return result.Data, nil
}

func (c *CajaProxyService) BuildBranchInventoryReport(request reportmodels.AuditReportRequest) (reportmodels.BranchInventoryReport, error) {
	var result struct {
		Data reportmodels.BranchInventoryReport `json:"data"`
	}
	if err := c.post("/local/reportes/inventario-sucursal", request, &result); err != nil {
		return reportmodels.BranchInventoryReport{}, err
	}
	return result.Data, nil
}

func (c *CajaProxyService) SearchKardexProducts(search string) ([]reportmodels.KardexProductOption, error) {
	var result struct {
		Data []reportmodels.KardexProductOption `json:"data"`
	}
	if err := c.get("/local/reportes/kardex/productos?q="+url.QueryEscape(search), &result); err != nil {
		return nil, err
	}
	return result.Data, nil
}
func (c *CajaProxyService) RefreshTodayStock(sucursalID uint) error {
	var result map[string]any
	return c.post("/local/reportes/kardex/actualizar", map[string]uint{"sucursalId": sucursalID}, &result)
}
func (c *CajaProxyService) BuildKardexReport(request reportmodels.KardexReportRequest) (reportmodels.KardexReport, error) {
	var result struct {
		Data reportmodels.KardexReport `json:"data"`
	}
	if err := c.post("/local/reportes/kardex", request, &result); err != nil {
		return reportmodels.KardexReport{}, err
	}
	return result.Data, nil
}

// ── Helpers internos ──────────────────────────────────────────────────────────

func (c *CajaProxyService) get(path string, out any) error {
	resp, err := c.client.Get(fmt.Sprintf("%s%s", c.serverURL, path))
	if err != nil {
		return fmt.Errorf("error conectando al Servidor Local: %w", err)
	}
	defer resp.Body.Close()
	if resp.StatusCode != http.StatusOK {
		return fmt.Errorf("Servidor Local respondió %d", resp.StatusCode)
	}
	return json.NewDecoder(resp.Body).Decode(out)
}

func (c *CajaProxyService) post(path string, body any, out any) error {
	return c.sendJSON(http.MethodPost, path, body, out)
}

func (c *CajaProxyService) put(path string, body any, out any) error {
	return c.sendJSON(http.MethodPut, path, body, out)
}

func (c *CajaProxyService) sendJSON(method, path string, body any, out any) error {
	data, err := json.Marshal(body)
	if err != nil {
		return err
	}
	req, err := http.NewRequest(
		method,
		fmt.Sprintf("%s%s", c.serverURL, path),
		bytes.NewReader(data),
	)
	if err != nil {
		return err
	}
	req.Header.Set("Content-Type", "application/json")
	resp, err := c.client.Do(req)
	if err != nil {
		return fmt.Errorf("error conectando al Servidor Local: %w", err)
	}
	defer resp.Body.Close()
	if resp.StatusCode != http.StatusOK && resp.StatusCode != http.StatusCreated {
		var errBody map[string]any
		_ = json.NewDecoder(resp.Body).Decode(&errBody)
		if msg, ok := errBody["message"].(string); ok {
			return fmt.Errorf("%s", msg)
		}
		return fmt.Errorf("Servidor Local respondió %d", resp.StatusCode)
	}
	return json.NewDecoder(resp.Body).Decode(out)
}

func (c *CajaProxyService) Dashboard() (*dto.CobranzaDashboardDto, error) {
	var out struct {
		Data dto.CobranzaDashboardDto `json:"data"`
	}
	if err := c.get("/local/cobranza/dashboard", &out); err != nil {
		return nil, err
	}
	return &out.Data, nil
}

func (c *CajaProxyService) Detalle(clienteGuid string) (*dto.CobranzaDetalleDto, error) {
	var out struct {
		Data dto.CobranzaDetalleDto `json:"data"`
	}
	if err := c.get("/local/cobranza/detalle?clienteGuid="+url.QueryEscape(clienteGuid), &out); err != nil {
		return nil, err
	}
	return &out.Data, nil
}

func (c *CajaProxyService) Registrar(request dto.RegistrarCobroDto) (*dto.CobranzaResultadoDto, error) {
	var out struct {
		Data dto.CobranzaResultadoDto `json:"data"`
	}
	if err := c.post("/local/cobranza/registrar", request, &out); err != nil {
		return nil, err
	}
	return &out.Data, nil
}

func (c *CajaProxyService) Comprobante(cobroGuid string) (*reportmodels.Receipt, error) {
	var out struct {
		Data reportmodels.Receipt `json:"data"`
	}
	if err := c.get("/local/cobranza/comprobante?cobroGuid="+url.QueryEscape(cobroGuid), &out); err != nil {
		return nil, err
	}
	return &out.Data, nil
}

func (c *CajaProxyService) PrepararFactura(pedidoGuid string) (*dto.FacturacionPreparacionDto, error) {
	var result struct {
		Success bool                          `json:"success"`
		Data    dto.FacturacionPreparacionDto `json:"data"`
	}
	if err := c.get("/local/facturacion/preparar?pedidoGuid="+url.QueryEscape(pedidoGuid), &result); err != nil {
		return nil, err
	}
	return &result.Data, nil
}

func (c *CajaProxyService) EmitirFactura(req dto.EmitirFacturacionRequestDto) (*dto.FacturacionResultadoDto, error) {
	var result struct {
		Success bool                        `json:"success"`
		Data    dto.FacturacionResultadoDto `json:"data"`
	}
	if err := c.post("/local/facturacion/emitir", req, &result); err != nil {
		return nil, err
	}
	return &result.Data, nil
}

func (c *CajaProxyService) ObtenerFacturaPDF(pedidoGuid string) (*dto.FacturacionResultadoDto, error) {
	var result struct {
		Success bool                        `json:"success"`
		Data    dto.FacturacionResultadoDto `json:"data"`
	}
	if err := c.get("/local/facturacion/pdf?pedidoGuid="+url.QueryEscape(pedidoGuid), &result); err != nil {
		return nil, err
	}
	return &result.Data, nil
}

func (c *CajaProxyService) ObtenerAcuseCancelacionPDF(pedidoGuid string) (*dto.FacturacionResultadoDto, error) {
	var result struct {
		Success bool                        `json:"success"`
		Data    dto.FacturacionResultadoDto `json:"data"`
	}
	if err := c.get("/local/facturacion/acuse-cancelacion?pedidoGuid="+url.QueryEscape(pedidoGuid), &result); err != nil {
		return nil, err
	}
	return &result.Data, nil
}

func (c *CajaProxyService) GenerarFacturacionGlobal(operacionID uint) (*dto.ResponseDto, error) {
	var result struct {
		Success bool            `json:"success"`
		Data    dto.ResponseDto `json:"data"`
	}
	if err := c.post("/local/facturacion/global", map[string]any{"operacionId": operacionID}, &result); err != nil {
		return nil, err
	}
	return &result.Data, nil
}

func (c *CajaProxyService) ObtenerFacturasGlobalesOperacion(operacionID uint) (*dto.ResponseDto, error) {
	var result struct {
		Success bool            `json:"success"`
		Data    dto.ResponseDto `json:"data"`
	}
	if err := c.get(fmt.Sprintf("/local/facturacion/globales-operacion?operacionId=%d", operacionID), &result); err != nil {
		return nil, err
	}
	return &result.Data, nil
}

func (c *CajaProxyService) BuscarEntidadesReceptoras(termino string) ([]dto.FacturacionEntidadDto, error) {
	var result struct {
		Success bool                        `json:"success"`
		Data    []dto.FacturacionEntidadDto `json:"data"`
	}
	if err := c.get("/local/facturacion/entidades?query="+url.QueryEscape(termino), &result); err != nil {
		return nil, err
	}
	return result.Data, nil
}

func (c *CajaProxyService) EnviarFacturaCorreo(req dto.EnviarFacturaEmailRequestDto) error {
	var result map[string]any
	return c.post("/local/facturacion/enviar-correo", req, &result)
}

func (c *CajaProxyService) ObtenerMotivosCancelacion() ([]dto.SatMotivoCancelacionDto, error) {
	var result struct {
		Success bool                          `json:"success"`
		Data    []dto.SatMotivoCancelacionDto `json:"data"`
	}
	if err := c.get("/local/facturacion/motivos-cancelacion", &result); err != nil {
		return nil, err
	}
	return result.Data, nil
}

func (c *CajaProxyService) CancelarCFDIVenta(req dto.CancelarCFDIVentaRequestDto) (*dto.ResponseDto, error) {
	var result struct {
		Success bool            `json:"success"`
		Data    dto.ResponseDto `json:"data"`
	}
	if err := c.post("/local/facturacion/cancelar", req, &result); err != nil {
		return nil, err
	}
	return &result.Data, nil
}

// ── PosService equivalentes ───────────────────────────────────────────────────

func (c *CajaProxyService) ConsultaProductos(busqueda string, conExistencia bool) ([]dto.ProductoDto, error) {
	var result struct {
		Success bool              `json:"success"`
		Data    []dto.ProductoDto `json:"data"`
	}
	if err := c.get(fmt.Sprintf("/local/productos?q=%s&existencia=%t", busqueda, conExistencia), &result); err != nil {
		return nil, err
	}
	return result.Data, nil
}

func (c *CajaProxyService) ConsultarProductos(busqueda string) ([]dto.ConversionProductoDto, error) {
	var result struct {
		Success bool                        `json:"success"`
		Data    []dto.ConversionProductoDto `json:"data"`
	}
	if err := c.get("/local/conversiones/productos?q="+url.QueryEscape(busqueda), &result); err != nil {
		return nil, err
	}
	return result.Data, nil
}

func (c *CajaProxyService) EjecutarConversion(datos dto.EjecutarConversionDto) (*dto.ResultadoConversionDto, error) {
	var result struct {
		Success bool                        `json:"success"`
		Data    *dto.ResultadoConversionDto `json:"data"`
	}
	if err := c.post("/local/conversiones/ejecutar", datos, &result); err != nil {
		return nil, err
	}
	return result.Data, nil
}

func (c *CajaProxyService) ConsultarConversiones() ([]dto.ConversionHistorialDto, error) {
	var result struct {
		Success bool                         `json:"success"`
		Data    []dto.ConversionHistorialDto `json:"data"`
	}
	if err := c.get("/local/conversiones/historial", &result); err != nil {
		return nil, err
	}
	return result.Data, nil
}

func (c *CajaProxyService) CancelarConversion(pedidoGuid string) error {
	var result map[string]any
	return c.post("/local/conversiones/cancelar", map[string]string{"pedidoGuid": pedidoGuid}, &result)
}

func (c *CajaProxyService) ObtenerTiposPedido() ([]models.TipoPedido, error) {
	var result struct {
		Success bool                `json:"success"`
		Data    []models.TipoPedido `json:"data"`
	}
	if err := c.get("/local/tipos-pedido", &result); err != nil {
		return nil, err
	}
	return result.Data, nil
}

func (c *CajaProxyService) ConsultarExistenciaProductos(guids []uuid.UUID) ([]dto.InventarioDto, error) {
	var result struct {
		Success bool                `json:"success"`
		Data    []dto.InventarioDto `json:"data"`
	}
	if err := c.post("/local/existencias", guids, &result); err != nil {
		return nil, err
	}
	return result.Data, nil
}

func (c *CajaProxyService) ConfirmarTransaccion(
	tipoOperacion *uint,
	pagosAplicados []dto.PagosAplicadosDto,
	itemsPedido []dto.PedidoProductoDto,
	sucursalOrigen *uint,
	sucursalDestino *uint,
	operacionCajeroID *uint,
	clienteGuid string,
) (*dto.ResponseDto, error) {
	body := map[string]any{
		"tipoOperacion":     tipoOperacion,
		"pagosAplicados":    pagosAplicados,
		"itemsPedido":       itemsPedido,
		"sucursalOrigen":    sucursalOrigen,
		"sucursalDestino":   sucursalDestino,
		"operacionCajeroID": operacionCajeroID,
		"clienteGuid":       clienteGuid,
	}
	var result dto.ResponseDto
	if err := c.post("/local/transacciones", body, &result); err != nil {
		return nil, err
	}
	return &result, nil
}

func (c *CajaProxyService) CrearSolicitudProductos(solicitud dto.SolicitudProductosDto) (*dto.ResponseDto, error) {
	var result dto.ResponseDto
	if err := c.post("/local/solicitudes-productos", solicitud, &result); err != nil {
		return nil, err
	}
	return &result, nil
}

func (c *CajaProxyService) CrearCompra(datos dto.CrearCompraDto) (*dto.ResponseDto, error) {
	var result dto.ResponseDto
	if err := c.post("/local/compras", datos, &result); err != nil {
		return nil, err
	}
	return &result, nil
}

func (c *CajaProxyService) ConsultaTransacciones(tipoPedidoID *uint, sucursalID *uint) (*dto.ResponseDto, error) {
	path := "/local/transacciones/historial"
	params := ""
	if tipoPedidoID != nil {
		params += fmt.Sprintf("?tipo=%d", *tipoPedidoID)
	}
	if sucursalID != nil {
		if params == "" {
			params += "?"
		} else {
			params += "&"
		}
		params += fmt.Sprintf("sucursal=%d", *sucursalID)
	}
	var result dto.ResponseDto
	if err := c.get(path+params, &result); err != nil {
		return nil, err
	}
	return &result, nil
}

func (c *CajaProxyService) ConsultarHistorial() ([]dto.CompraHistorialDto, error) {
	var result struct {
		Success bool                     `json:"success"`
		Data    []dto.CompraHistorialDto `json:"data"`
	}
	if err := c.get("/local/compras/historial", &result); err != nil {
		return nil, err
	}
	return result.Data, nil
}

func (c *CajaProxyService) CancelarCompra(pedidoGuid string) (*dto.ResponseDto, error) {
	var result dto.ResponseDto
	if err := c.post("/local/compras/cancelar", map[string]string{"pedidoGuid": pedidoGuid}, &result); err != nil {
		return nil, err
	}
	return &result, nil
}

func (c *CajaProxyService) CancelarVenta(pedidoGuid string) (*dto.ResponseDto, error) {
	var result dto.ResponseDto
	if err := c.post("/local/transacciones/cancelar", map[string]string{"pedidoGuid": pedidoGuid}, &result); err != nil {
		return nil, err
	}
	return &result, nil
}

func (c *CajaProxyService) ConsultarTransferencias() ([]dto.TransferenciaDto, error) {
	var result struct {
		Success bool                   `json:"success"`
		Data    []dto.TransferenciaDto `json:"data"`
	}
	if err := c.get("/local/transferencias", &result); err != nil {
		return nil, err
	}
	return result.Data, nil
}

func (c *CajaProxyService) ResolverTransferencia(pedidoGuid, sucursalGuid, estatusGuid string) error {
	var result map[string]any
	return c.post("/local/transferencias/estatus", dto.ResolverTransferenciaDto{PedidoGuid: pedidoGuid, SucursalGuid: sucursalGuid, EstatusGuid: estatusGuid}, &result)
}

func (c *CajaProxyService) BuildReceipt(pedidoGuid string) (reportmodels.Receipt, error) {
	var result struct {
		Success bool                 `json:"success"`
		Data    reportmodels.Receipt `json:"data"`
	}
	if err := c.get(fmt.Sprintf("/local/recibos?pedidoGuid=%s", pedidoGuid), &result); err != nil {
		return reportmodels.Receipt{}, err
	}
	return result.Data, nil
}

func (c *CajaProxyService) BuildQuotation(pedidoGuid string) (reportmodels.Quotation, error) {
	var result struct {
		Success bool                   `json:"success"`
		Data    reportmodels.Quotation `json:"data"`
	}
	if err := c.get(fmt.Sprintf("/local/cotizaciones/pdf-data?pedidoGuid=%s", url.QueryEscape(pedidoGuid)), &result); err != nil {
		return reportmodels.Quotation{}, err
	}
	return result.Data, nil
}

func (c *CajaProxyService) BuildPurchaseReport(pedidoGuid string) (reportmodels.PurchaseReport, error) {
	var result struct {
		Success bool                        `json:"success"`
		Data    reportmodels.PurchaseReport `json:"data"`
	}
	if err := c.get(fmt.Sprintf("/local/compras/pdf-data?pedidoGuid=%s", url.QueryEscape(pedidoGuid)), &result); err != nil {
		return reportmodels.PurchaseReport{}, err
	}
	return result.Data, nil
}

func (c *CajaProxyService) BuildTransferReport(pedidoGuid string) (reportmodels.TransferReport, error) {
	var result struct {
		Success bool                        `json:"success"`
		Data    reportmodels.TransferReport `json:"data"`
	}
	if err := c.get(fmt.Sprintf("/local/transferencias/pdf-data?pedidoGuid=%s", url.QueryEscape(pedidoGuid)), &result); err != nil {
		return reportmodels.TransferReport{}, err
	}
	return result.Data, nil
}

func (c *CajaProxyService) BuildMerchandiseWriteOffReport(pedidoGuid string) (reportmodels.MerchandiseWriteOffReport, error) {
	var result struct {
		Success bool                                   `json:"success"`
		Data    reportmodels.MerchandiseWriteOffReport `json:"data"`
	}
	if err := c.get(fmt.Sprintf("/local/bajas-mercancia/pdf-data?pedidoGuid=%s", url.QueryEscape(pedidoGuid)), &result); err != nil {
		return reportmodels.MerchandiseWriteOffReport{}, err
	}
	return result.Data, nil
}

func (c *CajaProxyService) BuildConversionReport(pedidoGuid string) (reportmodels.ConversionReport, error) {
	var result struct {
		Success bool                          `json:"success"`
		Data    reportmodels.ConversionReport `json:"data"`
	}
	if err := c.get(fmt.Sprintf("/local/conversiones/pdf-data?pedidoGuid=%s", url.QueryEscape(pedidoGuid)), &result); err != nil {
		return reportmodels.ConversionReport{}, err
	}
	return result.Data, nil
}

// SetContext inicia la conexión WebSocket hacia el Servidor Local
// para recibir eventos en tiempo real y emitirlos al frontend de esta Caja.
func (c *CajaProxyService) SetContext(ctx context.Context) {
	go c.listenWS(ctx)
}

// WebSocketConnected informa si esta Caja mantiene abierto el canal con el
// Servidor Local.
func (c *CajaProxyService) WebSocketConnected() bool {
	return c.wsConnected.Load()
}

func (c *CajaProxyService) setWebSocketConnected(ctx context.Context, connected bool) {
	if previous := c.wsConnected.Swap(connected); previous == connected {
		return
	}
	runtime.EventsEmit(ctx, "websocket:status", map[string]any{"connected": connected, "channel": "local"})
}

func (c *CajaProxyService) listenWS(ctx context.Context) {
	wsURL := strings.ReplaceAll(c.serverURL, "https://", "wss://")
	wsURL = strings.ReplaceAll(wsURL, "http://", "ws://")
	wsURL = fmt.Sprintf("%s/local/ws", wsURL)

	backoff := 2 * time.Second
	for {
		err := c.connectWS(ctx, wsURL)
		if err != nil {
			log.Printf("[CajaProxy] Error WS: %v. Reintentando en %v", err, backoff)
			time.Sleep(backoff)
		}
	}
}

func (c *CajaProxyService) connectWS(ctx context.Context, wsURL string) error {
	conn, _, err := websocket.DefaultDialer.Dial(wsURL, nil)
	if err != nil {
		c.setWebSocketConnected(ctx, false)
		return err
	}
	c.setWebSocketConnected(ctx, true)
	defer func() {
		c.setWebSocketConnected(ctx, false)
		_ = conn.Close()
	}()
	log.Printf("[CajaProxy] ✅ Conectado al Servidor Local WS: %s", wsURL)

	for {
		_, raw, err := conn.ReadMessage()
		if err != nil {
			return err
		}
		var msg map[string]any
		if err := json.Unmarshal(raw, &msg); err == nil {
			if eventType, ok := msg["type"].(string); ok {
				runtime.EventsEmit(ctx, eventType, msg["data"])
			}
		}
	}
}

// ── AuthService equivalente ───────────────────────────────────────────────────

func (c *CajaProxyService) LoginService(username, password string) (*models.Usuario, error) {
	body := map[string]string{"username": username, "password": password}
	var result struct {
		Success bool            `json:"success"`
		Message string          `json:"message"`
		Data    *models.Usuario `json:"data"`
	}
	if err := c.post("/local/auth/login", body, &result); err != nil {
		return nil, err
	}
	if !result.Success || result.Data == nil {
		return nil, fmt.Errorf("%s", result.Message)
	}
	return result.Data, nil
}

func (c *CajaProxyService) ResetPassword(_, _ string) (*models.Usuario, error) {
	return nil, fmt.Errorf("operación no disponible en modo Caja")
}

// ── CatalogosService equivalentes ─────────────────────────────────────────────

func (c *CajaProxyService) catalogoGet(path string) (*dto.ResponseDto, error) {
	var result dto.ResponseDto
	if err := c.get(path, &result); err != nil {
		return nil, err
	}
	return &result, nil
}

func (c *CajaProxyService) GetMarcas() (*dto.ResponseDto, error) {
	return c.catalogoGet("/local/catalogos/marcas")
}

func (c *CajaProxyService) GetLineas() (*dto.ResponseDto, error) {
	return c.catalogoGet("/local/catalogos/lineas")
}

func (c *CajaProxyService) GetEmpaques() (*dto.ResponseDto, error) {
	return c.catalogoGet("/local/catalogos/empaques")
}

func (c *CajaProxyService) GetSatFormasPago() (*dto.ResponseDto, error) {
	return c.catalogoGet("/local/catalogos/formas-pago")
}

func (c *CajaProxyService) GetSatMetodosPago() (*dto.ResponseDto, error) {
	return c.catalogoGet("/local/catalogos/metodos-pago")
}

func (c *CajaProxyService) GetSatRegimenFiscal() (*dto.ResponseDto, error) {
	return c.catalogoGet("/local/catalogos/regimen-fiscal")
}

func (c *CajaProxyService) GetSatUsosCFDI() (*dto.ResponseDto, error) {
	return c.catalogoGet("/local/catalogos/usos-cfdi")
}

func (c *CajaProxyService) GetSatProductos() (*dto.ResponseDto, error) {
	return nil, fmt.Errorf("operación no disponible en modo Caja")
}

func (c *CajaProxyService) GetSucursales() (*dto.ResponseDto, error) {
	return c.catalogoGet("/local/catalogos/sucursales")
}

// ── ClientesService equivalente ───────────────────────────────────────────────

func (c *CajaProxyService) BuscarClientes(q string) ([]dto.ClienteDto, error) {
	var result struct {
		Success bool             `json:"success"`
		Data    []dto.ClienteDto `json:"data"`
	}
	if err := c.get(fmt.Sprintf("/local/clientes?q=%s", q), &result); err != nil {
		return nil, err
	}
	return result.Data, nil
}

func (c *CajaProxyService) ListarClientes() ([]dto.ClienteDto, error) {
	var result struct {
		Success bool             `json:"success"`
		Data    []dto.ClienteDto `json:"data"`
	}
	if err := c.get("/local/clientes/listado", &result); err != nil {
		return nil, err
	}
	return result.Data, nil
}

func (c *CajaProxyService) ObtenerCliente(guid string) (*dto.ClienteDetalleDto, error) {
	var result struct {
		Success bool                  `json:"success"`
		Data    dto.ClienteDetalleDto `json:"data"`
	}
	if err := c.get(fmt.Sprintf("/local/clientes/detalle?guid=%s", url.QueryEscape(guid)), &result); err != nil {
		return nil, err
	}
	return &result.Data, nil
}

func (c *CajaProxyService) GuardarCliente(datos dto.GuardarClienteDto) (*dto.ClienteDetalleDto, error) {
	var result struct {
		Success bool                  `json:"success"`
		Data    dto.ClienteDetalleDto `json:"data"`
	}
	if err := c.post("/local/clientes/guardar", datos, &result); err != nil {
		return nil, err
	}
	return &result.Data, nil
}

func (c *CajaProxyService) ConsultarEntidadFiscalCloud(rfc string) (*dto.ProveedorFiscalDto, error) {
	var result struct {
		Success bool                    `json:"success"`
		Data    *dto.ProveedorFiscalDto `json:"data"`
	}
	if err := c.get(fmt.Sprintf("/local/clientes/entidad-fiscal?rfc=%s", url.QueryEscape(rfc)), &result); err != nil {
		return nil, err
	}
	return result.Data, nil
}

func (c *CajaProxyService) BuscarEntidadFiscalPorRFC(rfc string) (*dto.ProveedorFiscalDto, error) {
	var result struct {
		Success bool                    `json:"success"`
		Data    *dto.ProveedorFiscalDto `json:"data"`
	}
	if err := c.get(fmt.Sprintf("/local/proveedores/buscar-rfc?rfc=%s", url.QueryEscape(rfc)), &result); err != nil {
		return nil, err
	}
	return result.Data, nil
}

func (c *CajaProxyService) BuscarProveedores(termino string) ([]dto.ProveedorFiscalDto, error) {
	var result struct {
		Success bool                     `json:"success"`
		Data    []dto.ProveedorFiscalDto `json:"data"`
	}
	if err := c.get(fmt.Sprintf("/local/proveedores?query=%s", url.QueryEscape(termino)), &result); err != nil {
		return nil, err
	}
	return result.Data, nil
}

func (c *CajaProxyService) GuardarProveedor(datos dto.GuardarProveedorDto) (*dto.ProveedorFiscalDto, error) {
	var result struct {
		Success bool                   `json:"success"`
		Data    dto.ProveedorFiscalDto `json:"data"`
	}
	if err := c.post("/local/proveedores/guardar", datos, &result); err != nil {
		return nil, err
	}
	return &result.Data, nil
}

// ── CotizacionService equivalentes ────────────────────────────────────────────

func (c *CajaProxyService) SolicitarAutorizacion(
	pedidoGuid, sucursalGuid string,
	tipoAutorizacionGuid, usuarioSolicitanteGuid, comentarios string,
	items []dto.ItemDescuentoDto,
) (*dto.ResponseDto, error) {
	body := map[string]any{
		"pedidoGuid":             pedidoGuid,
		"sucursalGuid":           sucursalGuid,
		"tipoAutorizacionGuid":   tipoAutorizacionGuid,
		"usuarioSolicitanteGuid": usuarioSolicitanteGuid,
		"comentarios":            comentarios,
		"items":                  items,
	}
	var result dto.ResponseDto
	if err := c.post("/local/cotizaciones/solicitar-autorizacion", body, &result); err != nil {
		return nil, err
	}
	return &result, nil
}

func (c *CajaProxyService) ConvertirAVenta(pedidoID uint, pagos []dto.PagosAplicadosDto, sucursalOrigenID *uint, clienteGuid string) (*dto.ResponseDto, error) {
	body := map[string]any{
		"pedidoId":         pedidoID,
		"pagosAplicados":   pagos,
		"sucursalOrigenId": sucursalOrigenID,
		"clienteGuid":      clienteGuid,
	}
	var result dto.ResponseDto
	if err := c.post("/local/cotizaciones/convertir-venta", body, &result); err != nil {
		return nil, err
	}
	return &result, nil
}

func (c *CajaProxyService) ObtenerDetalleCotizacion(pedidoID uint) (*dto.CotizacionDetalleDto, error) {
	var result struct {
		Success bool                     `json:"success"`
		Data    dto.CotizacionDetalleDto `json:"data"`
	}
	if err := c.get(fmt.Sprintf("/local/cotizaciones/detalle?pedidoId=%d", pedidoID), &result); err != nil {
		return nil, err
	}
	return &result.Data, nil
}

// ── OperacionesSucursal (proxy al Servidor Local) ─────────────────────────────

// ObtenerOperacionSucursalActiva consulta la jornada activa al Servidor Local.
func (c *CajaProxyService) ObtenerOperacionSucursalActiva(sucursalID uint) *dto.ResponseDto {
	var result dto.ResponseDto
	if err := c.get(fmt.Sprintf("/local/sucursal/operacion/activa?sucursalId=%d", sucursalID), &result); err != nil {
		return &dto.ResponseDto{Success: false, Message: err.Error()}
	}
	return &result
}

func (c *CajaProxyService) ObtenerResumenVentasOperacion(sucursalID uint) *dto.ResponseDto {
	var result dto.ResponseDto
	if err := c.get(fmt.Sprintf("/local/sucursal/operacion/resumen-ventas?sucursalId=%d", sucursalID), &result); err != nil {
		return &dto.ResponseDto{Success: false, Message: err.Error()}
	}
	return &result
}

// ── OperacionesCaja (proxy al Servidor Local) ─────────────────────────────────

// AbrirCaja delega la apertura de turno al Servidor Local.
func (c *CajaProxyService) AbrirCaja(datos dto.AbrirCajaDto) *dto.ResponseDto {
	var result dto.ResponseDto
	if err := c.post("/local/cajero/turno/abrir", datos, &result); err != nil {
		return &dto.ResponseDto{Success: false, Message: err.Error()}
	}
	return &result
}

// CerrarCaja delega el cierre de turno al Servidor Local.
func (c *CajaProxyService) CerrarCaja(datos dto.CerrarCajaDto) *dto.ResponseDto {
	var result dto.ResponseDto
	if err := c.put("/local/cajero/turno/cerrar", datos, &result); err != nil {
		return &dto.ResponseDto{Success: false, Message: err.Error()}
	}
	return &result
}

// ObtenerOperacionCajeroActiva consulta el turno activo del cajero al Servidor Local.
func (c *CajaProxyService) ObtenerOperacionCajeroActiva(responsableID uint) *dto.ResponseDto {
	var result dto.ResponseDto
	if err := c.get(fmt.Sprintf("/local/cajero/turno/activo?responsableId=%d", responsableID), &result); err != nil {
		return &dto.ResponseDto{Success: false, Message: err.Error()}
	}
	return &result
}

func (c *CajaProxyService) ObtenerCajaConfigurada(clave string) (*models.Caja, error) {
	var result struct {
		Success bool        `json:"success"`
		Data    models.Caja `json:"data"`
	}
	if err := c.get("/local/cajero/configurada?clave="+url.QueryEscape(clave), &result); err != nil {
		return nil, err
	}
	return &result.Data, nil
}

func (c *CajaProxyService) ConfigurarCaja(clave, nombre string) (*models.Caja, error) {
	var result struct {
		Success bool        `json:"success"`
		Data    models.Caja `json:"data"`
	}
	if err := c.post("/local/cajero/configurar", map[string]string{"clave": clave, "nombre": nombre}, &result); err != nil {
		return nil, err
	}
	return &result.Data, nil
}

// ObtenerOperacionesCajero lista los turnos de una jornada de sucursal.
func (c *CajaProxyService) ObtenerOperacionesCajero(operacionSucursalID uint) *dto.ResponseDto {
	var result dto.ResponseDto
	if err := c.get(fmt.Sprintf("/local/cajero/turnos?operacionSucursalId=%d", operacionSucursalID), &result); err != nil {
		return &dto.ResponseDto{Success: false, Message: err.Error()}
	}
	return &result
}

// ObtenerResumenCajero consulta el resumen de ingresos calculado del turno al Servidor Local.
func (c *CajaProxyService) ObtenerResumenCajero(operacionCajeroID uint) *dto.ResponseDto {
	var result dto.ResponseDto
	if err := c.get(fmt.Sprintf("/local/cajero/turno/resumen?operacionCajeroId=%d", operacionCajeroID), &result); err != nil {
		return &dto.ResponseDto{Success: false, Message: err.Error()}
	}
	return &result
}
