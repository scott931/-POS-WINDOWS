using System.Globalization;
using System.Windows.Controls;
using ReqPro.Services;

namespace ReqPro.Views;

public partial class DashboardView : UserControl
{
    public DashboardView()
    {
        InitializeComponent();
        Loaded += OnLoaded;
    }

    private void OnLoaded(object sender, System.Windows.RoutedEventArgs e)
    {
        Loaded -= OnLoaded;
        try
        {
            LoadStats();
        }
        catch (Exception ex)
        {
            System.Windows.MessageBox.Show($"Dashboard failed to load:\n{ex.Message}", "REQ PRO",
                System.Windows.MessageBoxButton.OK, System.Windows.MessageBoxImage.Warning);
        }
    }

    private void LoadStats()
    {
        var s = ReportService.GetDashboardStats();
        PendingGrnText.Text = s.PendingGRNs.ToString();
        PendingReqText.Text = s.PendingRequisitions.ToString();
        LowStockText.Text = s.LowStockItems.ToString();
        StockValueText.Text = FormatHelper.Currency(s.TotalStockValue);
        TodayIssuesText.Text = s.TodayIssues.ToString();
        MonthConsumptionText.Text = FormatHelper.Currency(s.MonthConsumption);
        PendingSyncText.Text = s.PendingSync.ToString();

        GrnGrid.ItemsSource = GrnService.List().Take(5).ToList();
        LowStockGrid.ItemsSource = StockService.List(lowStockOnly: true).Take(5).ToList();
    }
}
