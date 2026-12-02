import { useEffect, useState } from 'react';
import { NavLink, Outlet, useLocation } from 'react-router-dom';
import {
  Activity,
  ChefHat,
  ClipboardList,
  Croissant,
  ChevronLeft,
  ChevronRight,
  FileSpreadsheet,
  LayoutDashboard,
  LogOut,
  Menu,
  Package,
  ShoppingBag,
  Tag,
  Truck,
  Users,
  X,
  type LucideIcon,
} from 'lucide-react';
import { useAuth } from '../lib/auth';
import { canAccessSection, type Section } from '../lib/permissions';

const navItems: Array<{
  to: string;
  label: string;
  icon: LucideIcon;
  section: Section;
}> = [
  { to: '/', label: 'Dashboard', icon: LayoutDashboard, section: 'dashboard' },
  { to: '/pos', label: 'Counter POS', icon: ShoppingBag, section: 'pos' },
  {
    to: '/orders',
    label: 'Orders & Pre-Orders',
    icon: ClipboardList,
    section: 'orders',
  },
  {
    to: '/daily-sales',
    label: 'Daily Sales',
    icon: FileSpreadsheet,
    section: 'dailySales',
  },
  { to: '/production', label: 'Production', icon: ChefHat, section: 'production' },
  { to: '/recipes', label: 'Recipes (BOM)', icon: Croissant, section: 'recipes' },
  { to: '/inventory', label: 'Ingredients & Lots', icon: Package, section: 'inventory' },
  { to: '/products', label: 'Products', icon: Tag, section: 'products' },
  { to: '/suppliers', label: 'Suppliers', icon: Truck, section: 'suppliers' },
  {
    to: '/activity',
    label: 'Activity & Receipts',
    icon: Activity,
    section: 'activity',
  },
  { to: '/staff', label: 'Staff', icon: Users, section: 'staff' },
];

function useIsDesktop() {
  const [isDesktop, setIsDesktop] = useState(
    () => window.matchMedia('(min-width: 1024px)').matches,
  );

  useEffect(() => {
    const query = window.matchMedia('(min-width: 1024px)');
    const handler = (event: MediaQueryListEvent) => setIsDesktop(event.matches);
    query.addEventListener('change', handler);
    return () => query.removeEventListener('change', handler);
  }, []);

  return isDesktop;
}

export function Layout() {
  const { user, logout } = useAuth();
  const location = useLocation();
  const isDesktop = useIsDesktop();
  const [isCollapsed, setIsCollapsed] = useState(
    () => localStorage.getItem('bms-sidebar-collapsed') === 'true',
  );
  const [isDrawerOpen, setIsDrawerOpen] = useState(false);

  // The compact icon rail only applies on desktop; on mobile the drawer is always full width.
  const collapsed = isCollapsed && isDesktop;

  useEffect(() => {
    localStorage.setItem('bms-sidebar-collapsed', String(isCollapsed));
  }, [isCollapsed]);

  // Close the mobile drawer whenever the route changes.
  useEffect(() => {
    setIsDrawerOpen(false);
  }, [location.pathname]);

  // Lock body scroll and support Escape while the drawer is open.
  useEffect(() => {
    if (!isDrawerOpen) return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setIsDrawerOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [isDrawerOpen]);

  return (
    <div className="flex h-screen overflow-hidden bg-smoke-50 text-smoke-900">
      {isDrawerOpen && (
        <div
          className="fixed inset-0 z-40 bg-smoke-950/40 lg:hidden"
          onClick={() => setIsDrawerOpen(false)}
          aria-hidden="true"
        />
      )}

      <aside
        id="main-navigation"
        className={`scrollbar-hidden fixed inset-y-0 left-0 z-50 flex w-72 shrink-0 flex-col overflow-x-hidden overflow-y-auto border-r border-smoke-200 bg-white p-5 transition-[transform,width,padding] duration-300 lg:static lg:z-auto lg:translate-x-0 ${
          collapsed ? 'lg:w-20 lg:p-3' : 'lg:w-64 lg:p-5'
        } ${isDrawerOpen ? 'translate-x-0' : '-translate-x-full'}`}
      >
        <div
          className={`mb-8 flex items-center ${
            collapsed ? 'flex-col gap-2' : 'justify-between gap-2.5'
          }`}
        >
          <img
            src="/bestie-bakery.jpg"
            alt="Bestie Bakery logo"
            className={`shrink-0 rounded-lg border border-smoke-200 object-cover ${
              collapsed ? 'h-8 w-11' : 'h-11 w-16'
            }`}
          />
          {!collapsed && (
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-semibold tracking-tight">Bestie Bakery</p>
              <p className="truncate text-xs text-smoke-500">Operations Console</p>
            </div>
          )}
          <button
            type="button"
            onClick={() => setIsCollapsed((value) => !value)}
            aria-label={isCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            aria-expanded={!isCollapsed}
            title={isCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            className="hidden h-8 w-8 shrink-0 items-center justify-center rounded-lg text-smoke-500 transition-colors hover:bg-smoke-100 hover:text-smoke-900 focus-visible:outline-2 focus-visible:outline-pink-600 lg:flex"
          >
            {isCollapsed ? (
              <ChevronRight className="h-4 w-4" />
            ) : (
              <ChevronLeft className="h-4 w-4" />
            )}
          </button>
          <button
            type="button"
            onClick={() => setIsDrawerOpen(false)}
            aria-label="Close navigation"
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-smoke-500 transition-colors hover:bg-smoke-100 hover:text-smoke-900 focus-visible:outline-2 focus-visible:outline-pink-600 lg:hidden"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <nav className="flex-1 space-y-1">
          {navItems
            .filter((item) => canAccessSection(user?.role, item.section))
            .map((item) => {
              const Icon = item.icon;
              return (
                <NavLink
                  key={item.to}
                  to={item.to}
                  end={item.to === '/'}
                  title={collapsed ? item.label : undefined}
                  aria-label={item.label}
                  onClick={() => setIsDrawerOpen(false)}
                  className={({ isActive }) =>
                    `flex items-center rounded-lg py-2 text-sm font-medium transition-colors ${
                      collapsed ? 'justify-center px-2' : 'gap-3 px-3'
                    } ${
                      isActive
                        ? 'bg-pink-50 text-pink-900'
                        : 'text-smoke-600 hover:bg-smoke-100 hover:text-smoke-900'
                    }`
                  }
                >
                  <Icon className="h-4 w-4 shrink-0" />
                  {!collapsed && <span className="truncate">{item.label}</span>}
                </NavLink>
              );
            })}
        </nav>

        {user && (
          <div className={`mt-6 border-t border-smoke-200 pt-4 ${collapsed ? 'text-center' : ''}`}>
            {collapsed ? (
              <div
                title={`${user.name} · ${user.role}`}
                className="mx-auto mb-3 flex h-9 w-9 items-center justify-center rounded-full bg-pink-50 text-sm font-semibold text-pink-800"
              >
                {user.name.slice(0, 1).toUpperCase()}
              </div>
            ) : (
              <div className="mb-3 min-w-0">
                <p className="truncate text-sm font-medium text-smoke-900">{user.name}</p>
                <p className="truncate text-xs text-smoke-500">
                  {user.role} · {user.email}
                </p>
              </div>
            )}
            <button
              type="button"
              onClick={logout}
              title={collapsed ? 'Sign out' : undefined}
              aria-label="Sign out"
              className={`flex rounded-lg border border-smoke-200 py-1.5 text-xs font-medium text-smoke-700 transition-colors hover:bg-smoke-100 ${
                collapsed ? 'mx-auto w-9 justify-center' : 'w-full items-center gap-2 px-3'
              }`}
            >
              <LogOut className="h-3.5 w-3.5" />
              {!collapsed && 'Sign out'}
            </button>
          </div>
        )}
      </aside>

      <div className="flex min-w-0 flex-1 flex-col overflow-hidden">
        <header className="flex shrink-0 items-center gap-3 border-b border-smoke-200 bg-white px-4 py-3 lg:hidden">
          <button
            type="button"
            onClick={() => setIsDrawerOpen(true)}
            aria-label="Open navigation"
            aria-controls="main-navigation"
            aria-expanded={isDrawerOpen}
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-smoke-600 transition-colors hover:bg-smoke-100 hover:text-smoke-900 focus-visible:outline-2 focus-visible:outline-pink-600"
          >
            <Menu className="h-5 w-5" />
          </button>
          <img
            src="/bestie-bakery.jpg"
            alt="Bestie Bakery logo"
            className="h-8 w-11 shrink-0 rounded-lg border border-smoke-200 object-cover"
          />
          <p className="truncate text-sm font-semibold tracking-tight">Bestie Bakery</p>
        </header>

        <main className="flex-1 overflow-auto p-4 sm:p-6 lg:p-8">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
