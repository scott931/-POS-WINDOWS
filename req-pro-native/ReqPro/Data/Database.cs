using Microsoft.Data.Sqlite;

namespace ReqPro.Data;

public static class Database
{
    private static string? _connectionString;

    public static string DbPath =>
        Path.Combine(
            Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),
            "ReqPro",
            "reqpro.db");

    public static string ConnectionString =>
        _connectionString ??= new SqliteConnectionStringBuilder
        {
            DataSource = DbPath,
            Mode = SqliteOpenMode.ReadWriteCreate
        }.ToString();

    public static SqliteConnection OpenConnection()
    {
        var conn = new SqliteConnection(ConnectionString);
        conn.Open();
        using var cmd = conn.CreateCommand();
        cmd.CommandText = "PRAGMA foreign_keys = ON; PRAGMA journal_mode = WAL;";
        cmd.ExecuteNonQuery();
        return conn;
    }

    public static void Initialize()
    {
        var dir = Path.GetDirectoryName(DbPath)!;
        if (!Directory.Exists(dir)) Directory.CreateDirectory(dir);

        using var conn = OpenConnection();

        var schemaPath = Path.Combine(AppContext.BaseDirectory, "Data", "schema.sql");
        if (!File.Exists(schemaPath))
            throw new FileNotFoundException("Database schema not found.", schemaPath);

        var schema = File.ReadAllText(schemaPath);
        using var cmd = conn.CreateCommand();
        cmd.CommandText = schema;
        cmd.ExecuteNonQuery();

        using var check = conn.CreateCommand();
        check.CommandText = "SELECT value FROM settings WHERE key = 'seeded'";
        var seeded = check.ExecuteScalar()?.ToString();

        if (seeded != "true")
        {
            SeedData.Seed(conn);
            using var mark = conn.CreateCommand();
            mark.CommandText = "INSERT OR REPLACE INTO settings (key, value) VALUES ('seeded', 'true')";
            mark.ExecuteNonQuery();
        }
    }

    public static string NextNumber(string prefix, string table, string column)
    {
        using var conn = OpenConnection();
        var year = DateTime.Now.Year;
        using var cmd = conn.CreateCommand();
        cmd.CommandText = $"SELECT {column} FROM {table} WHERE {column} LIKE @p ORDER BY {column} DESC LIMIT 1";
        cmd.Parameters.AddWithValue("@p", $"{prefix}-{year}-%");
        var last = cmd.ExecuteScalar()?.ToString();
        var seq = 1;
        if (!string.IsNullOrEmpty(last))
        {
            var parts = last.Split('-');
            if (int.TryParse(parts[^1], out var n)) seq = n + 1;
        }
        return $"{prefix}-{year}-{seq:D5}";
    }

    public static void LogAudit(string? userId, string action, string entityType, string? entityId, string? newValues = null)
    {
        using var conn = OpenConnection();
        using var cmd = conn.CreateCommand();
        cmd.CommandText = @"INSERT INTO audit_log (id, user_id, action, entity_type, entity_id, new_values)
            VALUES (@id, @u, @a, @et, @eid, @nv)";
        cmd.Parameters.AddWithValue("@id", Guid.NewGuid().ToString());
        cmd.Parameters.AddWithValue("@u", (object?)userId ?? DBNull.Value);
        cmd.Parameters.AddWithValue("@a", action);
        cmd.Parameters.AddWithValue("@et", entityType);
        cmd.Parameters.AddWithValue("@eid", (object?)entityId ?? DBNull.Value);
        cmd.Parameters.AddWithValue("@nv", (object?)newValues ?? DBNull.Value);
        cmd.ExecuteNonQuery();
    }

    public static void EnqueueSync(string entityType, string entityId, string action, string payloadJson)
    {
        using var conn = OpenConnection();
        using var cmd = conn.CreateCommand();
        cmd.CommandText = @"INSERT INTO sync_queue (id, entity_type, entity_id, action, payload, status)
            VALUES (@id, @et, @eid, @a, @p, 'pending')";
        cmd.Parameters.AddWithValue("@id", Guid.NewGuid().ToString());
        cmd.Parameters.AddWithValue("@et", entityType);
        cmd.Parameters.AddWithValue("@eid", entityId);
        cmd.Parameters.AddWithValue("@a", action);
        cmd.Parameters.AddWithValue("@p", payloadJson);
        cmd.ExecuteNonQuery();
    }

    public static Dictionary<string, string> GetSettings()
    {
        using var conn = OpenConnection();
        using var cmd = conn.CreateCommand();
        cmd.CommandText = "SELECT key, value FROM settings";
        var dict = new Dictionary<string, string>();
        using var r = cmd.ExecuteReader();
        while (r.Read()) dict[r.GetString(0)] = r.GetString(1);
        return dict;
    }

    public static void UpdateSetting(string key, string value)
    {
        using var conn = OpenConnection();
        using var cmd = conn.CreateCommand();
        cmd.CommandText = "INSERT OR REPLACE INTO settings (key, value) VALUES (@k, @v)";
        cmd.Parameters.AddWithValue("@k", key);
        cmd.Parameters.AddWithValue("@v", value);
        cmd.ExecuteNonQuery();
    }
}
