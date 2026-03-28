# Deploy OffbeatTrips to one Azure Web App

This project can run as **one Azure App Service (Linux)** with no database (Google Sheets is the data store).

## 1) Create Azure Web App

1. In Azure Portal, create **App Service**:
   - Publish: `Code`
   - Runtime stack: `Node 20 LTS`
   - Operating system: `Linux`
2. If your App Service is **Linux**, set **Startup Command** to:

```bash
npm start
```

3. If your App Service is **Windows**, no startup command is required. The deployed [`web.config`](./server/web.config) starts `index.js`.

## 2) Configure Application Settings (Environment Variables)

In **Settings -> Environment variables**, add:

- `GOOGLE_SHEET_ID`
- `GOOGLE_SERVICE_ACCOUNT_JSON`
- `SMTP_HOST`
- `SMTP_PORT`
- `SMTP_SECURE`
- `SMTP_USER`
- `SMTP_PASS`
- `EMAIL_FROM`
- `EMAIL_FROM_NAME`
- `JWT_SECRET`
- `NODE_ENV` = `production`
- `WEBSITE_NODE_DEFAULT_VERSION` = `~20`
- `PORT` (optional; App Service already provides one)

Notes:
- Paste `GOOGLE_SERVICE_ACCOUNT_JSON` as one-line JSON.
- Never commit `.env` to GitHub.
- Leave `WEBSITE_RUN_FROM_PACKAGE` unset because this app writes runtime files.
- Booking/proposal PDF generation now runs with an internal no-browser renderer, so Chrome or `PUPPETEER_EXECUTABLE_PATH` is not required on Azure App Service.
- This repo now supports Windows App Service by deploying `server/web.config` with the backend package.

## 3) Connect GitHub deployment

This repo includes workflow: `.github/workflows/deploy-azure-webapp.yml`.

Add GitHub repository secrets:

- `AZURE_WEBAPP_PUBLISH_PROFILE` = publish profile XML from Azure Portal

Then push to `main` to trigger deployment.

## 4) Post-deploy check

1. Open `https://<your-app-name>.azurewebsites.net`
2. Verify login works
3. Test one Lead save and one Guest confirmation
4. In App Service -> Log stream, verify no runtime errors

## Why single Web App works here

- Workflow copies the frontend build into `server/public` and deploys only `server/`.
- Data persistence is via Google Sheets API, so no Azure DB is required.
