package dto

import "time"

type CobranzaClienteDto struct {
	ClienteGuid        string     `json:"clienteGuid"`
	Nombre             string     `json:"nombre"`
	Correo             string     `json:"correo"`
	Telefono           string     `json:"telefono"`
	LimiteCredito      float64    `json:"limiteCredito"`
	Saldo              float64    `json:"saldo"`
	SaldoVencido       float64    `json:"saldoVencido"`
	SaldoFavor         float64    `json:"saldoFavor"`
	CreditoDisponible  float64    `json:"creditoDisponible"`
	CuentasAbiertas    int        `json:"cuentasAbiertas"`
	VencimientoAntiguo *time.Time `json:"vencimientoAntiguo,omitempty"`
}

type CuentaPorCobrarDto struct {
	CuentaGuid       string           `json:"cuentaGuid"`
	PedidoID         uint             `json:"pedidoId"`
	PedidoGuid       string           `json:"pedidoGuid"`
	Folio            int              `json:"folio"`
	Facturada        bool             `json:"facturada"`
	ImporteOriginal  float64          `json:"importeOriginal"`
	ImporteAbonado   float64          `json:"importeAbonado"`
	Saldo            float64          `json:"saldo"`
	FechaEmision     time.Time        `json:"fechaEmision"`
	FechaVencimiento time.Time        `json:"fechaVencimiento"`
	Estatus          string           `json:"estatus"`
	Bloqueada        bool             `json:"bloqueada"`
	Abonos           []AbonoCuentaDto `json:"abonos" gorm:"-"`
}

type AbonoCuentaDto struct {
	CobroGuid     string    `json:"cobroGuid"`
	Fecha         time.Time `json:"fecha"`
	MontoAplicado float64   `json:"montoAplicado"`
	Referencia    string    `json:"referencia"`
	UsuarioNombre string    `json:"usuarioNombre"`
	FormasPago    string    `json:"formasPago"`
}

type CobranzaDashboardDto struct {
	Clientes       []CobranzaClienteDto `json:"clientes"`
	TotalPorCobrar float64              `json:"totalPorCobrar"`
	TotalVencido   float64              `json:"totalVencido"`
	CobradoHoy     float64              `json:"cobradoHoy"`
}

type CobranzaDetalleDto struct {
	Cliente CobranzaClienteDto   `json:"cliente"`
	Cuentas []CuentaPorCobrarDto `json:"cuentas"`
}

type CobranzaPagoDto struct {
	FormaPagoGuid string  `json:"formaPagoGuid"`
	Monto         float64 `json:"monto"`
	Referencia    string  `json:"referencia"`
}

type RegistrarCobroDto struct {
	ClienteGuid   string            `json:"clienteGuid"`
	SucursalGuid  string            `json:"sucursalGuid"`
	UsuarioGuid   string            `json:"usuarioGuid"`
	UsuarioNombre string            `json:"usuarioNombre"`
	Pagos         []CobranzaPagoDto `json:"pagos"`
}

type CobranzaAplicacionDto struct {
	CuentaGuid      string  `json:"cuentaGuid"`
	PedidoGuid      string  `json:"pedidoGuid"`
	Folio           int     `json:"folio"`
	SaldoAnterior   float64 `json:"saldoAnterior"`
	MontoAplicado   float64 `json:"montoAplicado"`
	SaldoResultante float64 `json:"saldoResultante"`
}

type CobranzaResultadoDto struct {
	CobroGuid     string                  `json:"cobroGuid"`
	Fecha         time.Time               `json:"fecha"`
	MontoRecibido float64                 `json:"montoRecibido"`
	MontoAplicado float64                 `json:"montoAplicado"`
	SaldoFavor    float64                 `json:"saldoFavor"`
	Sincronizado  bool                    `json:"sincronizado"`
	Aplicaciones  []CobranzaAplicacionDto `json:"aplicaciones"`
}
