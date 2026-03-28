# OffbeatTrips ERP

OffbeatTrips ERP is a full-stack internal operations app for lead management, partner communication, guest booking mailers, PDF voucher generation, WhatsApp follow-up, and BA lead sync.

The project combines a React + Vite frontend with a Node.js + Express backend. Business data is stored in Google Sheets, outbound mail is sent with Nodemailer, guest PDFs are generated server-side, and BA leads can be imported from Azure SQL into the ERP workflow.

## What This App Does

- Admin login with JWT stored in an `httpOnly` cookie
- Lead submission, editing, exporting, and deletion
- Vendor query / confirmation emails with PDF attachments
- Guest booking confirmations and proposal emails with branded PDF output
- WhatsApp message support for guest communication
- History views for bookings and vendor activity
- Contact management backed by the `Contacts` Google Sheet tab
- BA lead sync from Azure SQL view `vw_ERP_ActiveLeads` into a `BALeads` Google Sheet tab
- Azure App Service deployment workflow with GitHub Actions

## Tech Stack

- Frontend: React 18, Redux Toolkit, React Router, Vite, Tailwind CSS
- Backend: Node.js, Express, JWT, Cookie Parser, CORS
- Email / documents: Nodemailer, QRCode, custom PDF builder
- Data stores: Google Sheets API, Azure SQL
- Messaging: Twilio WhatsApp API (optional)
- Testing: Jest, Supertest

## Project Structure

```text
.
|-- frontend/
|   |-- src/App.jsx                 # Main ERP UI
|   |-- src/store/                  # Redux store + auth slice
|   |-- src/utils/whatsapp.js       # WhatsApp text + URL helpers
|   `-- vite.config.js              # Dev proxy to backend
|-- server/
|   |-- index.js                    # Express app bootstrap
|   |-- server.js                   # HTTP server entrypoint
|   |-- routes/
|   |   |-- auth.js                 # Login, session, password reset
|   |   |-- leads.js                # Lead CRUD
|   |   |-- baLeads.js              # BA lead sync / import tracking
|   |   |-- email.js                # Vendor / partner email APIs
|   |   |-- bookings.js             # Guest preview + send APIs
|   |   |-- contacts.js             # Contact listing / CSV export
|   |   `-- history.js              # Booking + vendor history APIs
|   `-- utils/
|       |-- googleSheets.js         # Sheets headers, read/write/update/delete
|       |-- azureSql.js             # Azure SQL connection + BA query
|       |-- syncBAleads.js          # Scheduler + sync state
|       |-- adminStore.js           # Local admin credential store
|       `-- simplePdf.js            # PDF renderer
|-- docker-compose.yml
|-- deploy-env-vars.ps1
|-- DEPLOY_AZURE_WEBAPP.md
|-- USER_GUIDE.md
`-- WHATSAPP_SETUP.md
```

## Functional Modules

### 1. Authentication

- `POST /api/login` validates an admin email + password and issues a JWT cookie
- `GET /api/me` restores the logged-in session
- `POST /api/logout` clears the cookie
- `POST /api/admin/reset-password` updates the current admin password
- `POST /api/admin/forgot-password` resets a password with the configured reset token

Admin users are bootstrapped from environment variables and persisted in `server/admin.json` at runtime. That file is intentionally ignored from git.

### 2. Lead Management

Leads are stored in the `Leads` Google Sheet tab with support for:

- new lead creation
- lead updates by row or identifier
- lead deletion
- status / owner filtering
- CSV export of filtered results
- handoff from BA Leads into the standard lead form

### 3. Vendor Mailer

The vendor mail flow supports:

- query and confirmation templates
- optional contact save to the `Contacts` tab
- vendor history logging to `VendorHistory`
- branded HTML email rendering
- PDF attachment generation without Puppeteer

### 4. Guest Booking / Proposal Flow

The guest mail flow supports:

- booking confirmation preview
- proposal preview
- PDF voucher / proposal generation
- QR code generation
- WhatsApp log entries
- booking history persistence to the `Bookings` tab
- optional Twilio-powered WhatsApp sending

### 5. BA Lead Sync

BA lead sync pulls rows from Azure SQL view `vw_ERP_ActiveLeads`, writes them into the `BALeads` Google Sheet tab, and tracks:

- sync status
- inserted vs skipped rows
- last run metadata
- whether a BA lead has already been imported into ERP

## Google Sheets Tabs Used

The backend automatically creates and syncs header rows for these tabs:

- `Leads`
- `Bookings`
- `Contacts`
- `VendorHistory`
- `BALeads`

These headers are defined in `server/utils/googleSheets.js`.

## Environment Variables

Copy `server/.env.example` to `server/.env` and fill the real values.

### Core app

| Variable | Required | Purpose |
|---|---|---|
| `PORT` | No | Backend port, defaults to `4000` |
| `JWT_SECRET` | Yes | JWT signing secret |
| `JWT_EXPIRES` | No | Token lifetime, defaults to `8h` |
| `EMAIL_FROM_NAME` | Yes | Display name for outbound emails |
| `EMAIL_FROM` | Yes | From address for outbound emails |

### SMTP

| Variable | Required | Purpose |
|---|---|---|
| `SMTP_HOST` | Yes | SMTP host |
| `SMTP_PORT` | Yes | SMTP port |
| `SMTP_SECURE` | Yes | `true` for implicit TLS, otherwise `false` |
| `SMTP_USER` | Yes | SMTP username |
| `SMTP_PASS` | Yes | SMTP password or app password |

### Admin bootstrap

| Variable | Required | Purpose |
|---|---|---|
| `ADMIN_EMAILS` | Recommended | Comma-separated admin email list |
| `ADMIN_PASSWORDS` | Recommended | Comma-separated passwords aligned with `ADMIN_EMAILS` |
| `ADMIN_EMAIL` | Optional | Single-admin bootstrap fallback |
| `ADMIN_PASSWORD` | Optional | Single-admin bootstrap fallback |
| `ADMIN_RESET_TOKEN` | Recommended | Token for forgot-password reset |

### Google Sheets

| Variable | Required | Purpose |
|---|---|---|
| `GOOGLE_SHEET_ID` | Yes | Spreadsheet ID used as the ERP datastore |
| `GOOGLE_SERVICE_ACCOUNT_JSON` | Yes | One-line service account JSON with Sheets access |

### Azure SQL / BA leads

| Variable | Required | Purpose |
|---|---|---|
| `AZURE_SQL_USER` | For BA sync | Azure SQL username |
| `AZURE_SQL_PASSWORD` | For BA sync | Azure SQL password |
| `AZURE_SQL_SERVER` | For BA sync | Azure SQL server host |
| `AZURE_SQL_DATABASE` | For BA sync | Azure SQL database name |
| `BA_LEADS_AUTO_SYNC` | No | Set `false` to disable scheduler |
| `BA_LEADS_SYNC_INTERVAL_MS` | No | Sync interval in milliseconds |

### WhatsApp

| Variable | Required | Purpose |
|---|---|---|
| `TWILIO_ACCOUNT_SID` | Optional | Twilio Account SID |
| `TWILIO_AUTH_TOKEN` | Optional | Twilio auth token |
| `TWILIO_WHATSAPP_NUMBER` | Optional | Twilio WhatsApp sender number |
| `WHATSAPP_DEFAULT_NUMBER` | Optional | Default support number used in CTA links |

## Local Development

### Backend

```bash
cd server
npm install
copy .env.example .env
npm run dev
```

The backend runs on `http://localhost:4000`.

### Frontend

```bash
cd frontend
npm install
npm run dev
```

The Vite dev server proxies `/api` requests to `http://localhost:4000`.

### Full stack with Docker

```bash
docker compose up --build
```

Make sure `server/.env` exists before starting Docker.

## Scripts

### Frontend

- `npm run dev`
- `npm run build`
- `npm run preview`

### Backend

- `npm start`
- `npm run dev`
- `npm test`

## API Summary

### Auth

- `POST /api/login`
- `POST /api/logout`
- `GET /api/me`
- `POST /api/admin/reset-password`
- `POST /api/admin/forgot-password`

### Leads

- `POST /api/leads`
- `POST /api/leads/whatsapp-log`
- `GET /api/leads`
- `GET /api/leads/:id`
- `PUT /api/leads/:id`
- `DELETE /api/leads/:id`

### BA Leads

- `GET /api/ba-leads`
- `POST /api/ba-leads/sync`
- `GET /api/ba-leads/sync/status`
- `POST /api/ba-leads/imported`
- `DELETE /api/ba-leads/:sourceLeadId`

### Vendor / partner email

- `POST /api/send-email`
- `GET /api/send-email/test`

### Guest bookings

- `POST /api/bookings/preview`
- `POST /api/bookings/confirm`
- `POST /api/bookings/whatsapp-log`

### Contacts and history

- `GET /api/contacts`
- `GET /api/contacts/export`
- `GET /api/history`
- `DELETE /api/history`

## Testing

Server tests cover:

- email send route behavior
- lead list / delete flows
- history read / clear flows
- PDF generation smoke tests

Run them with:

```bash
cd server
npm test
```

## Deployment

This repository contains:

- `.github/workflows/deploy-azure-webapp.yml` for Azure App Service deployment
- `DEPLOY_AZURE_WEBAPP.md` for deployment notes
- `deploy-env-vars.ps1` as a public-safe template for setting Azure app settings

The GitHub Action builds the frontend, copies it into `server/public`, installs production dependencies, zips the server bundle, and deploys it to Azure Web App.

## Security Notes

- Real secrets have been removed from tracked files
- `server/.env`, `server/admin.json`, cookies, and zip artifacts are git-ignored or removed
- Do not commit SMTP passwords, JWT secrets, Google service account JSON, or Twilio tokens
- Rotate any credential that was ever committed to git before making the repo public
- Use strong admin passwords and a non-default `JWT_SECRET`

## Additional Documentation

- `USER_GUIDE.md` for operations usage
- `WHATSAPP_SETUP.md` for WhatsApp setup
- `DEPLOY_AZURE_WEBAPP.md` for Azure deployment
- `SYSTEM_AUDIT.md` for historic audit notes

## Public Repo Checklist

- [ ] Replace every placeholder in `server/.env`
- [ ] Verify Google Sheet sharing for the service account
- [ ] Verify Azure SQL credentials if BA sync is required
- [ ] Verify SMTP sender identity
- [ ] Rotate previously exposed credentials
- [ ] Rebuild frontend assets before production deployment if UI code changes
