const express = require('express');
const router = express.Router();
const auth = require('../middleware/auth');
const nodemailer = require('nodemailer');
const QRCode = require('qrcode');
const { buildPdfBuffer } = require('../utils/simplePdf');
const { appendRow, getSheetRows, updateRow } = require('../utils/googleSheets');
const SOCIAL_ICONS = [
  {
    label: 'LinkedIn',
    href: 'https://www.linkedin.com/company/offbeattrips-in/',
    icon: 'https://cdn.jsdelivr.net/npm/remixicon@4.9.1/icons/Logos/linkedin-box-fill.svg'
  },
  {
    label: 'Instagram',
    href: 'https://www.instagram.com/offbeattrips.official/',
    icon: 'https://cdn.jsdelivr.net/npm/remixicon@4.9.1/icons/Logos/instagram-fill.svg'
  },
  {
    label: 'X',
    href: 'https://x.com/OffbeatTrips_',
    icon: 'https://cdn.jsdelivr.net/npm/remixicon@4.9.1/icons/Logos/twitter-x-fill.svg'
  },
  {
    label: 'Facebook',
    href: 'https://www.facebook.com/p/OffbeatTrips-100086920822238/',
    icon: 'https://cdn.jsdelivr.net/npm/remixicon@4.9.1/icons/Logos/facebook-box-fill.svg'
  },
  {
    label: 'WhatsApp',
    href: 'https://wa.me/message/JO7RTFWFYKUJF1',
    icon: 'https://cdn.jsdelivr.net/npm/remixicon@4.9.1/icons/Logos/whatsapp-line.svg'
  },
  {
    label: 'YouTube',
    href: 'https://youtube.com/@offbeattrips.official?si=kviV5YCHl-dWD0Eg',
    icon: 'https://cdn.jsdelivr.net/npm/remixicon@4.9.1/icons/Logos/youtube-fill.svg'
  }
];

const transporter = nodemailer.createTransport({
  host: process.env.SMTP_HOST,
  port: Number(process.env.SMTP_PORT || 587),
  secure: process.env.SMTP_SECURE === 'true',
  auth: {
    user: process.env.SMTP_USER,
    pass: process.env.SMTP_PASS
  }
});

function escapeHtml(value = '') {
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function normalizeCustomMessage(value) {
  return String(value || '').trim();
}

function formatMultilineHtml(value = '') {
  return escapeHtml(value).replace(/\r?\n/g, '<br/>');
}

function renderCustomMessageHtml(value) {
  const normalized = normalizeCustomMessage(value);
  if (!normalized) return '';
  return `<p class="custom-message">${formatMultilineHtml(normalized)}</p>`;
}

function formatPackageMonth(value) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  return date.toLocaleDateString('en-US', { month: 'long', year: 'numeric' });
}

function listFromValue(value) {
  if (Array.isArray(value)) {
    return value.map((item) => String(item || '').trim()).filter(Boolean);
  }
  const raw = String(value || '').trim();
  if (!raw) return [];
  return raw
    .split(/\r?\n|,/)
    .map((item) => item.trim())
    .filter(Boolean);
}

function renderBulletedListHtml(items = []) {
  if (!Array.isArray(items) || items.length === 0) return '';
  return `<ul class="bullet-list">${items.map((item) => `<li>${escapeHtml(item)}</li>`).join('')}</ul>`;
}

function renderInfoTableRow(label, value) {
  return `
    <tr>
      <td style="padding: 12px 14px; border: 1px solid #00a693; width: 38%; background: #f3fbf9; color: #0f766a; font-size: 13px; font-weight: 700;">
        ${escapeHtml(label)}
      </td>
      <td style="padding: 12px 14px; border: 1px solid #00a693; color: #0f172a; font-size: 13px;">
        ${escapeHtml(value || '-')}
      </td>
    </tr>
  `;
}

function resolveAdminSignature(data, reqUserEmail) {
  return (
    data.adminName ||
    data.adminEmail ||
    reqUserEmail ||
    process.env.EMAIL_FROM ||
    'ops@offbeattrips.in'
  );
}

function formatAdminSignatureHtml(signature) {
  const safe = escapeHtml(signature || '');
  if (safe.includes('@')) {
    return `<a href="mailto:${safe}" style="color: #00a693; text-decoration: none; font-weight: 600;">${safe}</a>`;
  }
  return `<span style="color: #0f172a; font-weight: 600;">${safe}</span>`;
}

function formatKidsSummary(kidsValue) {
  const kidsRaw = String(kidsValue || '').trim();
  if (!kidsRaw) return '0 Kids';

  // Check if input contains comma-separated multiple entries like "2/5,7, 1/3"
  if (kidsRaw.includes(',') && kidsRaw.includes('/')) {
    // Split by comma to get individual entries
    const entries = kidsRaw.split(',').map(entry => entry.trim()).filter(Boolean);
    const formatted = [];
    let totalKids = 0;
    const allAges = [];

    entries.forEach(entry => {
      const match = entry.match(/^(\d+)\s*\/\s*(.+)$/);
      if (match) {
        const count = parseInt(match[1], 10);
        const ages = match[2].trim();
        totalKids += count;
        allAges.push(ages);
      } else if (/^\d+$/.test(entry)) {
        // Just a number, treat as kid count
        totalKids += parseInt(entry, 10);
      } else {
        // Age only, assume 1 kid
        allAges.push(entry);
        totalKids += 1;
      }
    });

    if (allAges.length > 0) {
      return `${totalKids} Kids (Ages: ${allAges.join(', ')})`;
    }
    return `${totalKids} Kids`;
  }

  // Single entry format: "2/5,7" or just "2"
  const splitFormat = kidsRaw.match(/^(\d+)\s*\/\s*(.+)$/);
  if (splitFormat) {
    const count = splitFormat[1];
    const ages = splitFormat[2].trim();
    return `${count} Kids (Ages: ${ages})`;
  }

  // Just a number
  if (/^\d+$/.test(kidsRaw)) return `${kidsRaw} Kids`;
  return kidsRaw;
}

function buildPartnerWhatsAppLink(data, mode) {
  const fallback = 'https://wa.me/message/JO7RTFWFYKUJF1';
  const rawNumber = (process.env.WHATSAPP_DEFAULT_NUMBER || '').replace(/\D/g, '');
  if (!rawNumber) return fallback;

  const guest = data.guestName || data.name || '-';
  const target = data.property || data.destination || '-';
  const guests = `${data.adults || '0'} Adults, ${formatKidsSummary(data.kids)}`;

  const lines = mode === 'query'
    ? [
        'Hello Team,',
        'Kindly provide best rates and availability for the below request.',
        `Destination/Property: ${target}`,
        `Check-in: ${data.checkIn || '-'}`,
        `Check-out: ${data.checkOut || '-'}`,
        `Rooms: ${data.rooms || '-'}`,
        `Guests: ${guests}`,
        `Meal Plan: ${data.mealPlan || '-'}`,
        'Regards,',
        'Team OffbeatTrips'
      ]
    : [
        'Hello Team,',
        'Please consider this booking confirmed with the details below.',
        `Property: ${target}`,
        `Guest Name: ${guest}`,
        `Check-in: ${data.checkIn || '-'}`,
        `Check-out: ${data.checkOut || '-'}`,
        `Rooms: ${data.rooms || '-'}`,
        `Guests: ${guests}`,
        `Meal Plan: ${data.mealPlan || '-'}`,
        'Regards,',
        'Team OffbeatTrips'
      ];

  return `https://wa.me/${rawNumber}?text=${encodeURIComponent(lines.join('\n'))}`;
}

function buildSocialFooterHtml(adminSignature) {
  const adminContact = formatAdminSignatureHtml(adminSignature);
  const iconsHtml = SOCIAL_ICONS.map((item) => `
    <a href="${item.href}" style="display:inline-block;margin:0 6px;text-decoration:none;" aria-label="${item.label}">
      <img src="${item.icon}" alt="${item.label}" width="20" height="20" style="display:block;width:20px;height:20px;filter: brightness(0) invert(1);opacity:0.92;" />
    </a>
  `).join('');

  return `
    <div style="background: #0f172a; border-top: 4px solid #00a693; padding: 20px 16px; text-align: center;">
      <p style="margin: 0; color: #e2e8f0; font-size: 13px; font-weight: 600;">OffbeatTrips Partner Desk</p>
      <p style="margin: 6px 0 12px; color: #94a3b8; font-size: 12px;">Support: ${adminContact}</p>
      <div style="margin: 0; line-height: 1; font-size: 0;">${iconsHtml}</div>
    </div>
  `;
}

function generateVoucherId(data = {}) {
  const date = new Date();
  const y = String(date.getFullYear()).slice(-2);
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  const guestName = String(data.guestName || data.name || 'GUEST').trim();
  const initials = guestName
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0].toUpperCase())
    .join('') || 'GT';
  const rand = Math.floor(1000 + Math.random() * 9000);
  return `OBT-${y}${m}${d}-${initials}-${rand}`;
}

function compactQrValue(value = '', maxLength = 120) {
  const normalized = String(value || '').replace(/\s+/g, ' ').trim();
  if (!normalized) return '';
  return normalized.length > maxLength ? `${normalized.slice(0, maxLength - 3)}...` : normalized;
}

function buildVoucherQrPayload(data = {}, totalCost = '') {
  const lines = [
    'OffbeatTrips BOOKING Voucher',
    data.voucherId ? `Voucher ID: ${compactQrValue(data.voucherId, 50)}` : '',
    `Guest: ${compactQrValue(data.guestName || data.name || 'Guest', 80)}`,
    data.recipient ? `Email: ${compactQrValue(data.recipient, 90)}` : '',
    data.destination ? `Destination: ${compactQrValue(data.destination, 90)}` : '',
    data.property ? `Property: ${compactQrValue(data.property, 90)}` : '',
    data.checkIn ? `Check-In: ${compactQrValue(data.checkIn, 40)}` : '',
    data.checkOut ? `Check-Out: ${compactQrValue(data.checkOut, 40)}` : '',
    data.rooms ? `Rooms: ${compactQrValue(data.rooms, 70)}` : '',
    data.mealPlan ? `Meal Plan: ${compactQrValue(data.mealPlan, 60)}` : '',
    `Guests: ${data.adults || '0'} Adults, ${compactQrValue(formatKidsSummary(data.kids), 80)}`,
    totalCost ? `Total: INR ${compactQrValue(totalCost, 30)}` : '',
    data.adminEmail ? `Handled By: ${compactQrValue(data.adminEmail, 90)}` : '',
    data.customMessage ? `Notes: ${compactQrValue(data.customMessage, 140)}` : ''
  ].filter(Boolean);

  return lines.join('\n');
}

function buildRateQueryQrPayload(data = {}) {
  const lines = [
    'OffbeatTrips RATE QUERY',
    `Guest: ${compactQrValue(data.guestName || data.name || 'Guest', 80)}`,
    data.recipient ? `Recipient: ${compactQrValue(data.recipient, 90)}` : '',
    data.destination ? `Destination: ${compactQrValue(data.destination, 90)}` : '',
    data.property ? `Property: ${compactQrValue(data.property, 90)}` : '',
    data.checkIn ? `Check-In: ${compactQrValue(data.checkIn, 40)}` : '',
    data.checkOut ? `Check-Out: ${compactQrValue(data.checkOut, 40)}` : '',
    data.rooms ? `Rooms: ${compactQrValue(data.rooms, 70)}` : '',
    data.mealPlan ? `Meal Plan: ${compactQrValue(data.mealPlan, 60)}` : '',
    `Guests: ${data.adults || '0'} Adults, ${compactQrValue(formatKidsSummary(data.kids), 80)}`,
    data.option1Details ? `Option 1: ${compactQrValue(data.option1Details, 140)}` : '',
    data.option2Details ? `Option 2: ${compactQrValue(data.option2Details, 140)}` : '',
    data.paymentPolicy ? `Payment: ${compactQrValue(data.paymentPolicy, 120)}` : '',
    data.cancellationPolicy ? `Cancellation: ${compactQrValue(data.cancellationPolicy, 120)}` : '',
    data.customMessage ? `Notes: ${compactQrValue(data.customMessage, 140)}` : '',
    data.adminEmail ? `Handled By: ${compactQrValue(data.adminEmail, 90)}` : ''
  ].filter(Boolean);

  return lines.join('\n');
}

async function buildQrCodeDataUrl(payloadText = '') {
  try {
    return await QRCode.toDataURL(payloadText.slice(0, 1200), {
      errorCorrectionLevel: 'H',
      margin: 3,
      width: 256,
      color: {
        dark: '#000000',
        light: '#FFFFFF'
      }
    });
  } catch (error) {
    console.warn('QR generation failed:', error.message);
    return '';
  }
}

function renderVoucherVerificationHtml(data = {}) {
  if (!data.qrCodeDataUrl) return '';
  return `
    <div style="margin: 0 0 16px; display: flex; align-items: center; justify-content: space-between; gap: 16px; padding: 12px 14px; border: 1px solid #d9eeeb; border-radius: 12px; background: #f8fffd;">
      <div>
        <p style="margin: 0 0 4px; color: #0f766a; font-size: 13px; letter-spacing: 0.4px; text-transform: uppercase; font-weight: 700;">Voucher Verification</p>
        ${data.voucherId ? `<p style="margin: 0; color: #334155; font-size: 12px; line-height: 1.5;">Voucher ID: <strong>${escapeHtml(data.voucherId)}</strong></p>` : ''}
        <p style="margin: 0; color: #334155; font-size: 12px; line-height: 1.5;">Guest: <strong>${escapeHtml(data.guestName || data.name || 'Guest')}</strong></p>
        <p style="margin: 0; color: #334155; font-size: 12px; line-height: 1.5;">Destination: ${escapeHtml(data.destination || data.property || '-')}</p>
      </div>
      <div style="background: #ffffff; border: 1px solid #d9eeeb; border-radius: 10px; padding: 6px; text-align: center; width: 118px; flex-shrink: 0;">
        <img src="${data.qrCodeDataUrl}" alt="Voucher QR Code" style="width: 102px; height: 102px; display: block; margin: 0 auto 4px;" />
        <p style="margin: 0; font-size: 9px; color: #334155; line-height: 1.3;">Scan me</p>
      </div>
    </div>
  `;
}

function buildEmailDocument({
  subtitle,
  badge,
  salutation,
  intro,
  tableHtml,
  ctaLabel,
  ctaLink,
  noteHtml,
  adminSignature,
  customMessageHtml = '',
  extraHtml = ''
}) {
  return `
  <!doctype html>
  <html>
    <head>
      <meta charset="utf-8" />
      <meta name="viewport" content="width=device-width, initial-scale=1" />
      <style>
        body { margin: 0; padding: 0; background: #f1f5f9; font-family: Arial, sans-serif; }
        .outer { width: 100%; padding: 16px 8px; }
        .card { width: 100%; max-width: 680px; margin: 0 auto; background: #ffffff; border: 1px solid #d9eeeb; border-radius: 14px; overflow: hidden; }
        .head { position: relative; padding: 24px 20px; text-align: center; background: linear-gradient(135deg, #008f7d 0%, #00a693 100%); }
        .title { margin: 0; font-size: 28px; font-weight: 800; letter-spacing: 0.3px; color: #ffffff; }
        .subtitle { margin: 8px 0 0; font-size: 11px; color: #d7fff9; letter-spacing: 1.5px; text-transform: uppercase; }
        .badge { position: absolute; top: 12px; right: 12px; background: #ffffff; color: #008f7d; border: 2px solid #00a693; border-radius: 999px; padding: 6px 12px; font-size: 10px; font-weight: 800; letter-spacing: 1px; }
        .content { padding: 22px 20px; }
        .sal { margin: 0 0 12px; color: #0f172a; font-size: 16px; font-weight: 600; }
        .intro { margin: 0 0 16px; color: #334155; font-size: 14px; line-height: 1.6; }
        .custom-message {
          margin: 0 0 14px;
          color: #444444;
          font-size: 14px;
          line-height: 1.7;
          font-family: Arial, sans-serif;
          white-space: pre-wrap;
        }
        .section-title {
          margin: 16px 0 8px;
          color: #008574;
          font-size: 14px;
          font-weight: 700;
          text-transform: uppercase;
          letter-spacing: 0.7px;
        }
        .bullet-list {
          margin: 0 0 12px 18px;
          padding: 0;
          color: #334155;
          font-size: 14px;
          line-height: 1.7;
        }
        .bullet-list li { margin-bottom: 4px; }
        .cta-wrap { text-align: center; margin-top: 18px; }
        .cta { display: inline-block; background: #25D366; color: #ffffff; text-decoration: none; font-weight: 700; font-size: 13px; padding: 12px 22px; border-radius: 999px; }
        .sign { margin: 18px 0 0; color: #0f172a; font-size: 14px; line-height: 1.7; }
        .note { margin-top: 16px; padding-top: 14px; border-top: 1px solid #e2e8f0; color: #64748b; font-size: 13px; line-height: 1.6; }
        @media screen and (max-width: 600px) {
          .head { padding: 20px 14px !important; }
          .title { font-size: 24px !important; }
          .content { padding: 16px 14px !important; }
          .badge { position: static !important; display: inline-block; margin-top: 10px; }
          .cta { display: block !important; width: 100% !important; box-sizing: border-box; text-align: center; }
        }
      </style>
    </head>
    <body>
      <div class="outer">
        <div class="card">
          <div class="head">
            <p class="title">OffbeatTrips</p>
            <p class="subtitle">${escapeHtml(subtitle || '')}</p>
            ${badge ? `<span class="badge">${escapeHtml(badge)}</span>` : ''}
          </div>
          <div class="content">
            <p class="sal">${escapeHtml(salutation || '')}</p>
            <p class="intro">${escapeHtml(intro || '')}</p>
            ${customMessageHtml}
            <table role="presentation" style="width: 100%; border-collapse: collapse; border: 1px solid #00a693; margin: 0 0 18px;">
              ${tableHtml}
            </table>
            ${extraHtml}
            <p class="sign">
              Best Regards,<br />
              <strong>Team OffbeatTrips</strong><br />
              ${formatAdminSignatureHtml(adminSignature)}
            </p>
            <div class="cta-wrap">
              <a class="cta" href="${escapeHtml(ctaLink || '#')}">${escapeHtml(ctaLabel || 'Confirm')}</a>
            </div>
            ${noteHtml ? `<div class="note">${escapeHtml(noteHtml)}</div>` : ''}
          </div>
          ${buildSocialFooterHtml(adminSignature)}
        </div>
      </div>
    </body>
  </html>
  `;
}

function buildConfirmationPdfDoc(data, qrText) {
  const guestName = data.guestName || data.name || 'Guest';
  const guests = `${data.adults || '0'} Adults, ${formatKidsSummary(data.kids)}`;
  const totalCost = data.totalCost ? `Total: INR ${Number(data.totalCost || 0).toLocaleString('en-IN')}` : '';

  return {
    title: 'OffbeatTrips',
    subtitle: 'Booking Details',
    badge: 'CONFIRMED',
    watermark: 'BOOKED',
    theme: 'booking',
    footerText: `Generated ${new Date().toISOString().slice(0, 10)}`,
    blocks: [
      {
        type: 'hero',
        title: data.property || data.destination || 'Booking Details',
        subtitle: data.voucherId ? `Voucher ID ${data.voucherId}` : 'Partner booking summary',
        lines: [
          `Guest: ${guestName}`,
          data.checkIn && data.checkOut ? `Stay: ${data.checkIn} to ${data.checkOut}` : '',
          guests ? `Travelers: ${guests}` : '',
          totalCost || ''
        ].filter(Boolean),
        qrText,
        qrLabel: 'Scan to verify booking'
      },
      {
        type: 'cards',
        cards: [
          {
            title: 'Guest',
            lines: [
              guestName,
              data.recipient || '',
              data.voucherId ? `Voucher ID: ${data.voucherId}` : ''
            ].filter(Boolean)
          },
          {
            title: 'Stay',
            lines: [
              data.property || data.destination || '-',
              data.destination ? `Destination: ${data.destination}` : '',
              data.rooms ? `Room: ${data.rooms}` : ''
            ].filter(Boolean)
          },
          {
            title: 'Travel Window',
            lines: [
              data.checkIn ? `Check-in: ${data.checkIn}` : '',
              data.checkOut ? `Check-out: ${data.checkOut}` : '',
              data.mealPlan ? `Meal Plan: ${data.mealPlan}` : ''
            ].filter(Boolean)
          },
          {
            title: 'Travelers',
            lines: [
              guests,
              totalCost,
              data.adminEmail ? `Prepared by: ${data.adminEmail}` : ''
            ].filter(Boolean)
          }
        ]
      },
      {
        type: 'panel',
        title: 'Booking Summary',
        lines: [
          'Please consider the booking details below as confirmed.',
          data.customMessage || ''
        ].filter(Boolean)
      },
      {
        type: 'panel',
        title: 'Support',
        tone: 'support',
        lines: [
          'Team OffbeatTrips',
          `Contact: ${data.adminEmail || process.env.EMAIL_FROM || 'ops@offbeattrips.in'}`,
          'Website: https://www.offbeattrips.in'
        ]
      }
    ]
  };
}

function buildQueryPdfDoc(data, qrText) {
  const guests = `${data.adults || '0'} Adults, ${formatKidsSummary(data.kids)}`;
  const packageMonth = formatPackageMonth(data.checkIn);
  const inclusions = listFromValue(data.inclusions);
  const exclusions = listFromValue(data.exclusions);
  const blocks = [
    {
      type: 'cards',
      cards: [
        {
          title: 'Guest',
          lines: [
            data.guestName || data.name || 'Guest',
            data.recipient || '',
            data.adminEmail ? `Prepared by: ${data.adminEmail}` : ''
          ].filter(Boolean)
        },
        {
          title: 'Package',
          lines: [
            data.property || data.destination || '-',
            data.destination ? `Destination: ${data.destination}` : '',
            packageMonth ? `Travel Window: ${packageMonth}` : ''
          ].filter(Boolean)
        },
        {
          title: 'Stay Plan',
          lines: [
            data.checkIn ? `Check-in: ${data.checkIn}` : '',
            data.checkOut ? `Check-out: ${data.checkOut}` : '',
            data.rooms ? `Room: ${data.rooms}` : ''
          ].filter(Boolean)
        },
        {
          title: 'Travelers',
          lines: [
            guests,
            data.mealPlan ? `Meal Plan: ${data.mealPlan}` : ''
          ].filter(Boolean)
        }
      ]
    }
  ];

  if (inclusions.length) {
    blocks.push({ type: 'panel', title: 'Inclusions', list: inclusions });
  }
  if (exclusions.length) {
    blocks.push({ type: 'panel', title: 'Exclusions', list: exclusions, tone: 'muted' });
  }
  if (data.customMessage) {
    blocks.push({ type: 'panel', title: 'Additional Notes', lines: [data.customMessage], tone: 'muted' });
  }

  blocks.push({
    type: 'panel',
    title: 'Support',
    tone: 'support',
    lines: [
      'Team OffbeatTrips',
      `Contact: ${data.adminEmail || process.env.EMAIL_FROM || 'ops@offbeattrips.in'}`,
      'Website: https://www.offbeattrips.in'
    ]
  });

  return {
    title: 'OffbeatTrips',
    subtitle: 'Rate Query',
    badge: 'QUERY',
    watermark: 'PROPOSAL',
    theme: 'proposal',
    footerText: `Generated ${new Date().toISOString().slice(0, 10)}`,
    blocks: [
      {
        type: 'hero',
        title: data.destination || data.property || 'Rate Query',
        subtitle: data.property ? `Resort ${data.property}` : 'Partner rate request',
        lines: [
          `Guest: ${data.guestName || data.name || 'Guest'}`,
          data.checkIn && data.checkOut ? `Travel Window: ${data.checkIn} to ${data.checkOut}` : '',
          guests ? `Travelers: ${guests}` : '',
          data.mealPlan ? `Meal Plan: ${data.mealPlan}` : ''
        ].filter(Boolean),
        qrText,
        qrLabel: 'Scan to view query summary'
      },
      ...blocks
    ]
  };
}

function buildPdfAttachment(data, templateName) {
  const qrText = templateName === 'confirmation'
    ? buildVoucherQrPayload(data, data.totalCost)
    : buildRateQueryQrPayload(data);
  const pdfDoc = templateName === 'confirmation'
    ? buildConfirmationPdfDoc(data, qrText)
    : buildQueryPdfDoc(data, qrText);

  return {
    filename: templateName === 'confirmation' ? 'OffbeatTrips-Booking-Details.pdf' : 'OffbeatTrips-Rate-Query.pdf',
    content: buildPdfBuffer(pdfDoc),
    contentType: 'application/pdf'
  };
}

function buildGuestEmailExtraHtml(data) {
  const property = data.property || data.destination || '-';
  const packageMonth = formatPackageMonth(data.checkIn);

  const inclusions = listFromValue(data.inclusions);
  const exclusions = listFromValue(data.exclusions);

  const finalInclusions = inclusions.length > 0
    ? inclusions
    : [
        'Non Alcoholic welcome drink on arrival',
        `${data.rooms || '-'} room(s) stay at ${property}`,
        data.mealPlan ? `${data.mealPlan} meal plan` : 'Meal plan as selected',
        'Complimentary Wi-Fi',
        'All applicable taxes'
      ];

  const finalExclusions = exclusions.length > 0
    ? exclusions
    : [
        'Personal expenses (laundry, calls, shopping, etc.)',
        'Travel insurance',
        'Optional excursions not listed in inclusions'
      ];

  return `
    <p class="intro">Thank you very much for connecting with us. We are delighted to share your customized ${escapeHtml(property)} travel package${packageMonth ? ` for ${escapeHtml(packageMonth)}` : ''}.</p>
    <p class="section-title">Inclusions</p>
    ${renderBulletedListHtml(finalInclusions)}
    <p class="section-title">Exclusions</p>
    ${renderBulletedListHtml(finalExclusions)}
    <p class="section-title">Payment Policy</p>
    <p class="intro">50% advance payment is required to confirm the booking and the balance 50% at the time of check-in.</p>
    <p class="section-title">Cancellation Policy</p>
    <p class="intro">This booking is non-cancellable.</p>
  `;
}

function templateConfirmationGuestHtml(d) {
  const guest = d.guestName || d.name || '';
  const salutation = d.salutation || (guest ? `${d.salutationPrefix || 'Dear'} ${guest}` : 'Dear Guest');
  const adminSignature = resolveAdminSignature(d, d.adminEmail);
  const whatsappLink = buildPartnerWhatsAppLink(d, 'confirmation');
  const property = d.property || d.destination || '-';

  return buildEmailDocument({
    subtitle: 'Guest Booking Confirmation',
    badge: 'BOOKED',
    salutation,
    intro: 'Greetings from OffbeatTrips!!',
    customMessageHtml: renderCustomMessageHtml(d.customMessage),
    tableHtml: [
      renderInfoTableRow('Arrival Date', d.checkIn || '-'),
      renderInfoTableRow('Departure Date', d.checkOut || '-'),
      renderInfoTableRow('Destination', d.destination || property),
      renderInfoTableRow('Resort', property),
      renderInfoTableRow('Room Category', d.roomCategory || (d.rooms ? `${d.rooms} Room(s)` : '-')),
      renderInfoTableRow('Meal Plan', d.mealPlan || '-'),
      renderInfoTableRow('Guests', `${d.adults || '0'} Adults, ${formatKidsSummary(d.kids)}`),
      renderInfoTableRow('Total Package Cost', d.totalCost ? `INR ${d.totalCost}` : '-')
    ].join(''),
    extraHtml: `${renderVoucherVerificationHtml(d)}${buildGuestEmailExtraHtml(d)}`,
    ctaLabel: 'Confirm on WhatsApp',
    ctaLink: whatsappLink,
    noteHtml: 'Please carry a valid photo ID at check-in. For support, use the WhatsApp button above.',
    adminSignature
  });
}

function templateConfirmationPartnerHtml(d) {
  const partner = d.guestName || d.name || '';
  const salutation = d.salutation || (partner ? `${d.salutationPrefix || 'Dear'} ${partner}` : 'Dear Partner');
  const adminSignature = resolveAdminSignature(d, d.adminEmail);
  const whatsappLink = buildPartnerWhatsAppLink(d, 'confirmation');

  return buildEmailDocument({
    subtitle: 'Partner Booking Confirmation',
    badge: 'BOOKED',
    salutation,
    intro: 'Greetings from OffbeatTrips. Please find the confirmed booking details below.',
    customMessageHtml: renderCustomMessageHtml(d.customMessage),
    tableHtml: [
      renderInfoTableRow('Check-in', d.checkIn || '-'),
      renderInfoTableRow('Check-out', d.checkOut || '-'),
      renderInfoTableRow('Rooms', d.rooms || '-'),
      renderInfoTableRow('Guests', `${d.adults || '0'} Adults, ${formatKidsSummary(d.kids)}`),
      renderInfoTableRow('Meal Plan', d.mealPlan || '-'),
      renderInfoTableRow('Property', d.property || '-'),
      renderInfoTableRow('Guest Name', d.guestName || '-')
    ].join(''),
    extraHtml: renderVoucherVerificationHtml(d),
    ctaLabel: 'Confirm on WhatsApp',
    ctaLink: whatsappLink,
    noteHtml: 'Kindly acknowledge this confirmation and share any required inclusions.',
    adminSignature
  });
}

function templateConfirmationHtml(d) {
  const normalizedData = {
    ...(d || {}),
    customMessage: normalizeCustomMessage(d && d.customMessage)
  };
  if (normalizedData.salutation === 'Dear Guest') {
    return templateConfirmationGuestHtml(normalizedData);
  }
  return templateConfirmationPartnerHtml(normalizedData);
}

function templateQueryGuestHtml(d) {
  const guest = d.guestName || d.name || '';
  const salutation = d.salutation || (guest ? `Dear ${guest}` : 'Dear Guest');
  const adminSignature = resolveAdminSignature(d, d.adminEmail);
  const whatsappLink = buildPartnerWhatsAppLink(d, 'query');
  const property = d.property || d.destination || '-';

  return buildEmailDocument({
    subtitle: 'Guest Rate Query',
    badge: '',
    salutation,
    intro: 'Greetings from OffbeatTrips!!',
    customMessageHtml: renderCustomMessageHtml(d.customMessage),
    tableHtml: [
      renderInfoTableRow('Destination', d.destination || property),
      renderInfoTableRow('Resort', property),
      renderInfoTableRow('Arrival Date', d.checkIn || '-'),
      renderInfoTableRow('Departure Date', d.checkOut || '-'),
      renderInfoTableRow('Room Category', d.roomCategory || (d.rooms ? `${d.rooms} Room(s)` : '-')),
      renderInfoTableRow('Meal Plan', d.mealPlan || '-'),
      renderInfoTableRow('Guests', `${d.adults || '0'} Adults, ${formatKidsSummary(d.kids)}`),
      renderInfoTableRow('Indicative Budget', d.budget || '-')
    ].join(''),
    extraHtml: buildGuestEmailExtraHtml(d),
    ctaLabel: 'Chat on WhatsApp',
    ctaLink: whatsappLink,
    noteHtml: 'We generally share the first response within 24 working hours.',
    adminSignature
  });
}

function templateQueryPartnerHtml(d) {
  const partner = d.guestName || d.name || '';
  const salutation = d.salutation || (partner ? `Dear ${partner}` : 'Dear Partner');
  const adminSignature = resolveAdminSignature(d, d.adminEmail);
  const whatsappLink = buildPartnerWhatsAppLink(d, 'query');

  return buildEmailDocument({
    subtitle: 'Partner Rate Query',
    badge: '',
    salutation,
    intro: 'Greetings from OffbeatTrips. Kindly provide best rates for the following request.',
    customMessageHtml: renderCustomMessageHtml(d.customMessage),
    tableHtml: [
      renderInfoTableRow('Destination', d.destination || '-'),
      renderInfoTableRow('Check-in', d.checkIn || '-'),
      renderInfoTableRow('Check-out', d.checkOut || '-'),
      renderInfoTableRow('Rooms', d.rooms || '-'),
      renderInfoTableRow('Guests', `${d.adults || '0'} Adults, ${formatKidsSummary(d.kids)}`),
      renderInfoTableRow('Meal Plan', d.mealPlan || '-')
    ].join(''),
    ctaLabel: 'Confirm on WhatsApp',
    ctaLink: whatsappLink,
    noteHtml: 'Please share best available tariff and inclusions for this requirement.',
    adminSignature
  });
}

function templateQueryHtml(d) {
  const normalizedData = {
    ...(d || {}),
    customMessage: normalizeCustomMessage(d && d.customMessage)
  };
  if (normalizedData.salutation === 'Dear Guest') {
    return templateQueryGuestHtml(normalizedData);
  }
  return templateQueryPartnerHtml(normalizedData);
}

function normalizeContacts(rows = []) {
  return rows.map((row) => {
    const values = row.values || [];
    return {
      rowIndex: row.rowIndex,
      timestamp: values[0] || '',
      savedBy: values[1] || '',
      name: values[2] || '',
      email: values[3] || ''
    };
  }).filter((contact) => String(contact.email || '').trim() !== '');
}

async function readContacts() {
  const { rows } = await getSheetRows('Contacts');
  return normalizeContacts(rows);
}

async function upsertContact({ name, email, savedBy }) {
  const normalizedEmail = String(email || '').trim().toLowerCase();
  if (!normalizedEmail) return;

  const contacts = await readContacts();
  const existing = contacts.find((contact) => String(contact.email || '').trim().toLowerCase() === normalizedEmail);
  const row = [
    new Date().toISOString(),
    savedBy || '',
    name || '',
    email || ''
  ];

  if (existing && existing.rowIndex) {
    await updateRow('Contacts', existing.rowIndex, row);
    return;
  }

  await appendRow('Contacts', row);
}

async function appendVendorHistoryRow({ adminEmail, recipient, name, subject, template, templateData, saveContact, messageId }) {
  const data = templateData || {};
  await appendRow('VendorHistory', [
    new Date().toISOString(),
    adminEmail || '',
    recipient || '',
    name || '',
    subject || '',
    template || '',
    data.destination || '',
    data.property || '',
    data.checkIn || '',
    data.checkOut || '',
    data.adults || '',
    data.kids || '',
    data.rooms || '',
    data.mealPlan || '',
    data.guestName || '',
    normalizeCustomMessage(data.customMessage),
    saveContact ? 'Yes' : 'No',
    messageId || '',
    'Sent'
  ]);
}

router.post('/', auth, async (req, res) => {
  try {
    const { recipient, name, subject, template, templateData, saveContact } = req.body;

    if (!recipient) return res.status(400).json({ message: 'Recipient required' });
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(recipient)) return res.status(400).json({ message: 'Invalid recipient email' });
    if (!template || (template !== 'confirmation' && template !== 'query')) return res.status(400).json({ message: 'Invalid template' });

    if (template === 'confirmation') {
      const { checkIn, checkOut, guestName } = templateData || {};
      if (!checkIn || !checkOut) return res.status(400).json({ message: 'Check-in and Check-out are required' });
      if (!guestName && !name) return res.status(400).json({ message: 'Guest name required' });
    } else {
      const { destination } = templateData || {};
      if (!destination) return res.status(400).json({ message: 'Destination required for query' });
    }

    const safeSubject = (subject || (template === 'confirmation' ? 'Booking Confirmation' : 'Rate Query from OffbeatTrips')).toString().slice(0, 200);
    const renderData = {
      ...(templateData || {}),
      adminEmail: (templateData && templateData.adminEmail) || (req.user && req.user.email) || ''
    };

    if (template === 'confirmation') {
      renderData.voucherId = renderData.voucherId || generateVoucherId(renderData);
      renderData.qrCodeDataUrl = await buildQrCodeDataUrl(
        buildVoucherQrPayload(renderData, renderData.totalCost)
      );
    }

    const html = template === 'confirmation' ? templateConfirmationHtml(renderData) : templateQueryHtml(renderData);

    let pdfAttachment;
    try {
      pdfAttachment = buildPdfAttachment(renderData, template);
    } catch (pdfErr) {
      console.error('PDF generation failed:', pdfErr);
      return res.status(500).json({ message: 'Failed to generate PDF attachment', error: pdfErr.message });
    }

    const fromName = process.env.EMAIL_FROM_NAME || 'OffbeatTrips';
    const fromEmail = process.env.EMAIL_FROM || 'noreply@offbeattrips.com';

    const info = await transporter.sendMail({
      from: `"${fromName}" <${fromEmail}>`,
      to: recipient,
      subject: safeSubject,
      html,
      attachments: [pdfAttachment]
    });

    if (saveContact) {
      await upsertContact({
        name: name || '',
        email: recipient,
        savedBy: renderData.adminEmail || ''
      });
    }

    await appendVendorHistoryRow({
      adminEmail: renderData.adminEmail || '',
      recipient,
      name,
      subject: safeSubject,
      template,
      templateData: renderData,
      saveContact,
      messageId: info && info.messageId
    });

    res.json({ ok: true, info, voucherId: renderData.voucherId || '' });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Failed to send email', error: err.message });
  }
});

router.get('/test', auth, async (req, res) => {
  try {
    const testEmail = process.env.SMTP_USER || 'test@example.com';
    const result = await transporter.sendMail({
      from: process.env.EMAIL_FROM || 'noreply@offbeattrips.com',
      to: testEmail,
      subject: 'OffbeatTrips Email Server Test',
      html: '<h2>Email Server is Working</h2><p>This is a test email from your OffbeatTrips email server.</p><p>If you are reading this, SMTP is configured correctly.</p>'
    });
    res.json({ ok: true, message: 'Test email sent successfully', info: result });
  } catch (err) {
    console.error('Test email error:', err);
    res.status(500).json({ message: 'Test email failed', error: err.message });
  }
});

module.exports = router;
module.exports.transporter = transporter;
