using System.Windows;
using System.Windows.Controls;
using ReqPro.Dialogs;
using ReqPro.Models;
using ReqPro.Services;

namespace ReqPro.Views;

public partial class UsersView : UserControl
{
    public UsersView()
    {
        InitializeComponent();
        Loaded += (_, _) => LoadData();
    }

    private void LoadData()
    {
        if (!AppState.HasPermission("*"))
        {
            AccessText.Visibility = Visibility.Visible;
            UserGrid.Visibility = Visibility.Collapsed;
            return;
        }
        UserGrid.ItemsSource = AuthService.GetUsers().Select(u => new
        {
            u.Username, u.FullName, Role = RoleLabels.Map.GetValueOrDefault(u.Role, u.Role), u.Email, Status = u.Active == 1 ? "Active" : "Inactive"
        }).ToList();
    }

    private void AddUser_Click(object sender, RoutedEventArgs e)
    {
        if (new AddUserDialog { Owner = Window.GetWindow(this) }.ShowDialog() == true) LoadData();
    }
}
