using System.Windows;
using System.Windows.Controls;
using ReqPro.Models;
using ReqPro.Services;

namespace ReqPro.Views;

public partial class ReportsView : UserControl
{
    public ReportsView()
    {
        InitializeComponent();
        Loaded += (_, _) =>
        {
            ReportList.ItemsSource = ReportService.GetReportDefinitions();
            ReportList.SelectedIndex = 0;
        };
    }

    private void ReportList_SelectionChanged(object sender, SelectionChangedEventArgs e)
    {
        if (ReportList.SelectedItem is not ReportDefinition def) return;
        ReportTitle.Text = def.Title;
        ReportDesc.Text = def.Description;
        ReportGrid.ItemsSource = ReportService.RunReport(def.Id);
    }
}
