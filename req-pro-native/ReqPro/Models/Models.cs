namespace ReqPro.Models;

public class User
{
    public string Id { get; set; } = "";
    public string Username { get; set; } = "";
    public string FullName { get; set; } = "";
    public string Role { get; set; } = "";
    public string? Email { get; set; }
    public string? Phone { get; set; }
    public int Active { get; set; } = 1;
}

public class DashboardStats
{
    public int PendingGRNs { get; set; }
    public int PendingRequisitions { get; set; }
    public int LowStockItems { get; set; }
    public double TotalStockValue { get; set; }
    public int PendingSync { get; set; }
    public int TodayIssues { get; set; }
    public double MonthConsumption { get; set; }
}

public class GrnListItem
{
    public string Id { get; set; } = "";
    public string GrnNumber { get; set; } = "";
    public string SupplierName { get; set; } = "";
    public string DeliveryDate { get; set; } = "";
    public string? InvoiceNumber { get; set; }
    public string Status { get; set; } = "";
    public double TotalAmount { get; set; }
}

public class GrnDetail
{
    public string Id { get; set; } = "";
    public string GrnNumber { get; set; } = "";
    public string SupplierId { get; set; } = "";
    public string SupplierName { get; set; } = "";
    public string DeliveryDate { get; set; } = "";
    public string? InvoiceNumber { get; set; }
    public string Status { get; set; } = "";
    public double Subtotal { get; set; }
    public double TransportCost { get; set; }
    public double InsuranceCost { get; set; }
    public double TaxAmount { get; set; }
    public double TotalAmount { get; set; }
    public string? Notes { get; set; }
    public List<GrnLineItem> Items { get; set; } = new();
    public List<QualityIssue> QualityIssues { get; set; } = new();
}

public class GrnLineItem
{
    public string Id { get; set; } = "";
    public string ItemId { get; set; } = "";
    public string ItemName { get; set; } = "";
    public string Sku { get; set; } = "";
    public string Unit { get; set; } = "";
    public double ReceivedQuantity { get; set; }
    public double AcceptedQuantity { get; set; }
    public double RejectedQuantity { get; set; }
    public double UnitPrice { get; set; }
    public double LandedCost { get; set; }
    public string? BatchNumber { get; set; }
    public string? ExpiryDate { get; set; }
}

public class GrnCreateInput
{
    public string SupplierId { get; set; } = "";
    public string DeliveryDate { get; set; } = "";
    public string? InvoiceNumber { get; set; }
    public double TransportCost { get; set; }
    public double InsuranceCost { get; set; }
    public double TaxAmount { get; set; }
    public string? Notes { get; set; }
    public List<GrnLineInput> Items { get; set; } = new();
}

public class GrnLineInput
{
    public string ItemId { get; set; } = "";
    public double ReceivedQuantity { get; set; }
    public double AcceptedQuantity { get; set; }
    public double RejectedQuantity { get; set; }
    public double UnitPrice { get; set; }
    public string? BatchNumber { get; set; }
    public string? ExpiryDate { get; set; }
}

public class QualityIssue
{
    public string Id { get; set; } = "";
    public string ItemName { get; set; } = "";
    public double Quantity { get; set; }
    public string IssueType { get; set; } = "";
    public string? Description { get; set; }
}

public class RequisitionListItem
{
    public string Id { get; set; } = "";
    public string ReqNumber { get; set; } = "";
    public string CostCentreName { get; set; } = "";
    public string RequestDate { get; set; } = "";
    public string Status { get; set; } = "";
    public string? Purpose { get; set; }
}

public class RequisitionDetail
{
    public string Id { get; set; } = "";
    public string ReqNumber { get; set; } = "";
    public string CostCentreId { get; set; } = "";
    public string CostCentreName { get; set; } = "";
    public double MonthlyBudget { get; set; }
    public string Status { get; set; } = "";
    public string? Purpose { get; set; }
    public string? RequiredDate { get; set; }
    public List<RequisitionLineItem> Items { get; set; } = new();
}

public class RequisitionLineItem
{
    public string Id { get; set; } = "";
    public string ItemId { get; set; } = "";
    public string ItemName { get; set; } = "";
    public string Sku { get; set; } = "";
    public string Unit { get; set; } = "";
    public double RequestedQuantity { get; set; }
    public double? ApprovedQuantity { get; set; }
    public double IssuedQuantity { get; set; }
    public double? ActualQuantity { get; set; }
    public double ReturnedQuantity { get; set; }
    public double UnitCost { get; set; }
    public double AvailableStock { get; set; }
}

public class RequisitionCreateInput
{
    public string CostCentreId { get; set; } = "";
    public string RequestDate { get; set; } = "";
    public string? RequiredDate { get; set; }
    public string? Purpose { get; set; }
    public List<RequisitionLineInput> Items { get; set; } = new();
}

public class RequisitionLineInput
{
    public string ItemId { get; set; } = "";
    public double RequestedQuantity { get; set; }
}

public class StockItem
{
    public string Id { get; set; } = "";
    public string Sku { get; set; } = "";
    public string Name { get; set; } = "";
    public string Category { get; set; } = "";
    public string Unit { get; set; } = "";
    public double StockQuantity { get; set; }
    public double ReorderLevel { get; set; }
    public double UnitCost { get; set; }
    public bool IsLowStock { get; set; }
    public double TotalValue => StockQuantity * UnitCost;
}

public class StockValuationItem
{
    public string Sku { get; set; } = "";
    public string Name { get; set; } = "";
    public string Category { get; set; } = "";
    public double Quantity { get; set; }
    public double UnitCost { get; set; }
    public double TotalValue { get; set; }
}

public class StockAgingItem
{
    public string ItemName { get; set; } = "";
    public string? BatchNumber { get; set; }
    public double Quantity { get; set; }
    public int DaysInStock { get; set; }
    public int? DaysToExpiry { get; set; }
}

public class Supplier
{
    public string Id { get; set; } = "";
    public string Code { get; set; } = "";
    public string Name { get; set; } = "";
    public string? ContactPerson { get; set; }
    public string? Phone { get; set; }
    public string? Email { get; set; }
    public string? TaxPin { get; set; }
    public string PaymentTerms { get; set; } = "Net 30";
}

public class CostCentre
{
    public string Id { get; set; } = "";
    public string Code { get; set; } = "";
    public string Name { get; set; } = "";
    public double MonthlyBudget { get; set; }
}

public class JournalEntry
{
    public string Id { get; set; } = "";
    public string EntryNumber { get; set; } = "";
    public string EntryDate { get; set; } = "";
    public string Description { get; set; } = "";
    public string ReferenceType { get; set; } = "";
    public string Status { get; set; } = "";
    public bool IsSelected { get; set; }
}

public class BudgetVarianceRow
{
    public string Name { get; set; } = "";
    public double MonthlyBudget { get; set; }
    public double ActualConsumption { get; set; }
    public double Variance { get; set; }
    public double PercentUsed => MonthlyBudget > 0 ? ActualConsumption / MonthlyBudget * 100 : 0;
}

public class SyncStatusInfo
{
    public bool IsOnline { get; set; }
    public int PendingCount { get; set; }
    public int FailedCount { get; set; }
    public string? LastSyncAt { get; set; }
    public bool SyncEnabled { get; set; }
}

public class SyncQueueItem
{
    public string EntityType { get; set; } = "";
    public string Action { get; set; } = "";
    public string Status { get; set; } = "";
    public int Retries { get; set; }
    public string? LastError { get; set; }
    public string CreatedAt { get; set; } = "";
}

public class StockAdjustmentRow
{
    public string Id { get; set; } = "";
    public string Number { get; set; } = "";
    public string ItemName { get; set; } = "";
    public string Type { get; set; } = "";
    public double Quantity { get; set; }
    public string Reason { get; set; } = "";
    public string Status { get; set; } = "";
}

public class ReportDefinition
{
    public string Id { get; set; } = "";
    public string Title { get; set; } = "";
    public string Description { get; set; } = "";
}

public class NavItem
{
    public string Title { get; set; } = "";
    public string ViewName { get; set; } = "";
}

public static class RoleLabels
{
    public static readonly Dictionary<string, string> Map = new()
    {
        ["admin"] = "Administrator",
        ["director"] = "Director",
        ["accountant"] = "Accountant",
        ["store_manager"] = "Store Manager",
        ["store_keeper"] = "Store Keeper",
        ["receiving_person"] = "Receiving Person",
    };
}
