/**
 * Generate WhatsApp message for different use cases
 */

export const generateWhatsAppMessage = (type, data) => {
  const greeting = 'Greetings from OffbeatTrips!!';
  const text = (value) => String(value || '').trim();
  const formatKidsSummary = (kidsValue) => {
    const kidsRaw = text(kidsValue);
    if (!kidsRaw) return '';
    const splitFormat = kidsRaw.match(/^(\d+)\s*\/\s*(.+)$/);
    if (splitFormat) {
      return `${splitFormat[1]} Kids (Ages: ${splitFormat[2].trim()})`;
    }
    if (/^\d+$/.test(kidsRaw)) return `${kidsRaw} Kids`;
    return kidsRaw;
  };
  const line = (label, value) => (text(value) ? `${label}: ${text(value)}` : '');

  switch (type) {
    case 'lead': {
      const { customerName, fullName, destination, startDate, endDate, totalCost } = data;
      const name = customerName || fullName;
      return `
${greeting}

*Lead Details*
Name: ${name || 'N/A'}
Destination: ${destination || 'N/A'}
Dates: ${startDate || 'N/A'}${endDate ? ` to ${endDate}` : ''}
Total Budget: INR ${totalCost || 'N/A'}

We look forward to curating your perfect trip!
      `.trim();
    }

    case 'vendor': {
      const { name, property, guestName, checkIn, checkOut, rooms, adults, kids } = data;
      const kidsLine = formatKidsSummary(kids);
      return `
${greeting}

*Vendor Query*
Partner: ${name || 'N/A'}
Property: ${property || 'N/A'}
Guest: ${guestName || 'N/A'}
Dates: ${checkIn || 'N/A'} to ${checkOut || 'N/A'}
Rooms: ${rooms || 'N/A'} | Adults: ${adults || 'N/A'}${kidsLine ? ` | ${kidsLine}` : ''}

Please confirm availability. Thank you!
      `.trim();
    }

    case 'guest': {
      const {
        emailType,
        salutationPrefix,
        guestName,
        property,
        destination,
        checkIn,
        checkOut,
        adults,
        kids,
        mealPlan,
        option1Details,
        option2Details,
        paymentPolicy,
        cancellationPolicy,
        customMessage,
        totalCost
      } = data;
      const fullName = `${text(salutationPrefix)} ${text(guestName)}`.trim() || guestName || 'Guest';
      const kidsLine = formatKidsSummary(kids);

      if (emailType === 'query') {
        const lines = [
          greeting,
          '',
          '*Your Travel Proposal*',
          line('Guest', fullName),
          line('Destination', destination),
          line('Resort', property),
          line('Arrival', checkIn),
          line('Departure', checkOut),
          line('Adults', adults),
          kidsLine ? `Kids: ${kidsLine}` : '',
          line('Meal Plan', mealPlan),
          line('Option 1', option1Details),
          line('Option 2', option2Details),
          line('Payment Policy', paymentPolicy),
          line('Cancellation Policy', cancellationPolicy),
          line('Additional Notes', customMessage),
          '',
          'Thank you for choosing OffbeatTrips.'
        ].filter(Boolean);
        return lines.join('\n').trim();
      }

      return `
${greeting}

*Your Booking Confirmation*
Guest: ${fullName || 'N/A'}
Property: ${property || 'N/A'}
Check-in: ${checkIn || 'N/A'}
Check-out: ${checkOut || 'N/A'}
${adults ? `Adults: ${adults}` : ''}${kidsLine ? `${adults ? ' | ' : ''}Kids: ${kidsLine}` : ''}
Total Cost: INR ${totalCost || 'N/A'}

Thank you for choosing OffbeatTrips. Your voucher has been sent via email!
      `.trim();
    }

    default:
      return greeting;
  }
};

/**
 * Generate WhatsApp URL with pre-filled message
 */
export const generateWhatsAppURL = (phoneNumber, message) => {
  // Remove any non-numeric characters from phone number
  const cleanPhone = String(phoneNumber || '').replace(/\D/g, '');

  // Ensure it has country code (if not, assume India +91)
  const finalPhone = cleanPhone.startsWith('91')
    ? cleanPhone
    : cleanPhone.length === 10
      ? `91${cleanPhone}`
      : cleanPhone;

  // Encode message
  const encodedMessage = encodeURIComponent(message);

  return `https://wa.me/${finalPhone}?text=${encodedMessage}`;
};

/**
 * Open WhatsApp in new window
 */
export const openWhatsApp = (phoneNumber, message) => {
  const url = generateWhatsAppURL(phoneNumber, message);
  window.open(url, '_blank', 'noopener,noreferrer');
};
