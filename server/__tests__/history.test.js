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
  updateRow: jest.fn().mockResolvedValue(undefined),
  deleteRow: jest.fn(async (tabName, rowIndex) => {
    const index = Number(rowIndex) - 2;
    if (!mockSheetsData[tabName]) {
      mockSheetsData[tabName] = [];
    }
    mockSheetsData[tabName].splice(index, 1);
    mockSheetsData[tabName] = mockSheetsData[tabName].map((row, idx) => ({
      ...row,
      rowIndex: idx + 2
    }));
  })
}));

const app = require('../index');
const token = jwt.sign({ email: 'admin@offbeattrips.in' }, process.env.JWT_SECRET || 'dev-secret');

beforeEach(() => {
  Object.keys(mockSheetsData).forEach((key) => {
    mockSheetsData[key] = [];
  });
});

test('GET /api/history returns bookings and vendor history from sheets', async () => {
  mockSheetsData.Bookings = [
    {
      rowIndex: 2,
      values: [
        '2026-03-12T10:00:00.000Z',
        'admin@offbeattrips.in',
        'Booking Confirmation',
        'Aman',
        'aman@example.com',
        'Goa',
        'Beach Resort',
        '2026-04-01',
        '2026-04-04',
        '2',
        '1',
        '1 Deluxe',
        'MAP',
        '1000',
        '500',
        '0',
        '0',
        '0',
        '1500',
        'OBT-1',
        'WhatsApp sent successfully',
        '9999999999',
        'Thanks'
      ]
    }
  ];

  mockSheetsData.VendorHistory = [
    {
      rowIndex: 2,
      values: [
        '2026-03-12T11:00:00.000Z',
        'admin@offbeattrips.in',
        'vendor@example.com',
        'Vendor Team',
        'Rate query',
        'query',
        'Bali',
        'Villa Blue',
        '2026-05-01',
        '2026-05-05',
        '2',
        '0',
        '1',
        'CP',
        'Riya',
        'Need best rate',
        'Yes',
        'msg-1',
        'Sent'
      ]
    }
  ];

  const res = await request(app)
    .get('/api/history?limit=100')
    .set('Authorization', `Bearer ${token}`)
    .expect(200);

  expect(res.body.ok).toBe(true);
  expect(res.body.data.bookings).toEqual(
    expect.arrayContaining([
      expect.objectContaining({
        guestName: 'Aman',
        property: 'Beach Resort',
        totalCost: '1500'
      })
    ])
  );
  expect(res.body.data.vendorHistory).toEqual(
    expect.arrayContaining([
      expect.objectContaining({
        recipient: 'vendor@example.com',
        recipientName: 'Vendor Team',
        status: 'Sent'
      })
    ])
  );
});

test('DELETE /api/history clears bookings within selected date range', async () => {
  mockSheetsData.Bookings = [
    {
      rowIndex: 2,
      values: ['2026-03-10T10:00:00.000Z', 'admin@offbeattrips.in', 'Booking Confirmation', 'First']
    },
    {
      rowIndex: 3,
      values: ['2026-03-15T10:00:00.000Z', 'admin@offbeattrips.in', 'Booking Confirmation', 'Second']
    }
  ];

  const res = await request(app)
    .delete('/api/history')
    .set('Authorization', `Bearer ${token}`)
    .send({
      type: 'bookings',
      dateFrom: '2026-03-12',
      dateTo: '2026-03-20'
    })
    .expect(200);

  expect(res.body.ok).toBe(true);
  expect(res.body.deletedCount).toBe(1);
  expect(mockSheetsData.Bookings).toHaveLength(1);
  expect(mockSheetsData.Bookings[0].values[3]).toBe('First');
});
