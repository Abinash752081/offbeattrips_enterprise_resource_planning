const express = require('express');
const auth = require('../middleware/auth');
const { appendRow } = require('../utils/googleSheets');
const { transporter } = require('./email');
const axios = require('axios');
const QRCode = require('qrcode');
const { buildPdfBuffer } = require('../utils/simplePdf');

const router = express.Router();

const SOCIAL_LINKS = [
  { label: 'LinkedIn', href: 'https://www.linkedin.com/company/offbeattrips-in/' },
  { label: 'Facebook', href: 'https://www.facebook.com/p/OffbeatTrips-100086920822238/' },
  { label: 'Instagram', href: 'https://www.instagram.com/offbeattrips.official/' },
  { label: 'YouTube', href: 'https://youtube.com/@offbeattrips.official?si=kviV5YCHl-dWD0Eg' },
  { label: 'X', href: 'https://x.com/OffbeatTrips_' },
  { label: 'WhatsApp', href: 'https://wa.me/message/JO7RTFWFYKUJF1' }
];
const SOCIAL_ICON_LINKS = [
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

function escapeHtml(value = '') {
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function formatInr(value) {
  return `INR ${Number(value || 0).toLocaleString('en-IN')}`;
}

function formatKidsSummary(kidsValue) {
  const kidsRaw = String(kidsValue || '').trim();
  if (!kidsRaw) return '0';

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
      return `${totalKids} (Ages: ${allAges.join(', ')})`;
    }
    return `${totalKids}`;
  }

  // Single entry format: "2/5,7" or just "2"
  const splitFormat = kidsRaw.match(/^(\d+)\s*\/\s*(.+)$/);
  if (splitFormat) {
    const count = splitFormat[1];
    const ages = splitFormat[2].trim();
    return `${count} (Ages: ${ages})`;
  }

  // Just a number
  if (/^\d+$/.test(kidsRaw)) return kidsRaw;
  
  return kidsRaw;
}

function normalizeCustomMessage(value) {
  return String(value || '').trim();
}

function formatMultilineHtml(value = '') {
  return escapeHtml(value).replace(/\r?\n/g, '<br/>');
}

function formatPackageMonth(value) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  return date.toLocaleDateString('en-US', { month: 'long', year: 'numeric' });
}

function toList(value) {
  const raw = String(value || '').trim();
  if (!raw) return [];
  const items = raw
    .split(/\r?\n/)
    .map((item) => item.trim())
    .filter(Boolean);
  return items;
}

function cleanText(value) {
  return String(value || '').trim();
}

function hasValue(value) {
  return cleanText(value) !== '';
}

function getEmailType(payload = {}) {
  return payload.emailType === 'query' ? 'query' : 'booking';
}

function getAdminEmail(payload = {}, req = {}) {
  return payload.adminEmail || (req.user && req.user.email) || '';
}

function renderSocialFooterRow(linkColor) {
  const linksHtml = SOCIAL_LINKS
    .map((item) => `<a href="${item.href}" style="color: ${linkColor}; text-decoration: none; margin: 0 5px;">${item.label}</a>`)
    .join(' | ');
  return `${linksHtml} | <a href="https://www.offbeattrips.in" style="color: ${linkColor}; text-decoration: none; margin: 0 5px;">Website</a>`;
}

function buildSalutationLine(payload = {}) {
  const prefix = cleanText(payload.salutationPrefix);
  const name = cleanText(payload.guestName) || 'Guest';
  const fullName = prefix ? `${prefix} ${name}` : name;
  return `Dear ${escapeHtml(fullName)},`;
}

function buildBrandHeaderHtml(subtitle, badge = '') {
  return `
    <div class="brand-head">
      <div class="brand-wordmark"><span class="brand-off">Offbeat</span><span class="brand-trips">Trips</span></div>
      <div class="brand-tag">Your Reason to Travel</div>
      <div class="brand-sub">${escapeHtml(subtitle || '')}</div>
      ${badge ? `<span class="brand-badge">${escapeHtml(badge)}</span>` : ''}
    </div>
  `;
}

function buildAdminSignatureHtml(adminEmail) {
  const safeEmail = escapeHtml(adminEmail || 'happyholidaying@offbeattrips.in');
  return `
    <p style="margin: 0 0 4px;">Best regards,</p>
    <p style="margin: 0 0 4px;"><strong>OffbeatTrips Family</strong></p>
    <p style="margin: 0 0 4px;">Email: <a href="mailto:${safeEmail}" style="color: #00a693; text-decoration: none;">${safeEmail}</a></p>
    <p style="margin: 0;">Website: <a href="https://www.offbeattrips.in" style="color: #00a693; text-decoration: none;">https://www.offbeattrips.in</a></p>
  `;
}

function compactQrValue(value = '', maxLength = 120) {
  const normalized = String(value || '').replace(/\s+/g, ' ').trim();
  if (!normalized) return '';
  return normalized.length > maxLength ? `${normalized.slice(0, maxLength - 3)}...` : normalized;
}

function buildVoucherQrPayload(payload = {}, totalCost = 0, emailType = 'booking') {
  const bookingType = emailType === 'query' ? 'QUERY' : 'BOOKING';
  const voucherId = cleanText(payload.voucherId);
  const amount = Number(totalCost) > 0 ? formatInr(totalCost) : 'N/A';
  const issuedOn = new Date().toISOString().slice(0, 10);

  const lines = [
    `OffbeatTrips ${bookingType} Voucher`,
    ...(voucherId && emailType !== 'query' ? [`Voucher ID: ${compactQrValue(voucherId, 50)}`] : []),
    `Guest: ${compactQrValue(cleanText(payload.guestName) || 'Guest', 80)}`,
    payload.guestEmail ? `Email: ${compactQrValue(cleanText(payload.guestEmail), 90)}` : '',
    payload.whatsappNumber ? `Phone: ${compactQrValue(cleanText(payload.whatsappNumber), 40)}` : '',
    payload.destination ? `Destination: ${compactQrValue(cleanText(payload.destination), 90)}` : '',
    payload.property ? `Property: ${compactQrValue(cleanText(payload.property), 90)}` : '',
    payload.checkIn ? `Check-In: ${compactQrValue(cleanText(payload.checkIn), 40)}` : '',
    payload.checkOut ? `Check-Out: ${compactQrValue(cleanText(payload.checkOut), 40)}` : '',
    payload.rooms ? `Rooms: ${compactQrValue(cleanText(payload.rooms), 70)}` : '',
    payload.mealPlan ? `Meal Plan: ${compactQrValue(cleanText(payload.mealPlan), 60)}` : '',
    `Guests: ${cleanText(payload.adults) || '0'} Adults, ${compactQrValue(formatKidsSummary(payload.kids), 80)} Kids`,
    emailType === 'query' && payload.option1Details ? `Option 1: ${compactQrValue(cleanText(payload.option1Details), 140)}` : '',
    emailType === 'query' && payload.option2Details ? `Option 2: ${compactQrValue(cleanText(payload.option2Details), 140)}` : '',
    emailType === 'query' && payload.paymentPolicy ? `Payment: ${compactQrValue(cleanText(payload.paymentPolicy), 120)}` : '',
    emailType === 'query' && payload.cancellationPolicy ? `Cancellation: ${compactQrValue(cleanText(payload.cancellationPolicy), 120)}` : '',
    payload.customMessage ? `Notes: ${compactQrValue(normalizeCustomMessage(payload.customMessage), 140)}` : '',
    amount ? `Total: ${compactQrValue(amount, 40)}` : '',
    `Issued: ${issuedOn}`,
    payload.adminEmail ? `Handled By: ${compactQrValue(cleanText(payload.adminEmail), 90)}` : ''
  ].filter(Boolean);

  return lines.join('\n');
}

function generateVoucherId(payload = {}) {
  const date = new Date();
  const y = String(date.getFullYear()).slice(-2);
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  const guestName = cleanText(payload.guestName) || 'GUEST';
  const initials = guestName
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0].toUpperCase())
    .join('') || 'GT';
  const rand = Math.floor(1000 + Math.random() * 9000);
  return `OBT-${y}${m}${d}-${initials}-${rand}`;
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
    console.warn('⚠️ QR generation failed:', error.message);
    return '';
  }
}

// Function to build WhatsApp message with booking details
function buildWhatsAppMessage(payload, totalCost) {
  const guest = cleanText(payload.guestName) || 'Guest';
  const property = cleanText(payload.property) || cleanText(payload.destination) || 'Resort';
  const checkIn = cleanText(payload.checkIn) || '-';
  const checkOut = cleanText(payload.checkOut) || '-';
  const adults = cleanText(payload.adults) || '0';
  const kids = formatKidsSummary(payload.kids);
  const mealPlan = cleanText(payload.mealPlan) || 'Not specified';
  const rooms = cleanText(payload.rooms) || '-';
  const cost = Number(totalCost) > 0 ? `INR ${Number(totalCost).toLocaleString('en-IN')}` : 'To be confirmed';

  const messages = {
    booking: `Hi ${guest}! 🎉\n\nYour booking at ${property} is confirmed! 🏨\n\n📋 *Booking Details*:\n✅ Property: ${property}\n📅 Check-in: ${checkIn}\n📅 Check-out: ${checkOut}\n👥 Guests: ${adults} Adults, ${kids} Kids\n🛎️ Rooms: ${rooms}\n🍽️ Meal Plan: ${mealPlan}\n💰 Total: ${cost}\n\nYour voucher with complete details has been sent to your email. 📧\n\nFor any queries, contact us on WhatsApp or call our team.\n\n*Safe travels! ✈️*\n- Team OffbeatTrips`,
    query: `Hi ${guest}! 👋\n\nThank you for your interest in exploring ${property}! 🌟\n\n📋 *Your Travel Proposal*:\n🏨 Property: ${property}\n📅 Check-in: ${checkIn}\n📅 Check-out: ${checkOut}\n👥 Guests: ${adults} Adults, ${kids} Kids\n🛎️ Rooms: ${rooms}\n🍽️ Meal Plan: ${mealPlan}\n💰 Budget: ${cost}\n\nYour detailed proposal with options, inclusions & payment details has been sent to your email. 📧\n\nWe'll get back to you shortly with best rates and availability!\n\n*Looking forward to planning your adventure! 🗺️*\n- Team OffbeatTrips`
  };

  const emailType = payload.emailType === 'query' ? 'query' : 'booking';
  return messages[emailType];
}

// Function to send WhatsApp message via WhatsApp Business API (Twilio)
async function sendWhatsAppMessage(recipientPhone, message) {
  try {
    // Check if Twilio credentials are available
    const accountSid = process.env.TWILIO_ACCOUNT_SID;
    const authToken = process.env.TWILIO_AUTH_TOKEN;
    const twilioNumber = process.env.TWILIO_WHATSAPP_NUMBER;

    if (!accountSid || !authToken || !twilioNumber) {
      console.log('🔔 WhatsApp API credentials not configured. Message will be logged only.');
      return { success: false, reason: 'API not configured' };
    }

    // Clean phone number - ensure it's in format: country code + number (e.g., 91XXXXXXXXXX)
    let cleanPhone = String(recipientPhone).replace(/\D/g, '');
    if (!cleanPhone.startsWith('91')) {
      cleanPhone = '91' + cleanPhone.slice(-10); // Add India country code if missing
    }

    const twilioUrl = `https://api.twilio.com/2010-04-01/Accounts/${accountSid}/Messages.json`;

    const response = await axios.post(
      twilioUrl,
      {
        From: `whatsapp:${twilioNumber}`,
        To: `whatsapp:+${cleanPhone}`,
        Body: message
      },
      {
        auth: {
          username: accountSid,
          password: authToken
        }
      }
    );

    console.log('✅ WhatsApp message sent successfully:', response.data.sid);
    return { success: true, messageSid: response.data.sid };
  } catch (error) {
    console.error('⚠️ WhatsApp send failed (will still log):', error.message);
    return { success: false, error: error.message };
  }
}

function buildTravelQuoteHtml(quote) {
  const defaultQuote = 'The world is a book and those who do not travel read only one page. – Augustine of Hippo';
  const finalQuote = cleanText(quote) || defaultQuote;
  return `
    <div style="margin-top: 24px; padding: 16px 20px; border-left: 4px solid #00a693; background: linear-gradient(90deg, #f0fdfa 0%, #ffffff 100%); border-radius: 8px;">
      <p style="margin: 0; color: #0f766a; font-size: 14px; font-style: italic; line-height: 1.7; font-family: Georgia, serif;">
        "${escapeHtml(finalQuote)}"
      </p>
    </div>
  `;
}

function buildCustomMessageBlock(payload = {}) {
  const customMessage = normalizeCustomMessage(payload.customMessage);
  if (!customMessage) return '';
  return `<p class="custom-message">${formatMultilineHtml(customMessage)}</p>`;
}

function buildBookingEmailHtml(payload, totalCost, adminEmail) {
  const adultsPart = hasValue(payload.adults) ? `${cleanText(payload.adults)} Adults` : '';
  const kidsPart = hasValue(payload.kids) ? `${formatKidsSummary(payload.kids)} Kids` : '';
  const guestsLine = [adultsPart, kidsPart].filter(Boolean).join(', ');
  const customMessageHtml = buildCustomMessageBlock(payload);
  const travelQuoteHtml = buildTravelQuoteHtml(payload.travelQuote);

  const renderRow = (label, value) => `
    <tr>
      <td style="padding: 10px 12px; border: 1px solid #00a693; background: #f3fbf9; color: #0f766a; font-weight: 700; width: 38%;">
        ${escapeHtml(label)}
      </td>
      <td style="padding: 10px 12px; border: 1px solid #00a693; color: #0f172a;">
        ${escapeHtml(value)}
      </td>
    </tr>
  `;

  const rows = [];
  if (hasValue(payload.property)) rows.push(renderRow('Property', cleanText(payload.property)));
  if (hasValue(payload.checkIn)) rows.push(renderRow('Check-in', cleanText(payload.checkIn)));
  if (hasValue(payload.checkOut)) rows.push(renderRow('Check-out', cleanText(payload.checkOut)));
  if (hasValue(payload.rooms)) rows.push(renderRow('Room Category', cleanText(payload.rooms)));
  if (guestsLine) rows.push(renderRow('Guests', guestsLine));
  if (hasValue(payload.mealPlan)) rows.push(renderRow('Meal Plan', cleanText(payload.mealPlan)));
  if (Number(totalCost) > 0) rows.push(renderRow('Total Cost', formatInr(totalCost)));
  const tableHtml = rows.length
    ? `<table role="presentation" style="width: 100%; border-collapse: collapse; border: 1px solid #00a693;">${rows.join('')}</table>`
    : '';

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
        .brand-head { position: relative; background: linear-gradient(120deg, #0b1020 0%, #1b2640 100%); text-align: center; padding: 24px 20px 20px; }
        .brand-wordmark { font-size: 46px; font-weight: 800; line-height: 1; letter-spacing: -0.5px; }
        .brand-off { color: #ffffff; }
        .brand-trips { color: #22d3a6; }
        .brand-tag { margin-top: 8px; color: #a7b4c8; font-size: 13px; }
        .brand-sub { margin-top: 10px; color: #d7fff9; font-size: 11px; letter-spacing: 1.8px; text-transform: uppercase; }
        .brand-badge { position: absolute; top: 12px; right: 12px; background: #ffffff; color: #008f7d; border: 2px solid #00a693; border-radius: 999px; padding: 6px 12px; font-size: 10px; font-weight: 800; letter-spacing: 1px; }
        .content { padding: 22px 20px; color: #334155; }
        .sal { margin: 0 0 10px; color: #0f172a; font-size: 16px; font-weight: 600; }
        .intro { margin: 0 0 14px; line-height: 1.6; font-size: 14px; }
        .custom-message { margin: 0 0 14px; color: #444444; font-size: 14px; line-height: 1.7; white-space: pre-wrap; font-family: Arial, sans-serif; }
        .note { margin-top: 14px; padding: 12px 14px; border-left: 5px solid #00a693; background: #ecfdf8; border-radius: 8px; font-size: 13px; line-height: 1.6; color: #0f766a; }
        .sign { margin-top: 16px; font-size: 14px; line-height: 1.7; color: #0f172a; }
        .foot { background: #0f172a; border-top: 4px solid #00a693; padding: 16px; text-align: center; }
        .foot p { margin: 0; color: #cbd5e1; font-size: 12px; line-height: 1.9; }
        @media screen and (max-width: 600px) {
          .content { padding: 16px 14px; }
        }
      </style>
    </head>
    <body>
      <div class="outer">
        <div class="card">
          ${buildBrandHeaderHtml('Guest Booking Confirmation', 'BOOKED')}
          <div class="content">
            <p class="sal">${buildSalutationLine(payload)}</p>
            <p class="intro">Greetings from OffbeatTrips!!</p>
            ${customMessageHtml}
            <p class="intro">Your booking is confirmed and your voucher is attached as PDF. Please review the details below.</p>
            ${tableHtml}
            <div class="note">Please carry a valid photo ID at check-in. For any support, reply to this email.</div>
            <div class="sign">${buildAdminSignatureHtml(adminEmail)}</div>
            ${travelQuoteHtml}
          </div>
          <div class="foot">
            <p>${renderSocialFooterRow('#cbd5e1')}</p>
          </div>
        </div>
      </div>
    </body>
  </html>
  `;
}

function buildGuestQueryEmailHtml(payload, adminEmail) {
  const adultsPart = hasValue(payload.adults) ? `${cleanText(payload.adults)} Adults` : '';
  const kidsPart = hasValue(payload.kids) ? `${formatKidsSummary(payload.kids)} Kids` : '';
  const guestsLine = [adultsPart, kidsPart].filter(Boolean).join(', ');
  const propertyName = cleanText(payload.property);
  const destination = cleanText(payload.destination);
  const packageMonth = formatPackageMonth(payload.checkIn);
  const customMessageHtml = buildCustomMessageBlock(payload);
  const travelQuoteHtml = buildTravelQuoteHtml(payload.travelQuote);

  const option1 = cleanText(payload.option1Details);
  const option2 = cleanText(payload.option2Details);
  const inclusions = toList(payload.inclusions);
  const exclusions = toList(payload.exclusions);
  const paymentPolicy = cleanText(payload.paymentPolicy);
  const cancellationPolicy = cleanText(payload.cancellationPolicy);

  const renderOverviewRow = (label, value) => `
    <tr><td class="l">${escapeHtml(label)}</td><td>${escapeHtml(value)}</td></tr>
  `;

  const overviewRows = [];
  if (hasValue(payload.checkIn)) overviewRows.push(renderOverviewRow('Arrival Date', cleanText(payload.checkIn)));
  if (hasValue(payload.checkOut)) overviewRows.push(renderOverviewRow('Departure Date', cleanText(payload.checkOut)));
  if (destination) overviewRows.push(renderOverviewRow('Destination', destination));
  if (propertyName) overviewRows.push(renderOverviewRow('Resort', propertyName));
  if (hasValue(payload.rooms)) overviewRows.push(renderOverviewRow('Room Category', cleanText(payload.rooms)));
  if (hasValue(payload.mealPlan)) overviewRows.push(renderOverviewRow('Meal Plan', cleanText(payload.mealPlan)));
  if (guestsLine) overviewRows.push(renderOverviewRow('Guests', guestsLine));

  const optionsHtml = [option1, option2].some(Boolean)
    ? `
      <p class="section-title">Options</p>
      <div class="options-grid">
        ${option1 ? `<div class="option-card"><h4>Option 1</h4><p>${formatMultilineHtml(option1)}</p></div>` : ''}
        ${option2 ? `<div class="option-card"><h4>Option 2</h4><p>${formatMultilineHtml(option2)}</p></div>` : ''}
      </div>
    `
    : '';

  return `
  <!doctype html>
  <html>
    <head>
      <meta charset="utf-8" />
      <meta name="viewport" content="width=device-width, initial-scale=1" />
      <style>
        body { margin: 0; padding: 0; background: #f1f5f9; font-family: Arial, sans-serif; }
        .outer { width: 100%; padding: 16px 8px; }
        .card { width: 100%; max-width: 700px; margin: 0 auto; background: #ffffff; border: 1px solid #d9eeeb; border-radius: 14px; overflow: hidden; }
        .brand-head { position: relative; background: linear-gradient(120deg, #0b1020 0%, #1b2640 100%); text-align: center; padding: 24px 20px 20px; }
        .brand-wordmark { font-size: 46px; font-weight: 800; line-height: 1; letter-spacing: -0.5px; }
        .brand-off { color: #ffffff; }
        .brand-trips { color: #22d3a6; }
        .brand-tag { margin-top: 8px; color: #a7b4c8; font-size: 13px; }
        .brand-sub { margin-top: 10px; color: #d7fff9; font-size: 11px; letter-spacing: 1.8px; text-transform: uppercase; }
        .brand-badge { position: absolute; top: 12px; right: 12px; background: #ffffff; color: #008f7d; border: 2px solid #00a693; border-radius: 999px; padding: 6px 12px; font-size: 10px; font-weight: 800; letter-spacing: 1px; }
        .content { padding: 22px 20px; color: #334155; }
        .sal { margin: 0 0 10px; color: #0f172a; font-size: 16px; font-weight: 600; }
        .intro { margin: 0 0 14px; line-height: 1.6; font-size: 14px; }
        .custom-message { margin: 0 0 14px; color: #444444; font-size: 14px; line-height: 1.7; white-space: pre-wrap; font-family: Arial, sans-serif; }
        .table { width: 100%; border-collapse: collapse; border: 1px solid #00a693; margin-bottom: 16px; }
        .table td { padding: 10px 12px; border: 1px solid #00a693; }
        .table .l { background: #f3fbf9; color: #0f766a; font-weight: 700; width: 38%; }
        .section-title { margin: 16px 0 8px; color: #008574; font-size: 14px; font-weight: 700; letter-spacing: 0.6px; text-transform: uppercase; }
        .options-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 12px; }
        .option-card { border: 1px solid #00a693; border-radius: 10px; background: #f8fffd; padding: 12px; }
        .option-card h4 { margin: 0 0 8px; color: #0f766a; font-size: 14px; }
        .option-card p { margin: 0; font-size: 13px; line-height: 1.7; color: #334155; white-space: pre-wrap; }
        .list { margin: 0 0 12px 18px; padding: 0; font-size: 14px; line-height: 1.7; color: #334155; }
        .list li { margin-bottom: 4px; }
        .policy { margin: 0 0 12px; font-size: 14px; line-height: 1.7; color: #334155; white-space: pre-wrap; }
        .sign { margin-top: 16px; font-size: 14px; line-height: 1.7; color: #0f172a; }
        .foot { background: #0f172a; border-top: 4px solid #00a693; padding: 16px; text-align: center; }
        .foot p { margin: 0; color: #cbd5e1; font-size: 12px; line-height: 1.9; }
        @media screen and (max-width: 680px) {
          .content { padding: 16px 14px; }
          .options-grid { grid-template-columns: 1fr; }
        }
      </style>
    </head>
    <body>
      <div class="outer">
        <div class="card">
          ${buildBrandHeaderHtml('Guest Query / Proposal')}
          <div class="content">
            <p class="sal">${buildSalutationLine(payload)}</p>
            <p class="intro">Greetings from OffbeatTrips!!</p>
            <p class="intro">Thank you very much for connecting with us. We are delighted to share your customized ${escapeHtml(propertyName || 'partner resort')} travel package${packageMonth ? ` for ${escapeHtml(packageMonth)}` : ''}.</p>

            ${overviewRows.length ? `<p class="section-title">Package Overview</p><table class="table" role="presentation">${overviewRows.join('')}</table>` : ''}

            ${optionsHtml}

            ${inclusions.length ? `<p class="section-title">Inclusions</p><ul class="list">${inclusions.map((item) => `<li>${escapeHtml(item)}</li>`).join('')}</ul>` : ''}
            ${exclusions.length ? `<p class="section-title">Exclusions</p><ul class="list">${exclusions.map((item) => `<li>${escapeHtml(item)}</li>`).join('')}</ul>` : ''}
            ${paymentPolicy ? `<p class="section-title">Payment Policy</p><p class="policy">${formatMultilineHtml(paymentPolicy)}</p>` : ''}
            ${cancellationPolicy ? `<p class="section-title">Cancellation Policy</p><p class="policy">${formatMultilineHtml(cancellationPolicy)}</p>` : ''}
            ${customMessageHtml}

            <div class="sign">${buildAdminSignatureHtml(adminEmail)}</div>
            ${travelQuoteHtml}
          </div>
          <div class="foot">
            <p>${renderSocialFooterRow('#cbd5e1')}</p>
          </div>
        </div>
      </div>
    </body>
  </html>
  `;
}

function buildBookingPdfHtml(payload, totalCost, adminEmail) {
  const costsRaw = [
    { label: 'Hotel', value: payload.hotelCost },
    { label: 'Transport', value: payload.transportCost },
    { label: 'Flight', value: payload.flightCost },
    { label: 'Activity', value: payload.activityCost },
    { label: 'Others', value: payload.otherCost }
  ];
  const costs = costsRaw.filter((item) => Number(item.value) > 0);
  const finalTotal = Number.isFinite(Number(payload.totalCost))
    ? Number(payload.totalCost)
    : costsRaw.reduce((sum, item) => sum + (Number(item.value) || 0), 0);
  const adultsPart = hasValue(payload.adults) ? `${cleanText(payload.adults)} Adults` : '';
  const kidsPart = hasValue(payload.kids) ? `${formatKidsSummary(payload.kids)} Kids` : '';
  const guestsLine = [adultsPart, kidsPart].filter(Boolean).join(', ');
  const defaultQuote = 'The world is a book and those who do not travel read only one page. – Augustine of Hippo';
  const travelQuote = cleanText(payload.travelQuote) || defaultQuote;
  const voucherId = cleanText(payload.voucherId);
  const qrCodeDataUrl = cleanText(payload.qrCodeDataUrl);

  const renderRow = (label, value) => `
    <tr>
      <td>${escapeHtml(label)}</td>
      <td>${formatInr(value)}</td>
    </tr>
  `;

  const cards = [];
  const guestCardLines = [cleanText(payload.guestName), cleanText(payload.recipient)].filter(Boolean);
  if (guestCardLines.length) cards.push(`<div class="card"><h3>Guest</h3>${guestCardLines.map((line) => `<p>${escapeHtml(line)}</p>`).join('')}</div>`);

  const propertyCardLines = [cleanText(payload.property)].filter(Boolean);
  if (propertyCardLines.length) cards.push(`<div class="card"><h3>Property</h3>${propertyCardLines.map((line) => `<p>${escapeHtml(line)}</p>`).join('')}</div>`);

  if (hasValue(payload.mealPlan)) cards.push(`<div class="card"><h3>Meal Plan</h3><p>${escapeHtml(cleanText(payload.mealPlan))}</p></div>`);

  const dateCardLines = [];
  if (hasValue(payload.checkIn)) dateCardLines.push(`Check-in: ${escapeHtml(cleanText(payload.checkIn))}`);
  if (hasValue(payload.checkOut)) dateCardLines.push(`Check-out: ${escapeHtml(cleanText(payload.checkOut))}`);
  if (dateCardLines.length) cards.push(`<div class="card"><h3>Dates</h3>${dateCardLines.map((line) => `<p>${line}</p>`).join('')}</div>`);

  const guestMetaLines = [guestsLine ? escapeHtml(guestsLine) : '', hasValue(payload.rooms) ? `Rooms: ${escapeHtml(cleanText(payload.rooms))}` : ''].filter(Boolean);
  if (guestMetaLines.length) cards.push(`<div class="card"><h3>Guests</h3>${guestMetaLines.map((line) => `<p>${line}</p>`).join('')}</div>`);

  return `
  <html>
    <head>
      <meta charset="utf-8" />
      <style>
        * { box-sizing: border-box; }
        body { font-family: "Segoe UI", Tahoma, sans-serif; margin: 0; color: #0f172a; background: #f1f5f9; }
        .page { max-width: 840px; margin: 16px auto; padding: 32px 40px 40px 40px; background: #ffffff; border-radius: 16px; border: 1px solid #d9eeeb; position: relative; overflow: hidden; }
        .header { background: linear-gradient(120deg, #0b1020 0%, #1b2640 100%); color: #ffffff; padding: 24px 28px; border-radius: 16px; text-align: center; }
        .header .wordmark { font-size: 54px; font-weight: 800; line-height: 1; letter-spacing: -0.5px; }
        .header .off { color: #ffffff; }
        .header .trips { color: #22d3a6; }
        .header .tag { margin-top: 8px; color: #a7b4c8; font-size: 13px; }
        .header .sub { margin-top: 10px; color: #d7fff9; font-size: 11px; letter-spacing: 1.6px; text-transform: uppercase; }
        .qr-section { margin-top: 14px; display: flex; align-items: center; justify-content: space-between; gap: 16px; padding: 12px 14px; border: 1px solid #d9eeeb; border-radius: 12px; background: #f8fffd; position: relative; z-index: 1; }
        .qr-meta h4 { margin: 0 0 4px; color: #0f766a; font-size: 13px; letter-spacing: 0.4px; text-transform: uppercase; }
        .qr-meta p { margin: 0; color: #334155; font-size: 12px; line-height: 1.5; }
        .qr-wrap { background: #ffffff; border: 1px solid #d9eeeb; border-radius: 10px; padding: 8px; text-align: center; width: 170px; flex-shrink: 0; }
        .qr-wrap img { width: 150px; height: 150px; display: block; margin: 0 auto 4px; }
        .qr-wrap p { margin: 0; font-size: 9px; color: #334155; line-height: 1.3; }
        .stamp { position: absolute; top: 50%; left: 50%; transform: translate(-50%, -50%) rotate(-18deg); border: 6px solid rgba(0, 166, 147, 0.18); color: rgba(0, 133, 116, 0.18); padding: 20px 42px; font-weight: 800; letter-spacing: 6px; font-size: 58px; border-radius: 12px; z-index: 0; pointer-events: none; }
        .section { margin-top: 24px; position: relative; z-index: 1; }
        .grid { display: grid; grid-template-columns: repeat(2, 1fr); gap: 16px; }
        .card { border: 1px solid #e2e8f0; border-radius: 12px; padding: 16px; background: #f8fafc; min-height: 70px; }
        .card h3 { margin: 0 0 8px; color: #00a693; font-size: 14px; text-transform: uppercase; letter-spacing: 1px; }
        .card p { margin: 0; font-size: 14px; }
        .card p + p { margin-top: 6px; }
        table { width: 100%; border-collapse: collapse; margin-top: 12px; }
        th, td { text-align: left; padding: 10px 12px; border-bottom: 1px solid #e2e8f0; font-size: 14px; }
        th { background: #f1f5f9; color: #334155; }
        .total { background: #e6f7f4; font-weight: 700; }
        .footer { margin-top: 28px; padding-top: 16px; border-top: 1px solid #e2e8f0; font-size: 13px; color: #475569; position: relative; z-index: 1; }
        .quote { margin-top: 24px; padding: 16px 20px; border-left: 4px solid #00a693; background: linear-gradient(90deg, #f0fdfa 0%, #ffffff 100%); border-radius: 8px; position: relative; z-index: 1; }
        .quote p { margin: 0; color: #0f766a; font-size: 13px; font-style: italic; line-height: 1.7; font-family: Georgia, serif; }
      </style>
    </head>
    <body>
      <div class="page">
        <div class="stamp">BOOKED</div>
        <div class="header">
          <div class="wordmark"><span class="off">Offbeat</span><span class="trips">Trips</span></div>
          <p class="tag">Your Reason to Travel</p>
          <p class="sub">Booking Voucher</p>
        </div>

        ${qrCodeDataUrl ? `<div class="qr-section">
          <div class="qr-meta">
            <h4>Voucher Verification</h4>
            ${voucherId ? `<p>Voucher ID: <strong>${escapeHtml(voucherId)}</strong></p>` : ''}
            <p>Guest: <strong>${escapeHtml(cleanText(payload.guestName) || 'Guest')}</strong></p>
            <p>Destination: ${escapeHtml(cleanText(payload.destination) || '-')}</p>
            <p>Scan QR to view booking summary.</p>
          </div>
          <div class="qr-wrap">
            <img src="${qrCodeDataUrl}" alt="Voucher QR Code" />
            <p>Scan me</p>
          </div>
        </div>` : ''}

        ${cards.length ? `<div class="section grid">${cards.join('')}</div>` : ''}

        ${costs.length || Number(finalTotal) > 0 ? `
        <div class="section">
          <h3 style="color:#00a693; margin-bottom: 6px;">Costing</h3>
          <table>
            <thead>
              <tr>
                <th>Item</th>
                <th>Amount</th>
              </tr>
            </thead>
            <tbody>
              ${costs.map((item) => renderRow(item.label, item.value)).join('')}
              ${Number(finalTotal) > 0 ? `<tr class="total">
                <td>Total</td>
                <td>${formatInr(finalTotal)}</td>
              </tr>` : ''}
            </tbody>
          </table>
        </div>
        ` : ''}

        <div class="quote">
          <p>"${escapeHtml(travelQuote)}"</p>
        </div>

        <div class="footer">
          ${buildAdminSignatureHtml(adminEmail)}
        </div>
      </div>
    </body>
  </html>
  `;
}

function buildGuestQueryPdfHtml(payload, adminEmail) {
  const destination = cleanText(payload.destination);
  const propertyName = cleanText(payload.property);
  const adultsPart = hasValue(payload.adults) ? `${cleanText(payload.adults)} Adults` : '';
  const kidsPart = hasValue(payload.kids) ? `${formatKidsSummary(payload.kids)} Kids` : '';
  const guestsLine = [adultsPart, kidsPart].filter(Boolean).join(', ');
  const customMessage = normalizeCustomMessage(payload.customMessage);
  const option1 = cleanText(payload.option1Details);
  const option2 = cleanText(payload.option2Details);
  const inclusions = toList(payload.inclusions);
  const exclusions = toList(payload.exclusions);
  const paymentPolicy = cleanText(payload.paymentPolicy);
  const cancellationPolicy = cleanText(payload.cancellationPolicy);
  const defaultQuote = 'The world is a book and those who do not travel read only one page. – Augustine of Hippo';
  const travelQuote = cleanText(payload.travelQuote) || defaultQuote;
  const qrCodeDataUrl = cleanText(payload.qrCodeDataUrl);

  const row = (label, value) => `<tr><td class="label">${escapeHtml(label)}</td><td>${escapeHtml(value)}</td></tr>`;
  const overviewRows = [];
  if (hasValue(payload.checkIn)) overviewRows.push(row('Arrival Date', cleanText(payload.checkIn)));
  if (hasValue(payload.checkOut)) overviewRows.push(row('Departure Date', cleanText(payload.checkOut)));
  if (destination) overviewRows.push(row('Destination', destination));
  if (propertyName) overviewRows.push(row('Resort', propertyName));
  if (hasValue(payload.rooms)) overviewRows.push(row('Room Category', cleanText(payload.rooms)));
  if (hasValue(payload.mealPlan)) overviewRows.push(row('Meal Plan', cleanText(payload.mealPlan)));
  if (guestsLine) overviewRows.push(row('Guests', guestsLine));

  return `
  <html>
    <head>
      <meta charset="utf-8" />
      <style>
        * { box-sizing: border-box; }
        body { font-family: Arial, sans-serif; margin: 0; color: #0f172a; background: #f1f5f9; }
        .page { max-width: 840px; margin: 16px auto; padding: 32px 36px 40px; background: #ffffff; border-radius: 16px; border: 1px solid #d9eeeb; position: relative; overflow: hidden; }
        .header { background: linear-gradient(120deg, #0b1020 0%, #1b2640 100%); color: #fff; padding: 24px 24px 20px; border-radius: 12px; text-align: center; }
        .header .wordmark { font-size: 54px; font-weight: 800; line-height: 1; letter-spacing: -0.5px; }
        .header .off { color: #ffffff; }
        .header .trips { color: #22d3a6; }
        .header .tag { margin-top: 8px; color: #a7b4c8; font-size: 13px; }
        .header .sub { margin-top: 10px; color: #d7fff9; font-size: 11px; letter-spacing: 1.6px; text-transform: uppercase; }
        .qr-section { margin-top: 14px; display: flex; align-items: center; justify-content: space-between; gap: 16px; padding: 12px 14px; border: 1px solid #d9eeeb; border-radius: 12px; background: #f8fffd; position: relative; z-index: 1; }
        .qr-meta h4 { margin: 0 0 4px; color: #0f766a; font-size: 13px; letter-spacing: 0.4px; text-transform: uppercase; }
        .qr-meta p { margin: 0; color: #334155; font-size: 12px; line-height: 1.5; }
        .qr-wrap { background: #ffffff; border: 1px solid #d9eeeb; border-radius: 10px; padding: 8px; text-align: center; width: 170px; flex-shrink: 0; }
        .qr-wrap img { width: 150px; height: 150px; display: block; margin: 0 auto 4px; }
        .qr-wrap p { margin: 0; font-size: 9px; color: #334155; line-height: 1.3; }
        .stamp { position: absolute; top: 48%; left: 50%; transform: translate(-50%, -50%) rotate(-18deg); border: 6px solid rgba(0, 166, 147, 0.18); color: rgba(0, 133, 116, 0.16); padding: 20px 40px; font-weight: 900; letter-spacing: 4px; font-size: 54px; border-radius: 12px; z-index: 0; pointer-events: none; }
        .section { margin-top: 18px; position: relative; z-index: 1; }
        .lead { font-size: 14px; line-height: 1.7; color: #334155; margin: 0 0 10px; }
        .custom { font-size: 14px; line-height: 1.7; color: #444; margin: 0 0 12px; white-space: pre-wrap; }
        .table { width: 100%; border-collapse: collapse; margin-top: 8px; }
        .table td { border: 1px solid #00a693; padding: 9px 10px; font-size: 13px; }
        .table .label { background: #f3fbf9; color: #0f766a; font-weight: 700; width: 34%; }
        .title { margin: 16px 0 8px; color: #008574; font-size: 14px; font-weight: 800; letter-spacing: 0.5px; text-transform: uppercase; }
        .options { display: grid; grid-template-columns: 1fr 1fr; gap: 12px; }
        .option { border: 1px solid #00a693; border-radius: 10px; padding: 10px; background: #f8fffd; }
        .option h3 { margin: 0 0 6px; font-size: 14px; color: #0f766a; }
        .option p { margin: 0; font-size: 13px; color: #334155; line-height: 1.7; white-space: pre-wrap; }
        .list { margin: 0 0 8px 18px; padding: 0; font-size: 13px; line-height: 1.7; color: #334155; }
        .policy { margin: 0 0 8px; font-size: 13px; line-height: 1.7; color: #334155; white-space: pre-wrap; }
        .footer { margin-top: 22px; padding-top: 12px; border-top: 1px solid #e2e8f0; font-size: 12px; color: #475569; }
        .quote { margin-top: 20px; padding: 14px 18px; border-left: 4px solid #00a693; background: linear-gradient(90deg, #f0fdfa 0%, #ffffff 100%); border-radius: 8px; }
        .quote p { margin: 0; color: #0f766a; font-size: 12px; font-style: italic; line-height: 1.7; font-family: Georgia, serif; }
      </style>
    </head>
    <body>
      <div class="page">
        <div class="stamp">PROPOSAL</div>
        <div class="header">
          <div class="wordmark"><span class="off">Offbeat</span><span class="trips">Trips</span></div>
          <p class="tag">Your Reason to Travel</p>
          <p class="sub">Travel Proposal</p>
        </div>

        ${qrCodeDataUrl ? `<div class="qr-section">
          <div class="qr-meta">
            <h4>Proposal Verification</h4>
            <p>Guest: <strong>${escapeHtml(cleanText(payload.guestName) || 'Guest')}</strong></p>
            <p>Destination: ${escapeHtml(cleanText(payload.destination) || '-')}</p>
            <p>Scan QR to view proposal summary.</p>
          </div>
          <div class="qr-wrap">
            <img src="${qrCodeDataUrl}" alt="Proposal QR Code" />
            <p>Scan me</p>
          </div>
        </div>` : ''}

        <div class="section">
          <p class="lead"><strong>${buildSalutationLine(payload)}</strong></p>
          <p class="lead">Greetings from OffbeatTrips!!</p>
          <p class="lead">Please find your proposal details below.</p>

          ${overviewRows.length ? `<p class="title">Package Overview</p><table class="table">${overviewRows.join('')}</table>` : ''}

          ${(option1 || option2) ? `<p class="title">Options</p><div class="options">${option1 ? `<div class="option"><h3>Option 1</h3><p>${formatMultilineHtml(option1)}</p></div>` : ''}${option2 ? `<div class="option"><h3>Option 2</h3><p>${formatMultilineHtml(option2)}</p></div>` : ''}</div>` : ''}

          ${inclusions.length ? `<p class="title">Inclusions</p><ul class="list">${inclusions.map((item) => `<li>${escapeHtml(item)}</li>`).join('')}</ul>` : ''}
          ${exclusions.length ? `<p class="title">Exclusions</p><ul class="list">${exclusions.map((item) => `<li>${escapeHtml(item)}</li>`).join('')}</ul>` : ''}
          ${paymentPolicy ? `<p class="title">Payment Policy</p><p class="policy">${formatMultilineHtml(paymentPolicy)}</p>` : ''}
          ${cancellationPolicy ? `<p class="title">Cancellation Policy</p><p class="policy">${formatMultilineHtml(cancellationPolicy)}</p>` : ''}
          ${customMessage ? `<p class="title">Additional Notes</p><p class="custom">${formatMultilineHtml(customMessage)}</p>` : ''}

          <div class="quote">
            <p>"${escapeHtml(travelQuote)}"</p>
          </div>

          <div class="footer">
            ${buildAdminSignatureHtml(adminEmail)}
          </div>
        </div>
      </div>
    </body>
  </html>
  `;
}

function buildBookingPdfDocument(payload, totalCost, adminEmail, qrText, qrDataUrl = '') {
  const costsRaw = [
    { label: 'Hotel', value: payload.hotelCost },
    { label: 'Transport', value: payload.transportCost },
    { label: 'Flight', value: payload.flightCost },
    { label: 'Activity', value: payload.activityCost },
    { label: 'Others', value: payload.otherCost }
  ];
  const finalTotal = Number.isFinite(Number(payload.totalCost))
    ? Number(payload.totalCost)
    : costsRaw.reduce((sum, item) => sum + (Number(item.value) || 0), 0);
  const adultsPart = hasValue(payload.adults) ? `${cleanText(payload.adults)} Adults` : '';
  const kidsPart = hasValue(payload.kids) ? `${formatKidsSummary(payload.kids)} Kids` : '';
  const guestsLine = [adultsPart, kidsPart].filter(Boolean).join(', ');
  const cards = [
    {
      title: 'Guest',
      lines: [
        cleanText(payload.guestName),
        cleanText(payload.recipient || payload.guestEmail),
        cleanText(payload.voucherId) ? `Voucher ID: ${cleanText(payload.voucherId)}` : ''
      ].filter(Boolean)
    },
    {
      title: 'Property',
      lines: [
        cleanText(payload.property),
        cleanText(payload.destination) ? `Destination: ${cleanText(payload.destination)}` : '',
        cleanText(payload.rooms) ? `Room: ${cleanText(payload.rooms)}` : ''
      ].filter(Boolean)
    },
    {
      title: 'Schedule',
      lines: [
        cleanText(payload.checkIn) ? `Check-in: ${cleanText(payload.checkIn)}` : '',
        cleanText(payload.checkOut) ? `Check-out: ${cleanText(payload.checkOut)}` : '',
        cleanText(payload.mealPlan) ? `Meal Plan: ${cleanText(payload.mealPlan)}` : ''
      ].filter(Boolean)
    },
    {
      title: 'Travelers',
      lines: [
        guestsLine || 'Guest count not specified',
        cleanText(adminEmail) ? `Prepared by: ${cleanText(adminEmail)}` : 'Prepared by: OffbeatTrips',
        Number(finalTotal) > 0 ? `Trip Value: ${formatInr(finalTotal)}` : ''
      ].filter(Boolean)
    }
  ].filter((card) => card.lines.length);

  const blocks = [
    {
      type: 'hero',
      title: cleanText(payload.property) || cleanText(payload.destination) || 'Booking Voucher',
      subtitle: cleanText(payload.voucherId) ? `Voucher ID ${cleanText(payload.voucherId)}` : 'Confirmed stay summary',
      lines: [
        cleanText(payload.guestName) ? `Guest: ${cleanText(payload.guestName)}` : '',
        cleanText(payload.checkIn) && cleanText(payload.checkOut) ? `Stay: ${cleanText(payload.checkIn)} to ${cleanText(payload.checkOut)}` : '',
        guestsLine ? `Travelers: ${guestsLine}` : '',
        Number(finalTotal) > 0 ? `Trip Value: ${formatInr(finalTotal)}` : ''
      ].filter(Boolean),
      qrText,
      qrDataUrl,
      qrLabel: 'Scan to verify voucher'
    },
    { type: 'cards', cards }
  ];

  const costRows = costsRaw.filter((item) => Number(item.value) > 0);
  if (costRows.length || Number(finalTotal) > 0) {
    const costLines = costRows.map((item) => `${item.label}: ${formatInr(item.value)}`);
    if (Number(finalTotal) > 0) {
      costLines.push(`Total: ${formatInr(finalTotal)}`);
    }
    blocks.push({ type: 'panel', title: 'Costing Summary', lines: costLines });
  }

  const customMessage = normalizeCustomMessage(payload.customMessage);
  if (customMessage) {
    blocks.push({ type: 'panel', title: 'Additional Notes', lines: [customMessage], tone: 'muted' });
  }

  const travelQuote = cleanText(payload.travelQuote)
    || 'The world is a book and those who do not travel read only one page. - Augustine of Hippo';
  blocks.push({ type: 'panel', title: 'Travel Quote', lines: [`"${travelQuote}"`], tone: 'quote' });
  blocks.push({
    type: 'panel',
    title: 'Support',
    tone: 'support',
    lines: [
      'OffbeatTrips Family',
      `Email: ${cleanText(adminEmail) || 'happyholidaying@offbeattrips.in'}`,
      'Website: https://www.offbeattrips.in'
    ]
  });

  return {
    title: 'OffbeatTrips',
    subtitle: 'Booking Voucher',
    badge: 'BOOKED',
    watermark: 'BOOKED',
    theme: 'booking',
    footerText: `Generated ${new Date().toISOString().slice(0, 10)}`,
    blocks
  };
}

function buildGuestQueryPdfDocument(payload, adminEmail, qrText, qrDataUrl = '') {
  const adultsPart = hasValue(payload.adults) ? `${cleanText(payload.adults)} Adults` : '';
  const kidsPart = hasValue(payload.kids) ? `${formatKidsSummary(payload.kids)} Kids` : '';
  const guestsLine = [adultsPart, kidsPart].filter(Boolean).join(', ');
  const cards = [
    {
      title: 'Guest',
      lines: [
        cleanText(payload.guestName),
        cleanText(payload.recipient || payload.guestEmail),
        cleanText(adminEmail) ? `Prepared by: ${cleanText(adminEmail)}` : 'Prepared by: OffbeatTrips'
      ].filter(Boolean)
    },
    {
      title: 'Destination',
      lines: [
        cleanText(payload.destination),
        cleanText(payload.property) ? `Resort: ${cleanText(payload.property)}` : '',
        cleanText(payload.rooms) ? `Room: ${cleanText(payload.rooms)}` : ''
      ].filter(Boolean)
    },
    {
      title: 'Travel Window',
      lines: [
        cleanText(payload.checkIn) ? `Arrival: ${cleanText(payload.checkIn)}` : '',
        cleanText(payload.checkOut) ? `Departure: ${cleanText(payload.checkOut)}` : '',
        cleanText(payload.mealPlan) ? `Meal Plan: ${cleanText(payload.mealPlan)}` : ''
      ].filter(Boolean)
    },
    {
      title: 'Travelers',
      lines: [
        guestsLine || 'Guest count not specified',
        cleanText(payload.option1Details) || cleanText(payload.option2Details) ? 'Multiple stay options included' : 'Proposal tailored for this request'
      ].filter(Boolean)
    }
  ].filter((card) => card.lines.length);

  const blocks = [
    {
      type: 'hero',
      title: cleanText(payload.destination) || cleanText(payload.property) || 'Travel Proposal',
      subtitle: cleanText(payload.property) ? `Proposal for ${cleanText(payload.property)}` : 'Custom travel proposal',
      lines: [
        cleanText(payload.guestName) ? `Guest: ${cleanText(payload.guestName)}` : '',
        cleanText(payload.checkIn) && cleanText(payload.checkOut) ? `Travel Window: ${cleanText(payload.checkIn)} to ${cleanText(payload.checkOut)}` : '',
        guestsLine ? `Travelers: ${guestsLine}` : '',
        cleanText(payload.mealPlan) ? `Meal Plan: ${cleanText(payload.mealPlan)}` : ''
      ].filter(Boolean),
      qrText,
      qrDataUrl,
      qrLabel: 'Scan to verify proposal'
    },
    { type: 'cards', cards }
  ];

  const option1 = cleanText(payload.option1Details);
  const option2 = cleanText(payload.option2Details);
  if (option1 || option2) {
    const optionLines = [];
    if (option1) {
      optionLines.push(`Option 1: ${option1}`);
    }
    if (option2) {
      optionLines.push(`Option 2: ${option2}`);
    }
    blocks.push({ type: 'panel', title: 'Stay Options', lines: optionLines });
  }

  const inclusions = toList(payload.inclusions);
  if (inclusions.length) {
    blocks.push({ type: 'panel', title: 'Inclusions', list: inclusions });
  }

  const exclusions = toList(payload.exclusions);
  if (exclusions.length) {
    blocks.push({ type: 'panel', title: 'Exclusions', list: exclusions, tone: 'muted' });
  }

  const paymentPolicy = cleanText(payload.paymentPolicy);
  if (paymentPolicy) {
    blocks.push({ type: 'panel', title: 'Payment Policy', lines: [paymentPolicy] });
  }

  const cancellationPolicy = cleanText(payload.cancellationPolicy);
  if (cancellationPolicy) {
    blocks.push({ type: 'panel', title: 'Cancellation Policy', lines: [cancellationPolicy], tone: 'muted' });
  }

  const customMessage = normalizeCustomMessage(payload.customMessage);
  if (customMessage) {
    blocks.push({ type: 'panel', title: 'Additional Notes', lines: [customMessage], tone: 'muted' });
  }

  const travelQuote = cleanText(payload.travelQuote)
    || 'The world is a book and those who do not travel read only one page. - Augustine of Hippo';
  blocks.push({ type: 'panel', title: 'Travel Quote', lines: [`"${travelQuote}"`], tone: 'quote' });
  blocks.push({
    type: 'panel',
    title: 'Support',
    tone: 'support',
    lines: [
      'OffbeatTrips Family',
      `Email: ${cleanText(adminEmail) || 'happyholidaying@offbeattrips.in'}`,
      'Website: https://www.offbeattrips.in'
    ]
  });

  return {
    title: 'OffbeatTrips',
    subtitle: 'Travel Proposal',
    badge: 'PROPOSAL',
    watermark: 'PROPOSAL',
    theme: 'proposal',
    footerText: `Generated ${new Date().toISOString().slice(0, 10)}`,
    blocks
  };
}

function buildPdfPreviewHtml(doc) {
  const isProposal = doc.theme === 'proposal';
  const theme = isProposal
    ? {
      header: '#332416',
      accent: '#d68f33',
      soft: '#fff7ee',
      card: '#fffaf3',
      panel: '#fff9f2',
      muted: '#fcfbf8',
      support: '#f7efe1',
      quote: '#fff8ef',
      text: '#2e241d',
      subtitle: '#e3cfb9'
    }
    : {
      header: '#0b1a30',
      accent: '#00a693',
      soft: '#effcf9',
      card: '#f8fffd',
      panel: '#f3fdfa',
      muted: '#fafbfd',
      support: '#eef5fb',
      quote: '#f8fbff',
      text: '#18232f',
      subtitle: '#c8d4de'
    };

  const renderPanel = (block) => {
    const bg = block.tone === 'support'
      ? theme.support
      : block.tone === 'quote'
        ? theme.quote
        : block.tone === 'muted'
          ? theme.muted
          : theme.panel;
    const lines = [
      ...(block.lines || []),
      ...((block.list || []).map((item) => `• ${item}`))
    ].filter(Boolean);

    return `
      <section style="margin-top:18px;border:1px solid #d9e5ea;border-radius:18px;overflow:hidden;background:${bg};">
        <div style="height:6px;background:${theme.accent};"></div>
        <div style="padding:20px 22px;">
          <h3 style="margin:0 0 12px;font-size:18px;line-height:1.3;color:${theme.text};">${escapeHtml(block.title || '')}</h3>
          ${lines.map((line) => `<p style="margin:0 0 10px;font-size:14px;line-height:1.75;color:${theme.text};${block.tone === 'quote' ? 'font-style:italic;' : ''}">${escapeHtml(line)}</p>`).join('')}
        </div>
      </section>
    `;
  };

  const renderCards = (cards = []) => `
    <section style="margin-top:18px;display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:16px;">
      ${cards.map((card) => `
        <article style="border:1px solid #d9e5ea;border-radius:18px;overflow:hidden;background:${theme.card};">
          <div style="height:5px;background:${theme.accent};"></div>
          <div style="padding:18px 20px;">
            <h3 style="margin:0 0 12px;font-size:16px;line-height:1.3;color:${theme.text};">${escapeHtml(card.title || '')}</h3>
            ${(card.lines || []).map((line) => `<p style="margin:0 0 8px;font-size:14px;line-height:1.7;color:${theme.text};">${escapeHtml(line)}</p>`).join('')}
          </div>
        </article>
      `).join('')}
    </section>
  `;

  const hero = (doc.blocks || []).find((block) => block.type === 'hero');
  const cardsBlock = (doc.blocks || []).find((block) => block.type === 'cards');
  const panels = (doc.blocks || []).filter((block) => block.type === 'panel');
  const footerTitle = 'OffbeatTrips Partner Desk';
  const footerSupport = escapeHtml(doc.footerSupport || 'Support: ops@offbeattrips.in');
  const footerIcons = SOCIAL_ICON_LINKS.map((item) => `
    <a href="${item.href}" aria-label="${item.label}" style="display:inline-flex;align-items:center;justify-content:center;width:22px;height:22px;margin:0 6px;text-decoration:none;">
      <img src="${item.icon}" alt="${item.label}" width="20" height="20" style="display:block;width:20px;height:20px;filter:brightness(0) invert(1);opacity:0.92;" />
    </a>
  `).join('');

  return `
  <!doctype html>
  <html>
    <head>
      <meta charset="utf-8" />
      <meta name="viewport" content="width=device-width, initial-scale=1" />
      <style>
        body { margin: 0; background: #edf3f7; font-family: Arial, sans-serif; color: ${theme.text}; }
        .shell { max-width: 940px; margin: 0 auto; padding: 24px 16px 40px; }
        .doc { background: #fff; border: 1px solid #d9e5ea; border-radius: 24px; overflow: hidden; box-shadow: 0 18px 50px rgba(15, 23, 42, 0.10); }
        .header { background: ${theme.header}; padding: 26px 24px 22px; text-align: center; position: relative; }
        .brand-row { display:flex; align-items:center; justify-content:center; gap:12px; }
        .brand-logo { width:40px; height:40px; border-radius:999px; display:block; }
        .wordmark { font-size: 42px; font-weight: 800; letter-spacing: -1px; line-height:1; }
        .wordmark .off { color: #fff; }
        .wordmark .trips { color: ${theme.accent}; }
        .tagline { margin-top: 10px; color: ${theme.subtitle}; font-size: 13px; font-style: italic; }
        .subtitle { margin-top: 8px; color: ${theme.subtitle}; font-size: 12px; }
        .badge { position: absolute; top: 22px; right: 22px; background: ${theme.accent}; color: #fff; border-radius: 999px; padding: 8px 14px; font-size: 11px; font-weight: 700; }
        .body { padding: 22px; }
        .body-wrap { position: relative; }
        .stamp {
          position: absolute;
          top: 44%;
          left: 50%;
          transform: translate(-50%, -50%);
          pointer-events: none;
          z-index: 2;
          width: 100%;
          display: flex;
          justify-content: center;
        }
        .stamp span {
          display: inline-block;
          transform: rotate(-24deg);
          border: 5px solid ${isProposal ? '#d6b489' : '#b6ddd7'};
          outline: 2px solid ${isProposal ? '#d6b489' : '#b6ddd7'};
          outline-offset: -9px;
          color: ${isProposal ? '#d6b489' : '#b6ddd7'};
          border-radius: 12px;
          padding: 12px 28px;
          font-size: 42px;
          line-height: 1;
          font-weight: 800;
          letter-spacing: 6px;
          opacity: 0.24;
          box-shadow: inset 0 0 0 1px rgba(255,255,255,0.15);
        }
        .content-layer { position: relative; z-index: 1; }
        .hero { margin-top: 10px; border: 1px solid #d9e5ea; border-radius: 20px; overflow: hidden; background: ${theme.soft}; }
        .hero-bar { height: 6px; background: ${theme.accent}; }
        .hero-inner { padding: 22px; display: grid; grid-template-columns: minmax(0,1fr) 120px; gap: 24px; align-items: center; }
        .hero-title { margin: 0 0 10px; font-size: 22px; line-height: 1.25; color: ${theme.text}; }
        .hero-subtitle { margin: 0 0 12px; font-size: 14px; line-height: 1.6; color: ${theme.accent}; font-style: italic; }
        .hero-line { margin: 0 0 8px; font-size: 14px; line-height: 1.75; color: ${theme.text}; }
        .qr-box { text-align: center; background: #fff; border: 1px solid #d9e5ea; border-radius: 14px; padding: 10px; }
        .qr-box img { width: 100px; height: 100px; display: block; margin: 0 auto 8px; }
        .qr-label { font-size: 11px; color: ${theme.accent}; }
        .footer { margin-top: 24px; background: ${theme.header}; padding: 18px 20px 14px; text-align: center; border-top: 4px solid ${theme.accent}; }
        .footer-title { margin: 0; color: #fff; font-size: 14px; font-weight: 700; }
        .footer-support { margin: 6px 0 10px; color: ${theme.subtitle}; font-size: 12px; }
        .footer-links { margin: 0; color: #d7dee5; font-size: 12px; line-height: 1.8; }
        .footer-icons { margin: 4px 0 0; font-size: 0; line-height: 1; }
        .footer-site { margin: 8px 0 0; color: #d7dee5; font-size: 12px; }
        @media (max-width: 700px) {
          .hero-inner { grid-template-columns: 1fr; }
          .body section[style*="grid-template-columns"] { display: block !important; }
          .body article { margin-bottom: 16px; }
        }
      </style>
    </head>
    <body>
      <div class="shell">
        <div class="doc">
          <header class="header">
            <div class="badge">${escapeHtml(doc.badge || '')}</div>
            <div class="brand-row">
              <img class="brand-logo" src="/logo.svg" alt="OffbeatTrips logo" />
              <div class="wordmark"><span class="off">Offbeat</span><span class="trips">Trips</span></div>
            </div>
            <div class="tagline">Your Reason to Travel</div>
            <div class="subtitle">${escapeHtml(doc.subtitle || '')}</div>
          </header>
          <div class="body body-wrap">
            ${doc.watermark ? `<div class="stamp"><span>${escapeHtml(doc.watermark)}</span></div>` : ''}
            <div class="content-layer">
            ${hero ? `
              <section class="hero">
                <div class="hero-bar"></div>
                <div class="hero-inner">
                  <div>
                    <h2 class="hero-title">${escapeHtml(hero.title || '')}</h2>
                    <p class="hero-subtitle">${escapeHtml(hero.subtitle || '')}</p>
                    ${(hero.lines || []).map((line) => `<p class="hero-line">${escapeHtml(line)}</p>`).join('')}
                  </div>
                  ${hero.qrDataUrl ? `<div class="qr-box"><img src="${hero.qrDataUrl}" alt="QR Code" /><div class="qr-label">${escapeHtml(hero.qrLabel || 'Scan')}</div></div>` : ''}
                </div>
              </section>
            ` : ''}
            ${cardsBlock ? renderCards(cardsBlock.cards) : ''}
            ${panels.map(renderPanel).join('')}
            </div>
          </div>
          <footer class="footer">
            <p class="footer-title">${footerTitle}</p>
            <p class="footer-support">${footerSupport}</p>
            <div class="footer-icons">${footerIcons}</div>
            <p class="footer-site">www.offbeattrips.in</p>
          </footer>
        </div>
      </div>
    </body>
  </html>`;
}

router.post('/preview', auth, async (req, res) => {
  try {
    const payload = req.body || {};
    const emailType = getEmailType(payload);
    const adminEmail = getAdminEmail(payload, req);
    const costs = [payload.hotelCost, payload.transportCost, payload.flightCost, payload.activityCost, payload.otherCost]
      .map((value) => Number(value) || 0);
    const computedTotal = costs.reduce((sum, value) => sum + value, 0);
    const finalTotal = Number.isFinite(Number(payload.totalCost)) ? Number(payload.totalCost) : computedTotal;

    const previewPayload = {
      ...payload,
      emailType,
      adminEmail,
      totalCost: finalTotal
    };

    const voucherId = emailType === 'booking' ? generateVoucherId(previewPayload) : '';
    const qrPreviewPayload = { ...previewPayload, voucherId };
    const qrPayload = buildVoucherQrPayload(qrPreviewPayload, finalTotal, emailType);
    const qrCodeDataUrl = await buildQrCodeDataUrl(qrPayload);
    const emailHtml = emailType === 'query'
      ? buildGuestQueryEmailHtml(previewPayload, adminEmail)
      : buildBookingEmailHtml(previewPayload, finalTotal, adminEmail);
    const qrText = buildVoucherQrPayload(qrPreviewPayload, finalTotal, emailType);
    const pdfDocument = emailType === 'query'
      ? buildGuestQueryPdfDocument({ ...previewPayload, voucherId }, adminEmail, qrText, qrCodeDataUrl)
      : buildBookingPdfDocument({ ...previewPayload, voucherId }, finalTotal, adminEmail, qrText, qrCodeDataUrl);
    const voucherHtml = buildPdfPreviewHtml(pdfDocument);

    res.json({ ok: true, emailHtml, voucherHtml });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Failed to build preview', error: err.message });
  }
});

router.post('/confirm', auth, async (req, res) => {
  try {
    const payload = req.body || {};
    const emailType = getEmailType(payload);
    const adminEmail = getAdminEmail(payload, req);
    const recipientEmail = (payload.recipient || payload.guestEmail || '').toString().trim();
    const recipientPhone = (payload.whatsappNumber || '').toString().replace(/\D/g, '');

    if (!recipientEmail) {
      return res.status(400).json({ message: 'Recipient email required' });
    }
    if (!payload.guestName) {
      return res.status(400).json({ message: 'Guest name is required' });
    }
    if (emailType === 'booking' && (!payload.checkIn || !payload.checkOut)) {
      return res.status(400).json({ message: 'Check-in and check-out are required for booking confirmation' });
    }
    if (emailType === 'query' && !payload.destination) {
      return res.status(400).json({ message: 'Destination is required for guest query' });
    }

    const costs = [payload.hotelCost, payload.transportCost, payload.flightCost, payload.activityCost, payload.otherCost]
      .map((value) => Number(value) || 0);
    const computedTotal = costs.reduce((sum, value) => sum + value, 0);
    const finalTotal = Number.isFinite(Number(payload.totalCost)) ? Number(payload.totalCost) : computedTotal;

    const voucherId = emailType === 'booking' ? generateVoucherId(payload) : '';
    const data = { ...payload, emailType, adminEmail, totalCost: finalTotal, voucherId };

    const emailHtml = emailType === 'query'
      ? buildGuestQueryEmailHtml(data, adminEmail)
      : buildBookingEmailHtml(data, finalTotal, adminEmail);

    const qrText = buildVoucherQrPayload(data, finalTotal, emailType);
    const pdfDocument = emailType === 'query'
      ? buildGuestQueryPdfDocument(data, adminEmail, qrText)
      : buildBookingPdfDocument(data, finalTotal, adminEmail, qrText);

    const pdfBuffer = buildPdfBuffer(pdfDocument);

    const fromName = process.env.EMAIL_FROM_NAME || 'OffbeatTrips';
    const fromEmail = process.env.EMAIL_FROM || 'noreply@offbeattrips.com';
    const defaultSubject = emailType === 'query'
      ? 'Guest Query / Proposal - OffbeatTrips'
      : 'Booking Confirmation - OffbeatTrips';

    await transporter.sendMail({
      from: `"${fromName}" <${fromEmail}>`,
      to: recipientEmail,
      subject: payload.subject || defaultSubject,
      html: emailHtml,
      attachments: [
        {
          filename: emailType === 'query' ? 'OffbeatTrips-Proposal.pdf' : 'OffbeatTrips-Voucher.pdf',
          content: pdfBuffer,
          contentType: 'application/pdf'
        }
      ]
    });

    // Send WhatsApp message automatically after email
    let whatsappStatus = 'Skipped (No phone)';
    let whatsappResult = null;
    
    if (recipientPhone && /^\d{10}$/.test(recipientPhone)) {
      const whatsappMessage = buildWhatsAppMessage(data, finalTotal);
      whatsappResult = await sendWhatsAppMessage(recipientPhone, whatsappMessage);
      
      if (whatsappResult.success) {
        whatsappStatus = 'WhatsApp sent successfully';
      } else if (whatsappResult.reason === 'API not configured') {
        whatsappStatus = 'WhatsApp API not configured';
      } else {
        whatsappStatus = 'WhatsApp send failed, but email sent';
      }
    }

    const row = [
      new Date().toISOString(),
      adminEmail,
      emailType === 'query' ? 'Guest Query' : 'Booking Confirmation',
      payload.guestName || '',
      recipientEmail,
      payload.destination || '',
      payload.property || '',
      payload.checkIn || '',
      payload.checkOut || '',
      payload.adults || '',
      payload.kids || '',
      payload.rooms || '',
      payload.mealPlan || '',
      costs[0],
      costs[1],
      costs[2],
      costs[3],
      costs[4],
      finalTotal,
      voucherId,
      whatsappStatus,
      recipientPhone,
      normalizeCustomMessage(payload.customMessage)
    ];

    await appendRow('Bookings', row);

    res.json({ 
      ok: true,
      message: whatsappStatus,
      voucherId,
      emailSent: true,
      whatsappSent: whatsappResult?.success || false
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Failed to send confirmation', error: err.message });
  }
});

router.post('/whatsapp-log', auth, async (req, res) => {
  try {
    const payload = req.body || {};
    const emailType = getEmailType(payload);
    const adminEmail = getAdminEmail(payload, req);
    const whatsappRecipient = payload.whatsappNumber || payload.recipient || '';
    const recipientEmail = (payload.guestEmail || '').toString().trim();

    if (!whatsappRecipient) {
      return res.status(400).json({ message: 'Recipient phone required for WhatsApp' });
    }
    if (!/^\d{10}$/.test(String(whatsappRecipient).replace(/\D/g, ''))) {
      return res.status(400).json({ message: 'Recipient phone must be exactly 10 digits' });
    }
    if (!payload.guestName) {
      return res.status(400).json({ message: 'Guest name is required' });
    }

    const costs = [payload.hotelCost, payload.transportCost, payload.flightCost, payload.activityCost, payload.otherCost]
      .map((value) => Number(value) || 0);
    const computedTotal = costs.reduce((sum, value) => sum + value, 0);
    const totalCost = Number.isFinite(Number(payload.totalCost)) ? Number(payload.totalCost) : computedTotal;

    const row = [
      new Date().toISOString(),
      adminEmail,
      emailType === 'query' ? 'Guest Query' : 'Booking Confirmation',
      payload.guestName || '',
      recipientEmail,
      payload.destination || '',
      payload.property || '',
      payload.checkIn || '',
      payload.checkOut || '',
      payload.adults || '',
      payload.kids || '',
      payload.rooms || '',
      payload.mealPlan || '',
      costs[0],
      costs[1],
      costs[2],
      costs[3],
      costs[4],
      totalCost,
      '',
      'WhatsApp Message Sent',
      String(whatsappRecipient).replace(/\D/g, ''),
      normalizeCustomMessage(payload.customMessage)
    ];

    await appendRow('Bookings', row);

    res.json({ ok: true, message: 'WhatsApp message logged' });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Failed to log WhatsApp message', error: err.message });
  }
});

module.exports = router;
