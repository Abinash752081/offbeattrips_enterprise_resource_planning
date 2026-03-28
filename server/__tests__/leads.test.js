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
  }),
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

test('GET /api/leads returns recent leads', async () => {
  mockSheetsData.Leads = [
    {
      rowIndex: 2,
      values: [
        '2026-03-12T00:00:00.000Z',
        'admin@offbeattrips.in',
        'Aman',
        '9999999999',
        'aman@example.com',
        '12-03-2026',
        'Goa',
        '2',
        'Website',
        '10000',
        'New',
        'Manish'
      ]
    },
    {
      rowIndex: 3,
      values: [
        '2026-03-11T00:00:00.000Z',
        'admin@offbeattrips.in',
        'Riya',
        '8888888888',
        'riya@example.com',
        '11-03-2026',
        'Bali',
        '3',
        'Website',
        '15000',
        'In Progress',
        'Abinash'
      ]
    }
  ];

  const res = await request(app)
    .get('/api/leads?limit=1')
    .set('Authorization', `Bearer ${token}`)
    .expect(200);

  expect(res.body.ok).toBe(true);
  expect(res.body.data).toHaveLength(1);
  expect(res.body.data).toEqual(
    expect.arrayContaining([
      expect.objectContaining({
        customerName: 'Riya',
        visitDestination: 'Bali',
        status: 'In Progress'
      })
    ])
  );
  expect(res.body.meta.assignedToOptions).toEqual(expect.arrayContaining(['Abinash', 'Manish']));
});

test('DELETE /api/leads/:id deletes matching lead by row index', async () => {
  mockSheetsData.Leads = [
    {
      rowIndex: 2,
      values: [
        '2026-03-12T00:00:00.000Z',
        'admin@offbeattrips.in',
        'First',
        '9999999999',
        'first@example.com',
        '12-03-2026',
        'Goa',
        '2',
        'Website',
        '10000',
        'New'
      ]
    },
    {
      rowIndex: 3,
      values: [
        '2026-03-12T00:00:00.000Z',
        'admin@offbeattrips.in',
        'Second',
        '8888888888',
        'second@example.com',
        '15-03-2026',
        'Sikkim',
        '4',
        'Website',
        '20000',
        'Follow Up'
      ]
    }
  ];

  const res = await request(app)
    .delete('/api/leads/8888888888?rowIndex=3')
    .set('Authorization', `Bearer ${token}`)
    .expect(200);

  expect(res.body.ok).toBe(true);
  expect(res.body.data).toEqual(expect.objectContaining({
    customerName: 'Second',
    rowIndex: 3
  }));
  expect(mockSheetsData.Leads).toHaveLength(1);
  expect(mockSheetsData.Leads[0].values[2]).toBe('First');
});

test('DELETE /api/leads/:id returns 404 when lead is missing', async () => {
  const res = await request(app)
    .delete('/api/leads/missing@example.com?rowIndex=9')
    .set('Authorization', `Bearer ${token}`)
    .expect(404);

  expect(res.body.message).toMatch(/Lead not found for delete/);
});
