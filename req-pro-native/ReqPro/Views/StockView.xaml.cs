using System.Windows;
using System.Windows.Controls;
using ReqPro.Dialogs;
using ReqPro.Services;

namespace ReqPro.Views;

public partial class StockView : UserControl
{
    public StockView()
    {
        InitializeComponent();
        Loaded += (_, _) => ShowInventory();
    }

    private void Tab_Click(object sender, RoutedEventArgs e)
    {
        if (sender is not Button btn) return;
        var tab = btn.Tag?.ToString();
        if (tab == "inventory") ShowInventory();
        else if (tab == "valuation") { ContentGrid.ItemsSource = StockService.GetValuation(); LowStockCheck.Visibility = Visibility.Collapsed; }
        else if (tab == "aging") { ContentGrid.ItemsSource = StockService.GetAging(); LowStockCheck.Visibility = Visibility.Collapsed; }
        else if (tab == "adjustments") { ContentGrid.ItemsSource = StockService.GetPendingAdjustments(); LowStockCheck.Visibility = Visibility.Collapsed; }
    }

    private void ShowInventory()
    {
        LowStockCheck.Visibility = Visibility.Visible;
        ContentGrid.ItemsSource = StockService.List(LowStockCheck.IsChecked == true);
    }

    private void LowStockCheck_Changed(object sender, RoutedEventArgs e) => ShowInventory();

    private void Adjust_Click(object sender, RoutedEventArgs e)
    {
        if (new StockAdjustmentDialog { Owner = Window.GetWindow(this) }.ShowDialog() == true)
            ShowInventory();
    }

    private void ApproveAdjust_Click(object sender, RoutedEventArgs e)
    {
        if (ContentGrid.SelectedItem is Models.StockAdjustmentRow row && AppState.CurrentUser != null)
        {
            StockService.ApproveAdjustment(row.Id, AppState.CurrentUser.Id);
            ContentGrid.ItemsSource = StockService.GetPendingAdjustments();
        }
    }
}
