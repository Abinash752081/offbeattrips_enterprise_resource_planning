const express = require('express');
const auth = require('../middleware/auth');
const { getSheetRows } = require('../utils/googleSheets');

const router = express.Router();

function normalizeContacts(rows = []) {
  return rows
    .map((row) => {
      const values = row.values || [];
      return {
        timestamp: values[0] || '',
        savedBy: values[1] || '',
        name: values[2] || '',
        email: values[3] || ''
      };
    })
    .filter((contact) => String(contact.email || '').trim() !== '');
}

router.get('/', auth, async (req, res) => {
  try {
    const { rows } = await getSheetRows('Contacts');
    res.json(normalizeContacts(rows));
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Failed to read contacts' });
  }
});

router.get('/export', auth, async (req, res) => {
  try {
    const { rows } = await getSheetRows('Contacts');
    const contacts = normalizeContacts(rows);
    const lines = ['Name,Email'];

    contacts.forEach((contact) => {
      const name = String(contact.name || '').replace(/"/g, '""');
      const email = String(contact.email || '').replace(/"/g, '""');
      lines.push(`"${name}","${email}"`);
    });

    res.setHeader('Content-Type', 'text/csv');
    res.setHeader('Content-Disposition', 'attachment; filename="contacts.csv"');
    res.send(lines.join('\n'));
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Failed to export contacts' });
  }
});

module.exports = router;
