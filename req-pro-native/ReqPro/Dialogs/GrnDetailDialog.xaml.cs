using System.Windows;
using ReqPro.Services;

namespace ReqPro.Dialogs;

public partial class GrnDetailDialog : Window
{
    public GrnDetailDialog(string grnId)
    {
        InitializeComponent();
        var grn = GrnService.GetById(grnId);
        if (grn == null) return;
        TitleText.Text = grn.GrnNumber;
        InfoText.Text = $"{grn.SupplierName} · {grn.DeliveryDate} · {FormatHelper.StatusLabel(grn.Status)} · {FormatHelper.Currency(grn.TotalAmount)}";
        ItemsGrid.ItemsSource = grn.Items;
        QualityGrid.ItemsSource = grn.QualityIssues;
    }

    private void Close_Click(object sender, RoutedEventArgs e) => Close();
}
