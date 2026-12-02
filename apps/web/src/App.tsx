import type { ReactNode } from 'react';
import { Navigate, Route, Routes } from 'react-router-dom';
import type { UserRole } from '@bms/shared';
import { Layout } from './components/Layout';
import { AppShellSkeleton } from './components/Skeleton';
import { AuthProvider, useAuth } from './lib/auth';
import { SECTION_ROLES } from './lib/permissions';
import { ActivityPage } from './pages/ActivityPage';
import { DailySalesPage } from './pages/DailySalesPage';
import { DashboardPage } from './pages/DashboardPage';
import { InventoryPage } from './pages/InventoryPage';
import { LoginPage } from './pages/LoginPage';
import { OrdersPage } from './pages/OrdersPage';
import { PosPage } from './pages/PosPage';
import { ProductionPage } from './pages/ProductionPage';
import { ProductsPage } from './pages/ProductsPage';
import { RecipesPage } from './pages/RecipesPage';
import { StaffPage } from './pages/StaffPage';
import { SuppliersPage } from './pages/SuppliersPage';

function RequireRole({
  roles,
  children,
}: {
  roles: UserRole[];
  children: ReactNode;
}) {
  const { user } = useAuth();
  if (!user || !roles.includes(user.role)) {
    return <Navigate to="/" replace />;
  }
  return <>{children}</>;
}

function AppRoutes() {
  const { user, isLoading } = useAuth();

  if (isLoading) {
    return <AppShellSkeleton />;
  }

  if (!user) {
    return <LoginPage />;
  }

  return (
    <Routes>
      <Route element={<Layout />}>
        <Route path="/" element={<DashboardPage />} />
        <Route
          path="/pos"
          element={
            <RequireRole roles={SECTION_ROLES.pos}>
              <PosPage />
            </RequireRole>
          }
        />
        <Route path="/orders" element={<OrdersPage />} />
        <Route
          path="/daily-sales"
          element={
            <RequireRole roles={SECTION_ROLES.dailySales}>
              <DailySalesPage />
            </RequireRole>
          }
        />
        <Route
          path="/production"
          element={
            <RequireRole roles={SECTION_ROLES.production}>
              <ProductionPage />
            </RequireRole>
          }
        />
        <Route
          path="/recipes"
          element={
            <RequireRole roles={SECTION_ROLES.recipes}>
              <RecipesPage />
            </RequireRole>
          }
        />
        <Route
          path="/inventory"
          element={
            <RequireRole roles={SECTION_ROLES.inventory}>
              <InventoryPage />
            </RequireRole>
          }
        />
        <Route path="/products" element={<ProductsPage />} />
        <Route
          path="/suppliers"
          element={
            <RequireRole roles={SECTION_ROLES.suppliers}>
              <SuppliersPage />
            </RequireRole>
          }
        />
        <Route
          path="/activity"
          element={
            <RequireRole roles={SECTION_ROLES.activity}>
              <ActivityPage />
            </RequireRole>
          }
        />
        <Route
          path="/staff"
          element={
            <RequireRole roles={SECTION_ROLES.staff}>
              <StaffPage />
            </RequireRole>
          }
        />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Route>
    </Routes>
  );
}

export function App() {
  return (
    <AuthProvider>
      <AppRoutes />
    </AuthProvider>
  );
}
