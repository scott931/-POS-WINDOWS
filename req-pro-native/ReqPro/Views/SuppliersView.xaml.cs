using System.Windows;
using System.Windows.Controls;
using ReqPro.Dialogs;
using ReqPro.Services;

namespace ReqPro.Views;

public partial class SuppliersView : UserControl
{
    public SuppliersView()
    {
        InitializeComponent();
        Loaded += (_, _) => LoadData();
    }

    private void LoadData() => SupplierGrid.ItemsSource = SupplierService.List();

    private void Add_Click(object sender, RoutedEventArgs e)
    {
        if (new AddSupplierDialog { Owner = Window.GetWindow(this) }.ShowDialog() == true) LoadData();
    }
}
