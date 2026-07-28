using System.Data;
using Microsoft.Data.Sqlite;
using ReqPro.Data;
using ReqPro.Models;

namespace ReqPro.Services;

public static class ReportService
{
    public static DashboardStats GetDashboardStats()
    {
        using var conn = Database.OpenConnection();
        return new DashboardStats
        {
            PendingGRNs = ScalarInt(conn, "SELECT COUNT(*) FROM grns WHERE status = 'pending_approval'"),
            PendingRequisitions = ScalarInt(conn, "SELECT COUNT(*) FROM requisitions WHERE status = 'pending'"),
            LowStockItems = ScalarInt(conn, @"SELECT COUNT(*) FROM items i LEFT JOIN stock_levels sl ON i.id = sl.item_id
                WHERE i.active = 1 AND COALESCE(sl.quantity, 0) <= i.reorder_level"),
            TotalStockValue = ScalarDouble(conn, @"SELECT COALESCE(SUM(COALESCE(sl.quantity,0)*i.unit_cost),0)
                FROM items i LEFT JOIN stock_levels sl ON i.id = sl.item_id WHERE i.active = 1"),
            PendingSync = ScalarInt(conn, "SELECT COUNT(*) FROM sync_queue WHERE status = 'pending'"),
            TodayIssues = ScalarInt(conn, "SELECT COUNT(*) FROM stock_issues WHERE issue_date = date('now')"),
            MonthConsumption = ScalarDouble(conn, @"SELECT COALESCE(SUM(jl.debit),0) FROM journal_lines jl
                JOIN journal_entries je ON jl.journal_entry_id = je.id
                WHERE jl.debit > 0 AND jl.cost_centre_id IS NOT NULL
                AND strftime('%Y-%m', je.entry_date) = strftime('%Y-%m','now')"),
        };
    }

    public static List<ReportDefinition> GetReportDefinitions() => new()
    {
        new() { Id = "grnRegister", Title = "Goods Received Register", Description = "All GRNs by date, supplier, value" },
        new() { Id = "reqSummary", Title = "Requisition Summary", Description = "Issues by department and date" },
        new() { Id = "variance", Title = "Actual vs Issued Variance", Description = "Issued vs actual consumption" },
        new() { Id = "supplierPerf", Title = "Supplier Performance", Description = "Delivery and quality metrics" },
        new() { Id = "stockAging", Title = "Stock Aging Report", Description = "Slow-moving and near-expiry items" },
        new() { Id = "budgetVariance", Title = "Cost Centre Consumption", Description = "Monthly budget comparison" },
        new() { Id = "auditTrail", Title = "Audit Trail", Description = "All transactions with user/timestamp" },
        new() { Id = "stockValuation", Title = "Stock Valuation", Description = "Current inventory value by item" },
    };

    public static DataView RunReport(string reportId)
    {
        using var conn = Database.OpenConnection();
        using var cmd = conn.CreateCommand();
        cmd.CommandText = reportId switch
        {
            "grnRegister" => @"SELECT g.grn_number, g.delivery_date, s.name as supplier, g.invoice_number, g.status, g.total_amount
                FROM grns g JOIN suppliers s ON g.supplier_id = s.id ORDER BY g.delivery_date DESC",
            "reqSummary" => @"SELECT r.req_number, r.request_date, cc.name as cost_centre, r.status,
                COUNT(ri.id) as items, SUM(ri.issued_quantity * ri.unit_cost) as issued_value
                FROM requisitions r JOIN cost_centres cc ON r.cost_centre_id = cc.id
                LEFT JOIN requisition_items ri ON r.id = ri.requisition_id GROUP BY r.id ORDER BY r.request_date DESC",
            "variance" => @"SELECT r.req_number, cc.name as cost_centre, i.name as item, ri.issued_quantity, ri.actual_quantity,
                CASE WHEN ri.issued_quantity > 0 THEN ROUND(((ri.issued_quantity - COALESCE(ri.actual_quantity, ri.issued_quantity)) / ri.issued_quantity)*100, 2) ELSE 0 END as variance_pct
                FROM requisition_items ri JOIN requisitions r ON ri.requisition_id = r.id
                JOIN cost_centres cc ON r.cost_centre_id = cc.id JOIN items i ON ri.item_id = i.id
                WHERE ri.issued_quantity > 0 ORDER BY variance_pct DESC",
            "supplierPerf" => @"SELECT s.name, s.code, COUNT(g.id) as deliveries, SUM(g.total_amount) as total_value,
                COUNT(qi.id) as quality_issues FROM suppliers s
                LEFT JOIN grns g ON s.id = g.supplier_id LEFT JOIN grn_quality_issues qi ON g.id = qi.grn_id
                WHERE s.active = 1 GROUP BY s.id ORDER BY total_value DESC",
            "stockAging" => @"SELECT i.name, sb.batch_number, sb.quantity,
                CAST(julianday('now')-julianday(sb.received_date) AS INTEGER) as days_in_stock,
                CASE WHEN sb.expiry_date IS NOT NULL THEN CAST(julianday(sb.expiry_date)-julianday('now') AS INTEGER) ELSE NULL END as days_to_expiry
                FROM stock_batches sb JOIN items i ON sb.item_id = i.id WHERE sb.quantity > 0 ORDER BY days_in_stock DESC",
            "budgetVariance" => @"SELECT cc.name, cc.monthly_budget, COALESCE(SUM(jl.debit),0) as actual,
                cc.monthly_budget - COALESCE(SUM(jl.debit),0) as variance FROM cost_centres cc
                LEFT JOIN journal_lines jl ON jl.cost_centre_id = cc.id AND jl.debit > 0
                AND strftime('%Y-%m', (SELECT entry_date FROM journal_entries WHERE id = jl.journal_entry_id)) = strftime('%Y-%m','now')
                WHERE cc.active = 1 GROUP BY cc.id",
            "auditTrail" => @"SELECT a.created_at, u.full_name as user, a.action, a.entity_type, a.entity_id
                FROM audit_log a LEFT JOIN users u ON a.user_id = u.id ORDER BY a.created_at DESC LIMIT 500",
            "stockValuation" => @"SELECT i.sku, i.name, i.category, COALESCE(sl.quantity,0) as qty, i.unit_cost,
                COALESCE(sl.quantity,0)*i.unit_cost as total_value FROM items i
                LEFT JOIN stock_levels sl ON i.id = sl.item_id WHERE i.active = 1 AND COALESCE(sl.quantity,0) > 0 ORDER BY total_value DESC",
            _ => "SELECT 'Unknown report' as message",
        };
        var table = new DataTable();
        using var reader = cmd.ExecuteReader();
        table.Load(reader);
        return table.DefaultView;
    }

    private static int ScalarInt(SqliteConnection conn, string sql)
    {
        using var cmd = conn.CreateCommand(); cmd.CommandText = sql; return Convert.ToInt32(cmd.ExecuteScalar());
    }

    private static double ScalarDouble(SqliteConnection conn, string sql)
    {
        using var cmd = conn.CreateCommand(); cmd.CommandText = sql; return Convert.ToDouble(cmd.ExecuteScalar());
    }
}
