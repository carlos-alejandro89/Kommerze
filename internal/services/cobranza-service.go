package services

import (
	"BitComercio/internal/models"
	"BitComercio/internal/repository/dto"
	reportmodels "BitComercio/internal/usecases/reports/models"
	"bytes"
	"encoding/json"
	"fmt"
	"io"
	"net/http"
	"strings"
	"time"

	"github.com/google/uuid"
	"github.com/shopspring/decimal"
	"gorm.io/gorm"
	"gorm.io/gorm/clause"
)

type CobranzaService struct {
	db          *gorm.DB
	apiURL      string
	cloudClient interface {
		Post(string, string, io.Reader) (*http.Response, error)
	}
}

func (s *CobranzaService) Comprobante(cobroGuid string) (*reportmodels.Receipt, error) {
	var cobro models.CobroCliente
	if err := s.db.Preload("Cliente").Preload("Sucursal").Where("guid=? AND deleted_at IS NULL", cobroGuid).First(&cobro).Error; err != nil {
		return nil, fmt.Errorf("cobro no encontrado: %w", err)
	}
	ticket := &reportmodels.Receipt{
		TipoPedidoGuid: "cobranza", Folio: cobro.Guid.String()[:8], Negocio: "Kommerze",
		Sucursal: cobro.Sucursal.NombreSucursal, Direccion: strings.TrimSpace(strings.Join([]string{cobro.Sucursal.Calle, cobro.Sucursal.Exterior, cobro.Sucursal.Colonia, cobro.Sucursal.Ciudad}, " ")),
		Telefono: cobro.Sucursal.Telefono, Correo: cobro.Sucursal.Correo, Cajero: cobro.UsuarioNombre, Fecha: cobro.Fecha,
		Total: cobro.MontoTotal.InexactFloat64(), Pago: cobro.MontoTotal.InexactFloat64(),
		LeyendaGrupos: []reportmodels.ReceiptLegendGroup{{Text: "Cliente: " + cobro.Cliente.RazonSocial, Bold: true}},
	}
	if err := s.db.Raw(`SELECT p.folio::text codigo, 'Aplicación a pedido ' || p.folio::text descripcion, 1 cantidad, ac.monto_aplicado precio, ac.monto_aplicado importe FROM aplicaciones_cobro ac JOIN cuentas_por_cobrar cc ON cc.id=ac.cuenta_id JOIN pedidos p ON p.id=cc.pedido_id WHERE ac.cobro_id=? AND ac.deleted_at IS NULL ORDER BY cc.fecha_vencimiento,p.folio`, cobro.ID).Scan(&ticket.Items).Error; err != nil {
		return nil, err
	}
	ticket.Subtotal = ticket.Total
	var formas []struct{ Descripcion string }
	if err := s.db.Raw(`SELECT fp.descripcion || ': ' || TO_CHAR(cfp.monto, 'FM999999990.00') descripcion FROM cobro_formas_pago cfp JOIN sat_formas_pago fp ON fp.id=cfp.forma_pago_id WHERE cfp.cobro_id=? AND cfp.deleted_at IS NULL ORDER BY cfp.id`, cobro.ID).Scan(&formas).Error; err != nil {
		return nil, err
	}
	for _, forma := range formas {
		ticket.LeyendaGrupos = append(ticket.LeyendaGrupos, reportmodels.ReceiptLegendGroup{Text: forma.Descripcion})
	}
	return ticket, nil
}

func StartSyncCobranzaTicker(service *CobranzaService) {
	go func() {
		_ = service.SincronizarPendientes()
		ticker := time.NewTicker(time.Minute)
		defer ticker.Stop()
		for range ticker.C {
			_ = service.SincronizarPendientes()
		}
	}()
}

func NewCobranzaService(db *gorm.DB, apiURL string, cloudClient interface {
	Post(string, string, io.Reader) (*http.Response, error)
}) *CobranzaService {
	return &CobranzaService{db: db, apiURL: strings.TrimRight(apiURL, "/"), cloudClient: cloudClient}
}

func (s *CobranzaService) Dashboard() (*dto.CobranzaDashboardDto, error) {
	if err := s.backfillCuentas(); err != nil {
		return nil, err
	}
	var clientes []dto.CobranzaClienteDto
	err := s.db.Raw(`
		WITH aplicados AS (
			SELECT a.cuenta_id, SUM(a.monto_aplicado) total
			FROM aplicaciones_cobro a JOIN cobros_cliente c ON c.id=a.cobro_id
			WHERE c.cancelado=FALSE AND a.deleted_at IS NULL AND c.deleted_at IS NULL GROUP BY a.cuenta_id
		), saldos AS (
			SELECT cc.cliente_id, cc.fecha_vencimiento,
			GREATEST(cc.importe_original-COALESCE(a.total,0),0) saldo
			FROM cuentas_por_cobrar cc LEFT JOIN aplicados a ON a.cuenta_id=cc.id
			JOIN estatus e ON e.id=cc.estatus_id
			WHERE cc.deleted_at IS NULL AND LOWER(e.nombre) <> 'cancelado'
		), favor AS (
			SELECT cliente_id, SUM(saldo_disponible) total FROM cobros_cliente
			WHERE cancelado=FALSE AND deleted_at IS NULL GROUP BY cliente_id
		)
		SELECT c.guid::text cliente_guid, c.razon_social nombre, COALESCE(c.correo,'') correo,
		COALESCE(c.telefono,'') telefono, c.credito_maximo limite_credito,
		COALESCE(SUM(s.saldo),0) saldo,
		COALESCE(SUM(CASE WHEN s.fecha_vencimiento < NOW() THEN s.saldo ELSE 0 END),0) saldo_vencido,
		COALESCE(f.total,0) saldo_favor,
		GREATEST(c.credito_maximo-COALESCE(SUM(s.saldo),0),0) credito_disponible,
		COUNT(*) FILTER (WHERE s.saldo > .001)::int cuentas_abiertas,
		MIN(s.fecha_vencimiento) FILTER (WHERE s.saldo > .001) vencimiento_antiguo
		FROM clientes c LEFT JOIN saldos s ON s.cliente_id=c.id LEFT JOIN favor f ON f.cliente_id=c.id
		WHERE c.deleted_at IS NULL GROUP BY c.id, f.total
		HAVING COALESCE(SUM(s.saldo),0) > .001 OR COALESCE(f.total,0) > .001
		ORDER BY saldo_vencido DESC, saldo DESC, c.razon_social`).Scan(&clientes).Error
	if err != nil {
		return nil, err
	}
	resultado := &dto.CobranzaDashboardDto{Clientes: clientes}
	for _, cliente := range clientes {
		resultado.TotalPorCobrar += cliente.Saldo
		resultado.TotalVencido += cliente.SaldoVencido
	}
	s.db.Raw(`SELECT COALESCE(SUM(monto_total),0) FROM cobros_cliente WHERE cancelado=FALSE AND deleted_at IS NULL AND fecha >= CURRENT_DATE AND fecha < CURRENT_DATE + INTERVAL '1 day'`).Scan(&resultado.CobradoHoy)
	return resultado, nil
}

func (s *CobranzaService) Detalle(clienteGuid string) (*dto.CobranzaDetalleDto, error) {
	dashboard, err := s.Dashboard()
	if err != nil {
		return nil, err
	}
	var cliente *dto.CobranzaClienteDto
	for i := range dashboard.Clientes {
		if dashboard.Clientes[i].ClienteGuid == clienteGuid {
			cliente = &dashboard.Clientes[i]
			break
		}
	}
	if cliente == nil {
		return nil, fmt.Errorf("el cliente no tiene cuentas pendientes")
	}
	var cuentas []dto.CuentaPorCobrarDto
	err = s.db.Raw(`
		SELECT cc.guid::text cuenta_guid, p.id pedido_id, p.guid::text pedido_guid, p.folio,
		(p.factura_id IS NOT NULL) facturada,
		cc.importe_original, COALESCE(SUM(a.monto_aplicado) FILTER (WHERE co.cancelado=FALSE),0) importe_abonado,
		GREATEST(cc.importe_original-COALESCE(SUM(a.monto_aplicado) FILTER (WHERE co.cancelado=FALSE),0),0) saldo,
		cc.fecha_emision, cc.fecha_vencimiento, e.nombre estatus, cc.bloqueada
		FROM cuentas_por_cobrar cc JOIN clientes c ON c.id=cc.cliente_id JOIN pedidos p ON p.id=cc.pedido_id
		JOIN estatus e ON e.id=cc.estatus_id LEFT JOIN aplicaciones_cobro a ON a.cuenta_id=cc.id AND a.deleted_at IS NULL
		LEFT JOIN cobros_cliente co ON co.id=a.cobro_id AND co.deleted_at IS NULL
		WHERE c.guid=? AND cc.deleted_at IS NULL AND LOWER(e.nombre)<>'cancelado'
		GROUP BY cc.id,p.id,e.id HAVING cc.importe_original-COALESCE(SUM(a.monto_aplicado) FILTER (WHERE co.cancelado=FALSE),0) > .001
		ORDER BY cc.fecha_vencimiento, cc.fecha_emision, p.folio`, clienteGuid).Scan(&cuentas).Error
	if err != nil {
		return nil, err
	}
	for index := range cuentas {
		cuentas[index].Abonos = make([]dto.AbonoCuentaDto, 0)
		if err := s.db.Raw(`
			SELECT co.guid::text cobro_guid, co.fecha, ac.monto_aplicado,
			COALESCE(co.referencia,'') referencia,
			COALESCE(co.usuario_nombre,'Usuario') usuario_nombre,
			COALESCE((
				SELECT STRING_AGG(fp.clave || ' - ' || fp.descripcion, ', ' ORDER BY fp.clave)
				FROM cobro_formas_pago cfp
				JOIN sat_formas_pago fp ON fp.id=cfp.forma_pago_id
				WHERE cfp.cobro_id=co.id AND cfp.deleted_at IS NULL
			),'') formas_pago
			FROM aplicaciones_cobro ac
			JOIN cobros_cliente co ON co.id=ac.cobro_id
			JOIN cuentas_por_cobrar cc ON cc.id=ac.cuenta_id
			WHERE cc.guid=? AND ac.deleted_at IS NULL AND co.deleted_at IS NULL
			  AND co.cancelado=FALSE
			ORDER BY co.fecha DESC`, cuentas[index].CuentaGuid).
			Scan(&cuentas[index].Abonos).Error; err != nil {
			return nil, err
		}
	}
	return &dto.CobranzaDetalleDto{Cliente: *cliente, Cuentas: cuentas}, nil
}

func (s *CobranzaService) Registrar(request dto.RegistrarCobroDto) (*dto.CobranzaResultadoDto, error) {
	total := decimal.Zero
	for _, pago := range request.Pagos {
		if pago.Monto > 0 {
			total = total.Add(decimal.NewFromFloat(pago.Monto))
		}
	}
	if !total.GreaterThan(decimal.Zero) {
		return nil, fmt.Errorf("agrega al menos una forma de pago con monto válido")
	}
	clienteGuid, err := uuid.Parse(request.ClienteGuid)
	if err != nil {
		return nil, fmt.Errorf("cliente inválido")
	}
	resultado := &dto.CobranzaResultadoDto{}
	err = s.db.Transaction(func(tx *gorm.DB) error {
		var cliente models.Cliente
		if err := tx.Clauses(clause.Locking{Strength: "UPDATE"}).Where("guid=? AND deleted_at IS NULL", clienteGuid).First(&cliente).Error; err != nil {
			return fmt.Errorf("cliente no encontrado: %w", err)
		}
		var sucursal models.Sucursal
		query := tx.Where("deleted_at IS NULL")
		if strings.TrimSpace(request.SucursalGuid) != "" {
			query = query.Where("guid=?", request.SucursalGuid)
		}
		if err := query.First(&sucursal).Error; err != nil {
			return fmt.Errorf("sucursal no encontrada: %w", err)
		}
		var usuario *models.Usuario
		if guid, parseErr := uuid.Parse(request.UsuarioGuid); parseErr == nil {
			var item models.Usuario
			if tx.Where("guid=?", guid).First(&item).Error == nil {
				usuario = &item
			}
		}
		cuentas, err := s.cuentasAbiertas(tx, cliente.ID, true)
		if err != nil {
			return err
		}
		ahora := time.Now()
		cobro := models.CobroCliente{SucursalID: sucursal.ID, ClienteID: cliente.ID, Fecha: ahora, MontoTotal: total, UsuarioNombre: request.UsuarioNombre, Sync: false}
		if usuario != nil {
			cobro.UsuarioID = &usuario.ID
		}
		referencias := []string{}
		for _, p := range request.Pagos {
			if strings.TrimSpace(p.Referencia) != "" {
				referencias = append(referencias, strings.TrimSpace(p.Referencia))
			}
		}
		cobro.Referencia = strings.Join(referencias, " · ")
		if err := tx.Create(&cobro).Error; err != nil {
			return err
		}
		for _, pago := range request.Pagos {
			if pago.Monto <= 0 {
				continue
			}
			var forma models.SATFormaPago
			if err := tx.Where("guid=? AND deleted_at IS NULL", pago.FormaPagoGuid).First(&forma).Error; err != nil {
				return fmt.Errorf("forma de pago inválida: %w", err)
			}
			if err := tx.Create(&models.CobroFormaPago{CobroID: cobro.ID, FormaPagoID: forma.ID, Monto: decimal.NewFromFloat(pago.Monto), Referencia: strings.TrimSpace(pago.Referencia)}).Error; err != nil {
				return err
			}
		}
		restante := total
		for _, cuenta := range cuentas {
			if !restante.GreaterThan(decimal.NewFromFloat(.001)) {
				break
			}
			aplicar := cuenta.Saldo
			if restante.LessThan(aplicar) {
				aplicar = restante
			}
			aplicacion := models.AplicacionVentaCobro{CobroID: cobro.ID, CuentaID: cuenta.ID, MontoAplicado: aplicar}
			if err := tx.Create(&aplicacion).Error; err != nil {
				return err
			}
			resultado.Aplicaciones = append(resultado.Aplicaciones, dto.CobranzaAplicacionDto{CuentaGuid: cuenta.Guid.String(), PedidoGuid: cuenta.PedidoGuid, Folio: cuenta.Folio, SaldoAnterior: cuenta.Saldo.InexactFloat64(), MontoAplicado: aplicar.InexactFloat64(), SaldoResultante: cuenta.Saldo.Sub(aplicar).InexactFloat64()})
			restante = restante.Sub(aplicar)
		}
		cobro.SaldoDisponible = restante
		if err := tx.Model(&cobro).Update("saldo_disponible", restante).Error; err != nil {
			return err
		}
		if err := s.actualizarEstatus(tx, cliente.ID); err != nil {
			return err
		}
		resultado.CobroGuid = cobro.Guid.String()
		resultado.Fecha = ahora
		resultado.MontoRecibido = total.InexactFloat64()
		resultado.MontoAplicado = total.Sub(restante).InexactFloat64()
		resultado.SaldoFavor = restante.InexactFloat64()
		return nil
	})
	if err != nil {
		return nil, err
	}
	resultado.Sincronizado = s.SincronizarPendientes() == nil
	return resultado, nil
}

type cuentaAbierta struct {
	ID         uint
	Guid       uuid.UUID
	PedidoGuid string
	Folio      int
	Saldo      decimal.Decimal
}

func (s *CobranzaService) cuentasAbiertas(tx *gorm.DB, clienteID uint, bloquear bool) ([]cuentaAbierta, error) {
	query := tx.Raw(`SELECT cc.id,cc.guid,p.guid::text pedido_guid,p.folio,GREATEST(cc.importe_original-COALESCE(SUM(a.monto_aplicado) FILTER (WHERE co.cancelado=FALSE),0),0) saldo FROM cuentas_por_cobrar cc JOIN pedidos p ON p.id=cc.pedido_id LEFT JOIN aplicaciones_cobro a ON a.cuenta_id=cc.id AND a.deleted_at IS NULL LEFT JOIN cobros_cliente co ON co.id=a.cobro_id AND co.deleted_at IS NULL WHERE cc.cliente_id=? AND cc.bloqueada=FALSE AND cc.deleted_at IS NULL GROUP BY cc.id,p.id HAVING cc.importe_original-COALESCE(SUM(a.monto_aplicado) FILTER (WHERE co.cancelado=FALSE),0)>.001 ORDER BY cc.fecha_vencimiento,cc.fecha_emision,p.folio`, clienteID)
	var rows []cuentaAbierta
	err := query.Scan(&rows).Error
	if err == nil && bloquear && len(rows) > 0 {
		ids := []uint{}
		for _, r := range rows {
			ids = append(ids, r.ID)
		}
		err = tx.Clauses(clause.Locking{Strength: "UPDATE"}).Where("id IN ?", ids).Find(&[]models.CuentaPorCobrar{}).Error
	}
	return rows, err
}

func (s *CobranzaService) actualizarEstatus(tx *gorm.DB, clienteID uint) error {
	var todas []models.CuentaPorCobrar
	if err := tx.Where("cliente_id=? AND deleted_at IS NULL", clienteID).Find(&todas).Error; err != nil {
		return err
	}
	for _, c := range todas {
		var aplicado decimal.Decimal
		if err := tx.Raw(`SELECT COALESCE(SUM(a.monto_aplicado),0) FROM aplicaciones_cobro a JOIN cobros_cliente co ON co.id=a.cobro_id WHERE a.cuenta_id=? AND co.cancelado=FALSE AND a.deleted_at IS NULL AND co.deleted_at IS NULL`, c.ID).Scan(&aplicado).Error; err != nil {
			return err
		}
		saldo := c.ImporteOriginal.Sub(aplicado)
		nombre := "Liquidada"
		if saldo.GreaterThan(decimal.NewFromFloat(.001)) {
			nombre = "Pendiente"
			if aplicado.GreaterThan(decimal.NewFromFloat(.001)) {
				nombre = "Parcial"
			} else if c.FechaVencimiento.Before(time.Now()) {
				nombre = "Vencida"
			}
		}
		var e models.Estatus
		if err := tx.Where("LOWER(nombre)=LOWER(?) AND deleted_at IS NULL", nombre).First(&e).Error; err != nil {
			return fmt.Errorf("estatus %s no encontrado: %w", nombre, err)
		}
		if err := tx.Model(&c).Updates(map[string]any{"estatus_id": e.ID, "sync": false}).Error; err != nil {
			return err
		}
	}
	return nil
}

func (s *CobranzaService) backfillCuentas() error {
	return s.db.Transaction(func(tx *gorm.DB) error {
		var pedidos []models.Pedido
		if err := tx.Preload("Cliente").
			Joins("JOIN estatus ON estatus.id=pedidos.estatus_id AND estatus.deleted_at IS NULL").
			Where("pedidos.es_credito=TRUE AND pedidos.deleted_at IS NULL AND LOWER(estatus.nombre)<>'cancelado' AND NOT EXISTS (SELECT 1 FROM cuentas_por_cobrar cc WHERE cc.pedido_id=pedidos.id AND cc.deleted_at IS NULL)").
			Find(&pedidos).Error; err != nil {
			return err
		}
		for _, p := range pedidos {
			var total, pagado decimal.Decimal
			tx.Raw(`SELECT COALESCE(SUM(cantidad*precio_venta-descuento),0) FROM pedido_detalle WHERE pedido_id=? AND deleted_at IS NULL`, p.ID).Scan(&total)
			tx.Raw(`SELECT COALESCE(SUM(monto),0) FROM pagos WHERE pedido_id=? AND forma_id IS NOT NULL AND deleted_at IS NULL`, p.ID).Scan(&pagado)
			importe := total.Sub(pagado)
			if !importe.GreaterThan(decimal.NewFromFloat(.001)) {
				continue
			}
			var e models.Estatus
			nombre := "Pendiente"
			vencimiento := p.Fecha.AddDate(0, 0, p.Cliente.DiasCredito)
			if vencimiento.Before(time.Now()) {
				nombre = "Vencida"
			}
			if err := tx.Where("LOWER(nombre)=LOWER(?)", nombre).First(&e).Error; err != nil {
				return err
			}
			cuenta := models.CuentaPorCobrar{
				ClienteID:        *p.ClienteID,
				PedidoID:         p.ID,
				EstatusID:        e.ID,
				ImporteOriginal:  importe,
				FechaEmision:     p.Fecha,
				FechaVencimiento: vencimiento,
			}
			if err := tx.Clauses(clause.OnConflict{
				Columns:   []clause.Column{{Name: "pedido_id"}},
				DoNothing: true,
			}).Create(&cuenta).Error; err != nil {
				return err
			}
		}
		return nil
	})
}

func (s *CobranzaService) SincronizarPendientes() error {
	if s.cloudClient == nil || s.apiURL == "" {
		return fmt.Errorf("la conexión Cloud no está configurada")
	}
	var cuentas []models.CuentaPorCobrar
	var cobros []models.CobroCliente
	var formas []models.CobroFormaPago
	var aplicaciones []models.AplicacionVentaCobro
	if err := s.db.Preload("Pedido").Preload("Cliente").Preload("Estatus").Where("sync=FALSE").Find(&cuentas).Error; err != nil {
		return err
	}
	if err := s.db.Preload("Sucursal").Preload("Cliente").Preload("Usuario").Where("sync=FALSE").Find(&cobros).Error; err != nil {
		return err
	}
	if err := s.db.Preload("Cobro").Preload("FormaPago").Where("sync=FALSE").Find(&formas).Error; err != nil {
		return err
	}
	if err := s.db.Preload("Cobro").Preload("Cuenta").Where("sync=FALSE").Find(&aplicaciones).Error; err != nil {
		return err
	}
	if len(cuentas)+len(cobros)+len(formas)+len(aplicaciones) == 0 {
		return nil
	}
	payload := map[string]any{"cuentasPorCobrar": []any{}, "cobros": []any{}, "formasPago": []any{}, "aplicaciones": []any{}}
	for _, x := range cuentas {
		payload["cuentasPorCobrar"] = append(payload["cuentasPorCobrar"].([]any), map[string]any{"cuentaGuid": x.Guid, "pedidoGuid": x.Pedido.Guid, "clienteGuid": x.Cliente.Guid, "estatusGuid": x.Estatus.Guid, "importeOriginal": x.ImporteOriginal, "fechaEmision": x.FechaEmision, "fechaVencimiento": x.FechaVencimiento, "bloqueada": x.Bloqueada, "createdAt": x.CreatedAt, "updatedAt": x.UpdatedAt})
	}
	for _, x := range cobros {
		var ug any = nil
		if x.UsuarioID != nil {
			ug = x.Usuario.Guid
		}
		payload["cobros"] = append(payload["cobros"].([]any), map[string]any{"cobroGuid": x.Guid, "sucursalGuid": x.Sucursal.Guid, "clienteGuid": x.Cliente.Guid, "usuarioGuid": ug, "fecha": x.Fecha, "montoTotal": x.MontoTotal, "saldoDisponible": x.SaldoDisponible, "referencia": x.Referencia, "cancelado": x.Cancelado, "fechaCancelacion": x.FechaCancelacion, "motivoCancelacion": x.MotivoCancelacion, "createdAt": x.CreatedAt, "updatedAt": x.UpdatedAt})
	}
	for _, x := range formas {
		payload["formasPago"] = append(payload["formasPago"].([]any), map[string]any{"pagoCobroGuid": x.Guid, "cobroGuid": x.Cobro.Guid, "formaPagoGuid": x.FormaPago.Guid, "monto": x.Monto, "referencia": x.Referencia})
	}
	for _, x := range aplicaciones {
		payload["aplicaciones"] = append(payload["aplicaciones"].([]any), map[string]any{"aplicacionGuid": x.Guid, "cobroGuid": x.Cobro.Guid, "cuentaGuid": x.Cuenta.Guid, "montoAplicado": x.MontoAplicado, "createdAt": x.CreatedAt})
	}
	body, err := json.Marshal(payload)
	if err != nil {
		return err
	}
	resp, err := s.cloudClient.Post(s.apiURL+"/cobranza/sincronizar", "application/json", bytes.NewReader(body))
	if err != nil {
		return err
	}
	defer resp.Body.Close()
	responseBody, _ := io.ReadAll(resp.Body)
	if resp.StatusCode < 200 || resp.StatusCode >= 300 {
		return fmt.Errorf("Cloud respondió %d: %s", resp.StatusCode, strings.TrimSpace(string(responseBody)))
	}
	return s.db.Transaction(func(tx *gorm.DB) error {
		if len(cuentas) > 0 {
			if err := tx.Model(&models.CuentaPorCobrar{}).Where("id IN ?", idsCuentas(cuentas)).Update("sync", true).Error; err != nil {
				return err
			}
		}
		if len(cobros) > 0 {
			if err := tx.Model(&models.CobroCliente{}).Where("id IN ?", idsCobros(cobros)).Update("sync", true).Error; err != nil {
				return err
			}
		}
		if len(formas) > 0 {
			if err := tx.Model(&models.CobroFormaPago{}).Where("id IN ?", idsFormas(formas)).Update("sync", true).Error; err != nil {
				return err
			}
		}
		if len(aplicaciones) > 0 {
			if err := tx.Model(&models.AplicacionVentaCobro{}).Where("id IN ?", idsAplicaciones(aplicaciones)).Update("sync", true).Error; err != nil {
				return err
			}
		}
		return tx.Error
	})
}
func idsCuentas(v []models.CuentaPorCobrar) []uint {
	r := []uint{}
	for _, x := range v {
		r = append(r, x.ID)
	}
	return r
}
func idsCobros(v []models.CobroCliente) []uint {
	r := []uint{}
	for _, x := range v {
		r = append(r, x.ID)
	}
	return r
}
func idsFormas(v []models.CobroFormaPago) []uint {
	r := []uint{}
	for _, x := range v {
		r = append(r, x.ID)
	}
	return r
}
func idsAplicaciones(v []models.AplicacionVentaCobro) []uint {
	r := []uint{}
	for _, x := range v {
		r = append(r, x.ID)
	}
	return r
}
