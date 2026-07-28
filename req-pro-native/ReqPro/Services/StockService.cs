using Microsoft.Data.Sqlite;
using ReqPro.Data;
using ReqPro.Models;

namespace ReqPro.Services;

public static class StockService
{
    public static List<StockItem> List(bool lowStockOnly = false)
    {
        using var conn = Database.OpenConnection();
        using var cmd = conn.CreateCommand();
        cmd.CommandText = @"SELECT i.id, i.sku, i.name, i.category, i.unit, COALESCE(sl.quantity,0), i.reorder_level, i.unit_cost
            FROM items i LEFT JOIN stock_levels sl ON i.id = sl.item_id WHERE i.active = 1";
        if (lowStockOnly) cmd.CommandText += " AND COALESCE(sl.quantity,0) <= i.reorder_level";
        cmd.CommandText += " ORDER BY i.name";
        var list = new List<StockItem>();
        using var r = cmd.ExecuteReader();
        while (r.Read())
        {
            var qty = r.GetDouble(5);
            var reorder = r.GetDouble(6);
            list.Add(new StockItem { Id = r.GetString(0), Sku = r.GetString(1), Name = r.GetString(2),
                Category = r.GetString(3), Unit = r.GetString(4), StockQuantity = qty, ReorderLevel = reorder,
                UnitCost = r.GetDouble(7), IsLowStock = qty <= reorder });
        }
        return list;
    }

    public static List<StockValuationItem> GetValuation()
    {
        using var conn = Database.OpenConnection();
        using var cmd = conn.CreateCommand();
        cmd.CommandText = @"SELECT i.sku, i.name, i.category, COALESCE(sl.quantity,0), i.unit_cost,
            COALESCE(sl.quantity,0)*i.unit_cost FROM items i LEFT JOIN stock_levels sl ON i.id = sl.item_id
            WHERE i.active = 1 AND COALESCE(sl.quantity,0) > 0 ORDER BY 6 DESC";
        var list = new List<StockValuationItem>();
        using var r = cmd.ExecuteReader();
        while (r.Read())
            list.Add(new StockValuationItem { Sku = r.GetString(0), Name = r.GetString(1), Category = r.GetString(2),
                Quantity = r.GetDouble(3), UnitCost = r.GetDouble(4), TotalValue = r.GetDouble(5) });
        return list;
    }

    public static List<StockAgingItem> GetAging()
    {
        using var conn = Database.OpenConnection();
        using var cmd = conn.CreateCommand();
        cmd.CommandText = @"SELECT i.name, sb.batch_number, sb.quantity,
            CAST(julianday('now') - julianday(sb.received_date) AS INTEGER),
            CASE WHEN sb.expiry_date IS NOT NULL THEN CAST(julianday(sb.expiry_date) - julianday('now') AS INTEGER) ELSE NULL END
            FROM stock_batches sb JOIN items i ON sb.item_id = i.id WHERE sb.quantity > 0 ORDER BY 4 DESC";
        var list = new List<StockAgingItem>();
        using var r = cmd.ExecuteReader();
        while (r.Read())
            list.Add(new StockAgingItem { ItemName = r.GetString(0), BatchNumber = r.IsDBNull(1) ? null : r.GetString(1),
                Quantity = r.GetDouble(2), DaysInStock = r.GetInt32(3), DaysToExpiry = r.IsDBNull(4) ? null : r.GetInt32(4) });
        return list;
    }

    public static void CreateAdjustment(string itemId, string adjustmentType, double quantity, string reason, string userId)
    {
        var adjNumber = Database.NextNumber("ADJ", "stock_adjustments", "adjustment_number");
        using var conn = Database.OpenConnection();
        using var cmd = conn.CreateCommand();
        cmd.CommandText = @"INSERT INTO stock_adjustments (id, adjustment_number, item_id, adjustment_type, quantity, reason, created_by, status)
            VALUES (@id, @num, @i, @t, @q, @r, @u, 'pending')";
        cmd.Parameters.AddWithValue("@id", Guid.NewGuid().ToString());
        cmd.Parameters.AddWithValue("@num", adjNumber);
        cmd.Parameters.AddWithValue("@i", itemId);
        cmd.Parameters.AddWithValue("@t", adjustmentType);
        cmd.Parameters.AddWithValue("@q", quantity);
        cmd.Parameters.AddWithValue("@r", reason);
        cmd.Parameters.AddWithValue("@u", userId);
        cmd.ExecuteNonQuery();
        Database.LogAudit(userId, "CREATE", "stock_adjustment", adjNumber);
    }

    public static void ApproveAdjustment(string adjustmentId, string userId)
    {
        using var conn = Database.OpenConnection();
        using var get = conn.CreateCommand();
        get.CommandText = "SELECT item_id, quantity FROM stock_adjustments WHERE id = @id AND status = 'pending'";
        get.Parameters.AddWithValue("@id", adjustmentId);
        using var r = get.ExecuteReader();
        if (!r.Read()) throw new InvalidOperationException("Adjustment not found.");
        var itemId = r.GetString(0);
        var qty = r.GetDouble(1);
        r.Close();

        using var txn = conn.BeginTransaction();
        using (var cmd = conn.CreateCommand())
        {
            cmd.Transaction = txn;
            cmd.CommandText = "UPDATE stock_adjustments SET status = 'approved', approved_by = @u WHERE id = @id";
            cmd.Parameters.AddWithValue("@u", userId);
            cmd.Parameters.AddWithValue("@id", adjustmentId);
            cmd.ExecuteNonQuery();
        }
        using (var stock = conn.CreateCommand())
        {
            stock.Transaction = txn;
            stock.CommandText = @"INSERT INTO stock_levels (item_id, quantity) VALUES (@i, @q)
                ON CONFLICT(item_id) DO UPDATE SET quantity = quantity + @q";
            stock.Parameters.AddWithValue("@i", itemId);
            stock.Parameters.AddWithValue("@q", qty);
            stock.ExecuteNonQuery();
        }
        txn.Commit();
        Database.LogAudit(userId, "APPROVE", "stock_adjustment", adjustmentId);
    }

    public static List<StockAdjustmentRow> GetPendingAdjustments()
    {
        using var conn = Database.OpenConnection();
        using var cmd = conn.CreateCommand();
        cmd.CommandText = @"SELECT sa.id, sa.adjustment_number, i.name, sa.adjustment_type, sa.quantity, sa.reason, sa.status
            FROM stock_adjustments sa JOIN items i ON sa.item_id = i.id ORDER BY sa.created_at DESC LIMIT 50";
        var list = new List<StockAdjustmentRow>();
        using var r = cmd.ExecuteReader();
        while (r.Read())
            list.Add(new StockAdjustmentRow { Id = r.GetString(0), Number = r.GetString(1), ItemName = r.GetString(2),
                Type = r.GetString(3), Quantity = r.GetDouble(4), Reason = r.GetString(5), Status = r.GetString(6) });
        return list;
    }

    public static StockItem? CreateItem(string sku, string name, string category, string unit, double reorder, double cost, string userId)
    {
        var id = Guid.NewGuid().ToString();
        using var conn = Database.OpenConnection();
        using var txn = conn.BeginTransaction();
        using (var cmd = conn.CreateCommand())
        {
            cmd.Transaction = txn;
            cmd.CommandText = @"INSERT INTO items (id, sku, name, category, unit, reorder_level, unit_cost)
                VALUES (@id, @s, @n, @c, @u, @r, @cost)";
            cmd.Parameters.AddWithValue("@id", id);
            cmd.Parameters.AddWithValue("@s", sku);
            cmd.Parameters.AddWithValue("@n", name);
            cmd.Parameters.AddWithValue("@c", category);
            cmd.Parameters.AddWithValue("@u", unit);
            cmd.Parameters.AddWithValue("@r", reorder);
            cmd.Parameters.AddWithValue("@cost", cost);
            cmd.ExecuteNonQuery();
        }
        using (var stock = conn.CreateCommand())
        {
            stock.Transaction = txn;
            stock.CommandText = "INSERT INTO stock_levels (item_id, quantity) VALUES (@id, 0)";
            stock.Parameters.AddWithValue("@id", id);
            stock.ExecuteNonQuery();
        }
        txn.Commit();
        Database.LogAudit(userId, "CREATE", "item", id);
        return List().FirstOrDefault(i => i.Id == id);
    }
}
