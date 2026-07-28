using System.Windows;
using ReqPro.Models;
using ReqPro.Services;

namespace ReqPro.Dialogs;

public partial class AddUserDialog : Window
{
    public AddUserDialog()
    {
        InitializeComponent();
        RoleBox.ItemsSource = RoleLabels.Map.Select(kv => kv.Key).ToList();
        RoleBox.SelectedIndex = 4;
    }

    private void Save_Click(object sender, RoutedEventArgs e)
    {
        if (AppState.CurrentUser == null) return;
        AuthService.CreateUser(UsernameBox.Text, PasswordBox.Password, FullNameBox.Text, RoleBox.SelectedItem?.ToString() ?? "store_keeper", EmailBox.Text, AppState.CurrentUser.Id);
        DialogResult = true;
    }

    private void Cancel_Click(object sender, RoutedEventArgs e) => DialogResult = false;
}
