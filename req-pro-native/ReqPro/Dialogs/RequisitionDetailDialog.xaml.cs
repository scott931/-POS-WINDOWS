using System.Windows;
using ReqPro.Models;
using ReqPro.Services;

namespace ReqPro.Dialogs;

public partial class RequisitionDetailDialog : Window
{
    private readonly string _reqId;

    public RequisitionDetailDialog(string reqId)
    {
        InitializeComponent();
        _reqId = reqId;
        LoadData();
    }

    private void LoadData()
    {
        var req = RequisitionService.GetById(_reqId);
        if (req == null) return;
        TitleText.Text = req.ReqNumber;
        SubtitleText.Text = $"{req.CostCentreName} · {req.Status} · Budget: {FormatHelper.Currency(req.MonthlyBudget)}";
        ItemsGrid.ItemsSource = req.Items;
    }

    private void RecordActual_Click(object sender, RoutedEventArgs e)
    {
        if (AppState.CurrentUser == null || ItemsGrid.SelectedItem is not RequisitionLineItem item) return;
        if (!double.TryParse(ActualQtyBox.Text, out var qty)) return;
        RequisitionService.RecordActual(item.Id, qty, AppState.CurrentUser.Id);
        LoadData();
    }

    private void Return_Click(object sender, RoutedEventArgs e)
    {
        if (AppState.CurrentUser == null || ItemsGrid.SelectedItem is not RequisitionLineItem item) return;
        if (!double.TryParse(ReturnQtyBox.Text, out var qty)) return;
        RequisitionService.ReturnToStore(item.Id, qty, AppState.CurrentUser.Id);
        LoadData();
    }

    private void Close_Click(object sender, RoutedEventArgs e) => Close();
}
