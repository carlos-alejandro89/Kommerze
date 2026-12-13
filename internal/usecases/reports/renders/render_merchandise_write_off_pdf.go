package renders

import (
	"bytes"
	"fmt"
	"strings"

	"BitComercio/internal/usecases/reports/models"
	"github.com/jung-kurt/gofpdf"
)

func RenderMerchandiseWriteOffPDF(r models.MerchandiseWriteOffReport) ([]byte, error) {
	pdf := gofpdf.New("P", "mm", "Letter", "")
	pdf.SetMargins(10, 9, 10)
	pdf.SetAutoPageBreak(false, 0)
	pdf.SetTitle("Baja de mercancía "+r.Folio, true)
	pdf.SetAuthor("Kommerze", true)

	drawHeader := func(continuation bool) {
		pdf.AddPage()
		tr := pdf.UnicodeTranslatorFromDescriptor("")
		if !drawReportHeaderLogo(pdf, fmt.Sprintf("write-off-logo-%d", pdf.PageNo()), 10, 10, 43, 17) {
			drawKommerzeMark(pdf, 10, 10, 10)
		}
		setRGB(pdf, quotationNavy)
		pdf.SetFont("Arial", "B", 13)
		pdf.SetXY(59, 9.5)
		pdf.CellFormat(77, 7, tr(strings.ToUpper(optionalText(r.Negocio))), "", 1, "L", false, 0, "")
		pdf.SetTextColor(72, 91, 126)
		pdf.SetFont("Arial", "", 6.5)
		pdf.SetXY(59, 17)
		pdf.CellFormat(77, 4, tr(optionalText(r.RazonSocial)), "", 1, "L", false, 0, "")
		setRGB(pdf, quotationNavy)
		pdf.SetXY(59, 21.5)
		pdf.CellFormat(77, 4, tr("RFC: "+emptyDash(optionalText(r.RFCNegocio))), "", 1, "L", false, 0, "")
		contact := strings.Join(nonEmptyTransferValues(r.TelefonoSucursal, r.CorreoSucursal), "  |  ")
		if contact != "" {
			pdf.SetTextColor(72, 91, 126)
			pdf.SetXY(59, 26)
			pdf.CellFormat(77, 4, tr(contact), "", 1, "L", false, 0, "")
		}
		setRGBFill(pdf, "196,42,48")
		pdf.RoundedRect(142, 9, 64, 10, 2, "1234", "F")
		pdf.SetTextColor(255, 255, 255)
		pdf.SetFont("Arial", "B", 8.5)
		pdf.SetXY(142, 11)
		title := "BAJA DE MERCANCÍA"
		if continuation {
			title = "BAJA - CONTINUACIÓN"
		}
		pdf.CellFormat(64, 6, tr(title), "", 1, "C", false, 0, "")
		setRGB(pdf, quotationNavy)
		pdf.SetFont("Arial", "B", 6.5)
		pdf.SetXY(145, 23)
		pdf.Cell(18, 4, "FOLIO")
		setRGB(pdf, "196,42,48")
		pdf.SetFont("Arial", "B", 11)
		pdf.SetXY(163, 21.5)
		pdf.CellFormat(40, 7, r.Folio, "", 1, "R", false, 0, "")
		setRGBDraw(pdf, quotationBlue)
		pdf.SetLineWidth(.55)
		pdf.Line(10, 42, 206, 42)
		pdf.SetLineWidth(.2)
	}

	drawGeneral := func(y float64) {
		tr := pdf.UnicodeTranslatorFromDescriptor("")
		setRGBDraw(pdf, quotationLine)
		pdf.RoundedRect(10, y, 196, 31, 2, "1234", "D")
		setRGB(pdf, quotationBlue)
		pdf.SetFont("Arial", "B", 8)
		pdf.SetXY(16, y+4)
		pdf.Cell(70, 5, tr("INFORMACIÓN DE LA BAJA"))
		labels := []string{"FECHA", "SUCURSAL", "ESTATUS"}
		values := []string{r.Fecha.Format("02/01/2006 15:04"), emptyDash(r.Sucursal), emptyDash(r.Estatus)}
		for index := range labels {
			x := 16 + float64(index)*63
			setRGB(pdf, quotationNavy)
			pdf.SetFont("Arial", "B", 6)
			pdf.SetXY(x, y+11)
			pdf.CellFormat(58, 4, tr(labels[index]), "", 1, "L", false, 0, "")
			if index == 2 {
				drawTransferStatusBadge(pdf, x, y+15, values[index], tr)
			} else {
				pdf.SetFont("Arial", "", 7)
				pdf.SetXY(x, y+15)
				pdf.CellFormat(58, 5, tr(truncateReportText(values[index], 37)), "", 1, "L", false, 0, "")
			}
		}
		pdf.SetFont("Arial", "", 6.5)
		setRGB(pdf, "72,91,126")
		pdf.SetXY(16, y+23)
		pdf.CellFormat(184, 4, tr("Dirección: "+emptyDash(r.DireccionSucursal)), "", 1, "L", false, 0, "")
	}

	cols := []float64{27, 75, 27, 21, 23, 23}
	headers := []string{"CÓDIGO", "PRODUCTO", "EMPAQUE", "CANTIDAD", "P. UNITARIO", "IMPORTE"}
	drawTableHeader := func(y float64) {
		drawTransferTableHeader(pdf, y, cols, headers, pdf.UnicodeTranslatorFromDescriptor(""))
	}

	drawHeader(false)
	drawGeneral(50)
	startY, y := 88.0, 96.0
	drawTableHeader(startY)
	tr := pdf.UnicodeTranslatorFromDescriptor("")
	for _, item := range r.Items {
		if y+7 > 245 {
			setRGBDraw(pdf, quotationLine)
			pdf.RoundedRect(10, startY, 196, y-startY, 2, "1234", "D")
			drawTransferFooter(pdf)
			drawHeader(true)
			startY, y = 50, 58
			drawTableHeader(startY)
		}
		values := []string{item.Codigo, truncateReportText(item.Descripcion, 48), item.Unidad, quantity(item.Cantidad), money(item.PrecioUnitario), money(item.Importe)}
		align := []string{"L", "L", "C", "R", "R", "R"}
		setRGB(pdf, quotationNavy)
		pdf.SetFont("Arial", "", 6.5)
		for column, value := range values {
			x := 10 + sumWidths(cols[:column])
			pdf.SetXY(x, y)
			pdf.CellFormat(cols[column], 7, tr(value), "", 0, align[column], false, 0, "")
			if column > 0 {
				setRGBDraw(pdf, quotationLine)
				pdf.Line(x, y, x, y+7)
			}
		}
		setRGBDraw(pdf, quotationLine)
		pdf.Line(10, y+7, 206, y+7)
		y += 7
	}
	setRGBDraw(pdf, quotationLine)
	pdf.RoundedRect(10, startY, 196, y-startY, 2, "1234", "D")

	if y+72 > 257 {
		drawTransferFooter(pdf)
		drawHeader(true)
		y = 50
	}
	drawWriteOffSummary(pdf, r, y+7)
	drawWriteOffSignatures(pdf, y+43)
	drawTransferFooter(pdf)

	var output bytes.Buffer
	if err := pdf.Output(&output); err != nil {
		return nil, err
	}
	return output.Bytes(), nil
}

func drawWriteOffSummary(pdf *gofpdf.Fpdf, r models.MerchandiseWriteOffReport, y float64) {
	tr := pdf.UnicodeTranslatorFromDescriptor("")
	setRGBDraw(pdf, quotationLine)
	pdf.RoundedRect(10, y, 118, 29, 2, "1234", "D")
	setRGB(pdf, "196,42,48")
	pdf.SetFont("Arial", "B", 7.5)
	pdf.SetXY(16, y+4)
	pdf.Cell(50, 5, "MOTIVO / COMENTARIOS")
	setRGB(pdf, quotationNavy)
	pdf.SetFont("Arial", "", 6.5)
	pdf.SetXY(16, y+10)
	pdf.MultiCell(106, 4, tr(emptyDash(r.Comentarios)), "", "L", false)
	pdf.RoundedRect(134, y, 72, 29, 2, "1234", "D")
	pdf.SetXY(140, y+5)
	pdf.CellFormat(34, 4, "PRODUCTOS", "", 0, "L", false, 0, "")
	pdf.SetFont("Arial", "B", 7)
	pdf.CellFormat(25, 4, fmt.Sprint(r.TotalProductos), "", 1, "R", false, 0, "")
	pdf.SetFont("Arial", "", 6.5)
	pdf.SetXY(140, y+10)
	pdf.CellFormat(34, 4, "UNIDADES", "", 0, "L", false, 0, "")
	pdf.SetFont("Arial", "B", 7)
	pdf.CellFormat(25, 4, quantity(r.UnidadesTotales), "", 1, "R", false, 0, "")
	setRGBFill(pdf, "254,235,235")
	pdf.RoundedRect(138, y+17, 64, 8, 1.5, "1234", "F")
	setRGB(pdf, "196,42,48")
	pdf.SetFont("Arial", "B", 7)
	pdf.SetXY(141, y+19)
	pdf.CellFormat(27, 4, "VALOR TOTAL", "", 0, "L", false, 0, "")
	pdf.SetFont("Arial", "B", 10)
	pdf.CellFormat(31, 4, money(r.ValorTotal), "", 1, "R", false, 0, "")
}

func drawWriteOffSignatures(pdf *gofpdf.Fpdf, y float64) {
	setRGBDraw(pdf, "120,132,151")
	pdf.Line(24, y+15, 91, y+15)
	pdf.Line(125, y+15, 192, y+15)
	setRGB(pdf, quotationNavy)
	pdf.SetFont("Arial", "B", 6.5)
	pdf.SetXY(24, y+17)
	pdf.CellFormat(67, 4, "ENTREGA / RESPONSABLE", "", 0, "C", false, 0, "")
	pdf.SetXY(125, y+17)
	pdf.CellFormat(67, 4, "AUTORIZA", "", 0, "C", false, 0, "")
}
