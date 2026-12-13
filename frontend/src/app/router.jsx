import { createBrowserRouter, Navigate } from 'react-router-dom';
import { lazy, Suspense } from 'react';
import { AppLayout } from '@/layouts/AppLayout';
import { AuthLayout } from '@/layouts/AuthLayout';
import { AuthGuard } from '@/components/AuthGuard';
import { PermissionGuard } from '@/components/PermissionGuard';
import { DeviceGuard } from '@/components/DeviceGuard';
import { AuditoriaGuard } from '@/components/AuditoriaGuard';
import { TurnoGuard } from '@/components/TurnoGuard';
import { ScreenLoader } from '@/components/ScreenLoader';
import { useActivation } from '@/providers/ActivationProvider';
import { NotificationProvider } from '@/providers/NotificationProvider';
import { AuditoriaProvider } from '@/providers/AuditoriaProvider';

// Guard para rutas exclusivas del Servidor Local
function ServerOnlyGuard({ children }) {
  const { isCaja } = useActivation();
  if (isCaja) return <Navigate to="/home" replace />;
  return children;
}

// ── Lazy Pages ──────────────────────────────────────────────────────────────
const LoginPage = lazy(() => import('@/features/auth/pages/LoginPage').then(m => ({ default: m.LoginPage })));
const LicenseActivationPage = lazy(() => import('@/features/license/pages/LicenseActivationPage').then(m => ({ default: m.LicenseActivationPage })));
const DeviceRolePage = lazy(() => import('@/features/device-setup/pages/DeviceRolePage').then(m => ({ default: m.DeviceRolePage })));
const LocalServerSetupPage = lazy(() => import('@/features/device-setup/pages/LocalServerSetupPage').then(m => ({ default: m.LocalServerSetupPage })));
const DatabaseSetupPage = lazy(() => import('@/features/device-setup/pages/DatabaseSetupPage').then(m => ({ default: m.DatabaseSetupPage })));
const CloudSetupPage = lazy(() => import('@/features/device-setup/pages/CloudSetupPage').then(m => ({ default: m.CloudSetupPage })));
const OnboardingSyncPage = lazy(() => import('@/features/device-setup/pages/OnboardingSyncPage').then(m => ({ default: m.OnboardingSyncPage })));
const POSPage = lazy(() => import('@/features/pos/pages/POSPage'));
const TransactionPage = lazy(() => import('@/features/pos/pages/TransactionPage').then(m => ({ default: m.TransactionPage })));
const PaymentPage = lazy(() => import('@/features/pos/pages/PaymentPage').then(m => ({ default: m.PaymentPage })));
const OrderPlacedPage = lazy(() => import('@/features/pos/pages/OrderPlacedPage').then(m => ({ default: m.OrderPlacedPage })));
const FacturacionPage = lazy(() => import('@/features/invoicing/pages/FacturacionPage').then(m => ({ default: m.FacturacionPage })));
const ProductsPage = lazy(() => import('@/features/products/pages/ProductsPage').then(m => ({ default: m.ProductsPage })));
const ProductRequestSummaryPage = lazy(() => import('@/features/products/pages/ProductRequestSummaryPage').then(m => ({ default: m.ProductRequestSummaryPage })));
const ProductRequestConfirmationPage = lazy(() => import('@/features/products/pages/ProductRequestConfirmationPage').then(m => ({ default: m.ProductRequestConfirmationPage })));
const CreateProductPage = lazy(() => import('@/features/products/pages/CreateProductPage').then(m => ({ default: m.CreateProductPage })));
const HistoryPage = lazy(() => import('@/features/history/pages/HistoryPage').then(m => ({ default: m.HistoryPage })));
const ConvertQuotationPage = lazy(() => import('@/features/history/pages/ConvertQuotationPage').then(m => ({ default: m.ConvertQuotationPage })));
const TransfersPage = lazy(() => import('@/features/transfers/pages/TransfersPage').then(m => ({ default: m.TransfersPage })));
const ClientsPage = lazy(() => import('@/features/clients/pages/ClientsPage').then(m => ({ default: m.ClientsPage })));
const ClientFormPage = lazy(() => import('@/features/clients/pages/ClientFormPage').then(m => ({ default: m.ClientFormPage })));
const SuppliersPage = lazy(() => import('@/features/suppliers/pages/SuppliersPage').then(m => ({ default: m.SuppliersPage })));
const SuppliersDashboardPage = lazy(() => import('@/features/suppliers/pages/SuppliersDashboardPage').then(m => ({ default: m.SuppliersDashboardPage })));
const PurchasesPage = lazy(() => import('@/features/purchases/pages/PurchasesPage').then(m => ({ default: m.PurchasesPage })));
const PurchaseCompletedPage = lazy(() => import('@/features/purchases/pages/PurchaseCompletedPage').then(m => ({ default: m.PurchaseCompletedPage })));
const PurchaseHistoryPage = lazy(() => import('@/features/purchases/pages/PurchaseHistoryPage').then(m => ({ default: m.PurchaseHistoryPage })));
const SettingsPage = lazy(() => import('@/features/settings/pages/SettingsPage').then(m => ({ default: m.SettingsPage })));
const SyncPage = lazy(() => import('@/features/sync/pages/SyncPage').then(m => ({ default: m.SyncPage })));
const InventoryImportPage = lazy(() => import('@/features/inventory-import/pages/InventoryImportPage').then(m => ({ default: m.InventoryImportPage })));
const AperturaCajaPage = lazy(() => import('@/features/pos/pages/AperturaCajaPage').then(m => ({ default: m.AperturaCajaPage })));
const CierreCajaPage = lazy(() => import('@/features/pos/pages/CierreCajaPage').then(m => ({ default: m.CierreCajaPage })));
const CortesSucursalPage = lazy(() => import('@/features/pos/pages/CortesSucursalPage').then(m => ({ default: m.CortesSucursalPage })));
const HomePage = lazy(() => import('@/features/home/pages/HomePage').then(m => ({ default: m.HomePage })));
const MainMenuV2 = lazy(() => import('@/features/home/pages/MainMenuV2').then(m => ({ default: m.MainMenuV2 })));
const AuditoriaPage = lazy(() => import('@/features/audit/pages/AuditoriaPage').then(m => ({ default: m.AuditoriaPage })));
const ConversionsPage = lazy(() => import('@/features/conversions/pages/ConversionsPage').then(m => ({ default: m.ConversionsPage })));
const ConversionFlowPage = lazy(() => import('@/features/conversions/pages/ConversionFlowPage').then(m => ({ default: m.ConversionFlowPage })));
const SoldProductsReportPage = lazy(() => import('@/features/reports/pages/SoldProductsReportPage').then(m => ({ default: m.SoldProductsReportPage })));
const ReportsHubPage = lazy(() => import('@/features/reports/pages/ReportsHubPage').then(m => ({ default: m.ReportsHubPage })));
const AuditReportPage = lazy(() => import('@/features/reports/pages/AuditReportPage').then(m => ({ default: m.AuditReportPage })));
const BranchInventoryReportPage = lazy(() => import('@/features/reports/pages/AuditReportPage').then(m => ({ default: m.BranchInventoryReportPage })));
const ProfitReportPage = lazy(() => import('@/features/reports/pages/ProfitReportPage').then(m => ({ default: m.ProfitReportPage })));
const KardexReportPage = lazy(() => import('@/features/reports/pages/KardexReportPage').then(m => ({ default: m.KardexReportPage })));
const CollectionsPage = lazy(() => import('@/features/collections/pages/CollectionsPage').then(m => ({ default: m.CollectionsPage })));

// ── Suspense Wrapper ─────────────────────────────────────────────────────────
function SuspensePage({ children }) {
  return <Suspense fallback={<ScreenLoader />}>{children}</Suspense>;
}

function AuthorizedPage({ permission, children }) {
  return (
    <PermissionGuard permission={permission}>
      <SuspensePage>{children}</SuspensePage>
    </PermissionGuard>
  );
}

// Guard de turno para el POS — verifica jornada + turno abierto antes de renderizar
function PosGuard({ children }) {
  return (
    <PermissionGuard permission="ventas.acceder">
      <TurnoGuard>
        <SuspensePage>{children}</SuspensePage>
      </TurnoGuard>
    </PermissionGuard>
  );
}

// ── Router Definition ────────────────────────────────────────────────────────
export const router = createBrowserRouter(
  [
    // ── Device setup (no guard) ───────────────────────────────────────────
    // Estas rutas son accesibles antes de tener un rol configurado
    {
      element: <AuthLayout />,
      children: [
        {
          path: '/device-setup/role',
          element: <SuspensePage><DeviceRolePage /></SuspensePage>,
        },
        {
          path: '/device-setup/local-server',
          element: <SuspensePage><LocalServerSetupPage /></SuspensePage>,
        },
        {
          path: '/device-setup/database',
          element: <SuspensePage><DatabaseSetupPage /></SuspensePage>,
        },
        {
          path: '/device-setup/cloud',
          element: <SuspensePage><CloudSetupPage /></SuspensePage>,
        },
        {
          path: '/device-setup/sync',
          element: <SuspensePage><OnboardingSyncPage /></SuspensePage>,
        },
      ],
    },

    // ── Auth routes (requieren rol, no sidebar) ───────────────────────────
    {
      element: (
        <DeviceGuard>
          <AuthLayout />
        </DeviceGuard>
      ),
      children: [
        {
          path: '/login',
          element: <SuspensePage><LoginPage /></SuspensePage>,
        },
        {
          path: '/license/activate',
          element: <SuspensePage><LicenseActivationPage /></SuspensePage>,
        },
      ],
    },

    // ── Protected routes (requieren rol + auth, con sidebar) ──────────────
    {
      element: (
        <DeviceGuard>
          <AuthGuard>
            <AuditoriaProvider>
              <AuditoriaGuard>
                <NotificationProvider>
                  <AppLayout />
                </NotificationProvider>
              </AuditoriaGuard>
            </AuditoriaProvider>
          </AuthGuard>
        </DeviceGuard>
      ),
      children: [
        { index: true, element: <Navigate to="/home" replace /> },
        {
          path: '/home',
          element: <SuspensePage><MainMenuV2 /></SuspensePage>,
        },
        {
          path: '/home-classic',
          element: <SuspensePage><HomePage /></SuspensePage>,
        },
        {
          path: '/dashboard',
          element: <Navigate to="/reports" replace />,
        },
        {
          path: '/reports',
          element: <AuthorizedPage permission="reportes.acceder"><ReportsHubPage /></AuthorizedPage>,
        },
        {
          path: '/reports/products-sold',
          element: <AuthorizedPage permission="reportes.acceder"><SoldProductsReportPage /></AuthorizedPage>,
        },
        {
          path: '/reports/audit-format',
          element: <AuthorizedPage permission="reportes.acceder"><AuditReportPage /></AuthorizedPage>,
        },
        {
          path: '/reports/branch-inventory',
          element: <AuthorizedPage permission="reportes.acceder"><BranchInventoryReportPage /></AuthorizedPage>,
        },
        {
          path: '/reports/profit',
          element: <AuthorizedPage permission="reportes.acceder"><ProfitReportPage /></AuthorizedPage>,
        },
        {
          path: '/reports/kardex',
          element: <AuthorizedPage permission="reportes.acceder"><KardexReportPage /></AuthorizedPage>,
        },
        {
          path: '/pos',
          element: <PosGuard><POSPage /></PosGuard>,
        },
        {
          path: '/pos/transaction',
          element: <PosGuard><TransactionPage /></PosGuard>,
        },
        {
          path: '/pos/payment',
          element: <PosGuard><PaymentPage /></PosGuard>,
        },
        {
          path: '/pos/order-placed',
          element: <PosGuard><OrderPlacedPage /></PosGuard>,
        },
        {
          path: '/pos/facturacion',
          element: <AuthorizedPage permission="facturacion.acceder"><FacturacionPage /></AuthorizedPage>,
        },
        {
          path: '/products',
          element: <AuthorizedPage permission="productos.acceder"><ProductsPage /></AuthorizedPage>,
        },
        {
          path: '/products/new',
          element: <AuthorizedPage permission="productos.crear"><CreateProductPage /></AuthorizedPage>,
        },
        {
          path: '/products/request-summary',
          element: <AuthorizedPage permission="productos.crear_solicitud"><ProductRequestSummaryPage /></AuthorizedPage>,
        },
        {
          path: '/products/request-confirmation',
          element: <AuthorizedPage permission="productos.crear_solicitud"><ProductRequestConfirmationPage /></AuthorizedPage>,
        },
        {
          path: '/history',
          element: <AuthorizedPage permission="historial_ventas.acceder"><HistoryPage /></AuthorizedPage>,
        },
        {
          path: '/collections',
          element: <AuthorizedPage permission="cobranza.acceder"><CollectionsPage /></AuthorizedPage>,
        },
        {
          path: '/history/quotes/:pedidoId/convert',
          element: <AuthorizedPage permission="ventas.acceder"><ConvertQuotationPage /></AuthorizedPage>,
        },
        {
          path: '/transfers',
          element: <AuthorizedPage permission="transferencias.acceder"><TransfersPage /></AuthorizedPage>,
        },
        {
          path: '/conversions',
          element: <AuthorizedPage permission="conversiones.acceder"><ConversionsPage /></AuthorizedPage>,
        },
        {
          path: '/conversions/new',
          element: <AuthorizedPage permission="conversiones.crear"><ConversionFlowPage /></AuthorizedPage>,
        },
        {
          path: '/clients',
          element: <AuthorizedPage permission="clientes.acceder"><ClientsPage /></AuthorizedPage>,
        },
        {
          path: '/clients/new',
          element: <AuthorizedPage permission="clientes.crear"><ClientFormPage /></AuthorizedPage>,
        },
        {
          path: '/clients/:guid/edit',
          element: <AuthorizedPage permission="clientes.editar"><ClientFormPage /></AuthorizedPage>,
        },
        {
          path: '/suppliers',
          element: <AuthorizedPage permission="proveedores.acceder"><SuppliersDashboardPage /></AuthorizedPage>,
        },
        {
          path: '/suppliers/new',
          element: <AuthorizedPage permission="proveedores.crear"><SuppliersPage /></AuthorizedPage>,
        },
        {
          path: '/purchases',
          element: <AuthorizedPage permission="compras.crear"><PurchasesPage /></AuthorizedPage>,
        },
        {
          path: '/purchases/history',
          element: <AuthorizedPage permission="compras.acceder"><PurchaseHistoryPage /></AuthorizedPage>,
        },
        {
          path: '/purchases/completed',
          element: <AuthorizedPage permission="compras.crear"><PurchaseCompletedPage /></AuthorizedPage>,
        },
        {
          path: '/settings',
          element: <AuthorizedPage permission="configuracion.acceder"><SettingsPage /></AuthorizedPage>,
        },
        {
          path: '/sync',
          element: (
            <ServerOnlyGuard>
              <AuthorizedPage permission="configuracion.sincronizar"><SyncPage /></AuthorizedPage>
            </ServerOnlyGuard>
          ),
        },
        {
          path: '/inventario/importar-json',
          element: (
            <ServerOnlyGuard>
              <AuthorizedPage permission="configuracion.importar_inventario"><InventoryImportPage /></AuthorizedPage>
            </ServerOnlyGuard>
          ),
        },
        // ── Operaciones de Caja y Sucursal ──────────────────────────────
        {
          path: '/caja/apertura',
          element: <AuthorizedPage permission="cajas.abrir"><AperturaCajaPage /></AuthorizedPage>,
        },
        {
          path: '/caja/cierre',
          element: <AuthorizedPage permission="cajas.cerrar"><CierreCajaPage /></AuthorizedPage>,
        },
        {
          path: '/sucursal/cortes',
          element: (
            <ServerOnlyGuard>
              <AuthorizedPage permission="operacion_sucursal.acceder"><CortesSucursalPage /></AuthorizedPage>
            </ServerOnlyGuard>
          ),
        },
        {
          path: '/auditoria',
          element: (
            <ServerOnlyGuard>
              <AuthorizedPage permission="auditorias.acceder"><AuditoriaPage /></AuthorizedPage>
            </ServerOnlyGuard>
          ),
        },
      ],
    },

    // ── Catch-all ─────────────────────────────────────────────────────────
    {
      path: '*',
      element: <Navigate to="/home" replace />,
    },
  ],
  {
    basename: import.meta.env.VITE_BASE_URL || '/',
  },
);
