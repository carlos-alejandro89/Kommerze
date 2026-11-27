package models

import (
	"time"

	"github.com/shopspring/decimal"
)

// CuentaPorCobrar representa el saldo financiado de una venta. El saldo se
// deriva de ImporteOriginal menos sus AplicacionVentaCobro vigentes.
type CuentaPorCobrar struct {
	BaseModel
	ClienteID        uint
	Cliente          Cliente
	PedidoID         uint `gorm:"uniqueIndex"`
	Pedido           Pedido
	EstatusID        uint
	Estatus          Estatus
	ImporteOriginal  decimal.Decimal `gorm:"type:decimal(18,6);not null"`
	FechaEmision     time.Time       `gorm:"type:timestamptz;not null;index"`
	FechaVencimiento time.Time       `gorm:"type:timestamptz;not null;index"`
	Bloqueada        bool            `gorm:"default:false"`
	Sync             bool            `gorm:"default:false;index"`
}

func (CuentaPorCobrar) TableName() string { return "cuentas_por_cobrar" }

type CobroCliente struct {
	BaseModel
	SucursalID        uint
	Sucursal          Sucursal
	ClienteID         uint
	Cliente           Cliente
	UsuarioID         *uint
	Usuario           *Usuario
	Fecha             time.Time       `gorm:"type:timestamptz;not null;index"`
	MontoTotal        decimal.Decimal `gorm:"type:decimal(18,6);not null"`
	SaldoDisponible   decimal.Decimal `gorm:"type:decimal(18,6);not null;default:0"`
	Referencia        string          `gorm:"size:500"`
	UsuarioNombre     string          `gorm:"size:200"`
	Cancelado         bool            `gorm:"default:false"`
	FechaCancelacion  *time.Time      `gorm:"type:timestamptz"`
	MotivoCancelacion string          `gorm:"size:500"`
	Sync              bool            `gorm:"default:false;index"`
}

func (CobroCliente) TableName() string { return "cobros_cliente" }

type CobroFormaPago struct {
	BaseModel
	CobroID     uint
	Cobro       CobroCliente
	FormaPagoID uint
	FormaPago   SATFormaPago
	Monto       decimal.Decimal `gorm:"type:decimal(18,6);not null"`
	Referencia  string          `gorm:"size:500"`
	Sync        bool            `gorm:"default:false;index"`
}

func (CobroFormaPago) TableName() string { return "cobro_formas_pago" }

type AplicacionVentaCobro struct {
	BaseModel
	CobroID       uint
	Cobro         CobroCliente
	CuentaID      uint
	Cuenta        CuentaPorCobrar
	MontoAplicado decimal.Decimal `gorm:"type:decimal(18,6);not null"`
	Sync          bool            `gorm:"default:false;index"`
}

func (AplicacionVentaCobro) TableName() string { return "aplicaciones_cobro" }
