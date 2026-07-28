using System.Windows;
using System.Windows.Controls;
using ReqPro.Dialogs;
using ReqPro.Services;

namespace ReqPro.Views;

public partial class GrnView : UserControl
{
    private string? _filter;

    public GrnView()
    {
        InitializeComponent();
        Loaded += (_, _) => LoadData();
    }

    private void LoadData() => GrnGrid.ItemsSource = GrnService.List(_filter);

    private void Filter_Click(object sender, RoutedEventArgs e)
    {
        if (sender is Button btn) { _filter = string.IsNullOrEmpty(btn.Tag?.ToString()) ? null : btn.Tag?.ToString(); LoadData(); }
    }

    private void NewGrn_Click(object sender, RoutedEventArgs e)
    {
        if (new GrnCreateDialog { Owner = Window.GetWindow(this) }.ShowDialog() == true) LoadData();
    }

    private void View_Click(object sender, RoutedEventArgs e)
    {
        if (GrnGrid.SelectedItem is Models.GrnListItem g)
            new GrnDetailDialog(g.Id) { Owner = Window.GetWindow(this) }.ShowDialog();
    }

    private void Submit_Click(object sender, RoutedEventArgs e)
    {
        if (GrnGrid.SelectedItem is Models.GrnListItem g && AppState.CurrentUser != null)
        { GrnService.Submit(g.Id, AppState.CurrentUser.Id); LoadData(); }
    }

    private void Approve_Click(object sender, RoutedEventArgs e)
    {
        if (GrnGrid.SelectedItem is Models.GrnListItem g && AppState.CurrentUser != null)
        { GrnService.Approve(g.Id, AppState.CurrentUser.Id); LoadData(); }
    }

    private void Reject_Click(object sender, RoutedEventArgs e)
    {
        if (GrnGrid.SelectedItem is Models.GrnListItem g && AppState.CurrentUser != null)
        { GrnService.Reject(g.Id, AppState.CurrentUser.Id, "Rejected"); LoadData(); }
    }

    private void Finalize_Click(object sender, RoutedEventArgs e)
    {
        if (GrnGrid.SelectedItem is not Models.GrnListItem g || AppState.CurrentUser == null) return;
        try { GrnService.Finalize(g.Id, AppState.CurrentUser.Id); MessageBox.Show("GRN finalized. Stock updated."); LoadData(); }
        catch (Exception ex) { MessageBox.Show(ex.Message, "Error"); }
    }
}
