using Microsoft.Data.Sqlite;

namespace ReqPro.Data;

public static class SeedData
{
    public static void Seed(SqliteConnection conn)
    {
        var hash = BCrypt.Net.BCrypt.HashPassword("admin123");

        var users = new[]
        {
            ("admin", "System Administrator", "admin"),
            ("director", "Restaurant Director", "director"),
            ("accountant", "Chief Accountant", "accountant"),
            ("manager", "Store Manager", "store_manager"),
            ("keeper", "Store Keeper", "store_keeper"),
            ("receiver", "Receiving Clerk", "receiving_person"),
        };

        foreach (var (username, fullName, role) in users)
        {
            Exec(conn, @"INSERT INTO users (id, username, password_hash, full_name, role, email)
                VALUES (@id, @u, @h, @f, @r, @e)",
                ("@id", Guid.NewGuid().ToString()), ("@u", username), ("@h", hash),
                ("@f", fullName), ("@r", role), ("@e", $"{username}@reqpro.local"));
        }

        var costCentres = new[]
        {
            ("KIT", "Kitchen", "Kitchen", 500000),
            ("BAR", "Barista / Bar", "Barista", 200000),
            ("SRV", "Service", "Service", 100000),
            ("CLN", "Cleaning", "Cleaning", 50000),
            ("ADM", "Administration", "Admin", 75000),
            ("BKY", "Bakery", "Bakery", 150000),
            ("BCH", "Butchery", "Butchery", 180000),
        };

        foreach (var (code, name, dept, budget) in costCentres)
        {
            Exec(conn, "INSERT INTO cost_centres (id, code, name, department, monthly_budget) VALUES (@id, @c, @n, @d, @b)",
                ("@id", Guid.NewGuid().ToString()), ("@c", code), ("@n", name), ("@d", dept), ("@b", budget));
        }

        var suppliers = new[]
        {
            ("SUP001", "Fresh Foods Kenya Ltd", "John Kamau", "+254712345678"),
            ("SUP002", "Nairobi Beverages Co.", "Mary Wanjiku", "+254723456789"),
            ("SUP003", "Coast Seafood Supplies", "Ahmed Hassan", "+254734567890"),
            ("SUP004", "Highland Dairy Products", "Peter Mwangi", "+254745678901"),
        };

        foreach (var (code, name, contact, phone) in suppliers)
        {
            Exec(conn, @"INSERT INTO suppliers (id, code, name, contact_person, phone, payment_terms, tax_pin)
                VALUES (@id, @c, @n, @cp, @p, 'Net 30', @pin)",
                ("@id", Guid.NewGuid().ToString()), ("@c", code), ("@n", name),
                ("@cp", contact), ("@p", phone), ("@pin", $"P{code}"));
        }

        var items = new[]
        {
            ("FLR-001", "All Purpose Flour (50kg)", "Dry Goods", "bag", 4500, 5),
            ("RCE-001", "Basmati Rice (25kg)", "Dry Goods", "bag", 3200, 8),
            ("OIL-001", "Cooking Oil (20L)", "Oils", "drum", 4800, 3),
            ("CHK-001", "Chicken Breast (kg)", "Meat", "kg", 650, 20),
            ("BEF-001", "Beef Mince (kg)", "Meat", "kg", 580, 15),
            ("MLK-001", "Fresh Milk (L)", "Dairy", "litre", 65, 50),
            ("EGG-001", "Eggs (tray)", "Dairy", "tray", 380, 10),
            ("TOM-001", "Tomatoes (kg)", "Vegetables", "kg", 80, 30),
            ("ONN-001", "Onions (kg)", "Vegetables", "kg", 70, 25),
            ("CFW-001", "Coffee Beans (kg)", "Beverages", "kg", 1200, 5),
            ("TEA-001", "Premium Tea (kg)", "Beverages", "kg", 850, 5),
            ("SGR-001", "White Sugar (kg)", "Dry Goods", "kg", 120, 20),
            ("SLT-001", "Table Salt (kg)", "Dry Goods", "kg", 45, 10),
            ("CLN-001", "Floor Cleaner (5L)", "Cleaning", "bottle", 650, 5),
            ("DSH-001", "Dishwashing Liquid (5L)", "Cleaning", "bottle", 480, 5),
        };

        var rng = new Random(42);
        foreach (var (sku, name, cat, unit, cost, reorder) in items)
        {
            var id = Guid.NewGuid().ToString();
            Exec(conn, @"INSERT INTO items (id, sku, name, category, unit, reorder_level, unit_cost)
                VALUES (@id, @s, @n, @c, @u, @r, @cost)",
                ("@id", id), ("@s", sku), ("@n", name), ("@c", cat), ("@u", unit),
                ("@r", reorder), ("@cost", cost));
            Exec(conn, "INSERT INTO stock_levels (item_id, quantity) VALUES (@id, @q)",
                ("@id", id), ("@q", rng.Next(reorder, reorder + 30)));
        }

        Exec(conn, @"INSERT INTO settings (key, value) VALUES
            ('company_name', 'Demo Restaurant'),
            ('branch_name', 'Main Branch'),
            ('branch_code', 'BR001'),
            ('currency', 'KES'),
            ('valuation_method', 'weighted_average'),
            ('sync_enabled', 'false'),
            ('sync_api_url', ''),
            ('low_stock_alert', 'true')");
    }

    private static void Exec(SqliteConnection conn, string sql, params (string name, object value)[] parameters)
    {
        using var cmd = conn.CreateCommand();
        cmd.CommandText = sql;
        foreach (var (name, value) in parameters)
            cmd.Parameters.AddWithValue(name, value);
        cmd.ExecuteNonQuery();
    }
}
