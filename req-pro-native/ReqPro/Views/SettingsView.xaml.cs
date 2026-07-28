using System.Windows;
using System.Windows.Controls;
using ReqPro.Data;
using ReqPro.Services;

namespace ReqPro.Views;

public partial class SettingsView : UserControl
{
    public SettingsView()
    {
        InitializeComponent();
        Loaded += (_, _) => LoadSettings();
    }

    private void LoadSettings()
    {
        var s = Database.GetSettings();
        CompanyBox.Text = s.GetValueOrDefault("company_name") ?? "";
        BranchBox.Text = s.GetValueOrDefault("branch_name") ?? "";
        BranchCodeBox.Text = s.GetValueOrDefault("branch_code") ?? "";
        ValuationBox.SelectedIndex = s.GetValueOrDefault("valuation_method") == "fifo" ? 1 : 0;
        LowStockCheck.IsChecked = s.GetValueOrDefault("low_stock_alert") == "true";
        DbPathText.Text = Database.DbPath;
    }

    private void Save_Click(object sender, RoutedEventArgs e)
    {
        Database.UpdateSetting("company_name", CompanyBox.Text);
        Database.UpdateSetting("branch_name", BranchBox.Text);
        Database.UpdateSetting("branch_code", BranchCodeBox.Text);
        Database.UpdateSetting("valuation_method", ValuationBox.SelectedIndex == 1 ? "fifo" : "weighted_average");
        Database.UpdateSetting("low_stock_alert", (LowStockCheck.IsChecked == true).ToString().ToLower());
        SavedText.Visibility = Visibility.Visible;
    }
}
