const request = require('supertest');
const jwt = require('jsonwebtoken');

const mockSheetsData = {
  Contacts: [],
  VendorHistory: [],
  Leads: [],
  Bookings: []
};

jest.mock('nodemailer', () => {
  const sendMail = jest.fn().mockResolvedValue({ messageId: 'test-id' });
  const verify = jest.fn((cb) => cb && cb(null, true));
  return {
    createTransport: jest.fn(() => ({ sendMail, verify }))
  };
});

jest.mock('../utils/googleSheets', () => ({
  appendRow: jest.fn(async (tabName, values) => {
    if (!mockSheetsData[tabName]) {
      mockSheetsData[tabName] = [];
    }
    mockSheetsData[tabName].push({ rowIndex: mockSheetsData[tabName].length + 2, values });
  }),
  syncSheetHeaders: jest.fn().mockResolvedValue(undefined),
  getSheetRows: jest.fn(async (tabName) => ({
    headers: [],
    rows: mockSheetsData[tabName] || []
  })),
  updateRow: jest.fn(async (tabName, rowIndex, values) => {
    const index = Number(rowIndex) - 2;
    if (!mockSheetsData[tabName]) {
      mockSheetsData[tabName] = [];
    }
    mockSheetsData[tabName][index] = { rowIndex: Number(rowIndex), values };
  })
}));

const nodemailer = require('nodemailer');
const app = require('../index');
const emailRoute = require('../routes/email');
const token = jwt.sign({ email: 'admin@offbeattrips.in' }, process.env.JWT_SECRET || 'dev-secret');

beforeEach(() => {
  Object.keys(mockSheetsData).forEach((key) => {
    mockSheetsData[key] = [];
  });
  nodemailer.createTransport.mockClear();
});

test('POST /api/send-email sends email and saves contact', async () => {
  const payload = {
    recipient: 'alice@example.com',
    name: 'Alice',
    template: 'confirmation',
    templateData: { checkIn: '2026-03-01', checkOut: '2026-03-05', guestName: 'Alice', customMessage: 'Line 1\nLine 2' },
    saveContact: true,
    subject: 'Your booking'
  };

  const res = await request(app)
    .post('/api/send-email')
    .set('Authorization', `Bearer ${token}`)
    .send(payload)
    .expect(200);

  expect(res.body.ok).toBe(true);
  expect(emailRoute.transporter.sendMail).toHaveBeenCalled();
  const mailPayload = emailRoute.transporter.sendMail.mock.calls.at(-1)[0];
  expect(mailPayload.html).toContain('Line 1<br/>Line 2');

  const savedContact = mockSheetsData.Contacts.find((row) => row.values[3] === 'alice@example.com');
  expect(savedContact).toBeTruthy();
  const historyRow = mockSheetsData.VendorHistory.find((row) => row.values[2] === 'alice@example.com');
  expect(historyRow).toBeTruthy();
});

test('POST /api/send-email omits custom message block when empty', async () => {
  const payload = {
    recipient: 'empty@example.com',
    name: 'Empty',
    template: 'query',
    templateData: { destination: 'Goa', customMessage: '   ' },
    saveContact: false
  };

  const res = await request(app)
    .post('/api/send-email')
    .set('Authorization', `Bearer ${token}`)
    .send(payload)
    .expect(200);

  expect(res.body.ok).toBe(true);
  const mailPayload = emailRoute.transporter.sendMail.mock.calls.at(-1)[0];
  expect(mailPayload.html).not.toContain('<p class="custom-message">');
  expect(mailPayload.html).not.toContain('undefined');
});

test('POST /api/send-email validation rejects bad email', async () => {
  const payload = {
    recipient: 'not-an-email',
    template: 'query',
    templateData: { destination: 'Goa' }
  };

  const res = await request(app)
    .post('/api/send-email')
    .set('Authorization', `Bearer ${token}`)
    .send(payload)
    .expect(400);

  expect(res.body.message).toMatch(/Invalid recipient email/);
});

test('GET /api/contacts/export returns csv', async () => {
  mockSheetsData.Contacts = [
    { rowIndex: 2, values: ['2026-03-12T00:00:00.000Z', 'admin@offbeattrips.in', 'Bob', 'bob@example.com'] }
  ];

  const res = await request(app)
    .get('/api/contacts/export')
    .set('Authorization', `Bearer ${token}`)
    .expect(200);

  expect(res.headers['content-type']).toMatch(/text\/csv/);
  expect(res.text).toContain('bob@example.com');
});

test('GET /api/contacts returns contacts saved via vendor mail flow', async () => {
  await request(app)
    .post('/api/send-email')
    .set('Authorization', `Bearer ${token}`)
    .send({
      recipient: 'sync@example.com',
      name: 'Sync Check',
      template: 'confirmation',
      templateData: {
        checkIn: '2026-03-15',
        checkOut: '2026-03-18',
        guestName: 'Sync Check'
      },
      saveContact: true
    })
    .expect(200);

  const res = await request(app)
    .get('/api/contacts')
    .set('Authorization', `Bearer ${token}`)
    .expect(200);

  expect(Array.isArray(res.body)).toBe(true);
  expect(res.body).toEqual(
    expect.arrayContaining([
      expect.objectContaining({
        name: 'Sync Check',
        email: 'sync@example.com'
      })
    ])
  );
});
