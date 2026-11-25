package models

import "time"

type Pago struct {
	BaseModel

	// FormaID es nulo cuando el importe corresponde a crédito otorgado al
	// cliente y no a una forma de pago efectivamente recibida.
	FormaID *uint
	Forma   *SATFormaPago

	PedidoID uint
	Pedido   Pedido

	Fecha         time.Time `gorm:"type:timestamptz;not null;default:now();index"`
	Monto         float64   // Importe aplicado a la venta.
	MontoRecibido float64   // Importe entregado por el cliente.
	Cambio        float64   // Efectivo devuelto al cliente.
	Saldo         float64
	Sync          bool
}

func (Pago) TableName() string {
	return "pagos"
}
