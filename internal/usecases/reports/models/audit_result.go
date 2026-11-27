package models

import "time"

type AuditResultItem struct {
	Codigo, Descripcion, Empaque   string
	Existencia, Conteo, Diferencia float64
}

type AuditResult struct {
	Folio, Sucursal, Responsable string
	Fecha                        time.Time
	AjustoExistencias            bool
	Items                        []AuditResultItem
}
