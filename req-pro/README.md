# REQ PRO — Store Requisition System

Offline-first Windows desktop application for restaurant inventory management, store requisitions, cost centre accounting, and Sage/QuickBooks integration.

## Features

- **Goods Received (GRN)** — Supplier deliveries, quality checks, landed cost allocation, approval workflow
- **Store Requisitions** — Department requests, approval, stock issuing, actual vs issued tracking
- **Cost Centre Accounting** — Double-entry journal (credit store, debit cost centre), budget variance
- **Stock Management** — Inventory levels, valuation, aging, low stock alerts
- **Supplier Management** — Supplier database with contacts and payment terms
- **Reports** — GRN register, requisition summary, variance, supplier performance, audit trail
- **Accounting Export** — Sage CSV/XML, QuickBooks IIF
- **Offline-First** — SQLite local database, background sync queue when online
- **Role-Based Security** — Admin, Director, Accountant, Store Manager, Store Keeper, Receiving Person

## Requirements

- Windows 10/11
- Node.js 18+ (for development)
- 4GB RAM minimum (8GB recommended)

## Quick Start

```bash
cd req-pro
npm install
npm run electron:dev
```

## Demo Login

All demo accounts use password: **admin123**

| Username   | Role           |
|-----------|----------------|
| admin     | Administrator  |
| manager   | Store Manager  |
| keeper    | Store Keeper   |
| accountant| Accountant     |
| director  | Director       |
| receiver  | Receiving Person |

## Build Windows Installer

```bash
npm run electron:build
```

Installer output: `release/REQ PRO Setup.exe`

## Data Storage

- Local SQLite database: `%APPDATA%/req-pro/reqpro.db`
- Export files: `Documents/REQ PRO Exports/`

## Sync Configuration

1. Go to **Sync Status** in the app
2. Enable cloud sync and enter your API URL
3. Data syncs automatically every 60 seconds when online

## Workflow Examples

### GRN Workflow
1. Receiving Person creates GRN → Submit
2. Store Manager approves → Store Keeper finalizes
3. Stock credited, journal entry posted automatically

### Requisition Workflow
1. Department head creates requisition
2. Store Manager approves quantities
3. Store Keeper issues stock → Cost centre debited, store credited

## License

Perpetual license — REQ PRO Platform © 2026
