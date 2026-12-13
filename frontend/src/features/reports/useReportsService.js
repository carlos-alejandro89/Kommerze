export function useReportsService() {
  const generarProductosVendidos = (fechaInicio, fechaFin, sucursalID) =>
    window.go.main.App.ServiceGenerateSoldProductsReport(
      fechaInicio,
      fechaFin,
      Number(sucursalID || 0),
    );

  const generarFormatoAuditoria = (request) =>
    window.go.main.App.ServiceGenerateAuditReport(request);

  const generarInventarioSucursal = (request) =>
    window.go.main.App.ServiceGenerateBranchInventoryReport(request);

  const generarUtilidad = (fechaInicio, fechaFin, sucursalID) =>
    window.go.main.App.ServiceGenerateProfitReport(fechaInicio, fechaFin, Number(sucursalID || 0));

  const buscarProductosKardex = (search = '') =>
    window.go.main.App.ServiceSearchKardexProducts(search);

  const generarKardex = (request) =>
    window.go.main.App.ServiceGenerateKardexReport(request);

  const actualizarStockDiario = (sucursalID) =>
    window.go.main.App.ServiceRefreshTodayStock(Number(sucursalID || 0));

  return { generarProductosVendidos, generarFormatoAuditoria, generarInventarioSucursal, generarUtilidad, buscarProductosKardex, generarKardex, actualizarStockDiario };
}
