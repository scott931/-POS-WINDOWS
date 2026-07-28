using System.Collections.ObjectModel;
using System.Windows;
using ReqPro.Models;
using ReqPro.Services;

namespace ReqPro.Dialogs;

public partial class GrnCreateDialog : Window
{
    public class LineVm
    {
        public string ItemId { get; set; } = "";
        public string ItemName { get; set; } = "";
        public double ReceivedQty { get; set; } = 1;
        public double RejectedQty { get; set; }
        public double UnitPrice { get; set; }
        public string? BatchNumber { get; set; }
    }

    private readonly ObservableCollection<LineVm> _lines = new();

    public GrnCreateDialog()
    {
        InitializeComponent();
        SupplierBox.ItemsSource = SupplierService.List();
        SupplierBox.DisplayMemberPath = "Name";
        SupplierBox.SelectedValuePath = "Id";
        DeliveryDatePicker.SelectedDate = DateTime.Today;
        LinesGrid.ItemsSource = _lines;
        ItemBox.ItemsSource = StockService.List();
        ItemBox.DisplayMemberPath = "Name";
        ItemBox.SelectedValuePath = "Id";
    }

    private void AddLine_Click(object sender, RoutedEventArgs e)
    {
        if (ItemBox.SelectedItem is not StockItem item) return;
        _lines.Add(new LineVm { ItemId = item.Id, ItemName = item.Name, UnitPrice = item.UnitCost, ReceivedQty = 1 });
    }

    private void RemoveLine_Click(object sender, RoutedEventArgs e)
    {
        if (LinesGrid.SelectedItem is LineVm line) _lines.Remove(line);
    }

    private void Save_Click(object sender, RoutedEventArgs e)
    {
        if (AppState.CurrentUser == null || SupplierBox.SelectedValue == null || _lines.Count == 0)
        {
            MessageBox.Show("Select supplier and add at least one item.", "Validation");
            return;
        }
        try
        {
            var input = new GrnCreateInput
            {
                SupplierId = SupplierBox.SelectedValue.ToString()!,
                DeliveryDate = (DeliveryDatePicker.SelectedDate ?? DateTime.Today).ToString("yyyy-MM-dd"),
                InvoiceNumber = InvoiceBox.Text,
                TransportCost = double.TryParse(TransportBox.Text, out var t) ? t : 0,
                InsuranceCost = double.TryParse(InsuranceBox.Text, out var i) ? i : 0,
                TaxAmount = double.TryParse(TaxBox.Text, out var x) ? x : 0,
                Notes = NotesBox.Text,
                Items = _lines.Select(l => new GrnLineInput
                {
                    ItemId = l.ItemId, ReceivedQuantity = l.ReceivedQty,
                    AcceptedQuantity = l.ReceivedQty - l.RejectedQty, RejectedQuantity = l.RejectedQty,
                    UnitPrice = l.UnitPrice, BatchNumber = l.BatchNumber,
                }).ToList(),
            };
            GrnService.Create(input, AppState.CurrentUser.Id);
            DialogResult = true;
        }
        catch (Exception ex) { MessageBox.Show(ex.Message, "Error"); }
    }

    private void Cancel_Click(object sender, RoutedEventArgs e) => DialogResult = false;
}
