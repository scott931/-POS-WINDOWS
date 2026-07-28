using System.Windows;
using System.Windows.Controls;
using ReqPro.Services;

namespace ReqPro.Views;

public partial class SyncView : UserControl
{
    public SyncView()
    {
        InitializeComponent();
        Loaded += (_, _) => LoadData();
    }

    private void LoadData()
    {
        var status = SyncService.GetStatus();
        OnlineText.Text = status.IsOnline ? "Online" : "Offline";
        PendingText.Text = status.PendingCount.ToString();
        FailedText.Text = status.FailedCount.ToString();
        LastSyncText.Text = status.LastSyncAt ?? "Never";
        SyncEnabledCheck.IsChecked = status.SyncEnabled;
        var settings = Data.Database.GetSettings();
        ApiUrlBox.Text = settings.GetValueOrDefault("sync_api_url") ?? "";
        QueueGrid.ItemsSource = SyncService.GetQueue();
    }

    private void SaveSettings_Click(object sender, RoutedEventArgs e)
    {
        SyncService.UpdateSettings(SyncEnabledCheck.IsChecked == true, ApiUrlBox.Text);
        MessageBox.Show("Sync settings saved.");
        LoadData();
    }

    private async void SyncNow_Click(object sender, RoutedEventArgs e)
    {
        SyncBtn.IsEnabled = false;
        var result = await SyncService.ProcessQueueAsync();
        SyncBtn.IsEnabled = true;
        MessageBox.Show($"Processed: {result.Processed}, Failed: {result.Failed}" +
            (result.Errors.Count > 0 ? "\n" + string.Join("\n", result.Errors.Take(3)) : ""));
        LoadData();
    }

    private void Retry_Click(object sender, RoutedEventArgs e)
    {
        SyncService.RetryFailed();
        LoadData();
    }
}
