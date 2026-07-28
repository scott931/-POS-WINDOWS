using System.Text.Json;
using Microsoft.Data.Sqlite;
using ReqPro.Data;
using ReqPro.Models;

namespace ReqPro.Services;

public static class RequisitionService
{
    public static List<RequisitionListItem> List(string? status = null)
    {
        using var conn = Database.OpenConnection();
        using var cmd = conn.CreateCommand();
        cmd.CommandText = @"SELECT r.id, r.req_number, cc.name, r.request_date, r.status, r.purpose
            FROM requisitions r JOIN cost_centres cc ON r.cost_centre_id = cc.id";
        if (!string.IsNullOrEmpty(status)) { cmd.CommandText += " WHERE r.status = @s"; cmd.Parameters.AddWithValue("@s", status); }
        cmd.CommandText += " ORDER BY r.created_at DESC";
        var list = new List<RequisitionListItem>();
        using var r = cmd.ExecuteReader();
        while (r.Read())
            list.Add(new RequisitionListItem { Id = r.GetString(0), ReqNumber = r.GetString(1), CostCentreName = r.GetString(2),
                RequestDate = r.GetString(3), Status = r.GetString(4), Purpose = r.IsDBNull(5) ? null : r.GetString(5) });
        return list;
    }

    public static RequisitionDetail? GetById(string id)
    {
        using var conn = Database.OpenConnection();
        using var cmd = conn.CreateCommand();
        cmd.CommandText = @"SELECT r.id, r.req_number, r.cost_centre_id, cc.name, cc.monthly_budget, r.status, r.purpose, r.required_date
            FROM requisitions r JOIN cost_centres cc ON r.cost_centre_id = cc.id WHERE r.id = @id";
        cmd.Parameters.AddWithValue("@id", id);
        using var r = cmd.ExecuteReader();
        if (!r.Read()) return null;
        var detail = new RequisitionDetail
        {
            Id = r.GetString(0), ReqNumber = r.GetString(1), CostCentreId = r.GetString(2),
            CostCentreName = r.GetString(3), MonthlyBudget = r.GetDouble(4), Status = r.GetString(5),
            Purpose = r.IsDBNull(6) ? null : r.GetString(6), RequiredDate = r.IsDBNull(7) ? null : r.GetString(7),
        };
        r.Close();
        detail.Items = GetItems(conn, id);
        return detail;
    }

    private static List<RequisitionLineItem> GetItems(SqliteConnection conn, string reqId)
    {
        using var cmd = conn.CreateCommand();
        cmd.CommandText = @"SELECT ri.id, ri.item_id, i.name, i.sku, i.unit, ri.requested_quantity, ri.approved_quantity,
            ri.issued_quantity, ri.actual_quantity, ri.returned_quantity, ri.unit_cost, COALESCE(sl.quantity, 0)
            FROM requisition_items ri JOIN items i ON ri.item_id = i.id
            LEFT JOIN stock_levels sl ON ri.item_id = sl.item_id WHERE ri.requisition_id = @id";
        cmd.Parameters.AddWithValue("@id", reqId);
        var list = new List<RequisitionLineItem>();
        using var r = cmd.ExecuteReader();
        while (r.Read())
            list.Add(new RequisitionLineItem
            {
                Id = r.GetString(0), ItemId = r.GetString(1), ItemName = r.GetString(2), Sku = r.GetString(3),
                Unit = r.GetString(4), RequestedQuantity = r.GetDouble(5),
                ApprovedQuantity = r.IsDBNull(6) ? null : r.GetDouble(6), IssuedQuantity = r.GetDouble(7),
                ActualQuantity = r.IsDBNull(8) ? null : r.GetDouble(8), ReturnedQuantity = r.GetDouble(9),
                UnitCost = r.GetDouble(10), AvailableStock = r.GetDouble(11),
            });
        return list;
    }

    public static RequisitionDetail Create(RequisitionCreateInput input, string userId)
    {
        var id = Guid.NewGuid().ToString();
        var localId = Guid.NewGuid().ToString();
        var reqNumber = Database.NextNumber("REQ", "requisitions", "req_number");
        using var conn = Database.OpenConnection();
        using var txn = conn.BeginTransaction();
        using (var cmd = conn.CreateCommand())
        {
            cmd.Transaction = txn;
            cmd.CommandText = @"INSERT INTO requisitions (id, req_number, cost_centre_id, request_date, required_date,
                status, purpose, requested_by, local_id) VALUES (@id, @num, @cc, @rd, @reqd, 'pending', @p, @u, @lid)";
            cmd.Parameters.AddWithValue("@id", id);
            cmd.Parameters.AddWithValue("@num", reqNumber);
            cmd.Parameters.AddWithValue("@cc", input.CostCentreId);
            cmd.Parameters.AddWithValue("@rd", input.RequestDate);
            cmd.Parameters.AddWithValue("@reqd", (object?)input.RequiredDate ?? DBNull.Value);
            cmd.Parameters.AddWithValue("@p", (object?)input.Purpose ?? DBNull.Value);
            cmd.Parameters.AddWithValue("@u", userId);
            cmd.Parameters.AddWithValue("@lid", localId);
            cmd.ExecuteNonQuery();
        }
        foreach (var item in input.Items)
        {
            using var cmd = conn.CreateCommand();
            cmd.Transaction = txn;
            cmd.CommandText = @"INSERT INTO requisition_items (id, requisition_id, item_id, requested_quantity)
                VALUES (@id, @rid, @iid, @q)";
            cmd.Parameters.AddWithValue("@id", Guid.NewGuid().ToString());
            cmd.Parameters.AddWithValue("@rid", id);
            cmd.Parameters.AddWithValue("@iid", item.ItemId);
            cmd.Parameters.AddWithValue("@q", item.RequestedQuantity);
            cmd.ExecuteNonQuery();
        }
        txn.Commit();
        Database.LogAudit(userId, "CREATE", "requisition", id);
        Database.EnqueueSync("requisition", id, "create", JsonSerializer.Serialize(new { id, req_number = reqNumber }));
        return GetById(id)!;
    }

    public static void Approve(string id, string userId)
    {
        var req = GetById(id) ?? throw new InvalidOperationException("Requisition not found.");
        using var conn = Database.OpenConnection();
        using var txn = conn.BeginTransaction();
        using (var cmd = conn.CreateCommand())
        {
            cmd.Transaction = txn;
            cmd.CommandText = @"UPDATE requisitions SET status = 'approved', approved_by = @u, approved_at = datetime('now')
                WHERE id = @id AND status = 'pending'";
            cmd.Parameters.AddWithValue("@u", userId);
            cmd.Parameters.AddWithValue("@id", id);
            cmd.ExecuteNonQuery();
        }
        foreach (var item in req.Items)
        {
            var approvedQty = Math.Min(item.RequestedQuantity, item.AvailableStock);
            using var cmd = conn.CreateCommand();
            cmd.Transaction = txn;
            cmd.CommandText = "UPDATE requisition_items SET approved_quantity = @aq, unit_cost = @uc WHERE id = @id";
            cmd.Parameters.AddWithValue("@aq", approvedQty);
            cmd.Parameters.AddWithValue("@uc", item.UnitCost > 0 ? item.UnitCost : GetItemCost(conn, item.ItemId));
            cmd.Parameters.AddWithValue("@id", item.Id);
            cmd.ExecuteNonQuery();
        }
        txn.Commit();
        Database.LogAudit(userId, "APPROVE", "requisition", id);
    }

    public static void Reject(string id, string userId, string reason)
    {
        using var conn = Database.OpenConnection();
        using var cmd = conn.CreateCommand();
        cmd.CommandText = @"UPDATE requisitions SET status = 'rejected', rejection_reason = @r WHERE id = @id AND status = 'pending'";
        cmd.Parameters.AddWithValue("@r", reason);
        cmd.Parameters.AddWithValue("@id", id);
        cmd.ExecuteNonQuery();
        Database.LogAudit(userId, "REJECT", "requisition", id);
    }

    public static void IssueStock(string requisitionId, string userId)
    {
        var req = GetById(requisitionId) ?? throw new InvalidOperationException("Requisition not found.");
        var issueId = Guid.NewGuid().ToString();
        var localId = Guid.NewGuid().ToString();
        var issueNumber = Database.NextNumber("ISS", "stock_issues", "issue_number");
        double totalCost = 0;

        using var conn = Database.OpenConnection();
        using var txn = conn.BeginTransaction();
        using (var cmd = conn.CreateCommand())
        {
            cmd.Transaction = txn;
            cmd.CommandText = @"INSERT INTO stock_issues (id, issue_number, requisition_id, cost_centre_id, issue_date, issued_by, local_id)
                VALUES (@id, @num, @rid, @cc, date('now'), @u, @lid)";
            cmd.Parameters.AddWithValue("@id", issueId);
            cmd.Parameters.AddWithValue("@num", issueNumber);
            cmd.Parameters.AddWithValue("@rid", requisitionId);
            cmd.Parameters.AddWithValue("@cc", req.CostCentreId);
            cmd.Parameters.AddWithValue("@u", userId);
            cmd.Parameters.AddWithValue("@lid", localId);
            cmd.ExecuteNonQuery();
        }

        foreach (var item in req.Items)
        {
            var qty = (item.ApprovedQuantity ?? 0) - item.IssuedQuantity;
            if (qty <= 0) continue;
            if (item.AvailableStock < qty) throw new InvalidOperationException($"Insufficient stock for {item.ItemName}");

            using var stock = conn.CreateCommand();
            stock.Transaction = txn;
            stock.CommandText = "UPDATE stock_levels SET quantity = quantity - @q WHERE item_id = @i";
            stock.Parameters.AddWithValue("@q", qty);
            stock.Parameters.AddWithValue("@i", item.ItemId);
            stock.ExecuteNonQuery();

            using var ri = conn.CreateCommand();
            ri.Transaction = txn;
            ri.CommandText = "UPDATE requisition_items SET issued_quantity = issued_quantity + @q WHERE id = @id";
            ri.Parameters.AddWithValue("@q", qty);
            ri.Parameters.AddWithValue("@id", item.Id);
            ri.ExecuteNonQuery();

            using var si = conn.CreateCommand();
            si.Transaction = txn;
            si.CommandText = @"INSERT INTO stock_issue_items (id, issue_id, item_id, quantity, unit_cost)
                VALUES (@id, @iid, @item, @q, @c)";
            si.Parameters.AddWithValue("@id", Guid.NewGuid().ToString());
            si.Parameters.AddWithValue("@iid", issueId);
            si.Parameters.AddWithValue("@item", item.ItemId);
            si.Parameters.AddWithValue("@q", qty);
            si.Parameters.AddWithValue("@c", item.UnitCost);
            si.ExecuteNonQuery();

            using var move = conn.CreateCommand();
            move.Transaction = txn;
            move.CommandText = @"INSERT INTO stock_movements (id, item_id, movement_type, reference_type, reference_id,
                quantity, unit_cost, balance_after, cost_centre_id, created_by)
                VALUES (@id, @i, 'issue', 'stock_issue', @ref, @q, @c, (SELECT quantity FROM stock_levels WHERE item_id = @i), @cc, @u)";
            move.Parameters.AddWithValue("@id", Guid.NewGuid().ToString());
            move.Parameters.AddWithValue("@i", item.ItemId);
            move.Parameters.AddWithValue("@ref", issueId);
            move.Parameters.AddWithValue("@q", -qty);
            move.Parameters.AddWithValue("@c", item.UnitCost);
            move.Parameters.AddWithValue("@cc", req.CostCentreId);
            move.Parameters.AddWithValue("@u", userId);
            move.ExecuteNonQuery();

            totalCost += qty * item.UnitCost;
        }

        using (var status = conn.CreateCommand())
        {
            status.Transaction = txn;
            status.CommandText = @"UPDATE requisitions SET status = CASE
                WHEN EXISTS (SELECT 1 FROM requisition_items WHERE requisition_id = @id AND COALESCE(approved_quantity,0) > issued_quantity)
                THEN 'partially_issued' ELSE 'issued' END WHERE id = @id";
            status.Parameters.AddWithValue("@id", requisitionId);
            status.ExecuteNonQuery();
        }
        txn.Commit();

        var cc = CostCentreService.List().First(c => c.Id == req.CostCentreId);
        AccountingService.PostJournal(new JournalPostInput
        {
            EntryDate = DateTime.Now.ToString("yyyy-MM-dd"),
            Description = $"Stock Issue to {cc.Name} - {req.ReqNumber}",
            ReferenceType = "stock_issue",
            ReferenceId = issueId,
            Lines = new List<JournalLineInput>
            {
                new() { AccountCode = cc.Code, AccountName = $"{cc.Name} Cost Centre", Debit = totalCost, CostCentreId = req.CostCentreId },
                new() { AccountCode = "1300", AccountName = "Inventory - Store", Credit = totalCost },
            }
        }, userId);

        Database.LogAudit(userId, "ISSUE", "stock_issue", issueId);
        Database.EnqueueSync("stock_issue", issueId, "create", JsonSerializer.Serialize(new { id = issueId, issue_number = issueNumber }));
    }

    public static void RecordActual(string requisitionItemId, double actualQty, string userId)
    {
        using var conn = Database.OpenConnection();
        using var cmd = conn.CreateCommand();
        cmd.CommandText = "UPDATE requisition_items SET actual_quantity = @q WHERE id = @id";
        cmd.Parameters.AddWithValue("@q", actualQty);
        cmd.Parameters.AddWithValue("@id", requisitionItemId);
        cmd.ExecuteNonQuery();
        Database.LogAudit(userId, "UPDATE", "requisition_item", requisitionItemId);
    }

    public static void ReturnToStore(string requisitionItemId, double quantity, string userId)
    {
        using var conn = Database.OpenConnection();
        using var get = conn.CreateCommand();
        get.CommandText = @"SELECT ri.item_id, ri.unit_cost, r.cost_centre_id FROM requisition_items ri
            JOIN requisitions r ON ri.requisition_id = r.id WHERE ri.id = @id";
        get.Parameters.AddWithValue("@id", requisitionItemId);
        using var r = get.ExecuteReader();
        if (!r.Read()) return;
        var itemId = r.GetString(0);
        var unitCost = r.GetDouble(1);
        var ccId = r.GetString(2);
        r.Close();

        using var txn = conn.BeginTransaction();
        using (var cmd = conn.CreateCommand())
        {
            cmd.Transaction = txn;
            cmd.CommandText = "UPDATE requisition_items SET returned_quantity = returned_quantity + @q WHERE id = @id";
            cmd.Parameters.AddWithValue("@q", quantity);
            cmd.Parameters.AddWithValue("@id", requisitionItemId);
            cmd.ExecuteNonQuery();
        }
        using (var stock = conn.CreateCommand())
        {
            stock.Transaction = txn;
            stock.CommandText = "UPDATE stock_levels SET quantity = quantity + @q WHERE item_id = @i";
            stock.Parameters.AddWithValue("@q", quantity);
            stock.Parameters.AddWithValue("@i", itemId);
            stock.ExecuteNonQuery();
        }
        using (var move = conn.CreateCommand())
        {
            move.Transaction = txn;
            move.CommandText = @"INSERT INTO stock_movements (id, item_id, movement_type, reference_type, reference_id,
                quantity, unit_cost, balance_after, cost_centre_id, created_by)
                VALUES (@id, @i, 'return', 'requisition_item', @ref, @q, @c, (SELECT quantity FROM stock_levels WHERE item_id = @i), @cc, @u)";
            move.Parameters.AddWithValue("@id", Guid.NewGuid().ToString());
            move.Parameters.AddWithValue("@i", itemId);
            move.Parameters.AddWithValue("@ref", requisitionItemId);
            move.Parameters.AddWithValue("@q", quantity);
            move.Parameters.AddWithValue("@c", unitCost);
            move.Parameters.AddWithValue("@cc", ccId);
            move.Parameters.AddWithValue("@u", userId);
            move.ExecuteNonQuery();
        }
        txn.Commit();
        Database.LogAudit(userId, "RETURN", "requisition_item", requisitionItemId);
    }

    private static double GetItemCost(SqliteConnection conn, string itemId)
    {
        using var cmd = conn.CreateCommand();
        cmd.CommandText = "SELECT unit_cost FROM items WHERE id = @id";
        cmd.Parameters.AddWithValue("@id", itemId);
        return Convert.ToDouble(cmd.ExecuteScalar());
    }
}
