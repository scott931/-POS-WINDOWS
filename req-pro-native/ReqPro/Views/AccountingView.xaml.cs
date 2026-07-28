using System.Windows;
using System.Windows.Controls;
using ReqPro.Services;

namespace ReqPro.Views;

public partial class AccountingView : UserControl
{
    public AccountingView()
    {
        InitializeComponent();
        Loaded += (_, _) => LoadData();
    }

    private void LoadData()
    {
        var month = DateTime.Now.ToString("yyyy-MM");
        BudgetGrid.ItemsSource = AccountingService.GetBudgetVariance(month);
        JournalGrid.ItemsSource = AccountingService.GetJournalEntries();
    }

    private void ExportSageCsv_Click(object sender, RoutedEventArgs e) => ExportSelected("csv", ExportService.ExportSageCsv);
    private void ExportSageXml_Click(object sender, RoutedEventArgs e) => ExportSelected("xml", ExportService.ExportSageXml);
    private void ExportQbIif_Click(object sender, RoutedEventArgs e) => ExportSelected("iif", ExportService.ExportQuickBooksIif);

    private void ExportSelected(string ext, Func<IEnumerable<string>, string> exporter)
    {
        var ids = JournalGrid.SelectedItems.Cast<Models.JournalEntry>().Select(j => j.Id).ToList();
        if (ids.Count == 0) { MessageBox.Show("Select journal entries to export."); return; }
        var content = exporter(ids);
        var path = ExportService.SaveExport(content, "journal_export", ext);
        MessageBox.Show($"Exported to:\n{path}");
        LoadData();
    }

    private void OpenFolder_Click(object sender, RoutedEventArgs e) => ExportService.OpenExportFolder();
}
