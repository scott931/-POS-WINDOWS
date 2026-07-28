import { NavLink, useNavigate } from 'react-router-dom';
import {
  LayoutDashboard, Package, ClipboardList, Truck, Warehouse,
  BarChart3, Settings, Users, BookOpen, RefreshCw, LogOut, Menu, X
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useState } from 'react';

const navItems = [
  { to: '/', icon: LayoutDashboard, label: 'Dashboard', perm: 'dashboard' },
  { to: '/grn', icon: Truck, label: 'Goods Received', perm: 'grn_create' },
  { to: '/requisitions', icon: ClipboardList, label: 'Requisitions', perm: 'requisition_view' },
  { to: '/stock', icon: Warehouse, label: 'Stock Management', perm: 'stock_view' },
  { to: '/suppliers', icon: Package, label: 'Suppliers', perm: 'suppliers' },
  { to: '/accounting', icon: BookOpen, label: 'Accounting', perm: 'journal' },
  { to: '/reports', icon: BarChart3, label: 'Reports', perm: 'reports' },
  { to: '/sync', icon: RefreshCw, label: 'Sync Status', perm: 'dashboard' },
  { to: '/users', icon: Users, label: 'Users', perm: '*' },
  { to: '/settings', icon: Settings, label: 'Settings', perm: '*' },
];

export default function Layout({ children }: { children: React.ReactNode }) {
  const { user, logout, hasPermission } = useAuth();
  const navigate = useNavigate();
  const [sidebarOpen, setSidebarOpen] = useState(true);

  const handleSignOut = () => {
    logout();
    navigate('/login', { replace: true });
  };

  const visibleNav = navItems.filter(item =>
    item.perm === '*' ? hasPermission('*') : hasPermission(item.perm) || hasPermission('*') || item.perm === 'dashboard'
  );

  return (
    <div className="flex h-screen overflow-hidden">
      <aside className={`${sidebarOpen ? 'w-64' : 'w-0'} transition-all duration-200 bg-sidebar-gradient text-white flex flex-col overflow-hidden shrink-0`}>
        <div className="p-5 border-b border-white/10">
          <h1 className="text-2xl font-bold tracking-tight">REQ PRO</h1>
          <p className="text-sm text-sky-200 mt-1">Store Requisition System</p>
        </div>
        <nav className="flex-1 py-4 overflow-y-auto">
          {visibleNav.map(item => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.to === '/'}
              className={({ isActive }) =>
                `flex items-center gap-3 px-5 py-3 text-base transition-colors ${
                  isActive
                    ? 'bg-white/20 text-white shadow-sm backdrop-blur-sm'
                    : 'text-sky-100 hover:bg-white/10 hover:text-white'
                }`
              }
            >
              <item.icon size={20} />
              {item.label}
            </NavLink>
          ))}
        </nav>
        <div className="p-4 border-t border-white/10">
          <div className="text-sm text-sky-200 mb-2">{user?.full_name}</div>
          <button onClick={handleSignOut} className="flex items-center gap-2 text-base text-sky-100 hover:text-white w-full">
            <LogOut size={18} /> Sign Out
          </button>
        </div>
      </aside>

      <div className="flex-1 flex flex-col overflow-hidden">
        <header className="bg-white border-b border-gray-200 px-6 py-3 flex items-center justify-between shrink-0">
          <button onClick={() => setSidebarOpen(!sidebarOpen)} className="text-gray-500 hover:text-gray-700">
            {sidebarOpen ? <X size={20} /> : <Menu size={20} />}
          </button>
          <div className="flex items-center gap-4">
            <span className="text-sm bg-sky-100 text-sky-800 px-2.5 py-1 rounded-full font-medium">Offline Ready</span>
            <span className="text-base text-gray-600">{user?.full_name} · {user?.role.replace('_', ' ')}</span>
          </div>
        </header>
        <main className="flex-1 overflow-y-auto p-6">{children}</main>
      </div>
    </div>
  );
}
