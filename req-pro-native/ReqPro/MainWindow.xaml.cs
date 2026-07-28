using System.Windows;
using System.Windows.Controls;
using System.Windows.Input;
using System.Windows.Threading;
using ReqPro.Models;
using ReqPro.Services;
using ReqPro.Views;

namespace ReqPro;

public partial class MainWindow : Window
{
    private bool _navReady;

    public MainWindow()
    {
        InitializeComponent();
        UserLabel.Text = $"{AppState.CurrentUser?.FullName} · {FormatHelper.StatusLabel(AppState.CurrentUser?.Role ?? "")}";
        BuildNavigation();
        _navReady = true;
        NavList.SelectedIndex = 0;
        UpdateMaximizeButton();
    }

    private void Minimize_Click(object sender, RoutedEventArgs e) => WindowState = WindowState.Minimized;

    private void Maximize_Click(object sender, RoutedEventArgs e) => ToggleMaximize();

    private void Close_Click(object sender, RoutedEventArgs e) => Close();

    private void ToggleMaximize()
    {
        WindowState = WindowState == WindowState.Maximized ? WindowState.Normal : WindowState.Maximized;
    }

    private void Window_StateChanged(object? sender, EventArgs e) => UpdateMaximizeButton();

    private void UpdateMaximizeButton()
    {
        var maximized = WindowState == WindowState.Maximized;
        MaximizeBtn.Content = maximized ? "\uE923" : "\uE922";
        MaximizeBtn.ToolTip = maximized ? "Restore" : "Maximize";
    }

    private void Window_PreviewKeyDown(object sender, KeyEventArgs e)
    {
        if (e.Key == Key.F11)
        {
            ToggleMaximize();
            e.Handled = true;
        }
    }
    private void BuildNavigation()
    {
        NavList.ItemsSource = new List<NavItem>
        {
            new() { Title = "Dashboard", ViewName = "Dashboard" },
            new() { Title = "Goods Received", ViewName = "GRN" },
            new() { Title = "Requisitions", ViewName = "Requisitions" },
            new() { Title = "Stock Management", ViewName = "Stock" },
            new() { Title = "Suppliers", ViewName = "Suppliers" },
            new() { Title = "Accounting", ViewName = "Accounting" },
            new() { Title = "Reports", ViewName = "Reports" },
            new() { Title = "Sync Status", ViewName = "Sync" },
            new() { Title = "Users", ViewName = "Users" },
            new() { Title = "Settings", ViewName = "Settings" },
        };
    }

    public void Navigate(UserControl view) => ContentHost.Content = view;

    private void NavList_SelectionChanged(object sender, SelectionChangedEventArgs e)
    {
        if (!_navReady || NavList.SelectedItem is not NavItem item) return;

        try
        {
            UserControl view = item.ViewName switch
            {
                "Dashboard" => new DashboardView(),
                "GRN" => new GrnView(),
                "Requisitions" => new RequisitionsView(),
                "Stock" => new StockView(),
                "Suppliers" => new SuppliersView(),
                "Accounting" => new AccountingView(),
                "Reports" => new ReportsView(),
                "Sync" => new SyncView(),
                "Users" => new UsersView(),
                "Settings" => new SettingsView(),
                _ => new DashboardView(),
            };
            Navigate(view);
        }
        catch (Exception ex)
        {
            MessageBox.Show($"Failed to open {item.Title}:\n{ex.Message}", "REQ PRO",
                MessageBoxButton.OK, MessageBoxImage.Error);
        }
    }

    private void SignOut_Click(object sender, RoutedEventArgs e)
    {
        AppState.EndSession();
        ContentHost.Content = null;

        Hide();
        Application.Current.ShutdownMode = ShutdownMode.OnExplicitShutdown;

        var login = new LoginWindow();
        if (login.ShowDialog() == true)
        {
            UserLabel.Text = $"{AppState.CurrentUser?.FullName} · {FormatHelper.StatusLabel(AppState.CurrentUser?.Role ?? "")}";
            _navReady = false;
            NavList.SelectedIndex = 0;
            _navReady = true;
            Show();
            Application.Current.ShutdownMode = ShutdownMode.OnMainWindowClose;
        }
        else
        {
            Application.Current.Shutdown();
        }
    }
}
