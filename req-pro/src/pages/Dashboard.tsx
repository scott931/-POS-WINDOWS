import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Truck, ClipboardList, AlertTriangle, DollarSign, RefreshCw, Package } from 'lucide-react';
import { PageHeader, StatCard, LoadingSpinner } from '../components/UI';
import { DashboardStats, formatCurrency } from '../types';

export default function Dashboard() {
  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [recentGRNs, setRecentGRNs] = useState<unknown[]>([]);
  const [lowStock, setLowStock] = useState<unknown[]>([]);

  useEffect(() => {
    Promise.all([
      window.reqPro.reports.dashboard(),
      window.reqPro.grn.list({}),
      window.reqPro.stock.lowStock(),
    ]).then(([s, grns, ls]) => {
      setStats(s as DashboardStats);
      setRecentGRNs((grns as unknown[]).slice(0, 5));
      setLowStock(ls as unknown[]);
    });
  }, []);

  if (!stats) return <LoadingSpinner />;

  return (
    <div>
      <PageHeader title="Dashboard" subtitle="Restaurant inventory overview" />

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
        <StatCard title="Pending GRNs" value={stats.pendingGRNs} icon={Truck} color="yellow" />
        <StatCard title="Pending Requisitions" value={stats.pendingRequisitions} icon={ClipboardList} color="blue" />
        <StatCard title="Low Stock Items" value={stats.lowStockItems} icon={AlertTriangle} color="red" />
        <StatCard title="Stock Value" value={formatCurrency(stats.totalStockValue)} icon={DollarSign} />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 mb-8">
        <StatCard title="Issues Today" value={stats.todayIssues} icon={Package} />
        <StatCard title="Month Consumption" value={formatCurrency(stats.monthConsumption)} icon={DollarSign} color="blue" />
        <StatCard title="Pending Sync" value={stats.pendingSync} icon={RefreshCw} color={stats.pendingSync > 0 ? 'yellow' : 'brand'} />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="card">
          <div className="p-4 border-b border-gray-100 flex justify-between items-center">
            <h3 className="font-semibold">Recent Goods Received</h3>
            <Link to="/grn" className="text-sm text-brand-600 hover:underline">View all</Link>
          </div>
          <div className="table-container border-0">
            <table className="data-table">
              <thead><tr><th>GRN #</th><th>Supplier</th><th>Status</th><th>Amount</th></tr></thead>
              <tbody>
                {(recentGRNs as Array<{ grn_number: string; supplier_name: string; status: string; total_amount: number }>).map(g => (
                  <tr key={g.grn_number}>
                    <td className="font-medium">{g.grn_number}</td>
                    <td>{g.supplier_name}</td>
                    <td><span className="capitalize text-xs">{g.status.replace(/_/g, ' ')}</span></td>
                    <td>{formatCurrency(g.total_amount)}</td>
                  </tr>
                ))}
                {recentGRNs.length === 0 && <tr><td colSpan={4} className="text-center text-gray-400 py-6">No GRNs yet</td></tr>}
              </tbody>
            </table>
          </div>
        </div>

        <div className="card">
          <div className="p-4 border-b border-gray-100 flex justify-between items-center">
            <h3 className="font-semibold text-red-700">Low Stock Alerts</h3>
            <Link to="/stock" className="text-sm text-brand-600 hover:underline">View stock</Link>
          </div>
          <div className="table-container border-0">
            <table className="data-table">
              <thead><tr><th>Item</th><th>SKU</th><th>Stock</th><th>Reorder</th></tr></thead>
              <tbody>
                {(lowStock as Array<{ name: string; sku: string; stock_quantity: number; reorder_level: number }>).slice(0, 5).map(item => (
                  <tr key={item.sku}>
                    <td>{item.name}</td>
                    <td className="text-gray-500">{item.sku}</td>
                    <td className="text-red-600 font-medium">{item.stock_quantity}</td>
                    <td>{item.reorder_level}</td>
                  </tr>
                ))}
                {lowStock.length === 0 && <tr><td colSpan={4} className="text-center text-gray-400 py-6">All stock levels OK</td></tr>}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
}
