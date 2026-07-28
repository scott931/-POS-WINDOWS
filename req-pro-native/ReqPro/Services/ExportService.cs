using System.Net.Http;
using System.Text;
using ReqPro.Data;
using ReqPro.Models;

namespace ReqPro.Services;

public static class ExportService
{
    public static string ExportFolder
    {
        get
        {
            var dir = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.MyDocuments), "REQ PRO Exports");
            if (!Directory.Exists(dir)) Directory.CreateDirectory(dir);
            return dir;
        }
    }

    public static string ExportSageCsv(IEnumerable<string> entryIds)
    {
        var lines = new List<string> { "Date,Reference,Account Code,Account Name,Debit,Credit,Description,Cost Centre" };
        var data = AccountingService.GetJournalLinesForExport(entryIds);
        foreach (var (date, num, code, name, debit, credit, cc) in data)
            lines.Add($"{date},{num},{code},\"{name}\",{debit:F2},{credit:F2},\"{num}\",\"{cc ?? ""}\"");
        AccountingService.MarkExported(entryIds, "sage_csv");
        return string.Join(Environment.NewLine, lines);
    }

    public static string ExportSageXml(IEnumerable<string> entryIds)
    {
        var sb = new StringBuilder("<?xml version=\"1.0\" encoding=\"UTF-8\"?>\n<JournalEntries>\n");
        using var conn = Database.OpenConnection();
        foreach (var id in entryIds)
        {
            using var cmd = conn.CreateCommand();
            cmd.CommandText = "SELECT entry_number, entry_date, description FROM journal_entries WHERE id = @id";
            cmd.Parameters.AddWithValue("@id", id);
            using var r = cmd.ExecuteReader();
            if (!r.Read()) continue;
            var num = r.GetString(0); var date = r.GetString(1); var desc = EscapeXml(r.GetString(2));
            r.Close();
            sb.AppendLine($"  <JournalEntry reference=\"{num}\" date=\"{date}\">");
            sb.AppendLine($"    <Description>{desc}</Description>");
            sb.AppendLine("    <Lines>");
            var lines = AccountingService.GetJournalLinesForExport(new[] { id });
            foreach (var (_, _, code, name, debit, credit, _) in lines)
                sb.AppendLine($"      <Line account=\"{code}\" name=\"{EscapeXml(name)}\" debit=\"{debit:F2}\" credit=\"{credit:F2}\"/>");
            sb.AppendLine("    </Lines>");
            sb.AppendLine("  </JournalEntry>");
        }
        sb.Append("</JournalEntries>");
        AccountingService.MarkExported(entryIds, "sage_xml");
        return sb.ToString();
    }

    public static string ExportQuickBooksIif(IEnumerable<string> entryIds)
    {
        var lines = new List<string>
        {
            "!TRNS\tTRNSTYPE\tDATE\tACCNT\tNAME\tAMOUNT\tMEMO",
            "!SPL\tTRNSTYPE\tDATE\tACCNT\tNAME\tAMOUNT\tMEMO",
            "!ENDTRNS"
        };
        using var conn = Database.OpenConnection();
        foreach (var id in entryIds)
        {
            using var cmd = conn.CreateCommand();
            cmd.CommandText = "SELECT entry_date, entry_number, description FROM journal_entries WHERE id = @id";
            cmd.Parameters.AddWithValue("@id", id);
            using var r = cmd.ExecuteReader();
            if (!r.Read()) continue;
            var date = r.GetString(0); var num = r.GetString(1); var desc = r.GetString(2);
            r.Close();
            var journalLines = AccountingService.GetJournalLinesForExport(new[] { id });
            var totalDebit = journalLines.Sum(l => l.Debit);
            var firstCode = journalLines.FirstOrDefault().AccountCode ?? "1300";
            lines.Add($"TRNS\tGENERAL JOURNAL\t{date}\t{firstCode}\t\t{totalDebit:F2}\t{desc}");
            foreach (var (_, _, code, name, debit, credit, _) in journalLines)
            {
                var amount = debit > 0 ? debit : -credit;
                lines.Add($"SPL\tGENERAL JOURNAL\t{date}\t{code}\t{name}\t{amount:F2}\t{num}");
            }
            lines.Add("ENDTRNS");
        }
        AccountingService.MarkExported(entryIds, "quickbooks_iif");
        return string.Join(Environment.NewLine, lines);
    }

    public static string SaveExport(string content, string baseName, string extension)
    {
        var timestamp = DateTime.Now.ToString("yyyy-MM-dd_HH-mm-ss");
        var path = Path.Combine(ExportFolder, $"{baseName}_{timestamp}.{extension}");
        File.WriteAllText(path, content, Encoding.UTF8);
        return path;
    }

    public static void OpenExportFolder() => System.Diagnostics.Process.Start("explorer.exe", ExportFolder);

    private static string EscapeXml(string str) =>
        str.Replace("&", "&amp;").Replace("<", "&lt;").Replace(">", "&gt;").Replace("\"", "&quot;");
}

public static class SyncService
{
    public static SyncStatusInfo GetStatus()
    {
        var settings = Database.GetSettings();
        using var conn = Database.OpenConnection();
        int Pending(string sql) { using var c = conn.CreateCommand(); c.CommandText = sql; return Convert.ToInt32(c.ExecuteScalar()); }
        return new SyncStatusInfo
        {
            IsOnline = System.Net.NetworkInformation.NetworkInterface.GetIsNetworkAvailable(),
            PendingCount = Pending("SELECT COUNT(*) FROM sync_queue WHERE status = 'pending'"),
            FailedCount = Pending("SELECT COUNT(*) FROM sync_queue WHERE status = 'failed'"),
            LastSyncAt = settings.GetValueOrDefault("last_sync_at"),
            SyncEnabled = settings.GetValueOrDefault("sync_enabled") == "true",
        };
    }

    public static List<SyncQueueItem> GetQueue(int limit = 50)
    {
        using var conn = Database.OpenConnection();
        using var cmd = conn.CreateCommand();
        cmd.CommandText = @"SELECT entity_type, action, status, retries, last_error, created_at FROM sync_queue
            ORDER BY CASE status WHEN 'failed' THEN 0 WHEN 'pending' THEN 1 ELSE 2 END, created_at ASC LIMIT @l";
        cmd.Parameters.AddWithValue("@l", limit);
        var list = new List<SyncQueueItem>();
        using var r = cmd.ExecuteReader();
        while (r.Read())
            list.Add(new SyncQueueItem { EntityType = r.GetString(0), Action = r.GetString(1), Status = r.GetString(2),
                Retries = r.GetInt32(3), LastError = r.IsDBNull(4) ? null : r.GetString(4), CreatedAt = r.GetString(5) });
        return list;
    }

    public static async Task<(int Processed, int Failed, List<string> Errors)> ProcessQueueAsync()
    {
        var settings = Database.GetSettings();
        if (settings.GetValueOrDefault("sync_enabled") != "true")
            return (0, 0, new List<string> { "Sync not enabled" });
        var apiUrl = settings.GetValueOrDefault("sync_api_url");
        if (string.IsNullOrEmpty(apiUrl))
            return (0, 0, new List<string> { "API URL not configured" });
        if (!System.Net.NetworkInformation.NetworkInterface.GetIsNetworkAvailable())
            return (0, 0, new List<string> { "Device is offline" });

        using var conn = Database.OpenConnection();
        using var cmd = conn.CreateCommand();
        cmd.CommandText = "SELECT id, entity_type, entity_id, action, payload FROM sync_queue WHERE status IN ('pending','failed') AND retries < 5 LIMIT 20";
        var items = new List<(string Id, string Type, string EntityId, string Action, string Payload)>();
        using (var r = cmd.ExecuteReader())
            while (r.Read()) items.Add((r.GetString(0), r.GetString(1), r.GetString(2), r.GetString(3), r.GetString(4)));

        int processed = 0, failed = 0;
        var errors = new List<string>();
        using var http = new HttpClient { Timeout = TimeSpan.FromSeconds(30) };

        foreach (var item in items)
        {
            try
            {
                var content = new StringContent(item.Payload, Encoding.UTF8, "application/json");
                var response = await http.PostAsync($"{apiUrl.TrimEnd('/')}/sync", content);
                if (!response.IsSuccessStatusCode) throw new Exception($"HTTP {(int)response.StatusCode}");
                using var upd = conn.CreateCommand();
                upd.CommandText = "UPDATE sync_queue SET status = 'completed', processed_at = datetime('now') WHERE id = @id";
                upd.Parameters.AddWithValue("@id", item.Id);
                upd.ExecuteNonQuery();
                processed++;
            }
            catch (Exception ex)
            {
                using var upd = conn.CreateCommand();
                upd.CommandText = "UPDATE sync_queue SET status = 'failed', retries = retries + 1, last_error = @e WHERE id = @id";
                upd.Parameters.AddWithValue("@e", ex.Message);
                upd.Parameters.AddWithValue("@id", item.Id);
                upd.ExecuteNonQuery();
                failed++;
                errors.Add($"{item.Type}/{item.EntityId}: {ex.Message}");
            }
        }

        if (processed > 0) Database.UpdateSetting("last_sync_at", DateTime.UtcNow.ToString("o"));
        return (processed, failed, errors);
    }

    public static void UpdateSettings(bool enabled, string apiUrl)
    {
        Database.UpdateSetting("sync_enabled", enabled.ToString().ToLower());
        Database.UpdateSetting("sync_api_url", apiUrl);
    }

    public static void RetryFailed()
    {
        using var conn = Database.OpenConnection();
        using var cmd = conn.CreateCommand();
        cmd.CommandText = "UPDATE sync_queue SET status = 'pending', retries = 0 WHERE status = 'failed'";
        cmd.ExecuteNonQuery();
    }
}
