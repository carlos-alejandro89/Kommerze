package migrations

import (
	"BitComercio/internal/models"
	"fmt"

	"gorm.io/gorm"
)

func MigrateTables(db *gorm.DB) error {
	// Los catálogos SAT deben existir antes de reparar referencias históricas
	// y antes de que GORM intente crear sus llaves foráneas.
	if err := db.AutoMigrate(
		// Catálogos SAT
		&models.SATRegimenFiscal{},
		&models.SATFormaPago{},
		&models.SATMetodoPago{},
		&models.SATUsoCFDI{},
		&models.SATProducto{},
		&models.SatUnidadesMedida{},
		&models.SatMotivosCancelacion{},
	); err != nil {
		return err
	}

	if err := repairOrphanFiscalRegimenReferences(db); err != nil {
		return err
	}

	if err := db.AutoMigrate(

		// Configuración / Seguridad
		&models.Empresa{},
		&models.Sucursal{},
		&models.Caja{},
		&models.Perfil{},
		&models.ModuloSistema{},
		&models.PermisoSistema{},
		&models.PerfilPermiso{},
		&models.Usuario{},
		&models.TipoAutorizacion{},

		// Inventario / Productos base
		&models.Linea{},
		&models.Marca{},
		&models.Empaque{},
		&models.Producto{},
		&models.NivelEmpaque{},
		&models.ReglaConversionProducto{},
		&models.SucursalProducto{},
		&models.MovimientoDiarioStock{},

		// Ventas / Clientes
		&models.RolesFiscales{},
		&models.EntidadFiscal{},
		&models.EntidadFiscalRol{},
		&models.Cliente{},
		&models.ClienteEntidadFiscal{},
		&models.Estatus{},
		&models.TipoPedido{},

		// Operaciones
		&models.OperacionCajero{},
		&models.OperacionSucursal{},
		&models.Pedido{},
		&models.PedidoDetalle{},
		&models.Compra{},
		&models.Factura{},
		&models.Pago{},
		&models.Traspaso{},
		&models.CuentaPorCobrar{},
		&models.CobroCliente{},
		&models.CobroFormaPago{},
		&models.AplicacionVentaCobro{},

		// Auditoría
		&models.Auditoria{},
		&models.AuditoriaProducto{},
	); err != nil {
		return err
	}

	// Los registros anteriores solo almacenaban el efectivo entregado en monto.
	// Se conserva ese valor como recibido; los pagos nuevos guardan en monto
	// únicamente la parte aplicada a la venta.
	if err := db.Exec(`
		UPDATE pagos
		SET monto_recibido = monto
		WHERE monto > 0 AND monto_recibido = 0 AND cambio = 0
	`).Error; err != nil {
		return fmt.Errorf("no se pudo completar el monto recibido de pagos históricos: %w", err)
	}

	// Antes de PorcentajeDescuento, pedido_detalle.descuento almacenaba el
	// porcentaje. La migración conserva ese dato en la nueva columna y convierte
	// descuento a su equivalente monetario. La condición hace el ajuste idempotente.
	if err := db.Exec(`
		UPDATE pedido_detalle
		SET porcentaje_descuento = descuento,
			descuento = (cantidad * precio_venta) * descuento / 100
		WHERE COALESCE(porcentaje_descuento, 0) = 0
		  AND COALESCE(descuento, 0) <> 0
	`).Error; err != nil {
		return fmt.Errorf("no se pudieron homologar los descuentos históricos: %w", err)
	}

	// Solo puede existir una regla activa por combinación. El índice parcial
	// permite conservar el historial de reglas desactivadas o eliminadas.
	if err := db.Exec(`
		CREATE UNIQUE INDEX IF NOT EXISTS idx_regla_conversion_activa
		ON reglas_conversion_producto (nivel_empaque_origen_id, nivel_empaque_destino_id)
		WHERE activo = TRUE AND deleted_at IS NULL
	`).Error; err != nil {
		return fmt.Errorf("no se pudo crear el índice de reglas de conversión: %w", err)
	}

	// Un nivel no puede convertirse hacia sí mismo.
	if err := db.Exec(`
		DO $$
		BEGIN
			IF NOT EXISTS (
				SELECT 1 FROM pg_constraint WHERE conname = 'chk_regla_niveles_distintos'
			) THEN
				ALTER TABLE reglas_conversion_producto
				ADD CONSTRAINT chk_regla_niveles_distintos
				CHECK (nivel_empaque_origen_id <> nivel_empaque_destino_id);
			END IF;
		END $$;
	`).Error; err != nil {
		return fmt.Errorf("no se pudo crear la validación de niveles de conversión: %w", err)
	}

	return nil
}

// repairOrphanFiscalRegimenReferences prepara bases existentes antes de que
// AutoMigrate agregue fk_entidades_fiscales_regimen. Una entidad fiscal puede
// permanecer sin régimen, por lo que una referencia histórica inválida se
// convierte en NULL; las referencias válidas se conservan intactas.
func repairOrphanFiscalRegimenReferences(db *gorm.DB) error {
	var tableExists bool
	if err := db.Raw(`SELECT to_regclass('public.entidades_fiscales') IS NOT NULL`).Scan(&tableExists).Error; err != nil {
		return fmt.Errorf("no se pudo comprobar la tabla entidades_fiscales: %w", err)
	}
	if !tableExists {
		return nil
	}

	var columnExists bool
	if err := db.Raw(`
		SELECT EXISTS (
			SELECT 1 FROM information_schema.columns
			WHERE table_schema = 'public'
			  AND table_name = 'entidades_fiscales'
			  AND column_name = 'regimen_id'
		)`).Scan(&columnExists).Error; err != nil {
		return fmt.Errorf("no se pudo comprobar entidades_fiscales.regimen_id: %w", err)
	}
	if !columnExists {
		return nil
	}

	result := db.Exec(`
		UPDATE entidades_fiscales ef
		SET regimen_id = NULL, updated_at = NOW()
		WHERE ef.regimen_id IS NOT NULL
		  AND NOT EXISTS (
			SELECT 1 FROM sat_regimen_fiscal sr WHERE sr.id = ef.regimen_id
		  )`)
	if result.Error != nil {
		return fmt.Errorf("no se pudieron reparar regímenes fiscales huérfanos: %w", result.Error)
	}
	if result.RowsAffected > 0 {
		fmt.Printf("[Migrations] Se limpiaron %d referencias huérfanas de régimen fiscal\n", result.RowsAffected)
	}
	return nil
}
