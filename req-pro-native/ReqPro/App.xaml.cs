using System.Windows;
using System.Windows.Controls;
using System.Windows.Threading;
using ReqPro.Views;

namespace ReqPro;

public partial class App : Application
{
    protected override async void OnStartup(StartupEventArgs e)
    {
        base.OnStartup(e);

        DispatcherUnhandledException += (_, args) =>
        {
            MessageBox.Show($"Unexpected error:\n{args.Exception.Message}", "REQ PRO",
                MessageBoxButton.OK, MessageBoxImage.Error);
            args.Handled = true;
        };

        AppDomain.CurrentDomain.UnhandledException += (_, args) =>
        {
            if (args.ExceptionObject is Exception ex)
            {
                MessageBox.Show($"Fatal error:\n{ex.Message}", "REQ PRO",
                    MessageBoxButton.OK, MessageBoxImage.Error);
            }
        };

        var splash = new SplashWindow();
        splash.Show();
        await Dispatcher.InvokeAsync(() => { }, DispatcherPriority.Render);

        try
        {
            splash.SetStatus("Initializing database...");
            await Task.Run(Data.Database.Initialize);

            splash.SetStatus("Preparing sign in...");
            await Task.Delay(500);

            splash.Close();

            var login = new LoginWindow();
            if (login.ShowDialog() != true)
            {
                Shutdown();
                return;
            }

            var main = new MainWindow();
            MainWindow = main;
            main.Show();
            ShutdownMode = ShutdownMode.OnMainWindowClose;
        }
        catch (Exception ex)
        {
            splash.Close();
            MessageBox.Show($"Failed to start REQ PRO:\n{ex.Message}", "REQ PRO",
                MessageBoxButton.OK, MessageBoxImage.Error);
            Shutdown();
        }
    }

    public static void Navigate(UserControl view)
    {
        if (Current.MainWindow is MainWindow main)
            main.Navigate(view);
    }
}
