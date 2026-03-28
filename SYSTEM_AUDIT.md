# OffbeatTrips Email Sender - System Audit & Fix Guide

**Date**: Feb 23, 2026  
**Status**: Issues identified and ready to fix

---

## Audit Findings

### Working Components

1. Server setup: Express, CORS, and Cookie Parser are configured.
2. Authentication: JWT + `httpOnly` cookie flow is implemented.
3. Admin store: bcrypt password hashing is in place.
4. Frontend build: Tailwind CSS and Vite setup are present.
5. UI/UX: Responsive dashboard and workflow screens are implemented.
6. Email templates: branded HTML and PDF output are available.

### Critical Issues Identified

#### Issue #1: SMTP password handling

- **File**: `server/.env`
- **Problem**: SMTP secrets must live only in local or cloud environment variables, never in git-tracked files
- **Risk**: exposure, expiry, or broken delivery
- **Fix**: keep SMTP credentials in untracked environment configuration and rotate previously exposed values

#### Issue #2: Missing env validation on startup

- **File**: `server/index.js`
- **Problem**: the server starts even when downstream integrations are misconfigured
- **Impact**: failures appear later during runtime
- **Fix**: validate SMTP and connected services early, then log actionable warnings

#### Issue #3: Production logging depth

- **File**: `server/routes/email.js`
- **Problem**: runtime failures depend heavily on console logs
- **Fix**: add structured logging / monitoring for deployment environments

#### Issue #4: Frontend modal behavior

- **File**: `frontend/public/index.html`
- **Problem**: confirmation modal layout may vary by screen size
- **Fix**: validate on mobile, tablet, and desktop after each UI change

---

## Step-by-Step Fix Guide

### Step 1: Verify SMTP credentials

```bash
# Open server/.env and check:
# - SMTP_HOST
# - SMTP_PORT
# - SMTP_USER
# - SMTP_PASS
# - EMAIL_FROM
```

**Action required**:

1. Confirm the sender mailbox is active.
2. Confirm 2FA / app-password requirements for the SMTP provider.
3. Update `server/.env` with the current SMTP credentials.
4. Restart the backend after any change.

### Step 2: Verify admin login works

```bash
cd server
npm start
```

Then test:

```bash
curl -X POST http://localhost:4000/api/login \
  -H "Content-Type: application/json" \
  -d '{"email":"ops@example.com","password":"your-password"}' \
  -v
```

Expected result:

- HTTP 200
- `Set-Cookie: token=...; HttpOnly`
- response body with the authenticated email

### Step 3: Test the send-email endpoint

```bash
curl -X POST http://localhost:4000/api/send-email \
  -H "Content-Type: application/json" \
  -H "Cookie: token=YOUR_TOKEN_HERE" \
  -d '{
    "recipient": "your-test-email@example.com",
    "name": "Test User",
    "subject": "Test Email",
    "template": "confirmation",
    "templateData": {
      "guestName": "John Doe",
      "checkIn": "2026-03-01",
      "checkOut": "2026-03-05",
      "property": "Test Villa",
      "rooms": "1",
      "adults": "2",
      "kids": "-",
      "mealPlan": "Half Board"
    },
    "saveContact": false
  }' \
  -v
```

Expected result:

- HTTP 200
- `{ "ok": true, ... }`

### Step 4: Verify frontend setup

1. Start the backend.
2. Start the frontend dev server or deploy the production build.
3. Open the app in a browser.
4. Check browser console and network tab for failures.
5. Test login, preview, send, export, and history flows.

### Step 5: Run end-to-end smoke test

1. Log in with a configured admin account.
2. Create a sample lead.
3. Open the guest mail flow.
4. Preview the email and PDF.
5. Send a test email.
6. Verify the booking/history row in Google Sheets.

---

## Verification Checklist

- [ ] SMTP credentials verified
- [ ] Server starts cleanly
- [ ] Login works
- [ ] Preview works
- [ ] Email send works
- [ ] History logs appear in Google Sheets
- [ ] Mobile and desktop UI are both usable
- [ ] No secrets are present in tracked repo files

---

## Common Issues and Solutions

| Issue | Cause | Solution |
|---|---|---|
| 401 Unauthorized | Missing or expired auth cookie | Log in again |
| Email send fails | SMTP config invalid | Recheck `SMTP_*` values |
| BA sync not running | Missing Azure SQL or Sheets credentials | Recheck `AZURE_SQL_*` and Google env vars |
| Contacts not loading | Google Sheets auth issue | Verify service account access |
| WhatsApp not sending | Twilio not configured | Add Twilio env vars or use manual fallback |

---

## Deployment Checklist

- [ ] Set `NODE_ENV=production`
- [ ] Use a strong `JWT_SECRET`
- [ ] Set real admin bootstrap credentials
- [ ] Configure SMTP securely
- [ ] Configure Google Sheets access
- [ ] Configure Azure SQL only if BA sync is needed
- [ ] Rotate any previously exposed secret before public release

---

## Next Steps

1. Reconfirm all runtime secrets outside git.
2. Run tests.
3. Perform one final pre-push secret scan.
4. Publish only after rotating any credential that was previously exposed.
