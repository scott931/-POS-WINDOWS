using System.Windows;
using ReqPro.Services;

namespace ReqPro.Dialogs;

public partial class AddSupplierDialog : Window
{
    public AddSupplierDialog()
    {
        InitializeComponent();
    }

    private void Save_Click(object sender, RoutedEventArgs e)
    {
        if (AppState.CurrentUser == null || string.IsNullOrWhiteSpace(CodeBox.Text) || string.IsNullOrWhiteSpace(NameBox.Text)) return;
        SupplierService.Create(CodeBox.Text, NameBox.Text, ContactBox.Text, PhoneBox.Text, EmailBox.Text, TaxBox.Text, TermsBox.Text, AppState.CurrentUser.Id);
        DialogResult = true;
    }

    private void Cancel_Click(object sender, RoutedEventArgs e) => DialogResult = false;
}
