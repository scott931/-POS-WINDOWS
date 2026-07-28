# REQ PRO — Native Windows Edition (WPF)

True **native Windows desktop application** built with **WPF + .NET 8 + SQLite**.

## Requirements

- Windows 10/11
- [.NET 8 SDK](https://dotnet.microsoft.com/download/dotnet/8.0)

## Quick start

```powershell
cd "c:\Users\SC\Documents\POS WINDOWS\req-pro-native"
dotnet restore
dotnet run --project ReqPro
```

## Publish standalone `.exe`

```powershell
dotnet publish ReqPro -c Release -r win-x64 --self-contained true -p:PublishSingleFile=true
```

## Demo login

Password for all accounts: **admin123**

| Username | Role |
|----------|------|
| admin | Administrator |
| manager | Store Manager |
| keeper | Store Keeper |
| accountant | Accountant |
| director | Director (reports only) |
| receiver | Receiving Person |

## Complete modules

| Module | Features |
|--------|----------|
| **Dashboard** | KPIs, recent GRNs, low stock alerts |
| **Goods Received** | Create GRN, submit/approve/reject/finalize, view detail, landed costs, stock credit, journal posting |
| **Requisitions** | Create, approve/reject, issue stock, actual vs issued, returns to store |
| **Stock** | Inventory, valuation, aging, adjustments (create & approve) |
| **Suppliers** | List, add new suppliers |
| **Accounting** | Budget variance, journal entries, Sage CSV/XML, QuickBooks IIF export |
| **Reports** | GRN register, requisition summary, variance, supplier performance, stock aging, budget, audit trail, valuation |
| **Sync** | Offline queue, cloud sync config, retry failed |
| **Users** | Admin user management, role-based access |
| **Settings** | Company/branch config, valuation method, database path |

## Database

- **Path:** `%LOCALAPPDATA%\ReqPro\reqpro.db`
- **Exports:** `Documents\REQ PRO Exports\`

## Architecture

```
ReqPro/
├── Data/          SQLite init, schema, seed
├── Models/        Data models
├── Services/      Business logic (C#)
├── Dialogs/       Create/detail dialogs
├── Views/         Main module screens
└── Styles/        WPF theme
```

## Both versions

- **`req-pro/`** — Electron (web UI, cross-platform)
- **`req-pro-native/`** — WPF (true native Windows, all modules)
