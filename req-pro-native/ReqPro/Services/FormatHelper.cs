using System.Globalization;

namespace ReqPro.Services;

public static class FormatHelper
{
    private static readonly CultureInfo CurrencyCulture = CreateCurrencyCulture();

    private static CultureInfo CreateCurrencyCulture()
    {
        try
        {
            return CultureInfo.GetCultureInfo("en-KE");
        }
        catch (CultureNotFoundException)
        {
            var culture = (CultureInfo)CultureInfo.CurrentCulture.Clone();
            culture.NumberFormat.CurrencySymbol = "KES ";
            return culture;
        }
    }

    public static string Currency(double amount) => amount.ToString("C0", CurrencyCulture);

    public static string Date(string? iso) =>
        string.IsNullOrEmpty(iso) ? "—" :
        DateTime.TryParse(iso, out var d) ? d.ToString("dd MMM yyyy") : iso;

    public static string StatusLabel(string status) =>
        status.Replace('_', ' ');
}
