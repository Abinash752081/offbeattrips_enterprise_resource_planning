# WhatsApp Automation Setup Guide

## 🎯 Overview
Your Email Sender now automatically sends WhatsApp messages along with email confirmations and vouchers to guests!

**What Happens:**
1. Admin sends booking confirmation/query email from "Mail to Guest" section
2. System automatically sends WhatsApp message to guest with booking details
3. Guest receives both email (with PDF voucher) + WhatsApp message at same time

---

## 📋 Setup Instructions

### Option 1: Using Twilio (Recommended) ⭐

#### Step 1: Create Twilio Account
1. Go to [https://www.twilio.com](https://www.twilio.com)
2. Click "Try for Free" or "Sign In"
3. Create account with email & phone number
4. Verify email and phone

#### Step 2: Enable WhatsApp Sandbox
1. Navigate to "Messaging" → "Try it out" → "Send a WhatsApp message"
2. Click "Sandbox" tab
3. Scan QR code with WhatsApp on your phone
4. Send message: "join {code}" as shown (e.g., "join river-bridge")
5. Mark phone as approved

#### Step 3: Get Credentials
1. Go to "Account Info" (top right)
2. Copy **Account SID** and **Auth Token**
3. Go to "Messaging" → "Services" or "Senders"
4. Find WhatsApp sandbox number (usually `whatsapp:+14155238886`)

#### Step 4: Update .env File
```env
TWILIO_ACCOUNT_SID=ACxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx
TWILIO_AUTH_TOKEN=your_auth_token_here
TWILIO_WHATSAPP_NUMBER=whatsapp:+14155238886
```

#### Step 5: Install Dependency
```bash
cd server
npm install
```

---

### Option 2: Manual Setup (Fallback)

If Twilio credentials are not configured:
- Email + voucher will still send ✅
- Status will show: "WhatsApp API not configured"
- Admin can manually send WhatsApp using the button

---

## 📱 WhatsApp Message Template

When guest receives WhatsApp, it includes:

**For Booking Confirmation:**
```
Hi [Guest Name]! 🎉

Your booking at [Property] is confirmed! 🏨

📋 Booking Details:
✅ Property: [Resort Name]
📅 Check-in: [Date]
📅 Check-out: [Date]
👥 Guests: [Adults] Adults, [Kids] Kids
🛎️ Rooms: [Room Type]
🍽️ Meal Plan: [Plan]
💰 Total: [Amount]

Your voucher with complete details has been sent to your email. 📧

For any queries, contact us on WhatsApp or call our team.

Safe travels! ✈️
- Team OffbeatTrips
```

**For Guest Query/Proposal:**
```
Hi [Guest Name]! 👋

Thank you for your interest in exploring [Property]! 🌟

📋 Your Travel Proposal:
🏨 Property: [Resort Name]
📅 Check-in: [Date]
📅 Check-out: [Date]
👥 Guests: [Adults] Adults, [Kids] Kids
🛎️ Rooms: [Room Type]
🍽️ Meal Plan: [Plan]
💰 Budget: [Amount]

Your detailed proposal with options, inclusions & payment details has been sent to your email. 📧

We'll get back to you shortly with best rates and availability!

Looking forward to planning your adventure! 🗺️
- Team OffbeatTrips
```

---

## 🔍 Monitoring & Tracking

**In Google Sheets (Bookings tab):**
- Column "Status" shows: 
  - ✅ "WhatsApp sent successfully"
  - ⚠️ "WhatsApp send failed, but email sent"
  - ⏭️ "Skipped (No phone)"

**In Browser Console:**
- Watch for: `✅ WhatsApp message sent successfully: [Message SID]`

---

## ❗ Troubleshooting

### "WhatsApp API not configured"
- Add Twilio credentials to .env file
- Restart server: `npm start`

### WhatsApp not sending but email works
- Verify phone number format (must be 10 digits for India)
- Check Twilio sandbox is active
- Verify sender number is in Twilio sandbox contacts

### Message format issues
- Ensure guest name is provided
- Phone number should be valid mobile number
- Check `.env` values don't have extra spaces

### Twilio Errors
```
401 Unauthorized → Check Account SID & Auth Token
404 Not Found → Check WhatsApp number format
```

---

## 📊 Data Flow

```
Admin Click "Send Confirmation"
         ↓
[Server Backend]
         ↓
┌─────────────────────────────────┐
│ 1. Send Email with Voucher PDF  │ (SMTP)
└─────────────────────────────────┘
         ↓
┌─────────────────────────────────┐
│ 2. Build WhatsApp Message       │
└─────────────────────────────────┘
         ↓
┌─────────────────────────────────┐
│ 3. Send WhatsApp via Twilio     │ (API)
└─────────────────────────────────┘
         ↓
┌─────────────────────────────────┐
│ 4. Log to Google Sheets         │
└─────────────────────────────────┘
         ↓
Return Status to Admin UI
         ↓
Guest Receives:
✉️ Email with PDF Voucher
💬 WhatsApp Message
```

---

## 🎯 Features Included

✅ **Automatic WhatsApp Sending** - No manual intervention needed
✅ **Professional Message Format** - Branded with booking details
✅ **Travel Quote** - Inspirational quote in email
✅ **Kids Field Enhancement** - Supports "2/5,7, 1/3" format
✅ **Edit & Email Button** - Quick access to send to guest from leads
✅ **Status Tracking** - See if WhatsApp was sent successfully
✅ **Fallback Mode** - Works without Twilio (manual only)

---

## 📞 Support

For issues:
1. Check .env configuration
2. Verify Twilio account is active
3. Test with a sample guest record
4. Check browser console for errors
5. Review server logs: `npm run dev`

---

**Last Updated:** March 7, 2026
