import Database from 'better-sqlite3';
import bcrypt from 'bcryptjs';
import { v4 as uuidv4 } from 'uuid';

export function seedDatabase(db: Database.Database): void {
  const defaultPassword = bcrypt.hashSync('admin123', 10);

  const users = [
    { id: uuidv4(), username: 'admin', full_name: 'System Administrator', role: 'admin' },
    { id: uuidv4(), username: 'director', full_name: 'Restaurant Director', role: 'director' },
    { id: uuidv4(), username: 'accountant', full_name: 'Chief Accountant', role: 'accountant' },
    { id: uuidv4(), username: 'manager', full_name: 'Store Manager', role: 'store_manager' },
    { id: uuidv4(), username: 'keeper', full_name: 'Store Keeper', role: 'store_keeper' },
    { id: uuidv4(), username: 'receiver', full_name: 'Receiving Clerk', role: 'receiving_person' },
  ];

  const insertUser = db.prepare(`
    INSERT INTO users (id, username, password_hash, full_name, role, email)
    VALUES (?, ?, ?, ?, ?, ?)
  `);

  for (const u of users) {
    insertUser.run(u.id, u.username, defaultPassword, u.full_name, u.role, `${u.username}@reqpro.local`);
  }

  const costCentres = [
    { code: 'KIT', name: 'Kitchen', department: 'Kitchen', budget: 500000 },
    { code: 'BAR', name: 'Barista / Bar', department: 'Barista', budget: 200000 },
    { code: 'SRV', name: 'Service', department: 'Service', budget: 100000 },
    { code: 'CLN', name: 'Cleaning', department: 'Cleaning', budget: 50000 },
    { code: 'ADM', name: 'Administration', department: 'Admin', budget: 75000 },
    { code: 'BKY', name: 'Bakery', department: 'Bakery', budget: 150000 },
    { code: 'BCH', name: 'Butchery', department: 'Butchery', budget: 180000 },
  ];

  const insertCC = db.prepare(`
    INSERT INTO cost_centres (id, code, name, department, monthly_budget)
    VALUES (?, ?, ?, ?, ?)
  `);

  for (const cc of costCentres) {
    insertCC.run(uuidv4(), cc.code, cc.name, cc.department, cc.budget);
  }

  const suppliers = [
    { code: 'SUP001', name: 'Fresh Foods Kenya Ltd', contact: 'John Kamau', phone: '+254712345678', terms: 'Net 30' },
    { code: 'SUP002', name: 'Nairobi Beverages Co.', contact: 'Mary Wanjiku', phone: '+254723456789', terms: 'Net 15' },
    { code: 'SUP003', name: 'Coast Seafood Supplies', contact: 'Ahmed Hassan', phone: '+254734567890', terms: 'Net 30' },
    { code: 'SUP004', name: 'Highland Dairy Products', contact: 'Peter Mwangi', phone: '+254745678901', terms: 'Net 7' },
  ];

  const insertSup = db.prepare(`
    INSERT INTO suppliers (id, code, name, contact_person, phone, payment_terms, tax_pin)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `);

  for (const s of suppliers) {
    insertSup.run(uuidv4(), s.code, s.name, s.contact, s.phone, s.terms, `P${s.code}`);
  }

  const items = [
    { sku: 'FLR-001', name: 'All Purpose Flour (50kg)', category: 'Dry Goods', unit: 'bag', cost: 4500, reorder: 5 },
    { sku: 'RCE-001', name: 'Basmati Rice (25kg)', category: 'Dry Goods', unit: 'bag', cost: 3200, reorder: 8 },
    { sku: 'OIL-001', name: 'Cooking Oil (20L)', category: 'Oils', unit: 'drum', cost: 4800, reorder: 3 },
    { sku: 'CHK-001', name: 'Chicken Breast (kg)', category: 'Meat', unit: 'kg', cost: 650, reorder: 20, expiry: 1 },
    { sku: 'BEF-001', name: 'Beef Mince (kg)', category: 'Meat', unit: 'kg', cost: 580, reorder: 15, expiry: 1 },
    { sku: 'MLK-001', name: 'Fresh Milk (L)', category: 'Dairy', unit: 'litre', cost: 65, reorder: 50, expiry: 1 },
    { sku: 'EGG-001', name: 'Eggs (tray)', category: 'Dairy', unit: 'tray', cost: 380, reorder: 10, expiry: 1 },
    { sku: 'TOM-001', name: 'Tomatoes (kg)', category: 'Vegetables', unit: 'kg', cost: 80, reorder: 30, expiry: 1 },
    { sku: 'ONN-001', name: 'Onions (kg)', category: 'Vegetables', unit: 'kg', cost: 70, reorder: 25, expiry: 1 },
    { sku: 'CFW-001', name: 'Coffee Beans (kg)', category: 'Beverages', unit: 'kg', cost: 1200, reorder: 5 },
    { sku: 'TEA-001', name: 'Premium Tea (kg)', category: 'Beverages', unit: 'kg', cost: 850, reorder: 5 },
    { sku: 'SGR-001', name: 'White Sugar (kg)', category: 'Dry Goods', unit: 'kg', cost: 120, reorder: 20 },
    { sku: 'SLT-001', name: 'Table Salt (kg)', category: 'Dry Goods', unit: 'kg', cost: 45, reorder: 10 },
    { sku: 'CLN-001', name: 'Floor Cleaner (5L)', category: 'Cleaning', unit: 'bottle', cost: 650, reorder: 5 },
    { sku: 'DSH-001', name: 'Dishwashing Liquid (5L)', category: 'Cleaning', unit: 'bottle', cost: 480, reorder: 5 },
  ];

  const insertItem = db.prepare(`
    INSERT INTO items (id, sku, name, category, unit, reorder_level, unit_cost, expiry_tracking)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?)
  `);

  const insertStock = db.prepare(`
    INSERT INTO stock_levels (item_id, quantity) VALUES (?, ?)
  `);

  for (const item of items) {
    const id = uuidv4();
    insertItem.run(id, item.sku, item.name, item.category, item.unit, item.reorder, item.cost, item.expiry ? 1 : 0);
    insertStock.run(id, Math.floor(Math.random() * 30) + item.reorder);
  }

  db.prepare(`
    INSERT INTO settings (key, value) VALUES
    ('company_name', 'Demo Restaurant'),
    ('branch_name', 'Main Branch'),
    ('branch_code', 'BR001'),
    ('currency', 'KES'),
    ('valuation_method', 'weighted_average'),
    ('sync_enabled', 'false'),
    ('sync_api_url', ''),
    ('low_stock_alert', 'true')
  `).run();
}
