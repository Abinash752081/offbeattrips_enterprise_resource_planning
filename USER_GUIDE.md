# OffbeatTrips ERP - User Guide

Version: 2.0
Last Updated: March 12, 2026
Audience: Operations Team, Management

---

## 1. Purpose

OffbeatTrips ERP is used for:

- lead capture and lead follow-up tracking
- vendor email communication
- guest booking confirmation and proposal sending
- Google Sheets based record keeping
- history review, export, and controlled cleanup

This guide is written for day-to-day business use, not for development.

---

## 2. Main Modules

After login, the app shows these modules:

1. Dashboard
2. Lead Submission
3. Edit & Update
4. History
5. Mail to Vendor
6. Mail to Guest

---

## 3. Google Sheet Tabs Used

The system saves business data into these tabs:

- `Leads`
- `Bookings`
- `Contacts`
- `VendorHistory`

What each tab stores:

- `Leads`: inquiry and follow-up data
- `Bookings`: guest booking confirmations, guest queries, WhatsApp booking logs
- `Contacts`: saved vendor/partner contacts
- `VendorHistory`: vendor email send history

Important:

- data shown in the app is linked to these Google Sheet tabs
- if you update a lead from the app, the same row is updated in Google Sheets
- if you delete from supported screens, the matching row is removed from Google Sheets

---

## 4. Login

Open the app URL provided by the team and log in using your admin email and password.

If login fails:

- check email spelling
- check password
- make sure the backend is running or the Azure app is live

Do not store passwords inside this guide.

---

## 5. Lead Submission

Use `Lead Submission` to create a new lead.

Main fields:

- Customer Name
- Mobile No.
- Email ID
- Visit Date
- Visit Destination
- Number of Travelers
- Lead Source
- Budget
- Status
- Assigned To
- Remarks
- Last Contact
- Next Follow-up

Also available:

- hotel costing
- vendor costing
- flight costing
- customer payment
- vendor payment

What happens on save:

- lead is validated
- lead is saved to the `Leads` tab in Google Sheets

Status values supported:

- `New`
- `In Progress`
- `Follow-up`
- `Converted`
- `Lost`

---

## 6. Edit & Update

Use `Edit & Update` to review recent leads and perform quick actions.

### Available filters

- search by name, mobile, email, destination, status, edited by
- status filter
- owner filter (`Assigned To`)

Owner filter behavior:

- options come from the `Assigned To` values stored in the `Leads` sheet
- the dropdown is not hardcoded

### Available actions

- `Edit`: opens the lead in Lead Submission for editing
- `Email`: opens the guest mail form using lead data
- `Delete`: deletes that lead from the Google Sheet
- `Export`: opens an export modal

### Lead export

When you click `Export`:

- a modal opens in front of the screen
- you can choose which columns to include
- `Select All` and `Unselect All` are available
- clicking download exports only the currently filtered leads

Important:

- export follows the active filters
- if you filtered by status, owner, or search, only those visible results are exported
- delete is row-wise, not bulk delete

---

## 7. Mail to Vendor

Use `Mail to Vendor` for partner/vendor communication.

Typical use cases:

- rate query
- booking confirmation to partner

### What this screen supports

- query and confirmation templates
- contact selection from saved contacts
- save contact while sending
- email preview
- WhatsApp quick action

### Contact list behavior

Saved contacts come from the `Contacts` Google Sheet tab.

The contact list:

- loads on screen open
- refreshes after successful save-contact send
- can be searched
- can be exported as CSV

### Query fields

For rate query, users can fill:

- destination
- query month
- query year
- meal plan
- rooms
- adults
- kids
- custom notes

### Confirmation fields

For vendor confirmation, users can fill:

- check-in
- check-out
- property
- guest name
- rooms
- meal plan
- adults
- kids

### What happens on send

- email is sent to vendor/partner
- if `Save Contact` is checked, contact is written to `Contacts`
- send log is written to `VendorHistory`
- a PDF attachment is generated without Chrome/Puppeteer

---

## 8. Mail to Guest

Use `Mail to Guest` for:

- guest booking confirmation
- guest proposal / query

### Main capabilities

- email preview
- voucher/proposal preview
- PDF attachment generation
- QR code inside PDF
- WhatsApp message support

### Booking confirmation flow

Typical fields:

- guest name
- guest email
- WhatsApp number
- destination
- property
- check-in
- check-out
- adults
- kids
- room category
- meal plan
- costing
- custom notes

On confirmation send:

- email is sent
- PDF voucher is attached
- booking log is saved into `Bookings`
- WhatsApp status is also logged

### Guest query flow

For guest proposals, users can send:

- destination
- stay options
- inclusions
- exclusions
- payment policy
- cancellation policy
- notes

Proposal PDF and preview are supported.

---

## 9. History

Use `History` to review data already stored in Google Sheets.

There are two tabs:

1. `Bookings`
2. `Vendor History`

### Bookings tab

Shows records from the `Bookings` sheet, including:

- date/time
- guest name
- type
- recipient
- destination/property
- travel dates
- adults/kids
- total cost
- status
- admin email

### Vendor History tab

Shows records from the `VendorHistory` sheet, including:

- date/time
- recipient
- recipient name
- subject
- template
- destination/property
- travel dates
- guests
- save contact flag
- status
- admin email

### History filters

The history screen supports:

- search
- date from
- date to
- tab-based view (`Bookings` or `Vendor History`)

### History export

When you click `Export`:

- a modal opens
- choose which columns you want
- use `Select All` or `Unselect All`
- export downloads a CSV
- export always follows the currently visible filtered history

This means:

- if search is active, export uses search results
- if date range is active, export uses that date range
- if you are on `Bookings`, only bookings export
- if you are on `Vendor History`, only vendor history export

### Clear History

`Clear History` is available in the History screen.

Important rules:

- date range should be selected first
- clear works only for the active tab
- only rows matching the selected date range in that tab are deleted
- it does not delete all history unless your date range covers all data
- confirmation is shown before deletion

Examples:

- if you are on `Bookings` and filter March 1 to March 10, only those booking rows are deleted
- if you are on `Vendor History` and filter one week, only those vendor history rows are deleted

---

## 10. Export Behavior Summary

### Edit & Update export

Uses:

- search
- status filter
- owner filter

Result:

- only filtered leads are exported

### History export

Uses:

- active tab
- search
- date from
- date to

Result:

- only filtered rows are exported

### Column selection

All export modals support:

- custom column selection
- `Select All`
- `Unselect All`
- manual checkbox selection

---

## 11. Delete Behavior Summary

### Lead delete

- deletes one selected lead
- removes it from the `Leads` sheet

### Clear History

- deletes filtered history rows for the active tab
- removes them from `Bookings` or `VendorHistory` sheet

---

## 12. PDF Notes

Current PDF generation is browser-free.

This means:

- no Chrome installation is required on Azure
- PDF works on Azure Web App without Puppeteer setup
- preview and attached PDF follow the new branded design

PDF supports:

- booking voucher
- proposal PDF
- QR code
- branding header/footer
- watermark/stamp style

---

## 13. Common Daily Workflows

### Workflow A: Create and assign a lead

1. Open `Lead Submission`
2. Fill customer details
3. choose status
4. set `Assigned To`
5. save

Result:

- lead appears in `Leads`
- lead becomes available in `Edit & Update`

### Workflow B: Update lead status

1. Open `Edit & Update`
2. filter/search the lead
3. click `Edit`
4. change status or owner
5. save

Result:

- same lead row is updated in Google Sheets

### Workflow C: Send vendor query and save contact

1. Open `Mail to Vendor`
2. choose `Rate Query`
3. fill travel details
4. check `Save Contact`
5. send

Result:

- vendor mail is sent
- contact goes to `Contacts`
- log goes to `VendorHistory`

### Workflow D: Send guest confirmation

1. Open `Mail to Guest`
2. fill booking details
3. preview email and voucher
4. send confirmation

Result:

- guest email is sent
- PDF voucher is attached
- booking log goes to `Bookings`

### Workflow E: Export filtered history

1. Open `History`
2. choose `Bookings` or `Vendor History`
3. apply date range and search
4. click `Export`
5. choose required columns
6. click download

Result:

- CSV contains only filtered rows and selected columns

---

## 14. Troubleshooting

### Problem: contact not visible in vendor screen

Check:

- was `Save Contact` enabled during vendor send
- did the send succeed
- does the contact exist in `Contacts` sheet
- click `Refresh` in the contact panel

### Problem: owner not visible in owner filter

Check:

- was `Assigned To` actually saved in the lead
- is that value present in the `Leads` sheet
- refresh `Edit & Update`

### Problem: history looks empty

Check:

- active tab
- search text
- date range
- whether the rows exist in `Bookings` or `VendorHistory`

### Problem: export file is empty

Check:

- filters may be too narrow
- no columns may be selected
- current tab may have no visible records

### Problem: clear history deleted fewer rows than expected

Reason:

- clear follows the selected date range and active tab only

---

## 15. Safety Notes

- do not share admin credentials in documents or screenshots
- do not paste SMTP password, JWT secret, or Google service account JSON into chat or public docs
- take backup/export before large cleanup actions
- use date filter carefully before `Clear History`

---

## 16. Quick Reference

### Modules

- Dashboard
- Lead Submission
- Edit & Update
- History
- Mail to Vendor
- Mail to Guest

### Google Sheet tabs

- Leads
- Bookings
- Contacts
- VendorHistory

### Supported major actions

- create lead
- edit lead
- delete lead
- export filtered leads
- send vendor mail
- auto-save contacts
- send guest booking/proposal
- view booking history
- view vendor history
- export filtered history
- clear date-filtered history

---

Document Owner: OffbeatTrips Operations
Status: Active
