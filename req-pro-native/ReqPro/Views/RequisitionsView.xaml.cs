using System.Windows;
using System.Windows.Controls;
using ReqPro.Dialogs;
using ReqPro.Services;

namespace ReqPro.Views;

public partial class RequisitionsView : UserControl
{
    private string? _filter;

    public RequisitionsView()
    {
        InitializeComponent();
        Loaded += (_, _) => LoadData();
    }

    private void LoadData() => ReqGrid.ItemsSource = RequisitionService.List(_filter);

    private void Filter_Click(object sender, RoutedEventArgs e)
    {
        if (sender is Button btn) { _filter = string.IsNullOrEmpty(btn.Tag?.ToString()) ? null : btn.Tag?.ToString(); LoadData(); }
    }

    private void New_Click(object sender, RoutedEventArgs e)
    {
        if (new RequisitionCreateDialog { Owner = Window.GetWindow(this) }.ShowDialog() == true) LoadData();
    }

    private void View_Click(object sender, RoutedEventArgs e)
    {
        if (ReqGrid.SelectedItem is Models.RequisitionListItem r)
            new RequisitionDetailDialog(r.Id) { Owner = Window.GetWindow(this) }.ShowDialog();
    }

    private void Approve_Click(object sender, RoutedEventArgs e)
    {
        if (ReqGrid.SelectedItem is Models.RequisitionListItem r && AppState.CurrentUser != null)
        { RequisitionService.Approve(r.Id, AppState.CurrentUser.Id); LoadData(); }
    }

    private void Reject_Click(object sender, RoutedEventArgs e)
    {
        if (ReqGrid.SelectedItem is Models.RequisitionListItem r && AppState.CurrentUser != null)
        { RequisitionService.Reject(r.Id, AppState.CurrentUser.Id, "Not approved"); LoadData(); }
    }

    private void Issue_Click(object sender, RoutedEventArgs e)
    {
        if (ReqGrid.SelectedItem is not Models.RequisitionListItem r || AppState.CurrentUser == null) return;
        try { RequisitionService.IssueStock(r.Id, AppState.CurrentUser.Id); MessageBox.Show("Stock issued."); LoadData(); }
        catch (Exception ex) { MessageBox.Show(ex.Message, "Error"); }
    }
}
