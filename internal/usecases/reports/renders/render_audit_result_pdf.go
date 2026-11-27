package renders

import (
	"bytes"
	"fmt"
	"strings"

	"BitComercio/internal/usecases/reports/models"
	"github.com/jung-kurt/gofpdf"
)

func RenderAuditResultPDF(report models.AuditResult) ([]byte, error) {
	pdf := gofpdf.New("P", "mm", "Letter", "")
	pdf.SetMargins(14, 14, 14)
	pdf.SetAutoPageBreak(true, 16)
	pdf.AddPage()
	pdf.SetFont("Arial", "B", 18)
	pdf.SetTextColor(10, 45, 100)
	pdf.CellFormat(0, 9, "Resultado de auditoría", "", 1, "L", false, 0, "")
	pdf.SetFont("Arial", "", 9)
	pdf.SetTextColor(90, 105, 125)
	pdf.CellFormat(0, 5, fmt.Sprintf("Folio: %s  |  Fecha: %s", report.Folio, report.Fecha.Format("02/01/2006 15:04")), "", 1, "L", false, 0, "")
	pdf.CellFormat(0, 5, fmt.Sprintf("Sucursal: %s  |  Responsable: %s", report.Sucursal, report.Responsable), "", 1, "L", false, 0, "")
	status := "Existencias conservadas"
	if report.AjustoExistencias {
		status = "Existencias ajustadas al conteo físico"
	}
	pdf.CellFormat(0, 5, status, "", 1, "L", false, 0, "")
	pdf.Ln(5)
	pdf.SetFillColor(237, 244, 255)
	pdf.SetTextColor(25, 45, 75)
	pdf.SetFont("Arial", "B", 8)
	widths := []float64{27, 69, 30, 22, 22, 22}
	for index, label := range []string{"Código", "Producto", "Empaque", "Teórico", "Físico", "Diferencia"} {
		align := "L"
		if index >= 3 {
			align = "R"
		}
		pdf.CellFormat(widths[index], 8, label, "B", 0, align, true, 0, "")
	}
	pdf.Ln(-1)
	pdf.SetFont("Arial", "", 8)
	for _, item := range report.Items {
		pdf.SetTextColor(35, 45, 60)
		description := strings.TrimSpace(item.Descripcion)
		if len([]rune(description)) > 42 {
			description = string([]rune(description)[:39]) + "..."
		}
		values := []string{item.Codigo, description, item.Empaque, fmt.Sprintf("%.2f", item.Existencia), fmt.Sprintf("%.2f", item.Conteo), fmt.Sprintf("%+.2f", item.Diferencia)}
		for index, value := range values {
			align := "L"
			if index >= 3 {
				align = "R"
			}
			if index == 5 {
				if item.Diferencia < 0 {
					pdf.SetTextColor(190, 40, 40)
				} else {
					pdf.SetTextColor(185, 105, 0)
				}
			}
			pdf.CellFormat(widths[index], 7, value, "B", 0, align, false, 0, "")
		}
		pdf.Ln(-1)
	}
	pdf.Ln(5)
	pdf.SetFont("Arial", "B", 9)
	pdf.SetTextColor(20, 40, 70)
	pdf.CellFormat(0, 6, fmt.Sprintf("Productos con diferencias: %d", len(report.Items)), "", 1, "R", false, 0, "")
	var output bytes.Buffer
	if err := pdf.Output(&output); err != nil {
		return nil, err
	}
	return output.Bytes(), nil
}
