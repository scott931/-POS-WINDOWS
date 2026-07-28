using Microsoft.Data.Sqlite;
using ReqPro.Data;
using ReqPro.Models;

namespace ReqPro.Services;

public static class AuthService
{
    public static User? Login(string username, string password)
    {
        using var conn = Database.OpenConnection();
        using var cmd = conn.CreateCommand();
        cmd.CommandText = @"SELECT id, username, password_hash, full_name, role, email, phone, active
            FROM users WHERE username = @u AND active = 1";
        cmd.Parameters.AddWithValue("@u", username);
        using var reader = cmd.ExecuteReader();
        if (!reader.Read()) return null;
        if (!BCrypt.Net.BCrypt.Verify(password, reader.GetString(2))) return null;
        var user = new User
        {
            Id = reader.GetString(0), Username = reader.GetString(1),
            FullName = reader.GetString(3), Role = reader.GetString(4),
            Email = reader.IsDBNull(5) ? null : reader.GetString(5),
            Phone = reader.IsDBNull(6) ? null : reader.GetString(6),
            Active = reader.GetInt32(7),
        };
        Database.LogAudit(user.Id, "LOGIN", "user", user.Id);
        return user;
    }

    public static List<User> GetUsers()
    {
        using var conn = Database.OpenConnection();
        using var cmd = conn.CreateCommand();
        cmd.CommandText = "SELECT id, username, full_name, role, email, phone, active FROM users ORDER BY full_name";
        var list = new List<User>();
        using var r = cmd.ExecuteReader();
        while (r.Read())
            list.Add(new User { Id = r.GetString(0), Username = r.GetString(1), FullName = r.GetString(2),
                Role = r.GetString(3), Email = r.IsDBNull(4) ? null : r.GetString(4),
                Phone = r.IsDBNull(5) ? null : r.GetString(5), Active = r.GetInt32(6) });
        return list;
    }

    public static User CreateUser(string username, string password, string fullName, string role, string? email, string createdBy)
    {
        var id = Guid.NewGuid().ToString();
        var hash = BCrypt.Net.BCrypt.HashPassword(password);
        using var conn = Database.OpenConnection();
        using var cmd = conn.CreateCommand();
        cmd.CommandText = @"INSERT INTO users (id, username, password_hash, full_name, role, email)
            VALUES (@id, @u, @h, @f, @r, @e)";
        cmd.Parameters.AddWithValue("@id", id);
        cmd.Parameters.AddWithValue("@u", username);
        cmd.Parameters.AddWithValue("@h", hash);
        cmd.Parameters.AddWithValue("@f", fullName);
        cmd.Parameters.AddWithValue("@r", role);
        cmd.Parameters.AddWithValue("@e", (object?)email ?? DBNull.Value);
        cmd.ExecuteNonQuery();
        Database.LogAudit(createdBy, "CREATE", "user", id);
        return GetUsers().First(u => u.Id == id);
    }

    public static bool HasPermission(string role, string permission)
    {
        var perms = GetPermissions(role);
        return perms.Contains("*") || perms.Contains(permission);
    }

    public static HashSet<string> GetPermissions(string role) => role switch
    {
        "admin" => new HashSet<string> { "*" },
        "director" => new() { "reports", "dashboard" },
        "accountant" => new() { "reports", "dashboard", "exports", "journal", "period_close" },
        "store_manager" => new() { "grn_approve", "requisition_approve", "stock_adjust", "stock_take", "suppliers", "reports", "dashboard", "returns", "po", "grn_create" },
        "store_keeper" => new() { "grn_create", "grn_finalize", "issue_stock", "stock_view", "returns_create", "requisition_view", "dashboard" },
        "receiving_person" => new() { "grn_create", "quality_log", "dashboard" },
        _ => new HashSet<string>(),
    };
}
