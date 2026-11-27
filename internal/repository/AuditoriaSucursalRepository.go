package repository

import (
	"BitComercio/internal/models"
	"BitComercio/internal/repository/dto"
	reportmodels "BitComercio/internal/usecases/reports/models"
	"bytes"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"net/http"
	"time"

	"github.com/google/uuid"
	"github.com/shopspring/decimal"
	"gorm.io/gorm"
	"gorm.io/gorm/clause"
)

type AuditoriaSucursalRepository struct {
	apiBaseURL  string
	db          *gorm.DB
	cloudClient AuditoriaCloudClient
}

type AuditoriaCloudClient interface {
	Post(url string, contentType string, body io.Reader) (*http.Response, error)
	Do(req *http.Request) (*http.Response, error)
}

func NewAuditoriaSucursalRepository(apiBaseURL string, db *gorm.DB, cloudClient AuditoriaCloudClient) *AuditoriaSucursalRepository {
	return &AuditoriaSucursalRepository{
		apiBaseURL:  apiBaseURL,
		db:          db,
		cloudClient: cloudClient,
	}
}

type ResumenInventario struct {
	ValorInventario float64 `gorm:"column:valor_inventario"`
	TotalItems      int64   `gorm:"column:total_items"`
}

func (a *AuditoriaSucursalRepository) ObtenerResumenInventario() *dto.ResponseDto {
	var resumen ResumenInventario

	err := a.db.
		Model(&models.SucursalProducto{}).
		Select(`
			COALESCE(SUM(precio_venta * existencia), 0) AS valor_inventario,
			COUNT(*) AS total_items
		`).
		Scan(&resumen).Error

	if err != nil {
		return dto.NewResponseDto(false, err.Error(), nil, []string{err.Error()})
	}

	return dto.NewResponseDto(
		true,
		"Resumen de inventario obtenido correctamente",
		resumen,
		nil,
	)
}

func (a *AuditoriaSucursalRepository) PrepararAuditoria() *dto.ResponseDto {
	var productos []dto.AuditoriaProductoDto
	err := a.db.Raw(`
		SELECT ne.guid::text guid, COALESCE(NULLIF(ne.codigo,''), ne.codigo_barra, '') codigo,
		p.descripcion, COALESCE(e.empaque,'Sin empaque') empaque,
		COALESCE(m.nombre_marca,'Sin marca') marca, COALESCE(l.nombre_linea,'Sin línea') linea,
		sp.existencia, sp.precio_venta, sp.precio_venta2
		FROM sucursal_producto sp
		JOIN nivel_empaque ne ON ne.id=sp.nivel_id AND ne.deleted_at IS NULL
		JOIN productos p ON p.id=ne.producto_id AND p.deleted_at IS NULL
		LEFT JOIN empaques e ON e.id=ne.empaque_id AND e.deleted_at IS NULL
		LEFT JOIN marcas m ON m.id=p.marca_id AND m.deleted_at IS NULL
		LEFT JOIN lineas l ON l.id=p.linea_id AND l.deleted_at IS NULL
		WHERE sp.deleted_at IS NULL AND ne.activo=TRUE
		ORDER BY m.nombre_marca,l.nombre_linea,p.descripcion,e.empaque`).Scan(&productos).Error
	if err != nil {
		return dto.NewResponseDto(false, err.Error(), nil, []string{err.Error()})
	}
	return dto.NewResponseDto(true, "Productos disponibles para auditoría", productos, nil)
}

func (a *AuditoriaSucursalRepository) GuardarConteoCloud(conteo dto.AuditoriaConteoWsDto) error {
	guidAuditoria, err := uuid.Parse(conteo.GuidAuditoria)
	if err != nil {
		return fmt.Errorf("guidAuditoria invalido: %w", err)
	}
	guidNivel, err := uuid.Parse(conteo.GuidNivel)
	if err != nil {
		return fmt.Errorf("guidNivel invalido: %w", err)
	}

	return a.db.Transaction(func(tx *gorm.DB) error {
		var auditoria models.Auditoria
		if err := tx.Where("guid = ?", guidAuditoria).First(&auditoria).Error; err != nil {
			return fmt.Errorf("auditoria no encontrada: %w", err)
		}

		var nivel models.NivelEmpaque
		if err := tx.Where("guid = ?", guidNivel).First(&nivel).Error; err != nil {
			return fmt.Errorf("nivel no encontrado: %w", err)
		}

		result := tx.Model(&models.AuditoriaProducto{}).
			Where("auditoria_id = ? AND nivel_id = ? AND deleted_at IS NULL", auditoria.ID, nivel.ID).
			Update("conteo_fisico", conteo.Conteo)
		if result.Error != nil {
			return fmt.Errorf("actualizando conteo de auditoria: %w", result.Error)
		}
		if result.RowsAffected > 0 {
			return nil
		}

		var sucursalProducto models.SucursalProducto
		err := tx.Where("nivel_id = ? AND deleted_at IS NULL", nivel.ID).First(&sucursalProducto).Error
		if err != nil && !errors.Is(err, gorm.ErrRecordNotFound) {
			return fmt.Errorf("buscando inventario de nivel: %w", err)
		}

		auditoriaProducto := models.AuditoriaProducto{
			AuditoriaId:  auditoria.ID,
			NivelID:      nivel.ID,
			ConteoFisico: conteo.Conteo,
		}
		if err == nil {
			auditoriaProducto.EnExistencia = sucursalProducto.Existencia.InexactFloat64()
			auditoriaProducto.PrecioCompra = sucursalProducto.PrecioCompra.InexactFloat64()
			auditoriaProducto.PrecioVenta = sucursalProducto.PrecioVenta.InexactFloat64()
		}

		if err := tx.Create(&auditoriaProducto).Error; err != nil {
			return fmt.Errorf("creando producto de auditoria: %w", err)
		}
		return nil
	})
}

func (a *AuditoriaSucursalRepository) VerificarAuditoriasEnCurso() *dto.ResponseDto {
	var auditoria models.Auditoria
	err := a.db.Model(&models.Auditoria{}).Select("*").Where("estatus_id IN ?", []int{1, 2, 4}).First(&auditoria).Error

	if err != nil && !errors.Is(err, gorm.ErrRecordNotFound) {
		fmt.Println(err.Error(), "error en la busqueda de auditoria")
		return dto.NewResponseDto(false, err.Error(), nil, []string{err.Error()})
	}

	var productos []dto.AuditoriaProductoDto

	if auditoria.Guid != uuid.Nil {
		fmt.Println("Ya existe una auditoria en curso")

		err := a.db.Raw(`SELECT ne.guid::text guid, COALESCE(NULLIF(ne.codigo,''),ne.codigo_barra,'') codigo, p.descripcion, COALESCE(e.empaque,'Sin empaque') empaque, ap.en_existencia existencia, ap.pventa precio_venta, ap.conteo_fisico, (ap.updated_at > ap.created_at) contado FROM auditoria_producto ap JOIN nivel_empaque ne ON ne.id=ap.nivel_id JOIN productos p ON p.id=ne.producto_id LEFT JOIN empaques e ON e.id=ne.empaque_id WHERE ap.auditoria_id=? AND ap.deleted_at IS NULL ORDER BY p.descripcion,e.empaque`, auditoria.ID).Scan(&productos).Error
		if err != nil {
			fmt.Println("error en la consulta de productos", err.Error())
			return dto.NewResponseDto(false, err.Error(), nil, []string{err.Error()})
		}

		return dto.NewResponseDto(
			true,
			"Auditoria en curso",
			dto.AuditoriaInicioDto{
				Auditoria: auditoria,
				Productos: productos,
			},
			nil)
	}

	return dto.NewResponseDto(false, "No hay auditorias en curso", nil, nil)
}

func (a *AuditoriaSucursalRepository) IniciarAuditoria(sucursalGuid string, usuarioEncargadoGuid string) *dto.ResponseDto {
	return a.IniciarAuditoriaConAlcance(dto.IniciarAuditoriaRequestDto{SucursalGuid: sucursalGuid, UsuarioEncargadoGuid: usuarioEncargadoGuid})
}

func (a *AuditoriaSucursalRepository) IniciarAuditoriaConAlcance(request dto.IniciarAuditoriaRequestDto) *dto.ResponseDto {

	existeAuditoria := a.VerificarAuditoriasEnCurso()
	if existeAuditoria.Success {
		return existeAuditoria
	}

	var productos []dto.AuditoriaProductoDto
	query := a.db.Raw("SELECT guid, codigo, descripcion, empaque, existencia, precio_venta, precio_venta2 FROM vw_inventario_productos")
	if len(request.NivelGuids) > 0 {
		query = a.db.Raw("SELECT guid, codigo, descripcion, empaque, existencia, precio_venta, precio_venta2 FROM vw_inventario_productos WHERE guid IN ?", request.NivelGuids)
	}
	err := query.Scan(&productos).Error
	if err != nil {
		fmt.Println(err.Error(), "error en la consulta de productos")
		return dto.NewResponseDto(false, err.Error(), nil, []string{err.Error()})
	}
	if len(productos) == 0 {
		return dto.NewResponseDto(false, "selecciona al menos un producto para iniciar la auditoría", nil, []string{"el alcance de la auditoría está vacío"})
	}

	payload, err := json.Marshal(map[string]interface{}{
		"sucursalGuid":         request.SucursalGuid,
		"usuarioEncargadoGuid": request.UsuarioEncargadoGuid,
		"productos":            productos,
	})

	if err != nil {
		fmt.Println("error al marshal", err.Error())
		return dto.NewResponseDto(false, err.Error(), nil, []string{err.Error()})
	}

	if a.cloudClient == nil {
		return dto.NewResponseDto(false, "cliente cloud no configurado", nil, []string{"cliente cloud no configurado"})
	}

	endpoint := fmt.Sprintf("%s/auditoria/crear", a.apiBaseURL)
	response, err := a.cloudClient.Post(endpoint, "application/json", bytes.NewBuffer(payload))
	if err != nil {
		fmt.Println("error al enviar la peticion", err.Error())
		return dto.NewResponseDto(false, err.Error(), nil, []string{err.Error()})
	}
	defer response.Body.Close()

	if response.StatusCode < http.StatusOK || response.StatusCode >= http.StatusMultipleChoices {
		bodyBytes, _ := io.ReadAll(response.Body)
		message := fmt.Sprintf("cloud respondio status %d: %s", response.StatusCode, string(bodyBytes))
		return dto.NewResponseDto(false, message, nil, []string{message})
	}

	var responseDto dto.ResponseDto
	err = json.NewDecoder(response.Body).Decode(&responseDto)
	if err != nil {
		fmt.Println("error al decodificar la respuesta", err.Error())
		return dto.NewResponseDto(false, err.Error(), nil, []string{err.Error()})
	}

	if dataMap, ok := responseDto.Data.(map[string]any); ok {
		var crearAuditoria models.Auditoria

		// 1. GUID (Asegúrate de manejar el error por si viene vacío o inválido)
		if guidStr, ok := dataMap["guid"].(string); ok {
			if parsedGuid, err := uuid.Parse(guidStr); err == nil {
				crearAuditoria.Guid = parsedGuid
			}
		}

		// 2. EstatusID (*uint)
		// Nota: En JSON todos los números se leen como float64.
		// Primero obtenemos el float64, lo convertimos a uint y luego guardamos su dirección.
		if estatusVal, ok := dataMap["estatusId"].(float64); ok {
			estatusUint := uint(estatusVal)
			crearAuditoria.EstatusID = &estatusUint
		} else if estatusValInt, ok := dataMap["estatusId"].(int); ok {
			// Por si acaso el mapa se construyó manualmente con int locales en Go
			estatusUint := uint(estatusValInt)
			crearAuditoria.EstatusID = &estatusUint
		}

		// 3. CentroID (*uint) - Mismo caso que el anterior
		if sucursalVal, ok := dataMap["sucursalId"].(float64); ok {
			sucursalUint := uint(sucursalVal)
			crearAuditoria.CentroID = &sucursalUint
		} else if sucursalValInt, ok := dataMap["sucursalId"].(int); ok {
			sucursalUint := uint(sucursalValInt)
			crearAuditoria.CentroID = &sucursalUint
		}

		// 4. UsuarioEncargadoID
		// En tu JSON original la propiedad se llama "usuarioEncargado" y es un sub-mapa,
		// no un string plano de un GUID. Para sacar el ID del encargado debes entrar al sub-mapa:
		/*if usuarioEncargado, ok := dataMap["usuarioEncargado"].(map[string]any); ok {
			if encargadoIdVal, ok := usuarioEncargado["id"].(float64); ok {
				encargadoID := uint(encargadoIdVal)
				auditoria.UsuarioEncargadoID = &encargadoID // Asumiendo que es un *uint en tu modelo
			}
		}*/

		// 5. CreatedAt (time.Time)
		// Como viene del JSON como string, necesitas usar time.Parse con el formato (Layout) correcto.
		if createdAtStr, ok := dataMap["createdAt"].(string); ok {
			// El layout "2006-01-02T15:04:05" coincide con tu formato "2026-06-29T23:52:09..."
			if parsedTime, err := time.Parse("2006-01-02T15:04:05", createdAtStr[:19]); err == nil {
				crearAuditoria.CreatedAt = parsedTime
			}
		}
		if err := a.db.Transaction(func(tx *gorm.DB) error {
			if err := tx.Create(&crearAuditoria).Error; err != nil {
				return fmt.Errorf("creando auditoria local: %w", err)
			}
			if err := a.insertarProductosAuditoria(tx, crearAuditoria.ID, productos); err != nil {
				return err
			}
			return nil
		}); err != nil {
			return dto.NewResponseDto(false, err.Error(), nil, []string{err.Error()})
		}

		return dto.NewResponseDto(
			true,
			"Solicitud de auditoria creada correctamente",
			dto.AuditoriaInicioDto{
				Auditoria: crearAuditoria,
				Productos: productos,
			},
			nil,
		)
	}

	return dto.NewResponseDto(
		responseDto.Success,
		responseDto.Message,
		nil,
		nil,
	)
}

func (a *AuditoriaSucursalRepository) FinalizarAuditoria(request dto.FinalizarAuditoriaRequestDto) *dto.ResponseDto {
	auditoriaGuid, err := uuid.Parse(request.AuditoriaGuid)
	if err != nil {
		return dto.NewResponseDto(false, "identificador de auditoría inválido", nil, []string{err.Error()})
	}
	resultado := dto.AuditoriaResultadoDto{AuditoriaGuid: auditoriaGuid.String(), AjustoExistencias: request.AjustarExistencias, FechaFinalizacion: time.Now(), Productos: []dto.AuditoriaResultadoProductoDto{}}
	err = a.db.Transaction(func(tx *gorm.DB) error {
		var auditoria models.Auditoria
		if err := tx.Clauses(clause.Locking{Strength: "UPDATE"}).Where("guid=? AND deleted_at IS NULL", auditoriaGuid).First(&auditoria).Error; err != nil {
			return fmt.Errorf("auditoría local no encontrada: %w", err)
		}
		if err := tx.Raw(`SELECT ne.guid::text nivel_guid, COALESCE(NULLIF(ne.codigo,''),ne.codigo_barra,'') codigo, p.descripcion, COALESCE(e.empaque,'Sin empaque') empaque, ap.en_existencia existencia, ap.conteo_fisico, ap.conteo_fisico-ap.en_existencia diferencia, ap.pventa precio_venta FROM auditoria_producto ap JOIN nivel_empaque ne ON ne.id=ap.nivel_id JOIN productos p ON p.id=ne.producto_id LEFT JOIN empaques e ON e.id=ne.empaque_id WHERE ap.auditoria_id=? AND ap.deleted_at IS NULL ORDER BY p.descripcion,e.empaque`, auditoria.ID).Scan(&resultado.Productos).Error; err != nil {
			return err
		}
		if request.AjustarExistencias {
			for _, item := range resultado.Productos {
				var inventario models.SucursalProducto
				if err := tx.Clauses(clause.Locking{Strength: "UPDATE"}).Joins("JOIN nivel_empaque ne ON ne.id=sucursal_producto.nivel_id").Where("ne.guid=? AND sucursal_producto.deleted_at IS NULL", item.NivelGuid).First(&inventario).Error; err != nil {
					return err
				}
				anterior := inventario.Existencia
				nuevo := decimal.NewFromFloat(item.ConteoFisico)
				diferencia := nuevo.Sub(anterior)
				if err := tx.Model(&inventario).Updates(map[string]any{"existencia": nuevo, "sync": false}).Error; err != nil {
					return err
				}
				dia := fechaLocal(time.Now())
				movimiento := models.MovimientoDiarioStock{FechaRegistro: dia, NivelID: inventario.NivelID, InventarioInicial: anterior, AjustesAuditoria: diferencia, InventarioFinal: nuevo}
				if err := tx.Clauses(clause.OnConflict{Columns: []clause.Column{{Name: "fecha_registro"}, {Name: "nivel_id"}}, DoUpdates: clause.Assignments(map[string]any{"ajustes_auditoria": gorm.Expr("movimiento_diario_stock.ajustes_auditoria + ?", diferencia), "inventario_final": nuevo, "updated_at": time.Now()})}).Create(&movimiento).Error; err != nil {
					return err
				}
			}
		}
		terminado := uint(13)
		return tx.Model(&auditoria).Updates(map[string]any{"estatus_id": terminado, "fecha": resultado.FechaFinalizacion, "sincronizado": true}).Error
	})
	if err != nil {
		return dto.NewResponseDto(false, err.Error(), nil, []string{err.Error()})
	}
	return dto.NewResponseDto(true, "Auditoría finalizada correctamente", resultado, nil)
}

func (a *AuditoriaSucursalRepository) ConciliarAuditoria(auditoriaGuid string) *dto.ResponseDto {
	guid, err := uuid.Parse(auditoriaGuid)
	if err != nil {
		return dto.NewResponseDto(false, "identificador de auditoría inválido", nil, []string{err.Error()})
	}
	finishRequest, _ := http.NewRequest(http.MethodPut, fmt.Sprintf("%s/auditoria/%s/finalizar", a.apiBaseURL, guid), nil)
	finishResponse, err := a.cloudClient.Do(finishRequest)
	if err != nil {
		return dto.NewResponseDto(false, "no se pudo finalizar el conteo en cloud: "+err.Error(), nil, []string{err.Error()})
	}
	defer finishResponse.Body.Close()
	if (finishResponse.StatusCode < 200 || finishResponse.StatusCode >= 300) && finishResponse.StatusCode != http.StatusConflict {
		body, _ := io.ReadAll(finishResponse.Body)
		return dto.NewResponseDto(false, fmt.Sprintf("cloud respondió status %d: %s", finishResponse.StatusCode, string(body)), nil, []string{string(body)})
	}
	detailRequest, _ := http.NewRequest(http.MethodGet, fmt.Sprintf("%s/auditoria/%s/productos/listar", a.apiBaseURL, guid), nil)
	detailResponse, err := a.cloudClient.Do(detailRequest)
	if err != nil {
		return dto.NewResponseDto(false, "no se pudo obtener el resultado de cloud: "+err.Error(), nil, []string{err.Error()})
	}
	defer detailResponse.Body.Close()
	if detailResponse.StatusCode < 200 || detailResponse.StatusCode >= 300 {
		body, _ := io.ReadAll(detailResponse.Body)
		return dto.NewResponseDto(false, fmt.Sprintf("cloud respondió status %d: %s", detailResponse.StatusCode, string(body)), nil, []string{string(body)})
	}
	var cloudResult struct {
		Success bool   `json:"success"`
		Message string `json:"mensaje"`
		Data    []struct {
			NivelGuid      string  `json:"nivelGuid"`
			Codigo         string  `json:"codigo"`
			Descripcion    string  `json:"descripcion"`
			NombreEmpaque  string  `json:"nombreEmpaque"`
			Existencia     float64 `json:"existencia"`
			ExistenciaReal float64 `json:"existenciaReal"`
			PrecioVenta    float64 `json:"precioVenta"`
		} `json:"data"`
	}
	if err := json.NewDecoder(detailResponse.Body).Decode(&cloudResult); err != nil {
		return dto.NewResponseDto(false, err.Error(), nil, []string{err.Error()})
	}
	if !cloudResult.Success {
		return dto.NewResponseDto(false, cloudResult.Message, nil, []string{cloudResult.Message})
	}
	resultado := dto.AuditoriaResultadoDto{AuditoriaGuid: guid.String(), FechaFinalizacion: time.Now(), Productos: make([]dto.AuditoriaResultadoProductoDto, 0, len(cloudResult.Data))}
	err = a.db.Transaction(func(tx *gorm.DB) error {
		var auditoria models.Auditoria
		if err := tx.Where("guid=? AND deleted_at IS NULL", guid).First(&auditoria).Error; err != nil {
			return err
		}
		for _, item := range cloudResult.Data {
			var nivel models.NivelEmpaque
			if err := tx.Where("guid=? AND deleted_at IS NULL", item.NivelGuid).First(&nivel).Error; err != nil {
				return err
			}
			var auditProduct models.AuditoriaProducto
			findResult := tx.Where("auditoria_id=? AND nivel_id=? AND deleted_at IS NULL", auditoria.ID, nivel.ID).First(&auditProduct)
			if errors.Is(findResult.Error, gorm.ErrRecordNotFound) {
				auditProduct = models.AuditoriaProducto{AuditoriaId: auditoria.ID, NivelID: nivel.ID, EnExistencia: item.Existencia, ConteoFisico: item.ExistenciaReal, PrecioVenta: item.PrecioVenta}
				if err := tx.Create(&auditProduct).Error; err != nil {
					return err
				}
			} else if findResult.Error != nil {
				return findResult.Error
			} else if err := tx.Model(&auditProduct).Updates(map[string]any{"en_existencia": item.Existencia, "conteo_fisico": item.ExistenciaReal, "pventa": item.PrecioVenta, "updated_at": time.Now()}).Error; err != nil {
				return err
			}
			resultado.Productos = append(resultado.Productos, dto.AuditoriaResultadoProductoDto{NivelGuid: item.NivelGuid, Codigo: item.Codigo, Descripcion: item.Descripcion, Empaque: item.NombreEmpaque, Existencia: item.Existencia, ConteoFisico: item.ExistenciaReal, Diferencia: item.ExistenciaReal - item.Existencia, PrecioVenta: item.PrecioVenta})
		}
		return nil
	})
	if err != nil {
		return dto.NewResponseDto(false, err.Error(), nil, []string{err.Error()})
	}
	return dto.NewResponseDto(true, "Conteo finalizado y conciliado con KommerzeCloudAPI", resultado, nil)
}

func (a *AuditoriaSucursalRepository) ResultadoReporte(auditoriaGuid, responsable string, ajusto bool) (*reportmodels.AuditResult, error) {
	guid, err := uuid.Parse(auditoriaGuid)
	if err != nil {
		return nil, err
	}
	var header struct {
		ID       uint
		Fecha    time.Time
		Sucursal string
	}
	if err := a.db.Raw(`SELECT a.id, COALESCE(a.fecha,a.updated_at) fecha, COALESCE(s.nombre_sucursal,'Sucursal') sucursal FROM auditoria a LEFT JOIN sucursales s ON s.id=a.centro_id WHERE a.guid=? AND a.deleted_at IS NULL`, guid).Scan(&header).Error; err != nil {
		return nil, err
	}
	if header.ID == 0 {
		return nil, fmt.Errorf("auditoría no encontrada")
	}
	report := &reportmodels.AuditResult{Folio: guid.String(), Sucursal: header.Sucursal, Responsable: responsable, Fecha: header.Fecha, AjustoExistencias: ajusto, Items: []reportmodels.AuditResultItem{}}
	if err := a.db.Raw(`SELECT COALESCE(NULLIF(ne.codigo,''),ne.codigo_barra,'') codigo, p.descripcion, COALESCE(e.empaque,'Sin empaque') empaque, ap.en_existencia existencia, ap.conteo_fisico conteo, ap.conteo_fisico-ap.en_existencia diferencia FROM auditoria_producto ap JOIN nivel_empaque ne ON ne.id=ap.nivel_id JOIN productos p ON p.id=ne.producto_id LEFT JOIN empaques e ON e.id=ne.empaque_id WHERE ap.auditoria_id=? AND ap.deleted_at IS NULL AND ABS(ap.conteo_fisico-ap.en_existencia)>.000001 ORDER BY p.descripcion,e.empaque`, header.ID).Scan(&report.Items).Error; err != nil {
		return nil, err
	}
	return report, nil
}

func (a *AuditoriaSucursalRepository) insertarProductosAuditoria(tx *gorm.DB, auditoriaID uint, productos []dto.AuditoriaProductoDto) error {
	if len(productos) == 0 {
		return nil
	}

	nivelGuids := make([]uuid.UUID, 0, len(productos))
	for _, producto := range productos {
		guid, err := uuid.Parse(producto.Guid)
		if err != nil {
			return fmt.Errorf("guid de nivel invalido %q: %w", producto.Guid, err)
		}
		nivelGuids = append(nivelGuids, guid)
	}

	var niveles []models.NivelEmpaque
	if err := tx.Where("guid IN ?", nivelGuids).Find(&niveles).Error; err != nil {
		return fmt.Errorf("consultando niveles de auditoria: %w", err)
	}

	nivelesPorGuid := make(map[uuid.UUID]uint, len(niveles))
	for _, nivel := range niveles {
		nivelesPorGuid[nivel.Guid] = nivel.ID
	}

	auditoriaProductos := make([]models.AuditoriaProducto, 0, len(productos))
	for _, producto := range productos {
		guid, _ := uuid.Parse(producto.Guid)
		nivelID, ok := nivelesPorGuid[guid]
		if !ok {
			return fmt.Errorf("nivel no encontrado para guid %s", producto.Guid)
		}

		auditoriaProductos = append(auditoriaProductos, models.AuditoriaProducto{
			AuditoriaId:  auditoriaID,
			NivelID:      nivelID,
			EnExistencia: producto.Existencia.InexactFloat64(),
			ConteoFisico: 0,
			PrecioVenta:  producto.PrecioVenta.InexactFloat64(),
		})
	}

	if err := tx.CreateInBatches(&auditoriaProductos, 500).Error; err != nil {
		return fmt.Errorf("insertando productos de auditoria: %w", err)
	}
	return nil
}

func (a *AuditoriaSucursalRepository) ObtenerProductos() *dto.ResponseDto {
	var productos []dto.AuditoriaProductoDto
	err := a.db.Raw("SELECT guid, codigo, descripcion, empaque,existencia, precio_venta, precio_venta2 FROM vw_inventario_productos").Scan(&productos).Error
	if err != nil {
		fmt.Println(err.Error(), "error en la consulta de productos")
		return dto.NewResponseDto(false, err.Error(), nil, []string{err.Error()})
	}
	return dto.NewResponseDto(true, "Productos obtenidos correctamente", productos, nil)
}

func (a *AuditoriaSucursalRepository) ConsultaProductoAuditoria(guidNivel string) *dto.InventarioDto {
	var producto *dto.InventarioDto
	a.db.Raw("SELECT * FROM vw_inventario_productos WHERE guid = ?", guidNivel).Scan(&producto)
	return producto
	//vw_inventario_productos
}
