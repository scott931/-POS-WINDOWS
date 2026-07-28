using System.Windows;
using System.Windows.Threading;

namespace ReqPro;

public partial class SplashWindow : Window
{
    public SplashWindow()
    {
        InitializeComponent();
    }

    public void SetStatus(string message)
    {
        if (!Dispatcher.CheckAccess())
        {
            Dispatcher.Invoke(() => StatusText.Text = message);
            return;
        }
        StatusText.Text = message;
    }
}
