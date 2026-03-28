const express = require('express');
const auth = require('../middleware/auth');
const { appendRow, getSheetRows, updateRow, deleteRow } = require('../utils/googleSheets');

const router = express.Router();

function firstNonEmpty(...values) {
  for (const value of values) {
    if (value !== undefined && value !== null && String(value).trim() !== '') {
      return String(value).trim();
    }
  }
  return '';
}

function normalizeMobile(value) {
  return String(value || '').replace(/\D/g, '');
}

function isValidEmail(value) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(value || '').trim());
}

function formatDateDDMMYYYY(value) {
  const raw = String(value || '').trim();
  if (!raw) return '';

  if (/^\d{2}-\d{2}-\d{4}$/.test(raw)) return raw;

  const ymd = raw.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (ymd) return `${ymd[3]}-${ymd[2]}-${ymd[1]}`;

  const parsed = new Date(raw);
  if (Number.isNaN(parsed.getTime())) return raw;

  const dd = String(parsed.getDate()).padStart(2, '0');
  const mm = String(parsed.getMonth() + 1).padStart(2, '0');
  const yyyy = parsed.getFullYear();
  return `${dd}-${mm}-${yyyy}`;
}

function numberOrEmpty(value) {
  const raw = String(value || '').trim();
  if (!raw) return '';
  const parsed = Number(raw);
  return Number.isFinite(parsed) ? parsed : '';
}

function extractPrice(value) {
  const raw = String(value || '').trim();
  if (!raw) return 0;
  const normalized = raw.replace(/,/g, '');
  const matches = normalized.match(/-?\d+(\.\d+)?/g);
  if (!matches || !matches.length) return 0;
  const parsed = Number(matches[matches.length - 1]);
  return Number.isFinite(parsed) ? parsed : 0;
}

function resolvePrice(priceField, textFallback) {
  const direct = numberOrEmpty(priceField);
  if (direct !== '') return direct;
  const parsed = extractPrice(textFallback);
  return parsed || '';
}

function resolveTotalCost(payload, pieces) {
  if (payload && payload.__forceRecalculate) {
    return pieces.reduce((sum, part) => sum + (Number(part) || 0), 0);
  }

  const manual = numberOrEmpty(payload.totalCost);
  if (manual !== '') return manual;

  const computed = pieces.reduce((sum, part) => sum + (Number(part) || 0), 0);
  return computed;
}

function toInputDate(value) {
  const raw = String(value || '').trim();
  if (!raw) return '';

  if (/^\d{4}-\d{2}-\d{2}$/.test(raw)) return raw;
  const dmy = raw.match(/^(\d{2})-(\d{2})-(\d{4})$/);
  if (dmy) return `${dmy[3]}-${dmy[2]}-${dmy[1]}`;
  return raw;
}

function buildLeadRow(payload, adminEmail, defaultRemarks = '', options = {}) {
  const isUpdate = Boolean(options.isUpdate);
  const timestamp = new Date().toISOString();
  const savedBy = adminEmail || '';

  const customerName = firstNonEmpty(payload.customerName, payload.fullName);
  const mobileNo = normalizeMobile(firstNonEmpty(payload.mobileNo, payload.customerPhone, payload.phone));
  const emailId = firstNonEmpty(payload.emailId, payload.customerEmail, payload.email);
  const visitDate = formatDateDDMMYYYY(firstNonEmpty(payload.visitDate, payload.startDate));
  const visitDestination = firstNonEmpty(payload.visitDestination, payload.destination);
  const noOfTravelers = firstNonEmpty(
    payload.noOfTravelers,
    payload.adults || payload.kids ? `${Number(payload.adults || 0) + Number(payload.kids || 0)}` : ''
  );
  const leadSource = firstNonEmpty(payload.leadSource, 'Website');
  const budget = numberOrEmpty(payload.budget);
  const status = firstNonEmpty(payload.status, payload.leadStatus, 'New');
  const assignedTo = firstNonEmpty(payload.assignedTo, payload.associateName);
  const remarks = firstNonEmpty(payload.remarks, payload.notes, defaultRemarks);
  const lastContact = formatDateDDMMYYYY(firstNonEmpty(payload.lastContact, payload.lastContactDate));
  const nextFollowUp = formatDateDDMMYYYY(firstNonEmpty(payload.nextFollowUp, payload.nextFollowUpDate));

  const hotel1Name = firstNonEmpty(payload.hotel1Name, payload.hotel1);
  const hotel2Name = firstNonEmpty(payload.hotel2Name, payload.hotel2);
  const hotel3Name = firstNonEmpty(payload.hotel3Name, payload.hotel3);
  const hotel1Price = resolvePrice(payload.hotel1Price, payload.hotel1);
  const hotel2Price = resolvePrice(payload.hotel2Price, payload.hotel2);
  const hotel3Price = resolvePrice(payload.hotel3Price, payload.hotel3);

  const vendor1Name = firstNonEmpty(payload.vendor1Name, payload.vendor1);
  const vendor2Name = firstNonEmpty(payload.vendor2Name, payload.vendor2);
  const vendor3Name = firstNonEmpty(payload.vendor3Name, payload.vendor3);
  const vendor1Type = firstNonEmpty(payload.vendor1Type, payload.vendorType);
  const vendor2Type = firstNonEmpty(payload.vendor2Type, payload.vendorType);
  const vendor3Type = firstNonEmpty(payload.vendor3Type, payload.vendorType);
  const vendor1Price = resolvePrice(payload.vendor1Price, payload.vendor1);
  const vendor2Price = resolvePrice(payload.vendor2Price, payload.vendor2);
  const vendor3Price = resolvePrice(payload.vendor3Price, payload.vendor3);

  const flightInternationalName = firstNonEmpty(payload.flightInternationalName, payload.flightsInternationalName, payload.flightsInternational);
  const flightDomesticName = firstNonEmpty(payload.flightDomesticName, payload.flightsDomesticName, payload.flightsDomestic);
  const flightIntercityName = firstNonEmpty(payload.flightIntercityName, payload.flightIntercity);
  const flightInternationalPrice = resolvePrice(payload.flightInternationalPrice, payload.flightsInternational);
  const flightDomesticPrice = resolvePrice(payload.flightDomesticPrice, payload.flightsDomestic);
  const flightIntercityPrice = resolvePrice(payload.flightIntercityPrice, payload.flightIntercity);

  const customerPayment = numberOrEmpty(payload.customerPayment);
  const vendorPayment = numberOrEmpty(payload.vendorPayment);
  const totalCost = resolveTotalCost(
    { ...payload, __forceRecalculate: Boolean(options.forceRecalculate) },
    [
    hotel1Price,
    hotel2Price,
    hotel3Price,
    vendor1Price,
    vendor2Price,
    vendor3Price,
    flightInternationalPrice,
    flightDomesticPrice,
    flightIntercityPrice
    ]
  );

  const updatedBy = isUpdate ? (options.updatedBy || adminEmail || '') : '';
  const lastUpdateDate = isUpdate ? new Date().toISOString() : '';

  const row = [
    timestamp,
    savedBy,
    customerName,
    mobileNo,
    emailId,
    visitDate,
    visitDestination,
    noOfTravelers,
    leadSource,
    budget,
    status,
    assignedTo,
    remarks,
    lastContact,
    nextFollowUp,
    hotel1Name,
    hotel1Price,
    hotel2Name,
    hotel2Price,
    hotel3Name,
    hotel3Price,
    vendor1Name,
    vendor1Type,
    vendor1Price,
    vendor2Name,
    vendor2Type,
    vendor2Price,
    vendor3Name,
    vendor3Type,
    vendor3Price,
    flightInternationalName,
    flightInternationalPrice,
    flightDomesticName,
    flightDomesticPrice,
    flightIntercityName,
    flightIntercityPrice,
    customerPayment,
    vendorPayment,
    totalCost,
    updatedBy,
    lastUpdateDate
  ];

  return { customerName, mobileNo, emailId, row };
}

function rowToLead(values, rowIndex) {
  const row = Array.isArray(values) ? values : [];
  const mobileNo = normalizeMobile(row[3] || '');
  const emailId = firstNonEmpty(row[4]);

  return {
    rowIndex,
    id: mobileNo || emailId,
    customerName: firstNonEmpty(row[2]),
    mobileNo,
    emailId,
    visitDate: toInputDate(row[5]),
    visitDestination: firstNonEmpty(row[6]),
    noOfTravelers: firstNonEmpty(row[7]),
    leadSource: firstNonEmpty(row[8], 'Website'),
    budget: firstNonEmpty(row[9]),
    status: firstNonEmpty(row[10], 'New'),
    assignedTo: firstNonEmpty(row[11]),
    remarks: firstNonEmpty(row[12]),
    lastContact: toInputDate(row[13]),
    nextFollowUp: toInputDate(row[14]),
    hotel1Name: firstNonEmpty(row[15]),
    hotel1Price: firstNonEmpty(row[16]),
    hotel2Name: firstNonEmpty(row[17]),
    hotel2Price: firstNonEmpty(row[18]),
    hotel3Name: firstNonEmpty(row[19]),
    hotel3Price: firstNonEmpty(row[20]),
    vendor1Name: firstNonEmpty(row[21]),
    vendor1Type: firstNonEmpty(row[22], 'DMC'),
    vendor1Price: firstNonEmpty(row[23]),
    vendor2Name: firstNonEmpty(row[24]),
    vendor2Type: firstNonEmpty(row[25], 'DMC'),
    vendor2Price: firstNonEmpty(row[26]),
    vendor3Name: firstNonEmpty(row[27]),
    vendor3Type: firstNonEmpty(row[28], 'DMC'),
    vendor3Price: firstNonEmpty(row[29]),
    flightInternationalName: firstNonEmpty(row[30]),
    flightInternationalPrice: firstNonEmpty(row[31]),
    flightDomesticName: firstNonEmpty(row[32]),
    flightDomesticPrice: firstNonEmpty(row[33]),
    flightIntercityName: firstNonEmpty(row[34]),
    flightIntercityPrice: firstNonEmpty(row[35]),
    customerPayment: firstNonEmpty(row[36]),
    vendorPayment: firstNonEmpty(row[37]),
    totalCost: firstNonEmpty(row[38]),
    updatedBy: firstNonEmpty(row[39]),
    lastUpdateDate: firstNonEmpty(row[40])
  };
}

function findMatchingLead(rows, identifier, forcedRowIndex) {
  const byRowIndex = Number(forcedRowIndex);
  if (Number.isInteger(byRowIndex) && byRowIndex >= 2) {
    const rowMatch = rows.find((entry) => entry.rowIndex === byRowIndex);
    if (rowMatch) return rowMatch;
  }

  const idRaw = String(identifier || '').trim();
  if (!idRaw) return null;
  const idMobile = normalizeMobile(idRaw);
  const idEmail = idRaw.toLowerCase();

  for (let idx = rows.length - 1; idx >= 0; idx -= 1) {
    const entry = rows[idx];
    const mobile = normalizeMobile(entry.values[3] || '');
    const email = String(entry.values[4] || '').trim().toLowerCase();
    const mobileMatch = idMobile && mobile && mobile === idMobile;
    const emailMatch = idEmail && email && email === idEmail;
    if (mobileMatch || emailMatch) {
      return entry;
    }
  }

  return null;
}

function getAssignedToOptions(rows = []) {
  const values = Array.from(new Set(
    rows
      .map((entry) => rowToLead(entry.values, entry.rowIndex))
      .map((lead) => String(lead.assignedTo || 'Unassigned').trim() || 'Unassigned')
      .filter(Boolean)
  )).sort((a, b) => a.localeCompare(b));

  return values;
}

function validateLead(payload, { requireMobile } = { requireMobile: true }) {
  if (!payload.customerName) return 'Customer Name is required';
  if (requireMobile && !/^\d{10}$/.test(payload.mobileNo)) return 'Mobile No. must be exactly 10 digits';
  if (!payload.emailId || !isValidEmail(payload.emailId)) return 'Email id is invalid';
  return '';
}

router.post('/', auth, async (req, res) => {
  try {
    const payload = req.body || {};
    const normalized = buildLeadRow(payload, req.user && req.user.email, '', { isUpdate: false });
    const validationError = validateLead(normalized, { requireMobile: true });
    if (validationError) {
      return res.status(400).json({ message: validationError });
    }

    await appendRow('Leads', normalized.row);
    res.json({ ok: true });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Failed to save lead', error: err.message });
  }
});

router.post('/whatsapp-log', auth, async (req, res) => {
  try {
    const payload = req.body || {};
    const normalized = buildLeadRow(payload, req.user && req.user.email, 'WhatsApp Message Sent', { isUpdate: false });
    const validationError = validateLead(normalized, { requireMobile: true });
    if (validationError) {
      return res.status(400).json({ message: validationError });
    }

    await appendRow('Leads', normalized.row);
    res.json({ ok: true, message: 'WhatsApp message logged' });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Failed to log WhatsApp message', error: err.message });
  }
});

router.get('/', auth, async (req, res) => {
  try {
    const limit = Math.min(Math.max(Number(req.query.limit) || 25, 1), 100);
    const { rows } = await getSheetRows('Leads');
    const assignedToOptions = getAssignedToOptions(rows);

    const leads = rows
      .map((entry) => rowToLead(entry.values, entry.rowIndex))
      .filter((lead) => lead.customerName || lead.mobileNo || lead.emailId)
      .reverse()
      .slice(0, limit);

    res.json({
      ok: true,
      data: leads,
      meta: {
        assignedToOptions
      }
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Failed to fetch leads', error: err.message });
  }
});

router.get('/:id', auth, async (req, res) => {
  try {
    const { rows } = await getSheetRows('Leads');
    const match = findMatchingLead(rows, req.params.id, req.query.rowIndex);
    if (!match) {
      return res.status(404).json({ message: 'Lead not found' });
    }

    res.json({ ok: true, data: rowToLead(match.values, match.rowIndex) });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Failed to fetch lead', error: err.message });
  }
});

router.put('/:id', auth, async (req, res) => {
  try {
    const payload = req.body || {};
    const { rows } = await getSheetRows('Leads');
    const match = findMatchingLead(rows, req.params.id, payload.rowIndex || req.query.rowIndex);
    if (!match) {
      return res.status(404).json({ message: 'Lead not found for update' });
    }

    const normalized = buildLeadRow(payload, req.user && req.user.email, '', {
      isUpdate: true,
      forceRecalculate: true,
      updatedBy: req.user && req.user.email
    });

    const validationError = validateLead(normalized, { requireMobile: true });
    if (validationError) {
      return res.status(400).json({ message: validationError });
    }

    const existing = Array.isArray(match.values) ? match.values : [];
    normalized.row[0] = firstNonEmpty(existing[0], normalized.row[0]);
    normalized.row[1] = firstNonEmpty(existing[1], normalized.row[1]);

    await updateRow('Leads', match.rowIndex, normalized.row);

    res.json({ ok: true, data: rowToLead(normalized.row, match.rowIndex) });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Failed to update lead', error: err.message });
  }
});

router.delete('/:id', auth, async (req, res) => {
  try {
    const { rows } = await getSheetRows('Leads');
    const match = findMatchingLead(rows, req.params.id, req.query.rowIndex);
    if (!match) {
      return res.status(404).json({ message: 'Lead not found for delete' });
    }

    const deletedLead = rowToLead(match.values, match.rowIndex);
    await deleteRow('Leads', match.rowIndex);

    res.json({ ok: true, data: deletedLead });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Failed to delete lead', error: err.message });
  }
});

module.exports = router;
