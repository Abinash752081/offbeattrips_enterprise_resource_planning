const express = require('express');
const auth = require('../middleware/auth');
const { getSheetRows, deleteRow } = require('../utils/googleSheets');

const router = express.Router();

function clean(value) {
  return String(value || '').trim();
}

function normalizeBookingHistory(rows = []) {
  return rows
    .map((row) => {
      const values = row.values || [];
      return {
        rowIndex: row.rowIndex,
        timestamp: clean(values[0]),
        adminEmail: clean(values[1]),
        type: clean(values[2]),
        guestName: clean(values[3]),
        recipient: clean(values[4]),
        destination: clean(values[5]),
        property: clean(values[6]),
        checkIn: clean(values[7]),
        checkOut: clean(values[8]),
        adults: clean(values[9]),
        kids: clean(values[10]),
        rooms: clean(values[11]),
        mealPlan: clean(values[12]),
        hotelCost: clean(values[13]),
        transportCost: clean(values[14]),
        flightCost: clean(values[15]),
        activityCost: clean(values[16]),
        otherCost: clean(values[17]),
        totalCost: clean(values[18]),
        voucherId: clean(values[19]),
        status: clean(values[20]),
        whatsappNumber: clean(values[21]),
        customMessage: clean(values[22])
      };
    })
    .filter((entry) => entry.timestamp || entry.guestName || entry.recipient)
    .reverse();
}

function normalizeVendorHistory(rows = []) {
  return rows
    .map((row) => {
      const values = row.values || [];
      return {
        rowIndex: row.rowIndex,
        timestamp: clean(values[0]),
        adminEmail: clean(values[1]),
        recipient: clean(values[2]),
        recipientName: clean(values[3]),
        subject: clean(values[4]),
        template: clean(values[5]),
        destination: clean(values[6]),
        property: clean(values[7]),
        checkIn: clean(values[8]),
        checkOut: clean(values[9]),
        adults: clean(values[10]),
        kids: clean(values[11]),
        rooms: clean(values[12]),
        mealPlan: clean(values[13]),
        guestName: clean(values[14]),
        customMessage: clean(values[15]),
        saveContact: clean(values[16]),
        messageId: clean(values[17]),
        status: clean(values[18])
      };
    })
    .filter((entry) => entry.timestamp || entry.recipient || entry.subject)
    .reverse();
}

function matchesDateRange(value, dateFrom, dateTo) {
  const raw = clean(value);
  if (!raw) return false;
  const normalized = raw.slice(0, 10);
  if (dateFrom && normalized < dateFrom) return false;
  if (dateTo && normalized > dateTo) return false;
  return true;
}

router.get('/', auth, async (req, res) => {
  try {
    const limit = Math.min(Math.max(Number(req.query.limit) || 100, 1), 500);
    const [bookingSheet, vendorSheet] = await Promise.all([
      getSheetRows('Bookings'),
      getSheetRows('VendorHistory')
    ]);

    const bookings = normalizeBookingHistory(bookingSheet.rows).slice(0, limit);
    const vendorHistory = normalizeVendorHistory(vendorSheet.rows).slice(0, limit);

    res.json({
      ok: true,
      data: {
        bookings,
        vendorHistory
      },
      meta: {
        bookingsCount: bookings.length,
        vendorHistoryCount: vendorHistory.length
      }
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Failed to fetch history', error: err.message });
  }
});

router.delete('/', auth, async (req, res) => {
  try {
    const type = req.body && req.body.type;
    const dateFrom = clean(req.body && req.body.dateFrom);
    const dateTo = clean(req.body && req.body.dateTo);

    if (type !== 'bookings' && type !== 'vendor') {
      return res.status(400).json({ message: 'Invalid history type' });
    }
    if (!dateFrom && !dateTo) {
      return res.status(400).json({ message: 'Date range required to clear history' });
    }

    const tabName = type === 'bookings' ? 'Bookings' : 'VendorHistory';
    const { rows } = await getSheetRows(tabName);
    const normalizedRows = type === 'bookings'
      ? normalizeBookingHistory(rows)
      : normalizeVendorHistory(rows);

    const matches = normalizedRows.filter((entry) => matchesDateRange(entry.timestamp, dateFrom, dateTo));
    if (!matches.length) {
      return res.json({ ok: true, deletedCount: 0, message: 'No history rows matched the selected date range.' });
    }

    const sortedRowIndexes = matches
      .map((entry) => Number(entry.rowIndex))
      .filter((rowIndex) => Number.isInteger(rowIndex))
      .sort((a, b) => b - a);

    for (const rowIndex of sortedRowIndexes) {
      await deleteRow(tabName, rowIndex);
    }

    res.json({
      ok: true,
      deletedCount: sortedRowIndexes.length,
      message: `Deleted ${sortedRowIndexes.length} ${type === 'bookings' ? 'booking' : 'vendor'} history record(s).`
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Failed to clear history', error: err.message });
  }
});

module.exports = router;
