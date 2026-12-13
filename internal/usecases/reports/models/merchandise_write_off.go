package models

import "time"

type MerchandiseWriteOffItem struct {
	Codigo, Descripcion, Unidad       string
	Cantidad, PrecioUnitario, Importe float64
}

type MerchandiseWriteOffReport struct {
	PedidoGuid, Folio, Estatus                    string
	Negocio, RazonSocial, RFCNegocio              string
	Sucursal, DireccionSucursal, TelefonoSucursal string
	CorreoSucursal, Comentarios                   string
	Fecha                                         time.Time
	Items                                         []MerchandiseWriteOffItem
	TotalProductos                                int
	UnidadesTotales, ValorTotal                   float64
}
