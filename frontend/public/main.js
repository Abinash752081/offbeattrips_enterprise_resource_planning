async function fetchContacts() {
  const headers = getAuthHeaders();
  const res = await fetch('/api/contacts', { headers });
  if (res.status === 401) { window.location = '/login.html'; return []; }
  if (!res.ok) return [];
  return res.json();
}

function getAuthHeaders(){
  // Using httpOnly cookie for auth; no auth header required by default
  return {};
}

function renderContacts(list) {
  const ul = document.getElementById('contactsList');
  const count = document.getElementById('contactsCount');
  ul.innerHTML = '';
  count.textContent = list.length;
  if (!list.length) {
    ul.innerHTML = '<li class="text-gray-400 text-center py-4 italic">No contacts saved yet</li>';
    return;
  }
  list.forEach((c, idx) => {
    const li = document.createElement('li');
    const colors = ['bg-blue-50', 'bg-purple-50', 'bg-pink-50', 'bg-green-50', 'bg-amber-50', 'bg-cyan-50'];
    const borderColors = ['border-l-4 border-blue-500', 'border-l-4 border-purple-500', 'border-l-4 border-pink-500', 'border-l-4 border-green-500', 'border-l-4 border-amber-500', 'border-l-4 border-cyan-500'];
    li.className = `flex justify-between items-center p-3 rounded-lg hover:shadow-md cursor-pointer transition-all ${colors[idx % colors.length]} ${borderColors[idx % borderColors.length]}`;
    li.innerHTML = `<div><div class="font-semibold text-gray-800">${escapeHtml(c.name || c.email)}</div><div class="text-xs text-gray-500">${escapeHtml(c.email)}</div></div>`;
    li.addEventListener('click', ()=>{
      document.getElementById('recipient').value = c.email;
      document.getElementById('name').value = c.name || '';
      // highlight
      [...ul.children].forEach(ch => ch.style.opacity = '0.6');
      li.style.opacity = '1';
      li.style.transform = 'scale(1.02)';
    });
    ul.appendChild(li);
  });
}

function escapeHtml(s){
  return (s||'').replace(/[&<>"']/g, c=>({ '&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":"&#39;" }[c]));
}

function renderTemplateFields(type) {
  const container = document.getElementById('templateFields');
  if (type === 'confirmation') {
    container.innerHTML = `
      <div class="grid grid-cols-2 gap-3">
        <div><label class="block text-xs font-bold text-green-700 mb-1">📅 Check-in</label><input id="checkIn" type="date" class="w-full border-2 border-green-200 rounded-lg p-2 text-sm focus:border-green-500 focus:ring-2 focus:ring-green-200" /></div>
        <div><label class="block text-xs font-bold text-red-700 mb-1">📅 Check-out</label><input id="checkOut" type="date" class="w-full border-2 border-red-200 rounded-lg p-2 text-sm focus:border-red-500 focus:ring-2 focus:ring-red-200" /></div>
        <div><label class="block text-xs font-bold text-blue-700 mb-1">👥 Adults</label><input id="adults" type="number" min="1" value="2" class="w-full border-2 border-blue-200 rounded-lg p-2 text-sm focus:border-blue-500 focus:ring-2 focus:ring-blue-200" /></div>
        <div><label class="block text-xs font-bold text-purple-700 mb-1">👶 Kids</label><input id="kids" type="text" placeholder="2 / 5,7" class="w-full border-2 border-purple-200 rounded-lg p-2 text-sm focus:border-purple-500 focus:ring-2 focus:ring-purple-200" /></div>
        <div><label class="block text-xs font-bold text-yellow-700 mb-1">🏠 Rooms</label><input id="rooms" type="number" min="1" value="1" class="w-full border-2 border-yellow-200 rounded-lg p-2 text-sm focus:border-yellow-500 focus:ring-2 focus:ring-yellow-200" /></div>
        <div><label class="block text-xs font-bold text-orange-700 mb-1">🍽️ Meal Plan</label><input id="mealPlan" type="text" class="w-full border-2 border-orange-200 rounded-lg p-2 text-sm focus:border-orange-500 focus:ring-2 focus:ring-orange-200" /></div>
        <div class="col-span-2"><label class="block text-xs font-bold text-cyan-700 mb-1">🏨 Property</label><input id="property" type="text" class="w-full border-2 border-cyan-200 rounded-lg p-2 text-sm focus:border-cyan-500 focus:ring-2 focus:ring-cyan-200" /></div>
        <div class="col-span-2"><label class="block text-xs font-bold text-pink-700 mb-1">👤 Guest Name</label><input id="guestName" type="text" class="w-full border-2 border-pink-200 rounded-lg p-2 text-sm focus:border-pink-500 focus:ring-2 focus:ring-pink-200" /></div>
      </div>
    `;
  } else {
    container.innerHTML = `
      <div class="grid grid-cols-2 gap-3">
        <div><label class="block text-xs font-bold text-indigo-700 mb-1">🗺️ Destination</label><input id="destination" type="text" class="w-full border-2 border-indigo-200 rounded-lg p-2 text-sm focus:border-indigo-500 focus:ring-2 focus:ring-indigo-200" /></div>
        <div><label class="block text-xs font-bold text-emerald-700 mb-1">🏠 Rooms</label><input id="rooms" type="number" min="1" value="1" class="w-full border-2 border-emerald-200 rounded-lg p-2 text-sm focus:border-emerald-500 focus:ring-2 focus:ring-emerald-200" /></div>
        <div><label class="block text-xs font-bold text-rose-700 mb-1">👥 Adults</label><input id="adults" type="number" min="1" value="2" class="w-full border-2 border-rose-200 rounded-lg p-2 text-sm focus:border-rose-500 focus:ring-2 focus:ring-rose-200" /></div>
        <div><label class="block text-xs font-bold text-violet-700 mb-1">👶 Kids</label><input id="kids" type="text" placeholder="1 / 6" class="w-full border-2 border-violet-200 rounded-lg p-2 text-sm focus:border-violet-500 focus:ring-2 focus:ring-violet-200" /></div>
        <div class="col-span-2"><label class="block text-xs font-bold text-amber-700 mb-1">🍽️ Meal Plan</label><input id="mealPlan" type="text" class="w-full border-2 border-amber-200 rounded-lg p-2 text-sm focus:border-amber-500 focus:ring-2 focus:ring-amber-200" /></div>
      </div>
    `;
  }
}

function generatePreviewHtml(template, data, subjectText) {
  // Detect if this is a guest based on salutation
  const isGuest = data.salutation === 'Dear Guest';
  
  const renderRow = (label, value, emoji) => `
    <tr>
      <td style="padding: 12px; background: #f8fafc; border-radius: 8px 0 0 8px; width: 40%; font-weight: bold; color: #334155; font-size: 13px;">
        <span style="margin-right: 8px;">${emoji}</span> ${label}
      </td>
      <td style="padding: 12px; background: #f8fafc; border-radius: 0 8px 8px 0; color: #0b566f; font-size: 14px; font-weight: 500;">
        ${value || '-'}
      </td>
    </tr>
  `;

  // Dynamic header based on guest status
  const subtitle = isGuest ? 'Curating Memories, Not Just Trips' : 'Partner & Vendor Management';
  const header = `
    <div style="background: linear-gradient(135deg, #0b566f 0%, #1594a3 100%); padding: 25px 20px; text-align: center; border-radius: 12px 12px 0 0;">
      <h1 style="color: #ffffff; font-family: 'Helvetica Neue', Helvetica, Arial, sans-serif; margin: 0; font-size: 24px; letter-spacing: 1px;">OFFBEAT TRIPS</h1>
      <p style="color: #e0f2f1; font-family: Arial; font-size: 12px; margin: 5px 0 0; text-transform: uppercase; letter-spacing: 2px;">${subtitle}</p>
    </div>
  `;

  const guest = data.guestName || data.name || '';
  const salLine = data.salutation || (guest ? `Dear ${escapeHtml(guest)}` : 'Dear Partner');

  if (template === 'confirmation') {
    if (isGuest) {
      // GUEST CONFIRMATION TEMPLATE
      return `
        <html><body style="margin:0;padding:0">
          <div style="background-color: #f4f7f9; padding: 20px; font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif;">
            <div style="max-width: 600px; margin: 0 auto; background: #ffffff; border-radius: 12px; overflow: hidden; box-shadow: 0 4px 15px rgba(0,0,0,0.05);">
              ${header}
              
              <div style="padding: 30px 25px;">
                <p style="font-size: 16px; color: #444; margin-bottom: 20px;">${salLine},</p>
                <div style="background: #fff3cd; border-left: 4px solid #ffc107; padding: 15px; margin-bottom: 25px;">
                  <h2 style="color: #856404; margin: 0; font-size: 20px;">Booking Confirmed! ✈️</h2>
                  <p style="margin: 5px 0 0; color: #666; font-size: 14px;">Your adventure with OffbeatTrips is officially on the calendar</p>
                </div>

                <table style="width: 100%; border-collapse: separate; border-spacing: 0 10px;">
                  ${renderRow("🏨 Property", escapeHtml(data.property), "")}
                  ${renderRow("👤 Guest Name", escapeHtml(data.guestName), "")}
                  ${renderRow("📅 Check-in", escapeHtml(data.checkIn), "")}
                  ${renderRow("📅 Check-out", escapeHtml(data.checkOut), "")}
                  ${renderRow("🏠 Accommodation", escapeHtml(data.rooms), "")}
                  ${renderRow("👥 Travelers", `${escapeHtml(data.adults)} Adults${data.kids ? `, ${escapeHtml(data.kids)} Kids` : ''}`, "")}
                  ${renderRow("🍽️ Meal Plan", escapeHtml(data.mealPlan), "")}
                </table>

                <div style="margin-top: 30px; border-top: 1px solid #eee; padding-top: 20px;">
                  <p style="font-size: 14px; color: #666; line-height: 1.6;">
                    We're thrilled to have you aboard! Our team is preparing everything for your stay. If you have any special requests or questions, please don't hesitate to reach out.
                  </p>
                </div>

                <div style="text-align: center; margin-top: 30px;">
                   <a href="https://wa.me/message/JO7RTFWFYKUJF1" style="background: #25D366; color: white; padding: 12px 25px; text-decoration: none; border-radius: 30px; font-weight: bold; font-size: 14px; display: inline-block;">Chat with us on WhatsApp</a>
                </div>
              </div>

              <div style="background: #1e293b; padding: 30px 20px; color: #cbd5e1; font-size: 12px; text-align: center;">
                <p style="margin: 0 0 15px; font-size: 14px; color: #ffffff;">OffbeatTrips Guest Services</p>
                <p style="margin: 0 0 15px;">Making Memories • 24/7 Support</p>
                <div style="margin-bottom: 15px;">
                  <a href="https://offbeattrips.in" style="color: #38bdf8; text-decoration: none;">www.offbeattrips.in</a>
                </div>
                <div style="color: #94a3b8; line-height: 1.8;">
                  🔗 Connect: <a href="https://www.linkedin.com/company/offbeattrips-in/" style="color: #cbd5e1; text-decoration: none; margin: 0 3px;">LinkedIn</a> | 
                  <a href="https://www.facebook.com/p/OffbeatTrips-100086920822238/" style="color: #cbd5e1; text-decoration: none; margin: 0 3px;">Facebook</a> | 
                  <a href="https://www.instagram.com/offbeattrips.official/" style="color: #cbd5e1; text-decoration: none; margin: 0 3px;">Instagram</a><br/>
                  <a href="https://youtube.com/@offbeattrips.official?si=kviV5YCHl-dWD0Eg" style="color: #cbd5e1; text-decoration: none; margin: 0 3px;">YouTube</a> | 
                  <a href="https://x.com/OffbeatTrips_" style="color: #cbd5e1; text-decoration: none; margin: 0 3px;">X</a> | 
                  <a href="https://wa.me/message/JO7RTFWFYKUJF1" style="color: #cbd5e1; text-decoration: none; margin: 0 3px;">WhatsApp</a>
                </div>
              </div>
            </div>
          </div>
        </body></html>`;
    } else {
      // PARTNER/VENDOR CONFIRMATION TEMPLATE
      return `
        <html><body style="margin:0;padding:0">
          <div style="background-color: #f4f7f9; padding: 20px; font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif;">
            <div style="max-width: 600px; margin: 0 auto; background: #ffffff; border-radius: 12px; overflow: hidden; box-shadow: 0 4px 15px rgba(0,0,0,0.05);">
              ${header}
              
              <div style="padding: 30px 25px;">
                <p style="font-size: 16px; color: #444; margin-bottom: 20px;">${salLine},</p>
                <div style="background: #f0f9fa; border-left: 4px solid #0b566f; padding: 15px; margin-bottom: 25px;">
                  <h2 style="color: #0b566f; margin: 0; font-size: 20px;">Partnership Update 🤝</h2>
                  <p style="margin: 5px 0 0; color: #555; font-size: 14px;">Thank you for your continued partnership with OffbeatTrips.</p>
                </div>

                <table style="width: 100%; border-collapse: separate; border-spacing: 0 10px;">
                  ${renderRow("🏢 Partner/Vendor", escapeHtml(data.guestName), "")}
                  ${renderRow("🏨 Property/Service", escapeHtml(data.property), "")}
                  ${renderRow("📅 Period From", escapeHtml(data.checkIn), "")}
                  ${renderRow("📅 Period To", escapeHtml(data.checkOut), "")}
                  ${renderRow("🛌 Units/Rooms", `${escapeHtml(data.rooms)} Room(s)`, "")}
                  ${renderRow("📊 Availability", `${escapeHtml(data.adults)} Peak${data.kids ? `, ${escapeHtml(data.kids)} Off-peak` : ''}`, "")}
                  ${renderRow("📋 Package Details", escapeHtml(data.mealPlan), "")}
                </table>

                <div style="margin-top: 30px; border-top: 1px solid #eee; padding-top: 20px;">
                  <p style="font-size: 14px; color: #666; line-height: 1.6;">
                    <strong>Action Required:</strong> Please confirm your availability and any updates to rates or services. Our team will be in touch shortly with next steps.
                  </p>
                </div>

                <div style="text-align: center; margin-top: 30px;">
                   <a href="https://wa.me/message/JO7RTFWFYKUJF1" style="background: #25D366; color: white; padding: 12px 25px; text-decoration: none; border-radius: 30px; font-weight: bold; font-size: 14px; display: inline-block;">Chat with us on WhatsApp</a>
                </div>
              </div>

              <div style="background: #1e293b; padding: 30px 20px; color: #cbd5e1; font-size: 12px; text-align: center;">
                <p style="margin: 0 0 15px; font-size: 14px; color: #ffffff;">OffbeatTrips Partnership Team</p>
                <p style="margin: 0 0 15px;">Building Success Together • 24/7 Support</p>
                <div style="margin-bottom: 15px;">
                  <a href="https://offbeattrips.in" style="color: #38bdf8; text-decoration: none;">www.offbeattrips.in</a>
                </div>
                <div style="color: #94a3b8; line-height: 1.8;">
                  📧 Email: <a href="mailto:ops@offbeattrips.in" style="color: #cbd5e1; text-decoration: none;">ops@offbeattrips.in</a><br/>
                  🔗 Connect: <a href="https://www.linkedin.com/company/offbeattrips-in/" style="color: #cbd5e1; text-decoration: none; margin: 0 3px;">LinkedIn</a> | 
                  <a href="https://www.facebook.com/p/OffbeatTrips-100086920822238/" style="color: #cbd5e1; text-decoration: none; margin: 0 3px;">Facebook</a> | 
                  <a href="https://www.instagram.com/offbeattrips.official/" style="color: #cbd5e1; text-decoration: none; margin: 0 3px;">Instagram</a><br/>
                  <a href="https://youtube.com/@offbeattrips.official?si=kviV5YCHl-dWD0Eg" style="color: #cbd5e1; text-decoration: none; margin: 0 3px;">YouTube</a> | 
                  <a href="https://x.com/OffbeatTrips_" style="color: #cbd5e1; text-decoration: none; margin: 0 3px;">X</a> | 
                  <a href="https://wa.me/message/JO7RTFWFYKUJF1" style="color: #cbd5e1; text-decoration: none; margin: 0 3px;">WhatsApp</a>
                </div>
              </div>
            </div>
          </div>
        </body></html>`;
    }
  }

  // Query template (rate query for guests, partnership inquiry for partners/vendors)
  if (isGuest) {
    // GUEST QUERY TEMPLATE
    return `
      <html><body style="margin:0;padding:0">
        <div style="background-color: #f4f7f9; padding: 20px; font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif;">
          <div style="max-width: 600px; margin: 0 auto; background: #ffffff; border-radius: 12px; overflow: hidden; box-shadow: 0 4px 15px rgba(0,0,0,0.05);">
            ${header}
            
            <div style="padding: 30px 25px;">
              <p style="font-size: 16px; color: #444; margin-bottom: 20px;">${salLine},</p>
              <div style="background: #e3f2fd; border-left: 4px solid #1976d2; padding: 15px; margin-bottom: 25px;">
                <h2 style="color: #1565c0; margin: 0; font-size: 20px;">Rate Query 💬</h2>
                <p style="margin: 5px 0 0; color: #555; font-size: 14px;">We received your inquiry about rates and availability</p>
              </div>

              <table style="width: 100%; border-collapse: separate; border-spacing: 0 10px;">
                ${renderRow("📍 Destination", escapeHtml(data.destination), "")}
                ${renderRow("📅 Check-in", escapeHtml(data.checkIn), "")}
                ${renderRow("📅 Check-out", escapeHtml(data.checkOut), "")}
                ${renderRow("👥 Guests", `${escapeHtml(data.adults)} Adults${data.kids ? `, ${escapeHtml(data.kids)} Kids` : ''}`, "")}
                ${renderRow("🏠 Rooms", escapeHtml(data.rooms), "")}
              </table>

              <div style="margin-top: 30px; border-top: 1px solid #eee; padding-top: 20px;">
                <p style="font-size: 14px; color: #666; line-height: 1.6;">
                  Thank you for your inquiry! Our team will get back to you within 24 hours with detailed rates and availability options for your perfect getaway.
                </p>
              </div>

              <div style="text-align: center; margin-top: 30px;">
                 <a href="https://wa.me/message/JO7RTFWFYKUJF1" style="background: #25D366; color: white; padding: 12px 25px; text-decoration: none; border-radius: 30px; font-weight: bold; font-size: 14px; display: inline-block;">Chat with us on WhatsApp</a>
              </div>
            </div>

            <div style="background: #1e293b; padding: 30px 20px; color: #cbd5e1; font-size: 12px; text-align: center;">
              <p style="margin: 0 0 15px; font-size: 14px; color: #ffffff;">OffbeatTrips Guest Services</p>
              <p style="margin: 0 0 15px;">Making Memories • 24/7 Support</p>
              <div style="margin-bottom: 15px;">
                <a href="https://offbeattrips.in" style="color: #38bdf8; text-decoration: none;">www.offbeattrips.in</a>
              </div>
              <div style="color: #94a3b8; line-height: 1.8;">
                🔗 Connect: <a href="https://www.linkedin.com/company/offbeattrips-in/" style="color: #cbd5e1; text-decoration: none; margin: 0 3px;">LinkedIn</a> | 
                <a href="https://www.facebook.com/p/OffbeatTrips-100086920822238/" style="color: #cbd5e1; text-decoration: none; margin: 0 3px;">Facebook</a> | 
                <a href="https://www.instagram.com/offbeattrips.official/" style="color: #cbd5e1; text-decoration: none; margin: 0 3px;">Instagram</a><br/>
                <a href="https://youtube.com/@offbeattrips.official?si=kviV5YCHl-dWD0Eg" style="color: #cbd5e1; text-decoration: none; margin: 0 3px;">YouTube</a> | 
                <a href="https://x.com/OffbeatTrips_" style="color: #cbd5e1; text-decoration: none; margin: 0 3px;">X</a> | 
                <a href="https://wa.me/message/JO7RTFWFYKUJF1" style="color: #cbd5e1; text-decoration: none; margin: 0 3px;">WhatsApp</a>
              </div>
            </div>
          </div>
        </div>
      </body></html>`;
  } else {
    // PARTNER/VENDOR RATE QUERY TEMPLATE
    return `
      <html><body style="margin:0;padding:0">
        <div style="background-color: #f4f7f9; padding: 20px; font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif;">
          <div style="max-width: 600px; margin: 0 auto; background: #ffffff; border-radius: 12px; overflow: hidden; box-shadow: 0 4px 15px rgba(0,0,0,0.05);">
            ${header}
            
            <div style="padding: 30px 25px;">
              <p style="font-size: 16px; color: #444; margin-bottom: 20px;">${salLine},</p>
              
              <div style="background: #f0f9fa; border-left: 4px solid #0b566f; padding: 15px; margin-bottom: 25px;">
                <h2 style="color: #0b566f; margin: 0; font-size: 20px;">Rate Query 📊</h2>
                <p style="margin: 5px 0 0; color: #555; font-size: 14px;">Share your rates for the requested period</p>
              </div>

              <div style="background: #e8f4f8; padding: 15px; border-radius: 8px; margin-bottom: 25px;">
                <table style="width: 100%; border-collapse: separate; border-spacing: 0 8px;">
                  ${renderRow("📅 Query Month", escapeHtml(data.checkIn) || '-', "")}
                  ${renderRow("📆 Query Year", escapeHtml(data.checkOut) || '-', "")}
                </table>
              </div>

              <table style="width: 100%; border-collapse: separate; border-spacing: 0 10px;">
                ${renderRow("📍 Location/Service Area", escapeHtml(data.destination) || '-', "")}
                ${renderRow("🛌 Available Units", escapeHtml(data.rooms) || '-', "")}
                ${renderRow("📊 Peak Season Rate", escapeHtml(data.adults) || '-', "")}
                ${renderRow("📈 Off-Season Rate", escapeHtml(data.kids) || '-', "")}
                ${renderRow("📋 Service Packages", escapeHtml(data.mealPlan) || '-', "")}
              </table>

              <div style="margin-top: 30px; border-top: 1px solid #eee; padding-top: 20px;">
                <p style="font-size: 14px; color: #666; line-height: 1.6;">
                  <strong>Please reply to:</strong> <a href="mailto:ops@offbeattrips.in" style="color: #0b566f; text-decoration: none;">ops@offbeattrips.in</a>
                </p>
                <p style="font-size: 13px; color: #888; margin-top: 10px;">
                  We value your partnership and look forward to collaborating on exciting opportunities.
                </p>
              </div>

              <div style="text-align: center; margin-top: 30px;">
                 <a href="https://wa.me/message/JO7RTFWFYKUJF1" style="background: #25D366; color: white; padding: 12px 25px; text-decoration: none; border-radius: 30px; font-weight: bold; font-size: 14px; display: inline-block;">Chat with us on WhatsApp</a>
              </div>
            </div>

            <div style="background: #1e293b; padding: 30px 20px; color: #cbd5e1; font-size: 12px; text-align: center;">
              <p style="margin: 0 0 15px; font-size: 14px; color: #ffffff;">OffbeatTrips Partnership Team</p>
              <p style="margin: 0 0 15px;">Building Success Together • 24/7 Support</p>
              <div style="margin-bottom: 15px;">
                <a href="https://offbeattrips.in" style="color: #38bdf8; text-decoration: none;">www.offbeattrips.in</a>
              </div>
              <div style="color: #94a3b8; line-height: 1.8;">
                📧 Email: <a href="mailto:ops@offbeattrips.in" style="color: #cbd5e1; text-decoration: none;">ops@offbeattrips.in</a><br/>
                🔗 Connect: <a href="https://www.linkedin.com/company/offbeattrips-in/" style="color: #cbd5e1; text-decoration: none; margin: 0 3px;">LinkedIn</a> | 
                <a href="https://www.facebook.com/p/OffbeatTrips-100086920822238/" style="color: #cbd5e1; text-decoration: none; margin: 0 3px;">Facebook</a> | 
                <a href="https://www.instagram.com/offbeattrips.official/" style="color: #cbd5e1; text-decoration: none; margin: 0 3px;">Instagram</a><br/>
                <a href="https://youtube.com/@offbeattrips.official?si=kviV5YCHl-dWD0Eg" style="color: #cbd5e1; text-decoration: none; margin: 0 3px;">YouTube</a> | 
                <a href="https://x.com/OffbeatTrips_" style="color: #cbd5e1; text-decoration: none; margin: 0 3px;">X</a> | 
                <a href="https://wa.me/message/JO7RTFWFYKUJF1" style="color: #cbd5e1; text-decoration: none; margin: 0 3px;">WhatsApp</a>
              </div>
            </div>
          </div>
        </div>
      </body></html>`;
  }
}

function showPreview(template, data, subjectText) {
  const pane = document.getElementById('previewPane');
  const frame = document.getElementById('previewFrame');
  if (!pane || !frame) return;
  const html = generatePreviewHtml(template, data, subjectText);
  frame.srcdoc = html;
  pane.classList.remove('hidden');
}

function hidePreview() {
  const pane = document.getElementById('previewPane');
  if (pane) pane.classList.add('hidden');
}

function toast(message, type='info'){
  const root = document.getElementById('toast');
  const id = 't'+Date.now();
  const div = document.createElement('div');
  div.id = id;
  
  // Color schemes based on type
  const styles = {
    'success': 'bg-gradient-to-r from-green-500 to-emerald-500 text-white border-l-4 border-green-700',
    'error': 'bg-gradient-to-r from-red-500 to-pink-500 text-white border-l-4 border-red-700',
    'info': 'bg-gradient-to-r from-blue-500 to-cyan-500 text-white border-l-4 border-blue-700',
    'warning': 'bg-gradient-to-r from-amber-500 to-orange-500 text-white border-l-4 border-amber-700'
  };
  
  div.className = `${styles[type] || styles['info']} shadow-lg rounded-lg p-4 mb-3 transform transition-all animate-bounce`;
  div.textContent = message;
  root.appendChild(div);
  
  setTimeout(()=>{ 
    div.style.opacity = '0';
    div.style.transition = 'opacity 0.5s ease-out';
    setTimeout(()=>{ try{ root.removeChild(div);}catch(e){} }, 500);
  }, 3200);
}

async function sendEmail() {
  const recipient = document.getElementById('recipient').value.trim();
  const name = document.getElementById('name').value.trim();
  const template = document.getElementById('template').value;
  const saveContact = document.getElementById('saveContact').checked;
  
  if (!recipient) {
    setStatus('Please enter recipient email', 'text-red-600');
    toast('Please enter recipient email', 'warning');
    return;
  }

  const templateData = {};
  if (template === 'confirmation') {
    templateData.checkIn = document.getElementById('checkIn')?.value;
    templateData.checkOut = document.getElementById('checkOut')?.value;
    templateData.adults = document.getElementById('adults')?.value;
    templateData.kids = document.getElementById('kids')?.value;
    templateData.rooms = document.getElementById('rooms')?.value;
    templateData.mealPlan = document.getElementById('mealPlan')?.value;
    templateData.property = document.getElementById('property')?.value;
    templateData.guestName = document.getElementById('guestName')?.value || name;
    templateData.salutation = document.getElementById('salutation')?.value;
  } else {
    templateData.destination = document.getElementById('destination')?.value;
    templateData.rooms = document.getElementById('rooms')?.value;
    templateData.adults = document.getElementById('adults')?.value;
    templateData.kids = document.getElementById('kids')?.value;
    templateData.mealPlan = document.getElementById('mealPlan')?.value;
    templateData.salutation = document.getElementById('salutation')?.value;
  }

  setStatus('📧 Sending email...', 'text-blue-600');
  console.log('🚀 Sending email to:', recipient);
  
  try {
    const payload = { 
      recipient, 
      name, 
      template, 
      templateData, 
      saveContact, 
      subject: document.getElementById('subject')?.value 
    };
    console.log('📦 Payload:', payload);
    
    const res = await fetch('/api/send-email', {
      method: 'POST',
      headers: Object.assign({ 'Content-Type': 'application/json' }, getAuthHeaders()),
      body: JSON.stringify(payload)
    });
    
    console.log('📨 Response status:', res.status);
    const json = await res.json();
    console.log('📨 Response body:', json);
    
    if (res.status === 401) { 
      console.log('❌ Unauthorized - session expired');
      toast('Session expired. Please login again.', 'error');
      window.location = '/login.html'; 
      return; 
    }
    
    if (res.ok) {
      console.log('✅ Email sent successfully');
      setStatus('✅ Email sent successfully!', 'text-green-600');
      toast('✅ Email sent to ' + recipient, 'success');
      
      // Reset form
      document.getElementById('recipient').value = '';
      document.getElementById('name').value = '';
      document.getElementById('subject').value = '';
      document.getElementById('saveContact').checked = false;
      renderTemplateFields(template);
      updateSendButtonState();
      
      // Refresh contacts if saved
      if (saveContact) {
        setTimeout(loadContacts, 500);
      }
    } else {
      console.log('❌ Error:', json.message);
      setStatus('❌ ' + (json.message || 'Failed to send email'), 'text-red-600');
      toast('❌ ' + (json.message || 'Failed to send'), 'error');
    }
  } catch (e) {
    console.error('❌ Network error:', e);
    setStatus('❌ Network error: ' + e.message, 'text-red-600');
    toast('❌ Network error - check console', 'error');
  }
}

function isValidEmail(email) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

function validateForm() {
  const recipient = document.getElementById('recipient')?.value?.trim() || '';
  if (!isValidEmail(recipient)) return { ok: false, reason: 'Enter a valid recipient email' };
  const template = document.getElementById('template')?.value || 'confirmation';
  if (template === 'confirmation') {
    const checkIn = document.getElementById('checkIn')?.value;
    const checkOut = document.getElementById('checkOut')?.value;
    const guest = document.getElementById('guestName')?.value || document.getElementById('name')?.value;
    if (!checkIn || !checkOut) return { ok: false, reason: 'Please provide check-in and check-out dates' };
    if (!guest) return { ok: false, reason: 'Please provide guest name' };
  } else {
    const dest = document.getElementById('destination')?.value;
    if (!dest) return { ok: false, reason: 'Please provide a destination' };
  }
  return { ok: true };
}

function updateSendButtonState() {
  const btn = document.getElementById('sendBtn');
  if (!btn) return;
  const res = validateForm();
  btn.disabled = !res.ok;
  btn.classList.toggle('opacity-50', !res.ok);
  if (!res.ok) setStatus(res.reason, 'text-gray-600');
  else setStatus('', '');
}

function getFormData() {
  const recipient = document.getElementById('recipient')?.value?.trim() || '';
  const name = document.getElementById('name')?.value?.trim() || '';
  const template = document.getElementById('template')?.value || 'confirmation';
  const saveContact = !!document.getElementById('saveContact')?.checked;
  const subject = document.getElementById('subject')?.value || '';
  const templateData = {};
  if (template === 'confirmation') {
    ['checkIn','checkOut','adults','kids','rooms','mealPlan','property','guestName'].forEach(k=> templateData[k]=document.getElementById(k)?.value);
  } else {
    ['destination','rooms','adults','kids','mealPlan'].forEach(k=> templateData[k]=document.getElementById(k)?.value);
  }
  return { recipient, name, template, templateData, saveContact, subject };
}

function openConfirmModal() {
  const modal = document.getElementById('confirmModal');
  const content = document.getElementById('confirmContent');
  if (!modal || !content) return;
  const f = getFormData();
  let html = `<div><strong>To:</strong> ${escapeHtml(f.recipient)} (${escapeHtml(f.name||'Guest')})</div>`;
  html += `<div class="mt-2"><strong>Subject:</strong> ${escapeHtml(f.subject||'(No subject)')}</div>`;
  html += `<div class="mt-2"><strong>Template:</strong> ${f.template === 'confirmation' ? '✈️ Booking Confirmation' : '📝 Rate Query'}</div>`;
  if (f.template === 'confirmation') {
    html += `<div class="mt-2"><strong>Dates:</strong> ${escapeHtml(f.templateData.checkIn)} to ${escapeHtml(f.templateData.checkOut)}</div>`;
    html += `<div><strong>Guest:</strong> ${escapeHtml(f.templateData.guestName)}</div>`;
  } else {
    html += `<div class="mt-2"><strong>Destination:</strong> ${escapeHtml(f.templateData.destination)}</div>`;
  }
  html += '<div class="mt-3 text-xs text-gray-500">Click Send to proceed with sending this email.</div>';
  content.innerHTML = html;
  modal.classList.remove('hidden');
  console.log('✅ Confirmation modal opened');
}

function closeConfirmModal() {
  const modal = document.getElementById('confirmModal');
  if (modal) modal.classList.add('hidden');
}

async function exportCsv() {
  try {
    const res = await fetch('/api/contacts/export', { headers: getAuthHeaders() });
    if (!res.ok) {
      toast('Failed to export CSV', 'error');
      return;
    }
    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'contacts.csv';
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    toast('✅ Contacts exported successfully', 'success');
  } catch (e) {
    toast('Export failed', 'error');
  }
}

function setStatus(text, cls) {
  const el = document.getElementById('status');
  if (!el) return;
  el.textContent = text || '';
  if (!text) {
    el.className = 'hidden text-sm';
    return;
  }
  el.className = `text-sm ${cls || 'text-gray-600'}`;
}

async function loadContacts() {
  const list = await fetchContacts();
  renderContacts(list);
}

document.addEventListener('DOMContentLoaded', ()=>{
  // Close mobile menu when interacting with form
  const mobileMenuToggle = document.getElementById('mobileMenuToggle');
  const formInputs = document.querySelectorAll('input, select, button:not(#mobileMenuToggle)');
  formInputs.forEach(el => {
    el.addEventListener('click', ()=>{ if (mobileMenuToggle) mobileMenuToggle.checked = false; });
  });
  
  const tmpl = document.getElementById('template');
  tmpl.addEventListener('change', ()=> renderTemplateFields(tmpl.value));
  document.getElementById('sendBtn').addEventListener('click', ()=>{
    const v = validateForm();
    if (!v.ok) return toast(v.reason, 'warning');
    openConfirmModal();
  });
  document.getElementById('previewBtn').addEventListener('click', ()=>{
    const template = document.getElementById('template').value;
    const subject = document.getElementById('subject').value;
    // build templateData
    const data = {};
    if (template === 'confirmation') {
      ['checkIn','checkOut','adults','kids','rooms','mealPlan','property','guestName'].forEach(k=> data[k]=document.getElementById(k)?.value);
      data.salutation = document.getElementById('salutation')?.value;
    } else {
      ['destination','rooms','adults','kids','mealPlan'].forEach(k=> data[k]=document.getElementById(k)?.value);
      data.salutation = document.getElementById('salutation')?.value;
    }
    showPreview(template, data, subject);
  });
  document.getElementById('closePreview').addEventListener('click', hidePreview);
  document.getElementById('resetBtn').addEventListener('click', ()=>{
    document.getElementById('recipient').value='';
    document.getElementById('name').value='';
    document.getElementById('subject').value='';
    renderTemplateFields(document.getElementById('template').value);
  });
  document.getElementById('contactSearch').addEventListener('input', async (e)=>{
    const all = await fetchContacts();
    const q = (e.target.value||'').toLowerCase().trim();
    const filtered = all.filter(c => (c.name||'').toLowerCase().includes(q) || (c.email||'').toLowerCase().includes(q));
    renderContacts(filtered);
  });
  document.getElementById('exportCsv').addEventListener('click', exportCsv);
  document.getElementById('refreshContacts').addEventListener('click', loadContacts);
  document.getElementById('logoutBtn').addEventListener('click', async ()=>{ 
    try { await fetch('/api/logout', { method: 'POST' }); } catch(e){}
    window.location = '/login.html';
  });
  document.getElementById('openReset').addEventListener('click', ()=>{
    // open simple prompt for current and new password
    const current = prompt('Enter current admin password');
    if (!current) return;
    const nw = prompt('Enter new password (min 8 chars)');
    if (!nw) return;
    fetch('/api/admin/reset-password', { method:'POST', headers: {'Content-Type':'application/json'}, body: JSON.stringify({ currentPassword: current, newPassword: nw }) })
      .then(r=>r.json()).then(j=>{ if (j.ok) { toast('✅ Password updated!', 'success'); window.location='/login.html'; } else toast(j.message||'Failed', 'error'); }).catch(()=> toast('Error', 'error'));
  });
  // confirm modal actions
  document.getElementById('cancelSend').addEventListener('click', closeConfirmModal);
  document.getElementById('confirmSend').addEventListener('click', async ()=>{
    closeConfirmModal();
    await sendEmail();
  });
  // validation triggers
  ['recipient','name','subject','template','contactSearch'].forEach(id=>{
    const el = document.getElementById(id);
    if (el) el.addEventListener('input', updateSendButtonState);
  });
  // also attach to template-specific fields after rendering
  const observer = new MutationObserver(()=>{
    ['checkIn','checkOut','guestName','destination'].forEach(id=>{
      const e = document.getElementById(id);
      if (e && !e._validatorAttached) { e.addEventListener('input', updateSendButtonState); e._validatorAttached = true; }
    });
  });
  observer.observe(document.getElementById('templateFields'), { childList: true, subtree: true });
  renderTemplateFields(tmpl.value);
  loadContacts();
  updateSendButtonState();
  
  // Mobile menu auto-close on form interaction
  const mobileMenuToggleSecondary = document.getElementById('mobileMenuToggle');
  const allInputs = document.querySelectorAll('input, select, button');
  allInputs.forEach(el => {
    el.addEventListener('click', () => {
      if (mobileMenuToggleSecondary && el.id !== 'mobileMenuToggle') {
        mobileMenuToggleSecondary.checked = false;
      }
    });
  });
  
  // Close menu when clicking outside sidebar
  const sidebar = document.querySelector('aside');
  document.addEventListener('click', (e) => {
    if (sidebar && !sidebar.contains(e.target) && !e.target.closest('label[for="mobileMenuToggle"]') && mobileMenuToggleSecondary) {
      mobileMenuToggleSecondary.checked = false;
    }
  });
});
