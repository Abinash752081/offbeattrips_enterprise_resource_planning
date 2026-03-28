const { google } = require('googleapis');

const SHEET_HEADERS = {
  Leads: [
    'Timestamp',
    'Saved By',
    'Customer Name',
    'Mobile No.',
    'Email id',
    'Visit Date',
    'Visit Destination',
    'No. of Travelers',
    'Lead Source',
    'Budget',
    'Status',
    'Assigned To',
    'Remarks',
    'Last Contact',
    'Next Follow-up',
    'Hotel 1 Name',
    'Hotel 1 Price',
    'Hotel 2 Name',
    'Hotel 2 Price',
    'Hotel 3 Name',
    'Hotel 3 Price',
    'Vendor 1 Name',
    'Vendor 1 Type',
    'Vendor 1 Price',
    'Vendor 2 Name',
    'Vendor 2 Type',
    'Vendor 2 Price',
    'Vendor 3 Name',
    'Vendor 3 Type',
    'Vendor 3 Price',
    'Flights International Name',
    'Flights International Price',
    'Flights Domestic Name',
    'Flights Domestic Price',
    'Flight Intercity Name',
    'Flight Intercity Price',
    'Customer Payment',
    'Vendor Payment',
    'Total Cost',
    'Updated By',
    'Last Update Date'
  ],
  Bookings: [
    'Timestamp',
    'Admin Email',
    'Type',
    'Guest Name',
    'Recipient',
    'Destination',
    'Property',
    'Check-in',
    'Check-out',
    'Adults',
    'Kids',
    'Rooms',
    'Meal Plan',
    'Hotel Cost',
    'Transport Cost',
    'Flight Cost',
    'Activity Cost',
    'Other Cost',
    'Total Cost',
    'Voucher ID',
    'Status',
    'WhatsApp Number',
    'Custom Message'
  ],
  Contacts: [
    'Timestamp',
    'Saved By',
    'Name',
    'Email'
  ],
  VendorHistory: [
    'Timestamp',
    'Admin Email',
    'Recipient',
    'Recipient Name',
    'Subject',
    'Template',
    'Destination',
    'Property',
    'Check-in',
    'Check-out',
    'Adults',
    'Kids',
    'Rooms',
    'Meal Plan',
    'Guest Name',
    'Custom Message',
    'Save Contact',
    'Message ID',
    'Status'
  ],
  BALeads: [
    'Source Lead ID',
    'Synced At',
    'Customer Name',
    'Phone',
    'Email',
    'Number Of People',
    'Visiting Date',
    'Visiting Location',
    'Current Location',
    'Client Budget',
    'Status',
    'Remarks',
    'Package Type',
    'Created At',
    'Imported To ERP',
    'Imported At',
    'Imported By'
  ]
};

function getServiceAccount() {
  const raw = process.env.GOOGLE_SERVICE_ACCOUNT_JSON;
  if (!raw) {
    throw new Error('GOOGLE_SERVICE_ACCOUNT_JSON is not set');
  }
  const parsed = JSON.parse(raw);
  if (parsed.private_key) {
    parsed.private_key = parsed.private_key.replace(/\\n/g, '\n');
  }
  return parsed;
}

function getSheetsClient() {
  const credentials = getServiceAccount();
  const auth = new google.auth.JWT({
    email: credentials.client_email,
    key: credentials.private_key,
    scopes: ['https://www.googleapis.com/auth/spreadsheets']
  });
  return google.sheets({ version: 'v4', auth });
}

function rowHasAnyData(row) {
  return Array.isArray(row) && row.some((cell) => String(cell || '').trim() !== '');
}

function headersMatch(existingRow = [], headers = []) {
  if (!Array.isArray(headers) || headers.length === 0) return true;
  const baseMatch = headers.every((header, idx) => (existingRow[idx] || '') === header);
  if (!baseMatch) return false;
  return existingRow.slice(headers.length).every((cell) => String(cell || '').trim() === '');
}

async function ensureSheetExists(sheets, spreadsheetId, tabName) {
  const meta = await sheets.spreadsheets.get({
    spreadsheetId,
    fields: 'sheets.properties.title'
  });
  const titles = (meta.data.sheets || [])
    .map((sheet) => sheet && sheet.properties && sheet.properties.title)
    .filter(Boolean);

  if (titles.includes(tabName)) return;

  await sheets.spreadsheets.batchUpdate({
    spreadsheetId,
    requestBody: {
      requests: [
        {
          addSheet: {
            properties: { title: tabName }
          }
        }
      ]
    }
  });
}

async function getSheetId(sheets, spreadsheetId, tabName) {
  const meta = await sheets.spreadsheets.get({
    spreadsheetId,
    fields: 'sheets.properties.sheetId,sheets.properties.title'
  });

  const match = (meta.data.sheets || []).find((sheet) => (
    sheet &&
    sheet.properties &&
    sheet.properties.title === tabName
  ));

  if (!match || !match.properties || !Number.isInteger(match.properties.sheetId)) {
    throw new Error(`Sheet "${tabName}" not found`);
  }

  return match.properties.sheetId;
}

async function ensureHeaderRow(sheets, spreadsheetId, tabName) {
  const headers = SHEET_HEADERS[tabName];
  if (!headers) return;

  const existing = await sheets.spreadsheets.values.get({
    spreadsheetId,
    range: `${tabName}!1:1`
  });

  const firstRow = existing.data.values && existing.data.values[0];
  if (rowHasAnyData(firstRow)) {
    if (headersMatch(firstRow, headers)) {
      return;
    }
  }

  await sheets.spreadsheets.values.clear({
    spreadsheetId,
    range: `${tabName}!1:1`
  });
  await sheets.spreadsheets.values.update({
    spreadsheetId,
    range: `${tabName}!A1`,
    valueInputOption: 'RAW',
    requestBody: { values: [headers] }
  });
}

async function appendRow(tabName, values) {
  const spreadsheetId = process.env.GOOGLE_SHEET_ID;
  if (!spreadsheetId) {
    throw new Error('GOOGLE_SHEET_ID is not set');
  }
  const sheets = getSheetsClient();
  await ensureSheetExists(sheets, spreadsheetId, tabName);
  await ensureHeaderRow(sheets, spreadsheetId, tabName);

  let finalValues = Array.isArray(values) ? [...values] : [];
  const headers = SHEET_HEADERS[tabName];
  if (Array.isArray(headers) && headers.length > 0) {
    if (finalValues.length < headers.length) {
      finalValues = finalValues.concat(new Array(headers.length - finalValues.length).fill(''));
    } else if (finalValues.length > headers.length) {
      finalValues = finalValues.slice(0, headers.length);
    }
  }

  await sheets.spreadsheets.values.append({
    spreadsheetId,
    range: `${tabName}!A1`,
    valueInputOption: 'USER_ENTERED',
    insertDataOption: 'INSERT_ROWS',
    requestBody: { values: [finalValues] }
  });
}

async function syncSheetHeaders(tabNames = []) {
  const spreadsheetId = process.env.GOOGLE_SHEET_ID;
  if (!spreadsheetId) {
    throw new Error('GOOGLE_SHEET_ID is not set');
  }

  const sheets = getSheetsClient();
  const targets = Array.isArray(tabNames) && tabNames.length > 0
    ? tabNames
    : Object.keys(SHEET_HEADERS);

  for (const tabName of targets) {
    await ensureSheetExists(sheets, spreadsheetId, tabName);
    await ensureHeaderRow(sheets, spreadsheetId, tabName);
  }
}

async function getSheetRows(tabName) {
  const spreadsheetId = process.env.GOOGLE_SHEET_ID;
  if (!spreadsheetId) {
    throw new Error('GOOGLE_SHEET_ID is not set');
  }

  const sheets = getSheetsClient();
  await ensureSheetExists(sheets, spreadsheetId, tabName);
  await ensureHeaderRow(sheets, spreadsheetId, tabName);

  const headers = SHEET_HEADERS[tabName] || [];
  const response = await sheets.spreadsheets.values.get({
    spreadsheetId,
    range: `${tabName}!A2:ZZ`
  });

  const rows = (response.data.values || []).map((rowValues, idx) => {
    let values = Array.isArray(rowValues) ? [...rowValues] : [];
    if (headers.length > 0) {
      if (values.length < headers.length) {
        values = values.concat(new Array(headers.length - values.length).fill(''));
      } else if (values.length > headers.length) {
        values = values.slice(0, headers.length);
      }
    }

    return {
      rowIndex: idx + 2,
      values
    };
  });

  return { headers, rows };
}

async function updateRow(tabName, rowIndex, values) {
  const spreadsheetId = process.env.GOOGLE_SHEET_ID;
  if (!spreadsheetId) {
    throw new Error('GOOGLE_SHEET_ID is not set');
  }
  if (!Number.isInteger(Number(rowIndex)) || Number(rowIndex) < 2) {
    throw new Error('Invalid rowIndex for update');
  }

  const sheets = getSheetsClient();
  await ensureSheetExists(sheets, spreadsheetId, tabName);
  await ensureHeaderRow(sheets, spreadsheetId, tabName);

  let finalValues = Array.isArray(values) ? [...values] : [];
  const headers = SHEET_HEADERS[tabName];
  if (Array.isArray(headers) && headers.length > 0) {
    if (finalValues.length < headers.length) {
      finalValues = finalValues.concat(new Array(headers.length - finalValues.length).fill(''));
    } else if (finalValues.length > headers.length) {
      finalValues = finalValues.slice(0, headers.length);
    }
  }

  await sheets.spreadsheets.values.update({
    spreadsheetId,
    range: `${tabName}!A${Number(rowIndex)}`,
    valueInputOption: 'USER_ENTERED',
    requestBody: { values: [finalValues] }
  });
}

async function deleteRow(tabName, rowIndex) {
  const spreadsheetId = process.env.GOOGLE_SHEET_ID;
  if (!spreadsheetId) {
    throw new Error('GOOGLE_SHEET_ID is not set');
  }
  if (!Number.isInteger(Number(rowIndex)) || Number(rowIndex) < 2) {
    throw new Error('Invalid rowIndex for delete');
  }

  const sheets = getSheetsClient();
  await ensureSheetExists(sheets, spreadsheetId, tabName);
  await ensureHeaderRow(sheets, spreadsheetId, tabName);

  const sheetId = await getSheetId(sheets, spreadsheetId, tabName);

  await sheets.spreadsheets.batchUpdate({
    spreadsheetId,
    requestBody: {
      requests: [
        {
          deleteDimension: {
            range: {
              sheetId,
              dimension: 'ROWS',
              startIndex: Number(rowIndex) - 1,
              endIndex: Number(rowIndex)
            }
          }
        }
      ]
    }
  });
}

module.exports = {
  SHEET_HEADERS,
  appendRow,
  syncSheetHeaders,
  getSheetRows,
  updateRow,
  deleteRow
};
