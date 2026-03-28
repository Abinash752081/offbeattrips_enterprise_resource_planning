const express = require('express');
require('dotenv').config();
const path = require('path');
const fs = require('fs');
const adminStore = require('./utils/adminStore');
const { syncSheetHeaders } = require('./utils/googleSheets');
const { startBALeadSyncScheduler } = require('./utils/syncBAleads');

const app = express();
app.use(require('cors')());
app.use(require('cookie-parser')());
app.use(express.json());

app.get('/favicon.ico', (req, res) => {
  res.status(204).end();
});

// API routes
app.use('/api', require('./routes/auth'));
const emailRoute = require('./routes/email');
app.use('/api/send-email', emailRoute);
app.use('/api/contacts', require('./routes/contacts'));
app.use('/api/leads', require('./routes/leads'));
app.use('/api/ba-leads', require('./routes/baLeads'));
app.use('/api/history', require('./routes/history'));
app.use('/api/bookings', require('./routes/bookings'));

// Azure deploys the built frontend into server/public.
const staticDir = path.join(__dirname, 'public');
const indexFile = path.join(staticDir, 'index.html');

if (fs.existsSync(indexFile)) {
  app.use(express.static(staticDir));

  // SPA fallback to index.html
  app.get('*', (req, res) => {
    res.sendFile(indexFile);
  });
} else {
  console.warn('No frontend build found. Expected server/public/index.html.');
}

// ensure admin credentials exist (synchronous init)
adminStore.initIfMissingFromEnv(process.env);

syncSheetHeaders(['Leads', 'Bookings', 'Contacts', 'VendorHistory', 'BALeads'])
  .then(() => {
    console.log('✅ Google Sheet headers synced');
  })
  .catch((error) => {
    console.warn('⚠️  Google Sheet header sync warning:', error.message);
  });

startBALeadSyncScheduler();

// Validate SMTP on startup
if (emailRoute.transporter && typeof emailRoute.transporter.verify === 'function') {
  emailRoute.transporter.verify((error, success) => {
    if (error) {
      console.warn('⚠️  SMTP Connection Warning:', error.message);
      console.warn('   Check your .env SMTP_* settings');
    } else {
      console.log('✅ SMTP Mailer Ready');
    }
  });
}

module.exports = app;
