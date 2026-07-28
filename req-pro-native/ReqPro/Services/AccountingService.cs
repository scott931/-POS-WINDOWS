using Microsoft.Data.Sqlite;
using ReqPro.Data;
using ReqPro.Models;

namespace ReqPro.Services;

public class JournalLineInput
{
    public string AccountCode { get; set; } = "";
    public string AccountName { get; set; } = "";
    public double Debit { get; set; }
    public double Credit { get; set; }
    public string? CostCentreId { get; set; }
}

public class JournalPostInput
{
    public string EntryDate { get; set; } = "";
    public string Description { get; set; } = "";
    public string ReferenceType { get; set; } = "";
    public string ReferenceId { get; set; } = "";
    public List<JournalLineInput> Lines { get; set; } = new();
}

public static class AccountingService
{
    public static string PostJournal(JournalPostInput input, string userId)
    {
        var totalDebit = input.Lines.Sum(l => l.Debit);
        var totalCredit = input.Lines.Sum(l => l.Credit);
        if (Math.Abs(totalDebit - totalCredit) > 0.01)
            throw new InvalidOperationException($"Journal not balanced: debit={totalDebit}, credit={totalCredit}");

        var id = Guid.NewGuid().ToString();
        var entryNumber = Database.NextNumber("JE", "journal_entries", "entry_number");
        using var conn = Database.OpenConnection();
        using var txn = conn.BeginTransaction();
        using (var cmd = conn.CreateCommand())
        {
            cmd.Transaction = txn;
            cmd.CommandText = @"INSERT INTO journal_entries (id, entry_number, entry_date, description, reference_type, reference_id, status, created_by)
                VALUES (@id, @num, @date, @desc, @rt, @rid, 'posted', @u)";
            cmd.Parameters.AddWithValue("@id", id);
            cmd.Parameters.AddWithValue("@num", entryNumber);
            cmd.Parameters.AddWithValue("@date", input.EntryDate);
            cmd.Parameters.AddWithValue("@desc", input.Description);
            cmd.Parameters.AddWithValue("@rt", input.ReferenceType);
            cmd.Parameters.AddWithValue("@rid", input.ReferenceId);
            cmd.Parameters.AddWithValue("@u", userId);
            cmd.ExecuteNonQuery();
        }
        foreach (var line in input.Lines)
        {
            using var cmd = conn.CreateCommand();
            cmd.Transaction = txn;
            cmd.CommandText = @"INSERT INTO journal_lines (id, journal_entry_id, account_code, account_name, debit, credit, cost_centre_id)
                VALUES (@id, @je, @ac, @an, @d, @c, @cc)";
            cmd.Parameters.AddWithValue("@id", Guid.NewGuid().ToString());
            cmd.Parameters.AddWithValue("@je", id);
            cmd.Parameters.AddWithValue("@ac", line.AccountCode);
            cmd.Parameters.AddWithValue("@an", line.AccountName);
            cmd.Parameters.AddWithValue("@d", line.Debit);
            cmd.Parameters.AddWithValue("@c", line.Credit);
            cmd.Parameters.AddWithValue("@cc", (object?)line.CostCentreId ?? DBNull.Value);
            cmd.ExecuteNonQuery();
        }
        txn.Commit();
        return id;
    }

    public static List<JournalEntry> GetJournalEntries(string? status = null)
    {
        using var conn = Database.OpenConnection();
        using var cmd = conn.CreateCommand();
        cmd.CommandText = "SELECT id, entry_number, entry_date, description, reference_type, status FROM journal_entries WHERE 1=1";
        if (!string.IsNullOrEmpty(status)) { cmd.CommandText += " AND status = @s"; cmd.Parameters.AddWithValue("@s", status); }
        cmd.CommandText += " ORDER BY entry_date DESC";
        var list = new List<JournalEntry>();
        using var r = cmd.ExecuteReader();
        while (r.Read())
            list.Add(new JournalEntry { Id = r.GetString(0), EntryNumber = r.GetString(1), EntryDate = r.GetString(2),
                Description = r.GetString(3), ReferenceType = r.GetString(4), Status = r.GetString(5) });
        return list;
    }

    public static List<BudgetVarianceRow> GetBudgetVariance(string month)
    {
        using var conn = Database.OpenConnection();
        using var cmd = conn.CreateCommand();
        cmd.CommandText = @"SELECT cc.name, cc.monthly_budget, COALESCE(SUM(jl.debit), 0),
            cc.monthly_budget - COALESCE(SUM(jl.debit), 0)
            FROM cost_centres cc
            LEFT JOIN journal_lines jl ON jl.cost_centre_id = cc.id AND jl.debit > 0
            AND strftime('%Y-%m', (SELECT entry_date FROM journal_entries WHERE id = jl.journal_entry_id)) = @m
            WHERE cc.active = 1 GROUP BY cc.id ORDER BY cc.name";
        cmd.Parameters.AddWithValue("@m", month);
        var list = new List<BudgetVarianceRow>();
        using var r = cmd.ExecuteReader();
        while (r.Read())
            list.Add(new BudgetVarianceRow { Name = r.GetString(0), MonthlyBudget = r.GetDouble(1),
                ActualConsumption = r.GetDouble(2), Variance = r.GetDouble(3) });
        return list;
    }

    public static void MarkExported(IEnumerable<string> entryIds, string format)
    {
        using var conn = Database.OpenConnection();
        foreach (var id in entryIds)
        {
            using var cmd = conn.CreateCommand();
            cmd.CommandText = @"UPDATE journal_entries SET status = 'exported', exported_at = datetime('now'), export_format = @f WHERE id = @id";
            cmd.Parameters.AddWithValue("@f", format);
            cmd.Parameters.AddWithValue("@id", id);
            cmd.ExecuteNonQuery();
        }
    }

    public static List<(string EntryDate, string EntryNumber, string AccountCode, string AccountName, double Debit, double Credit, string? CostCentre)> GetJournalLinesForExport(IEnumerable<string> entryIds)
    {
        var lines = new List<(string, string, string, string, double, double, string?)>();
        using var conn = Database.OpenConnection();
        foreach (var id in entryIds)
        {
            using var entry = conn.CreateCommand();
            entry.CommandText = "SELECT entry_date, entry_number FROM journal_entries WHERE id = @id";
            entry.Parameters.AddWithValue("@id", id);
            using var er = entry.ExecuteReader();
            if (!er.Read()) continue;
            var date = er.GetString(0);
            var num = er.GetString(1);
            er.Close();

            using var cmd = conn.CreateCommand();
            cmd.CommandText = @"SELECT jl.account_code, jl.account_name, jl.debit, jl.credit, cc.name
                FROM journal_lines jl LEFT JOIN cost_centres cc ON jl.cost_centre_id = cc.id WHERE jl.journal_entry_id = @id";
            cmd.Parameters.AddWithValue("@id", id);
            using var r = cmd.ExecuteReader();
            while (r.Read())
                lines.Add((date, num, r.GetString(0), r.GetString(1), r.GetDouble(2), r.GetDouble(3),
                    r.IsDBNull(4) ? null : r.GetString(4)));
        }
        return lines;
    }
}
