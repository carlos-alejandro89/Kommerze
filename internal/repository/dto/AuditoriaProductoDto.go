package dto

import (
	"time"

	"github.com/shopspring/decimal"
)

type AuditoriaProductoDto struct {
	Codigo       string
	Descripcion  string
	Empaque      string
	Marca        string          `json:"marca"`
	Linea        string          `json:"linea"`
	Guid         string          `json:"nivelGuid"`
	Existencia   decimal.Decimal `json:"existencia"`
	PrecioVenta  decimal.Decimal `json:"precioVenta"`
	PrecioVenta2 decimal.Decimal `json:"precioVenta2"`
	ConteoFisico decimal.Decimal `json:"conteoFisico"`
	Contado      bool            `json:"contado"`
}

type IniciarAuditoriaRequestDto struct {
	SucursalGuid         string   `json:"sucursalGuid"`
	UsuarioEncargadoGuid string   `json:"usuarioEncargadoGuid"`
	NivelGuids           []string `json:"nivelGuids"`
}

type FinalizarAuditoriaRequestDto struct {
	AuditoriaGuid      string `json:"auditoriaGuid"`
	AjustarExistencias bool   `json:"ajustarExistencias"`
}

type AuditoriaResultadoProductoDto struct {
	NivelGuid    string  `json:"nivelGuid"`
	Codigo       string  `json:"codigo"`
	Descripcion  string  `json:"descripcion"`
	Empaque      string  `json:"empaque"`
	Existencia   float64 `json:"existencia"`
	ConteoFisico float64 `json:"conteoFisico"`
	Diferencia   float64 `json:"diferencia"`
	PrecioVenta  float64 `json:"precioVenta"`
}

type AuditoriaResultadoDto struct {
	AuditoriaGuid     string                          `json:"auditoriaGuid"`
	AjustoExistencias bool                            `json:"ajustoExistencias"`
	FechaFinalizacion time.Time                       `json:"fechaFinalizacion"`
	Productos         []AuditoriaResultadoProductoDto `json:"productos"`
}
