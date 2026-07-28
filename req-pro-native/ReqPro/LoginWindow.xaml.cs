using System.Windows;
using System.Windows.Controls;
using System.Windows.Media;
using ReqPro.Models;
using ReqPro.Services;

namespace ReqPro;

public partial class LoginWindow : Window
{
    private const string UsernameHint = "Username";

    public LoginWindow()
    {
        InitializeComponent();
        AttachHint(UsernameBox, UsernameHint);
        UsernameBox.Focus();
    }

    private static void AttachHint(TextBox box, string hint)
    {
        box.Text = hint;
        box.Foreground = new SolidColorBrush(Color.FromRgb(156, 163, 175));
        box.GotFocus += (_, _) =>
        {
            if (box.Text == hint)
            {
                box.Text = string.Empty;
                box.Foreground = new SolidColorBrush(Color.FromRgb(17, 24, 39));
            }
        };
        box.LostFocus += (_, _) =>
        {
            if (string.IsNullOrWhiteSpace(box.Text))
            {
                box.Text = hint;
                box.Foreground = new SolidColorBrush(Color.FromRgb(156, 163, 175));
            }
        };
    }

    private void Login_Click(object sender, RoutedEventArgs e)
    {
        ErrorText.Visibility = Visibility.Collapsed;
        var username = UsernameBox.Text.Trim();
        if (username == UsernameHint) username = string.Empty;

        var user = AuthService.Login(username, PasswordBox.Password);
        if (user == null)
        {
            ErrorText.Text = "Invalid username or password";
            ErrorText.Visibility = Visibility.Visible;
            return;
        }
        AppState.CurrentUser = user;
        DialogResult = true;
        Close();
    }

    private void Demo_Click(object sender, RoutedEventArgs e)
    {
        if (sender is FrameworkElement fe && fe.Tag is string username)
        {
            UsernameBox.Text = username;
            UsernameBox.Foreground = new SolidColorBrush(Color.FromRgb(17, 24, 39));
            PasswordBox.Password = "admin123";
            ErrorText.Visibility = Visibility.Collapsed;
        }
    }
}
