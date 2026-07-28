using System.Collections.ObjectModel;
using System.Windows;
using ReqPro.Models;
using ReqPro.Services;

namespace ReqPro.Dialogs;

public partial class RequisitionCreateDialog : Window
{
    public class LineVm
    {
        public string ItemId { get; set; } = "";
        public string Name { get; set; } = "";
        public double Qty { get; set; } = 1;
    }

    private readonly ObservableCollection<LineVm> _lines = new();

    public RequisitionCreateDialog()
    {
        InitializeComponent();
        CostCentreBox.ItemsSource = CostCentreService.List();
        CostCentreBox.DisplayMemberPath = "Name";
        CostCentreBox.SelectedValuePath = "Id";
        ItemBox.ItemsSource = StockService.List();
        ItemBox.DisplayMemberPath = "Name";
        ItemBox.SelectedValuePath = "Id";
        RequiredDatePicker.SelectedDate = DateTime.Today.AddDays(1);
        LinesGrid.ItemsSource = _lines;
    }

    private void AddLine_Click(object sender, RoutedEventArgs e)
    {
        if (ItemBox.SelectedItem is not StockItem item) return;
        _lines.Add(new LineVm { ItemId = item.Id, Name = item.Name, Qty = 1 });
    }

    private void RemoveLine_Click(object sender, RoutedEventArgs e)
    {
        if (LinesGrid.SelectedItem is LineVm line) _lines.Remove(line);
    }

    private void Save_Click(object sender, RoutedEventArgs e)
    {
        if (AppState.CurrentUser == null || CostCentreBox.SelectedValue == null || _lines.Count == 0) return;
        RequisitionService.Create(new RequisitionCreateInput
        {
            CostCentreId = CostCentreBox.SelectedValue.ToString()!,
            RequestDate = DateTime.Today.ToString("yyyy-MM-dd"),
            RequiredDate = RequiredDatePicker.SelectedDate?.ToString("yyyy-MM-dd"),
            Purpose = PurposeBox.Text,
            Items = _lines.Select(l => new RequisitionLineInput { ItemId = l.ItemId, RequestedQuantity = l.Qty }).ToList(),
        }, AppState.CurrentUser.Id);
        DialogResult = true;
    }

    private void Cancel_Click(object sender, RoutedEventArgs e) => DialogResult = false;
}
