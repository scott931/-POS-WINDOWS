using ReqPro.Models;

namespace ReqPro;

public static class AppState
{
    public static User? CurrentUser { get; set; }

    public static void EndSession()
    {
        var userId = CurrentUser?.Id;
        if (userId != null)
            Data.Database.LogAudit(userId, "LOGOUT", "user", userId);
        CurrentUser = null;
    }

    public static bool HasPermission(string permission)
    {
        if (CurrentUser == null) return false;
        return Services.AuthService.HasPermission(CurrentUser.Role, permission);
    }
}
