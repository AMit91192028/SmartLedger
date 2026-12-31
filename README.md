# SmartLedger — Smart Expense & Investment Management System

SmartLedger is a full-stack personal and business finance web application built with React, Node.js, Express, MongoDB, Google Gemini Vision AI, and Tesseract.js. It helps users track available funds, expenses, investment outflows, AI-scanned UPI screenshots, automated bills, and interactive analytics.

---

## Features

- **Real-time Financial Dashboard**: Tracks Total Available Funds, Total Funds Added, Total Money Spent, Remaining Balance, Total Investments, utilization progress bar, monthly charts, and category breakdowns.
- **Integer Paise Precision**: All monetary values are stored in MongoDB as integer **paise** (`100 paise = ₹1.00`) to eliminate floating-point rounding errors.
- **Fund Management**: Record and filter incoming funds by source, sender, payment method, and date.
- **Expense & Investment Tracking**: Full CRUD for expenses and investments (`Investment`, `Automobile`, `Fuel`, `Shopping`, `Business`, `Personal`, `Food`, `Transportation`, `Other`) with optional payment screenshot upload. Investment outflows are counted once in remaining balance calculations.
- **AI-Powered UPI Screenshot Scanner**:
  - Drag-and-drop single or multiple screenshots from Google Pay, PhonePe, Paytm, BHIM UPI, or banking apps.
  - Supports **Google Gemini Vision AI** (with automatic fallback to **Tesseract.js** local OCR).
  - Extracts multiple transactions per screenshot into an editable preview table.
  - Duplicate detection via UTR/Transaction ID and matching amount + recipient + date.
  - Pending, failed, and cancelled transactions are never deducted from the balance.
  - Explicit AI disclosure and opt-in screenshot retention.
- **Automated Bill Generator & Bill History**: Generate personal expense statements (all, date range, category, or selected transactions) and export as **PDF**, **PNG**, **Print**, **Share**, or **CSV**.
- **Analytics & Reports**: Interactive Recharts visualizations for funds vs expenses, remaining balance trend, daily spending, category breakdown, and top recipients.
- **Security & Privacy**: JWT authentication, bcrypt password hashing, per-user data isolation, Helmet security headers, rate limiting, and full JSON export / financial data deletion.
- **Light & Dark Modes**: Clean responsive fintech UI with dedicated CSS files per component (no Tailwind CSS).

---

## Project Structure

```text
Projecc/
├── client/                  # React + Vite frontend
│   ├── src/
│   │   ├── components/      # Reusable UI components (each with its own .css)
│   │   ├── context/         # AuthContext, ThemeContext, ToastContext
│   │   ├── pages/           # All 12 application pages (each with its own .css)
│   │   ├── services/        # Axios instance with JWT interceptor
│   │   ├── styles/          # CSS variables (light/dark) and global styles
│   │   └── utils/           # INR formatters, CSV export, constants
│   └── package.json
├── server/                  # Node.js + Express + Mongoose backend
│   ├── src/
│   │   ├── config/          # DB connection & constants
│   │   ├── controllers/     # Route handlers
│   │   ├── middleware/      # JWT auth, Multer upload, error handler
│   │   ├── models/          # User, Fund, Transaction, Bill schemas
│   │   ├── routes/          # Express REST routers
│   │   ├── seed/            # Sample data seeder
│   │   └── services/        # Finance calculations, duplicate detection, Gemini & Tesseract OCR
│   ├── tests/               # Node test suite (balance, duplicate, OCR parser)
│   ├── .env.example
│   └── package.json
├── docs/
│   └── API.md               # REST API documentation
└── README.md
```

---

## Installation & Setup

### Prerequisites
- **Node.js** v18+ (recommended v20+)
- **MongoDB Atlas** account (or local MongoDB instance)
- **Google Gemini API Key** (optional; Tesseract.js works offline without an API key)

---

### Windows (PowerShell)

```powershell
# 1. Install backend dependencies
cd server
npm install

# 2. Configure environment variables
copy .env.example .env
# Edit .env with your MONGODB_URI, JWT_SECRET, and GEMINI_API_KEY

# 3. (Optional) Seed sample demo data
npm run seed

# 4. Start backend server
npm run dev

# 5. In a new terminal, install and start frontend
cd ..\client
npm install
npm run dev
```

---

### macOS & Linux (Bash / Zsh)

```bash
# 1. Install backend dependencies
cd server
npm install

# 2. Configure environment variables
cp .env.example .env
# Edit .env with your MONGODB_URI, JWT_SECRET, and GEMINI_API_KEY

# 3. (Optional) Seed sample demo data
npm run seed

# 4. Start backend server
npm run dev

# 5. In a new terminal, install and start frontend
cd ../client
npm install
npm run dev
```

---

## Running Tests

Run the backend unit tests (balance calculations, duplicate detection, and OCR text parsing):

```bash
cd server
npm test
```

Build the frontend for production:

```bash
cd client
npm run build
```

---

## Demo Account (After Running `npm run seed`)

- **Email**: `demo@smartledger.in`
- **Password**: `Password@123`

---

## API Documentation

See [docs/API.md](./docs/API.md) for full REST endpoint specifications.
