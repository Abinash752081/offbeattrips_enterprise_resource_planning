const { buildPdfBuffer } = require('../utils/simplePdf');

test('buildPdfBuffer returns a multi-line PDF buffer without browser dependencies', () => {
  const buffer = buildPdfBuffer({
    title: 'OffbeatTrips',
    subtitle: 'Booking Voucher',
    badge: 'BOOKED',
    theme: 'booking',
    footerText: 'Generated 2026-03-11',
    blocks: [
      {
        type: 'hero',
        title: 'Sariska Retreat',
        subtitle: 'Voucher ID OBT-260311-AS-1234',
        lines: ['Guest: Amit Sharma', 'Stay: 2026-03-20 to 2026-03-22'],
        qrText: 'OffbeatTrips BOOKING Voucher\nVoucher ID: OBT-260311-AS-1234',
        qrLabel: 'Scan to verify voucher'
      },
      {
        type: 'cards',
        cards: [
          { title: 'Guest', lines: ['Amit Sharma', 'amit@example.com'] },
          { title: 'Property', lines: ['Sariska Retreat', 'Destination: Rajasthan'] }
        ]
      },
      {
        type: 'panel',
        title: 'Booking Summary',
        lines: ['Thank you for booking with OffbeatTrips.'],
        list: ['Carry a valid photo ID', 'Reach 30 minutes early']
      }
    ]
  });

  const pdfText = buffer.toString('utf8');

  expect(Buffer.isBuffer(buffer)).toBe(true);
  expect(pdfText.startsWith('%PDF-1.4')).toBe(true);
  expect(pdfText).toContain('OffbeatTrips');
  expect(pdfText).toContain('Booking Summary');
  expect(pdfText).toContain('Amit Sharma');
});
