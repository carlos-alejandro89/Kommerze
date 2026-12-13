package renders

import (
	"bytes"
	"fmt"
	"time"

	reportmodels "BitComercio/internal/usecases/reports/models"
	"github.com/jung-kurt/gofpdf"
)

func RenderBranchInventoryPDF(report reportmodels.BranchInventoryReport) ([]byte, error) {
	pdf := gofpdf.New("L", "mm", "Letter", "")
	pdf.SetMargins(12, 10, 12)
	pdf.SetAutoPageBreak(false, 0)
	pdf.SetTitle("Inventario Sucursal", true)
	pdf.SetAuthor("Kommerze", true)
	tr := pdf.UnicodeTranslatorFromDescriptor("")

	drawHeader := func() {
		pdf.AddPage()
		if !drawReportHeaderLogo(pdf, fmt.Sprintf("branch-inventory-logo-%d", pdf.PageNo()), 12, 10, 43, 17) {
			drawKommerzeMark(pdf, 12, 11, 9)
			setRGB(pdf, quotationNavy)
			pdf.SetFont("Arial", "B", 18)
			pdf.SetXY(24, 12)
			pdf.Cell(40, 8, "KOMMERZE")
		}
		setRGB(pdf, quotationNavy)
		pdf.SetFont("Arial", "B", 18)
		pdf.SetXY(100, 11)
		pdf.CellFormat(165, 9, tr("INVENTARIO SUCURSAL"), "", 1, "R", false, 0, "")
		pdf.SetFont("Arial", "B", 8)
		pdf.SetXY(100, 21)
		pdf.CellFormat(165, 5, tr(report.Empresa), "", 1, "R", false, 0, "")
		pdf.SetFont("Arial", "", 8)
		pdf.SetXY(100, 27)
		pdf.CellFormat(165, 5, tr("Sucursal: "+report.Sucursal), "", 1, "R", false, 0, "")
		printed := report.FechaImpresion
		if parsed, err := time.Parse(time.RFC3339, report.FechaImpresion); err == nil {
			printed = parsed.Format("02/01/2006 15:04")
		}
		pdf.SetXY(100, 32)
		pdf.CellFormat(165, 5, tr("Fecha de impresión: "+printed), "", 1, "R", false, 0, "")
		setRGBDraw(pdf, quotationBlue)
		pdf.SetLineWidth(.7)
		pdf.Line(12, 40, 267, 40)
	}

	drawColumns := func(y float64) {
		setRGBFill(pdf, quotationNavy)
		pdf.Rect(12, y, 255, 7, "F")
		pdf.SetTextColor(255, 255, 255)
		pdf.SetFont("Arial", "B", 6.6)
		columns := []struct {
			x, width     float64
			label, align string
		}{
			{12, 31, "CÓDIGO", "L"}, {43, 90, "PRODUCTO", "L"}, {133, 37, "EMPAQUE", "L"},
			{170, 28, "EXISTENCIA", "R"}, {198, 32, "PRECIO UNIT.", "R"}, {230, 37, "VALOR EXIST.", "R"},
		}
		for _, column := range columns {
			pdf.SetXY(column.x+1.5, y)
			pdf.CellFormat(column.width-3, 7, tr(column.label), "", 0, column.align, false, 0, "")
		}
	}
	drawFooter := func() {
		setRGBDraw(pdf, quotationLine)
		pdf.Line(12, 203, 267, 203)
		setRGB(pdf, "102,112,133")
		pdf.SetFont("Arial", "", 6.2)
		pdf.SetXY(12, 205)
		pdf.Cell(180, 4, "Inventario valorizado - Kommerze POS")
		pdf.SetXY(235, 205)
		pdf.CellFormat(32, 4, fmt.Sprintf("Pagina %d", pdf.PageNo()), "", 0, "R", false, 0, "")
	}
	drawGroupTotal := func(y float64, total float64) float64 {
		setRGBFill(pdf, "235,242,255")
		pdf.Rect(12, y, 255, 8, "F")
		setRGB(pdf, quotationNavy)
		pdf.SetFont("Arial", "B", 7.5)
		pdf.SetXY(170, y)
		pdf.CellFormat(59, 8, "SUBTOTAL DEL GRUPO", "", 0, "R", false, 0, "")
		pdf.SetXY(231.5, y)
		pdf.CellFormat(34, 8, money(total), "", 0, "R", false, 0, "")
		return y + 9
	}

	groupTotals := make(map[string]float64)
	for _, row := range report.Productos {
		groupTotals[row.Linea] += row.ValorExistencia
	}
	drawHeader()
	y, currentLine, rowIndex := 46.0, "", 0
	for _, row := range report.Productos {
		if currentLine != "" && row.Linea != currentLine {
			if y+9 > 194 {
				drawFooter()
				drawHeader()
				y = 46
			}
			y = drawGroupTotal(y, groupTotals[currentLine])
			currentLine = ""
		}
		lineChanged := row.Linea != currentLine
		required := 7.0
		if lineChanged {
			required = 24
		}
		if y+required > 194 {
			drawFooter()
			drawHeader()
			y, currentLine = 46, ""
			lineChanged = true
		}
		if lineChanged {
			setRGBFill(pdf, "235,242,255")
			pdf.RoundedRect(12, y, 255, 8, 1.5, "1234", "F")
			setRGB(pdf, quotationBlue)
			pdf.SetFont("Arial", "B", 9)
			pdf.SetXY(15, y)
			pdf.CellFormat(249, 8, tr(row.Linea), "", 1, "C", false, 0, "")
			y += 9
			drawColumns(y)
			y += 7
			currentLine, rowIndex = row.Linea, 0
		}
		if rowIndex%2 == 1 {
			setRGBFill(pdf, "247,249,253")
			pdf.Rect(12, y, 255, 7, "F")
		}
		setRGB(pdf, quotationNavy)
		pdf.SetFont("Arial", "", 6.7)
		pdf.SetXY(13.5, y)
		pdf.CellFormat(28, 7, tr(truncateReportText(row.Codigo, 18)), "", 0, "L", false, 0, "")
		pdf.SetXY(44.5, y)
		pdf.CellFormat(87, 7, tr(truncateReportText(row.Producto, 56)), "", 0, "L", false, 0, "")
		pdf.SetXY(134.5, y)
		pdf.CellFormat(34, 7, tr(truncateReportText(row.Empaque, 22)), "", 0, "L", false, 0, "")
		pdf.SetFont("Arial", "B", 6.8)
		pdf.SetXY(171.5, y)
		pdf.CellFormat(25, 7, quantity(row.Existencia), "", 0, "R", false, 0, "")
		pdf.SetXY(199.5, y)
		pdf.CellFormat(29, 7, money(row.PrecioUnitario), "", 0, "R", false, 0, "")
		pdf.SetXY(231.5, y)
		pdf.CellFormat(34, 7, money(row.ValorExistencia), "", 0, "R", false, 0, "")
		y += 7
		rowIndex++
	}
	if len(report.Productos) == 0 {
		setRGB(pdf, "102,112,133")
		pdf.SetFont("Arial", "", 10)
		pdf.SetXY(12, 75)
		pdf.CellFormat(255, 10, tr("No se encontraron productos con los filtros seleccionados."), "", 1, "C", false, 0, "")
	} else {
		if y+18 > 194 {
			drawFooter()
			drawHeader()
			y = 46
		}
		y = drawGroupTotal(y, groupTotals[currentLine])
		setRGBFill(pdf, quotationNavy)
		pdf.Rect(12, y+2, 255, 10, "F")
		pdf.SetTextColor(255, 255, 255)
		pdf.SetFont("Arial", "B", 9)
		pdf.SetXY(170, y+2)
		pdf.CellFormat(59, 10, "TOTAL GENERAL", "", 0, "R", false, 0, "")
		pdf.SetXY(231.5, y+2)
		pdf.CellFormat(34, 10, money(report.ValorTotal), "", 0, "R", false, 0, "")
	}
	drawFooter()

	var output bytes.Buffer
	if err := pdf.Output(&output); err != nil {
		return nil, err
	}
	return output.Bytes(), nil
}
