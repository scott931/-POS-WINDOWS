using System.Windows;
using ReqPro.Models;
using ReqPro.Services;

namespace ReqPro.Dialogs;

public partial class StockAdjustmentDialog : Window
{
    public StockAdjustmentDialog()
    {
        InitializeComponent();
        ItemBox.ItemsSource = StockService.List();
        ItemBox.DisplayMemberPath = "Name";
        ItemBox.SelectedValuePath = "Id";
        TypeBox.ItemsSource = new[] { "waste", "spoilage", "correction", "stock_take" };
        TypeBox.SelectedIndex = 0;
    }

    private void Save_Click(object sender, RoutedEventArgs e)
    {
        if (AppState.CurrentUser == null || ItemBox.SelectedValue == null || string.IsNullOrWhiteSpace(ReasonBox.Text)) return;
        if (!double.TryParse(QtyBox.Text, out var qty)) return;
        StockService.CreateAdjustment(ItemBox.SelectedValue.ToString()!, TypeBox.SelectedItem?.ToString() ?? "correction", qty, ReasonBox.Text, AppState.CurrentUser.Id);
        DialogResult = true;
    }

    private void Cancel_Click(object sender, RoutedEventArgs e) => DialogResult = false;
}
