using System.Text.Json;
using Microsoft.Data.Sqlite;
using ReqPro.Data;
using ReqPro.Models;

namespace ReqPro.Services;

public static class GrnService
{
    public static List<GrnListItem> List(string? status = null)
    {
        using var conn = Database.OpenConnection();
        using var cmd = conn.CreateCommand();
        cmd.CommandText = @"SELECT g.id, g.grn_number, s.name, g.delivery_date, g.invoice_number, g.status, g.total_amount
            FROM grns g JOIN suppliers s ON g.supplier_id = s.id";
        if (!string.IsNullOrEmpty(status)) { cmd.CommandText += " WHERE g.status = @s"; cmd.Parameters.AddWithValue("@s", status); }
        cmd.CommandText += " ORDER BY g.created_at DESC";
        var list = new List<GrnListItem>();
        using var r = cmd.ExecuteReader();
        while (r.Read())
            list.Add(new GrnListItem { Id = r.GetString(0), GrnNumber = r.GetString(1), SupplierName = r.GetString(2),
                DeliveryDate = r.GetString(3), InvoiceNumber = r.IsDBNull(4) ? null : r.GetString(4),
                Status = r.GetString(5), TotalAmount = r.GetDouble(6) });
        return list;
    }

    public static GrnDetail? GetById(string id)
    {
        using var conn = Database.OpenConnection();
        using var cmd = conn.CreateCommand();
        cmd.CommandText = @"SELECT g.id, g.grn_number, g.supplier_id, s.name, g.delivery_date, g.invoice_number,
            g.status, g.subtotal, g.transport_cost, g.insurance_cost, g.tax_amount, g.total_amount, g.notes
            FROM grns g JOIN suppliers s ON g.supplier_id = s.id WHERE g.id = @id";
        cmd.Parameters.AddWithValue("@id", id);
        using var r = cmd.ExecuteReader();
        if (!r.Read()) return null;
        var detail = new GrnDetail
        {
            Id = r.GetString(0), GrnNumber = r.GetString(1), SupplierId = r.GetString(2), SupplierName = r.GetString(3),
            DeliveryDate = r.GetString(4), InvoiceNumber = r.IsDBNull(5) ? null : r.GetString(5),
            Status = r.GetString(6), Subtotal = r.GetDouble(7), TransportCost = r.GetDouble(8),
            InsuranceCost = r.GetDouble(9), TaxAmount = r.GetDouble(10), TotalAmount = r.GetDouble(11),
            Notes = r.IsDBNull(12) ? null : r.GetString(12),
        };
        r.Close();
        detail.Items = GetLineItems(conn, id);
        detail.QualityIssues = GetQualityIssues(conn, id);
        return detail;
    }

    private static List<GrnLineItem> GetLineItems(SqliteConnection conn, string grnId)
    {
        using var cmd = conn.CreateCommand();
        cmd.CommandText = @"SELECT gi.id, gi.item_id, i.name, i.sku, i.unit, gi.received_quantity, gi.accepted_quantity,
            gi.rejected_quantity, gi.unit_price, gi.landed_cost, gi.batch_number, gi.expiry_date
            FROM grn_items gi JOIN items i ON gi.item_id = i.id WHERE gi.grn_id = @id";
        cmd.Parameters.AddWithValue("@id", grnId);
        var list = new List<GrnLineItem>();
        using var r = cmd.ExecuteReader();
        while (r.Read())
            list.Add(new GrnLineItem { Id = r.GetString(0), ItemId = r.GetString(1), ItemName = r.GetString(2),
                Sku = r.GetString(3), Unit = r.GetString(4), ReceivedQuantity = r.GetDouble(5),
                AcceptedQuantity = r.GetDouble(6), RejectedQuantity = r.GetDouble(7), UnitPrice = r.GetDouble(8),
                LandedCost = r.GetDouble(9), BatchNumber = r.IsDBNull(10) ? null : r.GetString(10),
                ExpiryDate = r.IsDBNull(11) ? null : r.GetString(11) });
        return list;
    }

    private static List<QualityIssue> GetQualityIssues(SqliteConnection conn, string grnId)
    {
        using var cmd = conn.CreateCommand();
        cmd.CommandText = @"SELECT qi.id, i.name, qi.quantity, qi.issue_type, qi.description
            FROM grn_quality_issues qi JOIN items i ON qi.item_id = i.id WHERE qi.grn_id = @id";
        cmd.Parameters.AddWithValue("@id", grnId);
        var list = new List<QualityIssue>();
        using var r = cmd.ExecuteReader();
        while (r.Read())
            list.Add(new QualityIssue { Id = r.GetString(0), ItemName = r.GetString(1), Quantity = r.GetDouble(2),
                IssueType = r.GetString(3), Description = r.IsDBNull(4) ? null : r.GetString(4) });
        return list;
    }

    public static GrnDetail Create(GrnCreateInput input, string userId)
    {
        var id = Guid.NewGuid().ToString();
        var localId = Guid.NewGuid().ToString();
        var grnNumber = Database.NextNumber("GRN", "grns", "grn_number");
        var subtotal = input.Items.Sum(i => i.AcceptedQuantity * i.UnitPrice);
        var total = subtotal + input.TransportCost + input.InsuranceCost + input.TaxAmount;
        var totalAccepted = input.Items.Sum(i => i.AcceptedQuantity);

        using var conn = Database.OpenConnection();
        using var txn = conn.BeginTransaction();
        using (var cmd = conn.CreateCommand())
        {
            cmd.Transaction = txn;
            cmd.CommandText = @"INSERT INTO grns (id, grn_number, supplier_id, delivery_date, invoice_number, status,
                subtotal, transport_cost, insurance_cost, tax_amount, total_amount, notes, created_by, local_id)
                VALUES (@id, @num, @sup, @date, @inv, 'draft', @sub, @tr, @ins, @tax, @tot, @notes, @u, @lid)";
            cmd.Parameters.AddWithValue("@id", id);
            cmd.Parameters.AddWithValue("@num", grnNumber);
            cmd.Parameters.AddWithValue("@sup", input.SupplierId);
            cmd.Parameters.AddWithValue("@date", input.DeliveryDate);
            cmd.Parameters.AddWithValue("@inv", (object?)input.InvoiceNumber ?? DBNull.Value);
            cmd.Parameters.AddWithValue("@sub", subtotal);
            cmd.Parameters.AddWithValue("@tr", input.TransportCost);
            cmd.Parameters.AddWithValue("@ins", input.InsuranceCost);
            cmd.Parameters.AddWithValue("@tax", input.TaxAmount);
            cmd.Parameters.AddWithValue("@tot", total);
            cmd.Parameters.AddWithValue("@notes", (object?)input.Notes ?? DBNull.Value);
            cmd.Parameters.AddWithValue("@u", userId);
            cmd.Parameters.AddWithValue("@lid", localId);
            cmd.ExecuteNonQuery();
        }
        foreach (var item in input.Items)
        {
            var landedShare = totalAccepted > 0 && item.AcceptedQuantity > 0
                ? (input.TransportCost + input.InsuranceCost) * (item.AcceptedQuantity / totalAccepted) / item.AcceptedQuantity : 0;
            using var cmd = conn.CreateCommand();
            cmd.Transaction = txn;
            cmd.CommandText = @"INSERT INTO grn_items (id, grn_id, item_id, received_quantity, accepted_quantity,
                rejected_quantity, unit_price, landed_cost, batch_number, expiry_date)
                VALUES (@id, @gid, @iid, @rq, @aq, @rej, @up, @lc, @bn, @ed)";
            cmd.Parameters.AddWithValue("@id", Guid.NewGuid().ToString());
            cmd.Parameters.AddWithValue("@gid", id);
            cmd.Parameters.AddWithValue("@iid", item.ItemId);
            cmd.Parameters.AddWithValue("@rq", item.ReceivedQuantity);
            cmd.Parameters.AddWithValue("@aq", item.AcceptedQuantity);
            cmd.Parameters.AddWithValue("@rej", item.RejectedQuantity);
            cmd.Parameters.AddWithValue("@up", item.UnitPrice);
            cmd.Parameters.AddWithValue("@lc", item.UnitPrice + landedShare);
            cmd.Parameters.AddWithValue("@bn", (object?)item.BatchNumber ?? DBNull.Value);
            cmd.Parameters.AddWithValue("@ed", (object?)item.ExpiryDate ?? DBNull.Value);
            cmd.ExecuteNonQuery();
        }
        txn.Commit();
        Database.LogAudit(userId, "CREATE", "grn", id);
        Database.EnqueueSync("grn", id, "create", JsonSerializer.Serialize(new { id, grn_number = grnNumber }));
        return GetById(id)!;
    }

    public static void Submit(string id, string userId)
    {
        ExecStatus(id, userId, "draft", "pending_approval", "SUBMIT");
    }

    public static void Approve(string id, string userId)
    {
        using var conn = Database.OpenConnection();
        using var cmd = conn.CreateCommand();
        cmd.CommandText = @"UPDATE grns SET status = 'approved', approved_by = @u, approved_at = datetime('now')
            WHERE id = @id AND status = 'pending_approval'";
        cmd.Parameters.AddWithValue("@u", userId);
        cmd.Parameters.AddWithValue("@id", id);
        cmd.ExecuteNonQuery();
        Database.LogAudit(userId, "APPROVE", "grn", id);
    }

    public static void Reject(string id, string userId, string reason)
    {
        using var conn = Database.OpenConnection();
        using var cmd = conn.CreateCommand();
        cmd.CommandText = @"UPDATE grns SET status = 'rejected', notes = COALESCE(notes || ' | ', '') || @r
            WHERE id = @id AND status = 'pending_approval'";
        cmd.Parameters.AddWithValue("@r", reason);
        cmd.Parameters.AddWithValue("@id", id);
        cmd.ExecuteNonQuery();
        Database.LogAudit(userId, "REJECT", "grn", id);
    }

    public static void Finalize(string id, string userId)
    {
        var grn = GetById(id) ?? throw new InvalidOperationException("GRN not found.");
        if (grn.Status != "approved") throw new InvalidOperationException("GRN must be approved before finalizing.");

        using var conn = Database.OpenConnection();
        using var txn = conn.BeginTransaction();
        using (var cmd = conn.CreateCommand())
        {
            cmd.Transaction = txn;
            cmd.CommandText = @"UPDATE grns SET status = 'finalized', finalized_by = @u, finalized_at = datetime('now') WHERE id = @id";
            cmd.Parameters.AddWithValue("@u", userId);
            cmd.Parameters.AddWithValue("@id", id);
            cmd.ExecuteNonQuery();
        }
        foreach (var item in grn.Items.Where(i => i.AcceptedQuantity > 0))
        {
            using var batch = conn.CreateCommand();
            batch.Transaction = txn;
            batch.CommandText = @"INSERT INTO stock_batches (id, item_id, batch_number, quantity, unit_cost, expiry_date, grn_id)
                VALUES (@id, @iid, @bn, @q, @c, @ed, @gid)";
            batch.Parameters.AddWithValue("@id", Guid.NewGuid().ToString());
            batch.Parameters.AddWithValue("@iid", item.ItemId);
            batch.Parameters.AddWithValue("@bn", (object?)item.BatchNumber ?? DBNull.Value);
            batch.Parameters.AddWithValue("@q", item.AcceptedQuantity);
            batch.Parameters.AddWithValue("@c", item.LandedCost);
            batch.Parameters.AddWithValue("@ed", (object?)item.ExpiryDate ?? DBNull.Value);
            batch.Parameters.AddWithValue("@gid", id);
            batch.ExecuteNonQuery();

            using var stock = conn.CreateCommand();
            stock.Transaction = txn;
            stock.CommandText = @"INSERT INTO stock_levels (item_id, quantity, last_updated) VALUES (@i, @q, datetime('now'))
                ON CONFLICT(item_id) DO UPDATE SET quantity = quantity + @q, last_updated = datetime('now')";
            stock.Parameters.AddWithValue("@i", item.ItemId);
            stock.Parameters.AddWithValue("@q", item.AcceptedQuantity);
            stock.ExecuteNonQuery();

            using var move = conn.CreateCommand();
            move.Transaction = txn;
            move.CommandText = @"INSERT INTO stock_movements (id, item_id, movement_type, reference_type, reference_id,
                quantity, unit_cost, balance_after, created_by)
                VALUES (@id, @i, 'receive', 'grn', @ref, @q, @c, (SELECT quantity FROM stock_levels WHERE item_id = @i), @u)";
            move.Parameters.AddWithValue("@id", Guid.NewGuid().ToString());
            move.Parameters.AddWithValue("@i", item.ItemId);
            move.Parameters.AddWithValue("@ref", id);
            move.Parameters.AddWithValue("@q", item.AcceptedQuantity);
            move.Parameters.AddWithValue("@c", item.LandedCost);
            move.Parameters.AddWithValue("@u", userId);
            move.ExecuteNonQuery();
        }
        txn.Commit();

        AccountingService.PostJournal(new JournalPostInput
        {
            EntryDate = DateTime.Now.ToString("yyyy-MM-dd"),
            Description = $"GRN Stock Receipt - {grn.GrnNumber}",
            ReferenceType = "grn",
            ReferenceId = id,
            Lines = new List<JournalLineInput>
            {
                new() { AccountCode = "1300", AccountName = "Inventory - Store", Debit = grn.TotalAmount },
                new() { AccountCode = "2100", AccountName = "Accounts Payable", Credit = grn.TotalAmount },
            }
        }, userId);

        Database.LogAudit(userId, "FINALIZE", "grn", id);
        Database.EnqueueSync("grn", id, "update", JsonSerializer.Serialize(new { id, status = "finalized" }));
    }

    public static void AddQualityIssue(string grnId, string itemId, double quantity, string issueType, string? description, string userId)
    {
        using var conn = Database.OpenConnection();
        using var cmd = conn.CreateCommand();
        cmd.CommandText = @"INSERT INTO grn_quality_issues (id, grn_id, item_id, quantity, issue_type, description, recorded_by)
            VALUES (@id, @gid, @iid, @q, @t, @d, @u)";
        cmd.Parameters.AddWithValue("@id", Guid.NewGuid().ToString());
        cmd.Parameters.AddWithValue("@gid", grnId);
        cmd.Parameters.AddWithValue("@iid", itemId);
        cmd.Parameters.AddWithValue("@q", quantity);
        cmd.Parameters.AddWithValue("@t", issueType);
        cmd.Parameters.AddWithValue("@d", (object?)description ?? DBNull.Value);
        cmd.Parameters.AddWithValue("@u", userId);
        cmd.ExecuteNonQuery();
        Database.LogAudit(userId, "CREATE", "quality_issue", grnId);
    }

    private static void ExecStatus(string id, string userId, string from, string to, string action)
    {
        using var conn = Database.OpenConnection();
        using var cmd = conn.CreateCommand();
        cmd.CommandText = $"UPDATE grns SET status = @to, updated_at = datetime('now') WHERE id = @id AND status = @from";
        cmd.Parameters.AddWithValue("@to", to);
        cmd.Parameters.AddWithValue("@id", id);
        cmd.Parameters.AddWithValue("@from", from);
        cmd.ExecuteNonQuery();
        Database.LogAudit(userId, action, "grn", id);
    }
}

public static class SupplierService
{
    public static List<Supplier> List()
    {
        using var conn = Database.OpenConnection();
        using var cmd = conn.CreateCommand();
        cmd.CommandText = @"SELECT id, code, name, contact_person, phone, email, tax_pin, payment_terms
            FROM suppliers WHERE active = 1 ORDER BY name";
        var list = new List<Supplier>();
        using var r = cmd.ExecuteReader();
        while (r.Read())
            list.Add(new Supplier { Id = r.GetString(0), Code = r.GetString(1), Name = r.GetString(2),
                ContactPerson = r.IsDBNull(3) ? null : r.GetString(3), Phone = r.IsDBNull(4) ? null : r.GetString(4),
                Email = r.IsDBNull(5) ? null : r.GetString(5), TaxPin = r.IsDBNull(6) ? null : r.GetString(6),
                PaymentTerms = r.GetString(7) });
        return list;
    }

    public static Supplier Create(string code, string name, string? contact, string? phone, string? email, string? taxPin, string terms, string userId)
    {
        var id = Guid.NewGuid().ToString();
        using var conn = Database.OpenConnection();
        using var cmd = conn.CreateCommand();
        cmd.CommandText = @"INSERT INTO suppliers (id, code, name, contact_person, phone, email, tax_pin, payment_terms)
            VALUES (@id, @c, @n, @cp, @p, @e, @t, @terms)";
        cmd.Parameters.AddWithValue("@id", id);
        cmd.Parameters.AddWithValue("@c", code);
        cmd.Parameters.AddWithValue("@n", name);
        cmd.Parameters.AddWithValue("@cp", (object?)contact ?? DBNull.Value);
        cmd.Parameters.AddWithValue("@p", (object?)phone ?? DBNull.Value);
        cmd.Parameters.AddWithValue("@e", (object?)email ?? DBNull.Value);
        cmd.Parameters.AddWithValue("@t", (object?)taxPin ?? DBNull.Value);
        cmd.Parameters.AddWithValue("@terms", terms);
        cmd.ExecuteNonQuery();
        Database.LogAudit(userId, "CREATE", "supplier", id);
        return List().First(s => s.Id == id);
    }
}

public static class CostCentreService
{
    public static List<CostCentre> List()
    {
        using var conn = Database.OpenConnection();
        using var cmd = conn.CreateCommand();
        cmd.CommandText = "SELECT id, code, name, monthly_budget FROM cost_centres WHERE active = 1 ORDER BY name";
        var list = new List<CostCentre>();
        using var r = cmd.ExecuteReader();
        while (r.Read())
            list.Add(new CostCentre { Id = r.GetString(0), Code = r.GetString(1), Name = r.GetString(2), MonthlyBudget = r.GetDouble(3) });
        return list;
    }
}
