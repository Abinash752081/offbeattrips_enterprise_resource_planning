import React, { useEffect, useMemo, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { clearAuth, setAuthEmail, setAuthError, setAuthStatus } from './store/slices/authSlice.js';
import { generateWhatsAppMessage, openWhatsApp } from './utils/whatsapp.js';

const apiFetch = async (url, options = {}) => {
  try {
    const res = await fetch(url, {
      credentials: 'include',
      headers: {
        'Content-Type': 'application/json',
        ...(options.headers || {})
      },
      ...options
    });
    const data = await res.json().catch(() => ({}));
    return { ok: res.ok, data };
  } catch (error) {
    return {
      ok: false,
      data: {
        message: 'Unable to reach the server. Make sure the backend is running.',
        detail: error instanceof Error ? error.message : 'Network request failed'
      }
    };
  }
};

const MONTH_OPTIONS = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December'
];

const LEAD_STATUS_OPTIONS = [
  'New',
  'In Progress',
  'Follow-up',
  'Converted',
  'Lost'
];

const LEAD_EXPORT_COLUMNS = [
  { key: 'customerName', label: 'Customer' },
  { key: 'mobileNo', label: 'Mobile' },
  { key: 'emailId', label: 'Email' },
  { key: 'visitDestination', label: 'Destination' },
  { key: 'visitDate', label: 'Visit Date' },
  { key: 'noOfTravelers', label: 'Travelers' },
  { key: 'leadSource', label: 'Lead Source' },
  { key: 'budget', label: 'Budget' },
  { key: 'status', label: 'Status' },
  { key: 'assignedTo', label: 'Assigned To' },
  { key: 'remarks', label: 'Remarks' },
  { key: 'lastContact', label: 'Last Contact' },
  { key: 'nextFollowUp', label: 'Next Follow-up' },
  { key: 'totalCost', label: 'Total Cost' },
  { key: 'updatedBy', label: 'Updated By' },
  { key: 'lastUpdateDate', label: 'Updated On' }
];

const BOOKING_HISTORY_EXPORT_COLUMNS = [
  { key: 'timestamp', label: 'Date' },
  { key: 'adminEmail', label: 'Admin Email' },
  { key: 'type', label: 'Type' },
  { key: 'guestName', label: 'Guest Name' },
  { key: 'recipient', label: 'Recipient Email' },
  { key: 'destination', label: 'Destination' },
  { key: 'property', label: 'Property' },
  { key: 'checkIn', label: 'Check-in' },
  { key: 'checkOut', label: 'Check-out' },
  { key: 'adults', label: 'Adults' },
  { key: 'kids', label: 'Kids' },
  { key: 'rooms', label: 'Rooms' },
  { key: 'mealPlan', label: 'Meal Plan' },
  { key: 'totalCost', label: 'Total Cost' },
  { key: 'voucherId', label: 'Voucher ID' },
  { key: 'status', label: 'Status' },
  { key: 'whatsappNumber', label: 'WhatsApp Number' },
  { key: 'customMessage', label: 'Custom Message' }
];

const VENDOR_HISTORY_EXPORT_COLUMNS = [
  { key: 'timestamp', label: 'Date' },
  { key: 'adminEmail', label: 'Admin Email' },
  { key: 'recipient', label: 'Recipient Email' },
  { key: 'recipientName', label: 'Recipient Name' },
  { key: 'subject', label: 'Subject' },
  { key: 'template', label: 'Template' },
  { key: 'destination', label: 'Destination' },
  { key: 'property', label: 'Property' },
  { key: 'checkIn', label: 'Check-in' },
  { key: 'checkOut', label: 'Check-out' },
  { key: 'adults', label: 'Adults' },
  { key: 'kids', label: 'Kids' },
  { key: 'rooms', label: 'Rooms' },
  { key: 'mealPlan', label: 'Meal Plan' },
  { key: 'guestName', label: 'Guest Name' },
  { key: 'customMessage', label: 'Custom Message' },
  { key: 'saveContact', label: 'Save Contact' },
  { key: 'messageId', label: 'Message ID' },
  { key: 'status', label: 'Status' }
];

const BA_LEADS_EXPORT_COLUMNS = [
  { key: 'sourceLeadId', label: 'Source Lead ID' },
  { key: 'customerName', label: 'Customer Name' },
  { key: 'phone', label: 'Phone' },
  { key: 'email', label: 'Email' },
  { key: 'numberOfPeople', label: 'Number Of People' },
  { key: 'visitingDate', label: 'Visiting Date' },
  { key: 'visitingLocation', label: 'Visiting Location' },
  { key: 'currentLocation', label: 'Current Location' },
  { key: 'clientBudget', label: 'Client Budget' },
  { key: 'status', label: 'Status' },
  { key: 'remarks', label: 'Remarks' },
  { key: 'packageType', label: 'Package Type' },
  { key: 'createdAt', label: 'Created At' },
  { key: 'syncedAt', label: 'Synced At' },
  { key: 'importedToErp', label: 'Imported To ERP' },
  { key: 'importedAt', label: 'Imported At' },
  { key: 'importedBy', label: 'Imported By' }
];

function buildCsvContent(rows, columns) {
  const headers = columns.map((column) => `"${String(column.label || '').replace(/"/g, '""')}"`);
  const lines = rows.map((row) => columns.map((column) => {
    const value = row && row[column.key] !== undefined && row[column.key] !== null ? row[column.key] : '';
    return `"${String(value).replace(/"/g, '""')}"`;
  }).join(','));
  return [headers.join(','), ...lines].join('\n');
}

function downloadCsvFile(filename, rows, columns) {
  if (!rows.length || !columns.length) return;
  const csv = buildCsvContent(rows, columns);
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = window.URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  window.URL.revokeObjectURL(url);
}

function matchesDateRange(value, dateFrom, dateTo) {
  const raw = String(value || '').trim();
  if (!raw) return false;
  const normalized = raw.slice(0, 10);
  if (dateFrom && normalized < dateFrom) return false;
  if (dateTo && normalized > dateTo) return false;
  return true;
}

function normalizePhoneDigits(value) {
  return String(value || '').replace(/\D/g, '').slice(-10);
}

function toInputDateValue(value) {
  const raw = String(value || '').trim();
  if (!raw) return '';
  if (/^\d{4}-\d{2}-\d{2}$/.test(raw)) return raw;
  const parsed = new Date(raw);
  if (Number.isNaN(parsed.getTime())) return '';
  return parsed.toISOString().slice(0, 10);
}

function formatDateTimeLabel(value) {
  const raw = String(value || '').trim();
  if (!raw) return '-';
  const parsed = new Date(raw);
  if (Number.isNaN(parsed.getTime())) return raw;
  return parsed.toLocaleString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit'
  });
}

function ExportColumnPicker({
  title,
  columns,
  selectedColumns,
  onToggle,
  onSelectAll,
  onUnselectAll,
  onExport,
  exportLabel,
  onClose
}) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
      <div className="w-full max-w-3xl rounded-2xl border border-slate-200 bg-white p-5 shadow-2xl">
        <div className="flex flex-col gap-3 border-b border-slate-200 pb-4 md:flex-row md:items-start md:justify-between">
          <div>
            <h4 className="text-sm font-semibold uppercase tracking-wide text-[#008574]">{title}</h4>
            <p className="mt-1 text-xs text-slate-500">Select the columns you want in the CSV.</p>
          </div>
          <button
            className="rounded-lg border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100"
            type="button"
            onClick={onClose}
          >
            Close
          </button>
        </div>
        <div className="mt-4 flex flex-wrap gap-2">
          <button className="rounded-lg border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-700" type="button" onClick={onSelectAll}>Select All</button>
          <button className="rounded-lg border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-700" type="button" onClick={onUnselectAll}>Unselect All</button>
          <button className="rounded-lg bg-[#00a693] px-3 py-2 text-xs font-semibold text-white hover:bg-[#008a77]" type="button" onClick={onExport}>{exportLabel}</button>
        </div>
        <div className="mt-4 max-h-[60vh] overflow-y-auto pr-1">
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 xl:grid-cols-3">
            {columns.map((column) => (
              <label key={column.key} className="flex items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-700">
                <input
                  type="checkbox"
                  checked={selectedColumns.includes(column.key)}
                  onChange={() => onToggle(column.key)}
                />
                {column.label}
              </label>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

function Login() {
  const dispatch = useDispatch();
  const { status, error } = useSelector((state) => state.auth);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [forgotMode, setForgotMode] = useState(false);
  const [resetToken, setResetToken] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [forgotStatus, setForgotStatus] = useState('');
  const [dateTime, setDateTime] = useState(new Date());
  const [weather, setWeather] = useState(null);
  const [location, setLocation] = useState(null);

  useEffect(() => {
    const timer = setInterval(() => setDateTime(new Date()), 1000);
    return () => clearInterval(timer);
  }, []);

  // Fetch location and weather
  useEffect(() => {
    if (navigator.geolocation) {
      navigator.geolocation.getCurrentPosition(
        async (position) => {
          const { latitude, longitude } = position.coords;
          
          try {
            // Get city name from coordinates using Nominatim (OpenStreetMap)
            const geoResponse = await fetch(
              `https://nominatim.openstreetmap.org/reverse?format=json&lat=${latitude}&lon=${longitude}`
            );
            const geoData = await geoResponse.json();
            let cityName = 'Unknown';
            
            if (geoData.address) {
              // Priority: city > town > village > county > state > country
              cityName = geoData.address.city || 
                        geoData.address.town || 
                        geoData.address.village || 
                        geoData.address.county || 
                        geoData.address.state || 
                        geoData.address.country || 
                        'Unknown';
            }
            
            setLocation({ lat: latitude, lon: longitude, city: cityName });
            
            // Get weather
            const weatherResponse = await fetch(
              `https://api.open-meteo.com/v1/forecast?latitude=${latitude}&longitude=${longitude}&current=temperature_2m,weather_code,is_day&timezone=auto`
            );
            const weatherData = await weatherResponse.json();
            if (weatherData.current) {
              setWeather({
                temp: weatherData.current.temperature_2m,
                code: weatherData.current.weather_code,
                isDay: weatherData.current.is_day
              });
            }
          } catch (err) {
            console.log('Fetch failed:', err);
            setLocation({ lat: latitude, lon: longitude, city: 'Location Set' });
          }
        },
        () => console.log('Location access denied')
      );
    }
  }, []);

  const handleLogin = async () => {
    dispatch(setAuthStatus('loading'));
    const result = await apiFetch('/api/login', {
      method: 'POST',
      body: JSON.stringify({ email, password })
    });

    if (result.ok) {
      dispatch(setAuthEmail(result.data.email));
      dispatch(setAuthStatus('idle'));
    } else {
      dispatch(setAuthError(result.data.message || 'Login failed'));
      dispatch(setAuthStatus('error'));
    }
  };

  const handleForgot = async () => {
    setForgotStatus('Resetting password...');
    const result = await apiFetch('/api/admin/forgot-password', {
      method: 'POST',
      body: JSON.stringify({ email, resetToken, newPassword })
    });
    if (result.ok) {
      setForgotStatus('Password updated. Please log in.');
      setForgotMode(false);
      setResetToken('');
      setNewPassword('');
    } else {
      setForgotStatus(result.data.message || 'Failed to reset password');
    }
  };

  const inputClass = 'w-full rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm focus:border-[#00a693] focus:outline-none focus:ring-2 focus:ring-[#00a693]/20';

  const dayName = dateTime.toLocaleDateString('en-US', { weekday: 'long' });
  const formattedDate = dateTime.toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' });
  const hours = dateTime.getHours();
  const minutes = String(dateTime.getMinutes()).padStart(2, '0');
  const seconds = String(dateTime.getSeconds()).padStart(2, '0');
  const ampm = hours >= 12 ? 'PM' : 'AM';
  const displayHours = String(hours % 12 || 12).padStart(2, '0');
  const isDayTime = hours > 6 && hours < 18;

  // Weather description based on WMO code
  const getWeatherDesc = (code) => {
    if (code === 0) return 'Clear Sky';
    if (code === 1 || code === 2) return 'Mostly Clear';
    if (code === 3) return 'Overcast';
    if (code >= 45 && code <= 48) return 'Foggy';
    if (code >= 51 && code <= 67) return 'Drizzle';
    if (code >= 71 && code <= 77) return 'Snow';
    if (code >= 80 && code <= 82) return 'Rain';
    if (code >= 85 && code <= 86) return 'Snow Showers';
    if (code >= 95 && code <= 99) return 'Thunderstorm';
    return 'Unknown';
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-[#0f172a] to-[#1e293b] flex items-center justify-center px-4 py-10 relative overflow-hidden">
      {/* Starry Background */}
      <div className="absolute inset-0 pointer-events-none">
        {[...Array(30)].map((_, i) => (
          <div
            key={i}
            className="absolute bg-white rounded-full opacity-60"
            style={{
              width: Math.random() * 2 + 1 + 'px',
              height: Math.random() * 2 + 1 + 'px',
              left: Math.random() * 100 + '%',
              top: Math.random() * 100 + '%',
              animation: `twinkle ${2 + Math.random() * 2}s infinite`
            }}
          />
        ))}
      </div>

      {/* Twinkle Animation */}
      <style>{`
        @keyframes twinkle {
          0%, 100% { opacity: 0.3; }
          50% { opacity: 1; }
        }
      `}</style>

      {/* Weather Widget - Top Left */}
      <div className="hidden lg:block absolute left-8 top-8 text-white">
        <div className="rounded-2xl border border-white/20 bg-white/5 backdrop-blur-md px-4 py-3 w-56">
          {weather ? (
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <span className="text-2xl">{weather.isDay ? '☀️' : '🌙'}</span>
                  <p className="text-lg font-bold">{Math.round(weather.temp)}°C</p>
                </div>
              </div>
              <p className="text-xs text-white/70">{getWeatherDesc(weather.code)}</p>
              {location && (
                <p className="text-xs text-white/60">
                  📍 {location.city}
                </p>
              )}
            </div>
          ) : (
            <p className="text-xs text-white/60">Loading weather...</p>
          )}
        </div>
      </div>

      {/* Date/Time - Top Right Corner */}
      <div className="hidden lg:block absolute top-8 right-8 text-white">
        <div className="rounded-2xl border border-white/20 bg-white/5 backdrop-blur-md px-6 py-4 text-right">
          <div className="flex items-center justify-end gap-2">
            <span className="text-3xl">{isDayTime ? '🌤️' : '🌙'}</span>
            <div className="text-3xl font-bold font-mono tracking-tighter">
              {displayHours}:<span className="animate-pulse">{minutes}</span>
            </div>
          </div>
          <p className="text-xs text-white/60 text-right font-semibold mt-1">{ampm}</p>
          <p className="text-sm text-white/70 mt-2 font-medium">{dayName}</p>
          <p className="text-xs text-white/60">{formattedDate}</p>
        </div>
      </div>

      {/* Login Card - Centered */}
      <div className="w-full max-w-md rounded-3xl bg-white shadow-xl p-6 sm:p-8 relative z-10">
          <div className="flex items-center justify-center gap-3">
            <img className="h-10 w-10 rounded-full" src="/logo.svg" alt="OffbeatTrips logo" />
            <div className="flex flex-col">
              <span className="brand-wordmark text-2xl font-bold tracking-tight"><span className="text-slate-900">Offbeat</span><span className="text-[#00a693]">Trips</span></span>
              <span className="brand-tagline text-xs text-slate-600 -mt-1">Your Reason to Travel</span>
            </div>
          </div>
          <h1 className="mt-4 text-center text-2xl font-semibold text-slate-900">OffbeatTrips ERP</h1>
          <p className="mt-1 text-center text-sm text-slate-500">Sign in with your admin email to manage leads and bookings.</p>

          <div className="mt-6 space-y-4">
            <div>
              <label htmlFor="email" className="mb-2 block text-sm font-medium text-slate-800">Email Address</label>
              <input
                id="email"
                name="email"
                type="email"
                className={inputClass}
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                placeholder="ops@offbeattrips.in"
              />
            </div>
            <div>
              <label htmlFor="password" className="mb-2 block text-sm font-medium text-slate-800">Password</label>
              <input
                id="password"
                name="password"
                type="password"
                className={inputClass}
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                placeholder="Enter password"
              />
            </div>
          </div>

          <div className="mt-6 flex justify-center">
            <button id="loginBtn" className="px-8 py-2.5 rounded-lg bg-[#00a693] text-sm font-semibold text-white hover:bg-[#008a77] hover:scale-105 transition-all duration-200 shadow-md hover:shadow-lg" type="button" onClick={handleLogin} disabled={status === 'loading'}>
              {status === 'loading' ? 'Signing in...' : 'Login'}
            </button>
          </div>
          {error && <span className="mt-3 block text-sm text-red-600">{error}</span>}

          <div className="mt-4 text-center">
            <button className="text-sm text-[#00a693] hover:text-[#008a77] hover:underline" type="button" onClick={() => setForgotMode((prev) => !prev)}>
              {forgotMode ? 'Back to Login' : 'Forgot Password?'}
            </button>
          </div>

          {forgotMode && (
            <div className="mt-6 rounded-2xl bg-slate-50 p-4 border border-slate-200">
              <div>
                <label htmlFor="resetToken" className="mb-2 block text-sm font-medium text-slate-800">Reset Token</label>
                <input
                  id="resetToken"
                  name="resetToken"
                  className={inputClass}
                  value={resetToken}
                  onChange={(event) => setResetToken(event.target.value)}
                  placeholder="Enter admin reset token"
                />
              </div>
              <div className="mt-4">
                <label htmlFor="newPassword" className="mb-2 block text-sm font-medium text-slate-800">New Password</label>
                <input
                  id="newPassword"
                  name="newPassword"
                  type="password"
                  className={inputClass}
                  value={newPassword}
                  onChange={(event) => setNewPassword(event.target.value)}
                  placeholder="At least 8 characters"
                />
              </div>
              <div className="mt-4 flex items-center gap-3">
                <button className="h-12 rounded-xl bg-[#00a693] px-4 text-sm font-semibold text-white hover:bg-[#008a77] transition-colors" type="button" onClick={handleForgot}>Reset Password</button>
                {forgotStatus && <span className="text-sm text-slate-600">{forgotStatus}</span>}
              </div>
            </div>
          )}
        </div>
    </div>
  );
}

function LeadForm({ adminEmail, leadEditRequest, onLeadEditRequestHandled, baLeadPrefillRequest, onBALeadPrefillHandled }) {
  const [status, setStatus] = useState('');
  const [editMode, setEditMode] = useState(false);
  const [editingId, setEditingId] = useState('');
  const [editingRowIndex, setEditingRowIndex] = useState(null);
  const initialForm = {
    baSourceLeadId: '',
    baLeadRowIndex: '',
    customerName: '',
    mobileNo: '',
    emailId: '',
    visitDate: '',
    visitDestination: '',
    noOfTravelers: '',
    leadSource: 'Website',
    budget: '',
    status: 'New',
    assignedTo: '',
    remarks: '',
    lastContact: '',
    nextFollowUp: '',
    hotel1Name: '',
    hotel1Price: '',
    hotel2Name: '',
    hotel2Price: '',
    hotel3Name: '',
    hotel3Price: '',
    vendor1Name: '',
    vendor1Type: 'DMC',
    vendor1Price: '',
    vendor2Name: '',
    vendor2Type: 'DMC',
    vendor2Price: '',
    vendor3Name: '',
    vendor3Type: 'DMC',
    vendor3Price: '',
    flightInternationalName: '',
    flightInternationalPrice: '',
    flightDomesticName: '',
    flightDomesticPrice: '',
    flightIntercityName: '',
    flightIntercityPrice: '',
    customerPayment: '',
    vendorPayment: ''
  };
  const [form, setForm] = useState(initialForm);

  const toAmount = (value) => Number(value) || 0;

  const hotelFields = [
    { nameKey: 'hotel1Name', priceKey: 'hotel1Price', label: 'Hotel 1' },
    { nameKey: 'hotel2Name', priceKey: 'hotel2Price', label: 'Hotel 2' },
    { nameKey: 'hotel3Name', priceKey: 'hotel3Price', label: 'Hotel 3' }
  ];
  const vendorFields = [
    { nameKey: 'vendor1Name', typeKey: 'vendor1Type', priceKey: 'vendor1Price', label: 'Vendor 1' },
    { nameKey: 'vendor2Name', typeKey: 'vendor2Type', priceKey: 'vendor2Price', label: 'Vendor 2' },
    { nameKey: 'vendor3Name', typeKey: 'vendor3Type', priceKey: 'vendor3Price', label: 'Vendor 3' }
  ];
  const flightFields = [
    { nameKey: 'flightInternationalName', priceKey: 'flightInternationalPrice', label: 'Flights International' },
    { nameKey: 'flightDomesticName', priceKey: 'flightDomesticPrice', label: 'Flights Domestic' },
    { nameKey: 'flightIntercityName', priceKey: 'flightIntercityPrice', label: 'Flight Intercity' }
  ];

  const hotelTotal = useMemo(
    () => hotelFields.reduce((sum, field) => sum + toAmount(form[field.priceKey]), 0),
    [form.hotel1Price, form.hotel2Price, form.hotel3Price]
  );
  const vendorTotal = useMemo(
    () => vendorFields.reduce((sum, field) => sum + toAmount(form[field.priceKey]), 0),
    [form.vendor1Price, form.vendor2Price, form.vendor3Price]
  );
  const flightsTotal = useMemo(
    () => flightFields.reduce((sum, field) => sum + toAmount(form[field.priceKey]), 0),
    [form.flightInternationalPrice, form.flightDomesticPrice, form.flightIntercityPrice]
  );
  const totalCost = useMemo(() => hotelTotal + vendorTotal + flightsTotal, [hotelTotal, vendorTotal, flightsTotal]);
  const paymentGap = useMemo(() => (Number(form.customerPayment) || 0) - (Number(form.vendorPayment) || 0), [form.customerPayment, form.vendorPayment]);

  const updateField = (name, value) => {
    setForm((prev) => ({ ...prev, [name]: value }));
  };

  const validateLeadForm = ({ requirePhone = true } = {}) => {
    if (!form.customerName.trim()) return 'Customer Name is required';
    if (requirePhone && !/^\d{10}$/.test(form.mobileNo.trim())) return 'Mobile No. must be exactly 10 digits';
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.emailId.trim())) return 'Please enter a valid Email id';
    return '';
  };

  const handleSubmit = async () => {
    const validationError = validateLeadForm();
    if (validationError) {
      setStatus(validationError);
      return;
    }

    setStatus(editMode ? 'Updating lead...' : 'Saving lead...');
    const endpoint = editMode ? `/api/leads/${encodeURIComponent(editingId)}` : '/api/leads';
    const method = editMode ? 'PUT' : 'POST';
    const result = await apiFetch(endpoint, {
      method,
      body: JSON.stringify({ ...form, totalCost, rowIndex: editingRowIndex })
    });

    if (result.ok) {
      let nextStatus = editMode ? `Lead updated by ${adminEmail}.` : `Lead saved by ${adminEmail}.`;

      if (!editMode && form.baSourceLeadId) {
        const importResult = await apiFetch('/api/ba-leads/imported', {
          method: 'POST',
          body: JSON.stringify({
            sourceLeadId: form.baSourceLeadId,
            rowIndex: form.baLeadRowIndex || undefined
          })
        });

        if (importResult.ok) {
          nextStatus = `${nextStatus} BA lead marked as imported.`;
        } else {
          nextStatus = `${nextStatus} ERP lead saved, but BA import mark failed.`;
        }
      }

      setStatus(nextStatus);
      setEditMode(false);
      setEditingId('');
      setEditingRowIndex(null);
      setForm(initialForm);
    } else {
      setStatus(result.data.message || (editMode ? 'Failed to update lead' : 'Failed to save lead'));
    }
  };

  const loadLeadIntoForm = async (lookupId, rowIndex) => {
    if (!lookupId) {
      setStatus('Unable to edit this lead. Missing lookup id.');
      return;
    }

    setStatus('Loading lead details...');
    const result = await apiFetch(`/api/leads/${encodeURIComponent(lookupId)}?rowIndex=${rowIndex || ''}`);
    if (!result.ok || !result.data || !result.data.data) {
      setStatus(result.data.message || 'Failed to load lead details');
      return;
    }

    const leadData = result.data.data;
    setForm((prev) => ({
      ...prev,
      baSourceLeadId: '',
      baLeadRowIndex: '',
      customerName: leadData.customerName || '',
      mobileNo: leadData.mobileNo || '',
      emailId: leadData.emailId || '',
      visitDate: leadData.visitDate || '',
      visitDestination: leadData.visitDestination || '',
      noOfTravelers: leadData.noOfTravelers || '',
      leadSource: leadData.leadSource || 'Website',
      budget: leadData.budget || '',
      status: leadData.status || 'New',
      assignedTo: leadData.assignedTo || '',
      remarks: leadData.remarks || '',
      lastContact: leadData.lastContact || '',
      nextFollowUp: leadData.nextFollowUp || '',
      hotel1Name: leadData.hotel1Name || '',
      hotel1Price: leadData.hotel1Price || '',
      hotel2Name: leadData.hotel2Name || '',
      hotel2Price: leadData.hotel2Price || '',
      hotel3Name: leadData.hotel3Name || '',
      hotel3Price: leadData.hotel3Price || '',
      vendor1Name: leadData.vendor1Name || '',
      vendor1Type: leadData.vendor1Type || 'DMC',
      vendor1Price: leadData.vendor1Price || '',
      vendor2Name: leadData.vendor2Name || '',
      vendor2Type: leadData.vendor2Type || 'DMC',
      vendor2Price: leadData.vendor2Price || '',
      vendor3Name: leadData.vendor3Name || '',
      vendor3Type: leadData.vendor3Type || 'DMC',
      vendor3Price: leadData.vendor3Price || '',
      flightInternationalName: leadData.flightInternationalName || '',
      flightInternationalPrice: leadData.flightInternationalPrice || '',
      flightDomesticName: leadData.flightDomesticName || '',
      flightDomesticPrice: leadData.flightDomesticPrice || '',
      flightIntercityName: leadData.flightIntercityName || '',
      flightIntercityPrice: leadData.flightIntercityPrice || '',
      customerPayment: leadData.customerPayment || '',
      vendorPayment: leadData.vendorPayment || ''
    }));
    setEditMode(true);
    setEditingId(lookupId);
    setEditingRowIndex(leadData.rowIndex || rowIndex || null);
    setStatus('Edit mode enabled. Update the fields and click Update Lead.');
  };

  useEffect(() => {
    if (!leadEditRequest || !leadEditRequest.id) return;
    loadLeadIntoForm(leadEditRequest.id, leadEditRequest.rowIndex);
    if (typeof onLeadEditRequestHandled === 'function') {
      onLeadEditRequestHandled();
    }
  }, [leadEditRequest, onLeadEditRequestHandled]);

  useEffect(() => {
    if (!baLeadPrefillRequest || !baLeadPrefillRequest.sourceLeadId) return;

    setEditMode(false);
    setEditingId('');
    setEditingRowIndex(null);
    setForm((prev) => ({
      ...prev,
      baSourceLeadId: baLeadPrefillRequest.sourceLeadId || '',
      baLeadRowIndex: baLeadPrefillRequest.rowIndex || '',
      customerName: baLeadPrefillRequest.customerName || '',
      mobileNo: normalizePhoneDigits(baLeadPrefillRequest.phone),
      emailId: baLeadPrefillRequest.email || '',
      visitDate: toInputDateValue(baLeadPrefillRequest.visitingDate),
      visitDestination: baLeadPrefillRequest.visitingLocation || '',
      noOfTravelers: baLeadPrefillRequest.numberOfPeople || '',
      leadSource: 'BA Portal',
      budget: baLeadPrefillRequest.clientBudget || '',
      status: baLeadPrefillRequest.status || 'New',
      assignedTo: '',
      remarks: baLeadPrefillRequest.remarks || '',
      lastContact: '',
      nextFollowUp: '',
      hotel1Name: '',
      hotel1Price: '',
      hotel2Name: '',
      hotel2Price: '',
      hotel3Name: '',
      hotel3Price: '',
      vendor1Name: '',
      vendor1Type: 'DMC',
      vendor1Price: '',
      vendor2Name: '',
      vendor2Type: 'DMC',
      vendor2Price: '',
      vendor3Name: '',
      vendor3Type: 'DMC',
      vendor3Price: '',
      flightInternationalName: '',
      flightInternationalPrice: '',
      flightDomesticName: '',
      flightDomesticPrice: '',
      flightIntercityName: '',
      flightIntercityPrice: '',
      customerPayment: '',
      vendorPayment: ''
    }));
    setStatus(`BA lead ${baLeadPrefillRequest.sourceLeadId} loaded into Lead Submission form.`);

    if (typeof onBALeadPrefillHandled === 'function') {
      onBALeadPrefillHandled();
    }
  }, [baLeadPrefillRequest, onBALeadPrefillHandled]);

  const handleCancelEdit = () => {
    setEditMode(false);
    setEditingId('');
    setEditingRowIndex(null);
    setForm(initialForm);
    setStatus('Edit mode cancelled.');
  };

  const handleSendWhatsApp = async () => {
    const validationError = validateLeadForm({ requirePhone: true });
    if (validationError) {
      setStatus(validationError);
      return;
    }

    const message = generateWhatsAppMessage('lead', {
      customerName: form.customerName,
      destination: form.visitDestination,
      startDate: form.visitDate,
      endDate: form.nextFollowUp,
      totalCost
    });
    // Log to Google Sheets
    await apiFetch('/api/leads/whatsapp-log', {
      method: 'POST',
      body: JSON.stringify({ ...form, totalCost, messageType: 'whatsapp' })
    }).catch(() => {});
    openWhatsApp(form.mobileNo, message);
  };

  const inputClass = 'w-full rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm focus:border-[#00a693] focus:outline-none focus:ring-2 focus:ring-[#00a693]/20';

  return (
    <div className="rounded-2xl bg-white p-6 shadow-xl">
      <h2 className="text-xl font-semibold text-slate-900">Lead Management</h2>
      <p className="mt-1 text-sm text-slate-500">Capture customer details and append row-wise data to the Leads sheet format.</p>
      {form.baSourceLeadId && (
        <div className="mt-4 rounded-2xl border border-[#00a693] bg-[#e6f7f4] px-4 py-3 text-sm text-[#0b566f]">
          BA lead <strong>{form.baSourceLeadId}</strong> is loaded in this form. Once you save it as a new ERP lead, the BA row will be marked as imported.
        </div>
      )}

      <div className="mt-6 grid grid-cols-1 gap-4 md:grid-cols-2">
        <div className="form-group">
          <label htmlFor="customerName">Customer Name</label>
          <input id="customerName" name="customerName" className={inputClass} value={form.customerName} onChange={(e) => updateField('customerName', e.target.value)} />
        </div>
        <div className="form-group">
          <label htmlFor="mobileNo">Mobile</label>
          <input id="mobileNo" name="mobileNo" className={inputClass} placeholder="10 digit mobile" value={form.mobileNo} onChange={(e) => updateField('mobileNo', e.target.value.replace(/\D/g, '').slice(0, 10))} />
        </div>
        <div className="form-group">
          <label htmlFor="emailId">Email</label>
          <input id="emailId" name="emailId" type="email" className={inputClass} value={form.emailId} onChange={(e) => updateField('emailId', e.target.value)} />
        </div>
        <div className="form-group">
          <label htmlFor="visitDate">Visit Date</label>
          <input id="visitDate" name="visitDate" type="date" className={inputClass} value={form.visitDate} onChange={(e) => updateField('visitDate', e.target.value)} />
        </div>
        <div className="form-group">
          <label htmlFor="visitDestination">Visit Destination</label>
          <input id="visitDestination" name="visitDestination" className={inputClass} value={form.visitDestination} onChange={(e) => updateField('visitDestination', e.target.value)} />
        </div>
        <div className="form-group">
          <label htmlFor="noOfTravelers">No. of Travelers</label>
          <input id="noOfTravelers" name="noOfTravelers" type="number" className={inputClass} value={form.noOfTravelers} onChange={(e) => updateField('noOfTravelers', e.target.value)} />
        </div>
        <div className="form-group">
          <label htmlFor="leadSource">Lead Source</label>
          <select id="leadSource" name="leadSource" className={inputClass} value={form.leadSource} onChange={(e) => updateField('leadSource', e.target.value)}>
            <option value="Website">Website</option>
            <option value="Instagram">Instagram</option>
            <option value="Facebook">Facebook</option>
            <option value="WhatsApp">WhatsApp</option>
            <option value="Reference">Reference</option>
            <option value="Walk-in">Walk-in</option>
            <option value="Other">Other</option>
          </select>
        </div>
        <div className="form-group">
          <label htmlFor="budget">Budget</label>
          <input id="budget" name="budget" type="number" className={inputClass} value={form.budget} onChange={(e) => updateField('budget', e.target.value)} />
        </div>
        <div className="form-group">
          <label htmlFor="status">Status</label>
          <select id="status" name="status" className={inputClass} value={form.status} onChange={(e) => updateField('status', e.target.value)}>
            {LEAD_STATUS_OPTIONS.map((option) => (
              <option key={option} value={option}>{option}</option>
            ))}
          </select>
        </div>
        <div className="form-group">
          <label htmlFor="assignedTo">Assigned To</label>
          <input id="assignedTo" name="assignedTo" className={inputClass} value={form.assignedTo} onChange={(e) => updateField('assignedTo', e.target.value)} />
        </div>
        <div className="form-group">
          <label htmlFor="lastContact">Last Contact</label>
          <input id="lastContact" name="lastContact" type="date" className={inputClass} value={form.lastContact} onChange={(e) => updateField('lastContact', e.target.value)} />
        </div>
        <div className="form-group">
          <label htmlFor="nextFollowUp">Next Follow-up</label>
          <input id="nextFollowUp" name="nextFollowUp" type="date" className={inputClass} value={form.nextFollowUp} onChange={(e) => updateField('nextFollowUp', e.target.value)} />
        </div>
      </div>

      <div className="mt-4">
        <label htmlFor="remarks" className="mb-2 block text-sm font-medium text-slate-700">Remarks</label>
        <textarea id="remarks" name="remarks" className={`${inputClass} min-h-[120px]`} value={form.remarks} onChange={(e) => updateField('remarks', e.target.value)} />
      </div>

      <div className="mt-6 rounded-2xl bg-[#f4fbfa] p-4">
        <h4 className="text-sm font-semibold uppercase tracking-wide text-[#008574]">Hotels Details</h4>
        <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-3">
          {hotelFields.map((field) => (
            <div key={field.nameKey} className="form-group">
              <label htmlFor={field.nameKey}>{field.label} Name</label>
              <input id={field.nameKey} name={field.nameKey} className={inputClass} value={form[field.nameKey]} onChange={(e) => updateField(field.nameKey, e.target.value)} />
              <label htmlFor={field.priceKey} className="mt-2 block text-xs font-semibold text-slate-600">{field.label} Price</label>
              <input id={field.priceKey} name={field.priceKey} type="number" className={inputClass} value={form[field.priceKey]} onChange={(e) => updateField(field.priceKey, e.target.value)} />
            </div>
          ))}
        </div>
      </div>

      <div className="mt-4 rounded-2xl bg-[#f4fbfa] p-4">
        <h4 className="text-sm font-semibold uppercase tracking-wide text-[#008574]">Vendor Details</h4>
        <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-3">
          {vendorFields.map((field) => (
            <div key={field.nameKey} className="form-group">
              <label htmlFor={field.nameKey}>{field.label} Name</label>
              <input id={field.nameKey} name={field.nameKey} className={inputClass} value={form[field.nameKey]} onChange={(e) => updateField(field.nameKey, e.target.value)} />
              <label htmlFor={field.typeKey} className="mt-2 block text-xs font-semibold text-slate-600">{field.label} Type</label>
              <select id={field.typeKey} name={field.typeKey} className={inputClass} value={form[field.typeKey]} onChange={(e) => updateField(field.typeKey, e.target.value)}>
                <option value="DMC">DMC</option>
                <option value="Hotel">Hotel</option>
                <option value="Transport">Transport</option>
                <option value="Flight">Flight</option>
                <option value="Activity">Activity</option>
                <option value="Other">Other</option>
              </select>
              <label htmlFor={field.priceKey} className="mt-2 block text-xs font-semibold text-slate-600">{field.label} Price</label>
              <input id={field.priceKey} name={field.priceKey} type="number" className={inputClass} value={form[field.priceKey]} onChange={(e) => updateField(field.priceKey, e.target.value)} />
            </div>
          ))}
        </div>
      </div>

      <div className="mt-4 rounded-2xl bg-[#f4fbfa] p-4">
        <h4 className="text-sm font-semibold uppercase tracking-wide text-[#008574]">Flights Details</h4>
        <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-3">
          {flightFields.map((field) => (
            <div key={field.nameKey} className="form-group">
              <label htmlFor={field.nameKey}>{field.label} Name</label>
              <input id={field.nameKey} name={field.nameKey} className={inputClass} value={form[field.nameKey]} onChange={(e) => updateField(field.nameKey, e.target.value)} />
              <label htmlFor={field.priceKey} className="mt-2 block text-xs font-semibold text-slate-600">{field.label} Price</label>
              <input id={field.priceKey} name={field.priceKey} type="number" className={inputClass} value={form[field.priceKey]} onChange={(e) => updateField(field.priceKey, e.target.value)} />
            </div>
          ))}
        </div>
      </div>

      <div className="mt-4 rounded-2xl bg-[#f4fbfa] p-4">
        <h4 className="text-sm font-semibold uppercase tracking-wide text-[#008574]">Payment Details</h4>
        <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-2">
          <div className="form-group">
            <label htmlFor="customerPayment">Customer Payment</label>
            <input id="customerPayment" name="customerPayment" type="number" className={inputClass} value={form.customerPayment} onChange={(e) => updateField('customerPayment', e.target.value)} />
          </div>
          <div className="form-group">
            <label htmlFor="vendorPayment">Vendor Payment</label>
            <input id="vendorPayment" name="vendorPayment" type="number" className={inputClass} value={form.vendorPayment} onChange={(e) => updateField('vendorPayment', e.target.value)} />
          </div>
          <div className="form-group">
            <label htmlFor="paymentGap">Payment Gap</label>
            <input id="paymentGap" name="paymentGap" className={inputClass} value={paymentGap} readOnly />
          </div>
        </div>
      </div>

      <div className="mt-6 rounded-2xl border-2 border-[#00a693] bg-gradient-to-r from-[#e6f7f4] to-[#f5fffd] p-5 shadow-sm">
        <p className="text-sm font-semibold uppercase tracking-wide text-[#007768]">Total Summary</p>
        <div className="mt-3">
          <label htmlFor="totalCost" className="mb-1 block text-xs font-semibold uppercase tracking-wide text-[#007768]">Total Cost</label>
          <input id="totalCost" name="totalCost" className={`${inputClass} border-[#00a693] bg-white text-lg font-bold text-[#007768]`} value={totalCost} readOnly />
        </div>
        <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <div className="rounded-xl bg-white p-3">
            <p className="text-xs text-slate-500">Hotels Total</p>
            <p className="text-lg font-semibold text-slate-900">INR {hotelTotal.toLocaleString('en-IN')}</p>
          </div>
          <div className="rounded-xl bg-white p-3">
            <p className="text-xs text-slate-500">Vendors Total</p>
            <p className="text-lg font-semibold text-slate-900">INR {vendorTotal.toLocaleString('en-IN')}</p>
          </div>
          <div className="rounded-xl bg-white p-3">
            <p className="text-xs text-slate-500">Flights Total</p>
            <p className="text-lg font-semibold text-slate-900">INR {flightsTotal.toLocaleString('en-IN')}</p>
          </div>
          <div className="rounded-xl border border-[#00a693] bg-[#00a693] p-3">
            <p className="text-xs text-white/85">Final Total Cost</p>
            <p className="text-2xl font-extrabold tracking-tight text-white">INR {totalCost.toLocaleString('en-IN')}</p>
          </div>
        </div>
      </div>

      <div className="mt-6 flex flex-wrap items-center gap-3">
        <button className="h-12 rounded-xl bg-[#00a693] px-5 text-sm font-semibold text-white hover:bg-[#008a77] transition-colors" type="button" onClick={handleSubmit}>{editMode ? 'Update Lead' : 'Save Lead'}</button>
        {editMode && <button className="h-12 rounded-xl border border-slate-300 px-5 text-sm font-semibold text-slate-700 hover:bg-slate-100 transition-colors" type="button" onClick={handleCancelEdit}>Cancel Edit</button>}
        <button className="h-12 rounded-xl border-2 border-[#25D366] bg-white px-5 text-sm font-semibold text-[#25D366] hover:bg-[#f0f0f0] transition-colors flex items-center gap-2 min-h-[44px]" type="button" onClick={handleSendWhatsApp}>📱 Send via WhatsApp</button>
        {status && <span className="text-sm text-slate-600">{status}</span>}
      </div>
    </div>
  );
}

function LeadEditSection({ onEditLead, onEmailToGuest }) {
  const [status, setStatus] = useState('');
  const [leads, setLeads] = useState([]);
  const [isLeadsLoading, setIsLeadsLoading] = useState(false);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('All');
  const [assignedToFilter, setAssignedToFilter] = useState('All');
  const [assignedToOptions, setAssignedToOptions] = useState(['All']);
  const [isExportOpen, setIsExportOpen] = useState(false);
  const [selectedExportColumns, setSelectedExportColumns] = useState(LEAD_EXPORT_COLUMNS.map((column) => column.key));

  const fetchRecentLeads = async () => {
    setIsLeadsLoading(true);
    setStatus('');
    const result = await apiFetch('/api/leads?limit=40');
    if (result.ok) {
      setLeads(Array.isArray(result.data.data) ? result.data.data : []);
      const nextAssignedToOptions = Array.isArray(result.data.meta?.assignedToOptions)
        ? ['All', ...result.data.meta.assignedToOptions]
        : ['All'];
      setAssignedToOptions(nextAssignedToOptions);
    } else {
      setStatus(result.data.message || 'Failed to load leads');
    }
    setIsLeadsLoading(false);
  };

  useEffect(() => {
    fetchRecentLeads();
  }, []);

  const formatUpdatedOn = (value) => {
    const raw = String(value || '').trim();
    if (!raw) return '-';
    const parsed = new Date(raw);
    if (Number.isNaN(parsed.getTime())) return raw;
    return parsed.toLocaleString('en-IN', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });
  };

  const filteredLeads = useMemo(() => {
    const term = search.trim().toLowerCase();
    return leads.filter((lead) => {
      const matchesStatus = statusFilter === 'All' || (lead.status || 'New') === statusFilter;
      const matchesAssignedTo = assignedToFilter === 'All' || (lead.assignedTo || 'Unassigned') === assignedToFilter;
      if (!matchesStatus || !matchesAssignedTo) return false;

      const haystack = [
        lead.customerName,
        lead.mobileNo,
        lead.emailId,
        lead.visitDestination,
        lead.status,
        lead.updatedBy
      ]
        .map((item) => String(item || '').toLowerCase())
        .join(' ');
      return !term || haystack.includes(term);
    });
  }, [leads, search, statusFilter, assignedToFilter]);

  const statusOptions = useMemo(() => {
    return ['All', ...LEAD_STATUS_OPTIONS];
  }, []);

  const handleDeleteLead = async (lead) => {
    const lookupId = lead && (lead.id || lead.mobileNo || lead.emailId);
    if (!lookupId || !lead.rowIndex) {
      setStatus('Unable to delete this lead. Missing row reference.');
      return;
    }

    const label = lead.customerName || lead.emailId || lead.mobileNo || 'this lead';
    const shouldDelete = window.confirm(`Delete ${label}? This action cannot be undone.`);
    if (!shouldDelete) return;

    setStatus('Deleting lead...');
    const result = await apiFetch(`/api/leads/${encodeURIComponent(lookupId)}?rowIndex=${lead.rowIndex}`, {
      method: 'DELETE'
    });

    if (result.ok) {
      await fetchRecentLeads();
      setStatus('Lead deleted successfully.');
      return;
    }

    setStatus(result.data.message || 'Failed to delete lead');
  };

  const toggleExportColumn = (key) => {
    setSelectedExportColumns((prev) => (
      prev.includes(key) ? prev.filter((item) => item !== key) : [...prev, key]
    ));
  };

  const handleExportLeads = () => {
    const selectedColumns = LEAD_EXPORT_COLUMNS.filter((column) => selectedExportColumns.includes(column.key));
    if (!selectedColumns.length) {
      setStatus('Select at least one column to export leads.');
      return;
    }
    if (!filteredLeads.length) {
      setStatus('No leads available for export.');
      return;
    }

    downloadCsvFile('offbeattrips-leads-export.csv', filteredLeads, selectedColumns);
    setStatus(`Exported ${filteredLeads.length} lead record(s).`);
    setIsExportOpen(false);
  };

  return (
    <div className="rounded-2xl bg-white p-6 shadow-xl overflow-visible lg:p-7">
      <h2 className="text-xl font-semibold text-slate-900">Edit & Update Leads</h2>
      <p className="mt-1 text-sm text-slate-500">Select a lead, then it will open in Lead Submission form for editing.</p>

      <div className="mt-6 rounded-2xl border border-slate-200 bg-slate-50 p-4 min-w-0">
        <div className="mb-3 flex items-center justify-between gap-2">
          <h4 className="text-sm font-semibold uppercase tracking-wide text-[#008574]">Recent Leads</h4>
          <div className="flex flex-wrap gap-2">
            <button className="rounded-lg border border-slate-300 px-3 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-100" type="button" onClick={() => setIsExportOpen((prev) => !prev)}>
              {isExportOpen ? 'Hide Export' : 'Export'}
            </button>
            <button className="rounded-lg border border-slate-300 px-3 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-100" type="button" onClick={fetchRecentLeads}>Refresh</button>
          </div>
        </div>
        <div className="mb-3 flex flex-col gap-3 xl:flex-row xl:flex-wrap xl:items-center">
          <input
            className="w-full min-w-0 rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm focus:border-[#00a693] focus:outline-none focus:ring-2 focus:ring-[#00a693]/20 xl:min-w-[320px] xl:flex-1"
            placeholder="Search by name, mobile, email, destination..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
          <select
            className="w-full rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm focus:border-[#00a693] focus:outline-none focus:ring-2 focus:ring-[#00a693]/20 xl:w-[180px] xl:flex-none"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
          >
            {statusOptions.map((option) => (
              <option key={option} value={option}>
                {option === 'All' ? 'All Statuses' : option}
              </option>
            ))}
          </select>
          <select
            className="w-full rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm focus:border-[#00a693] focus:outline-none focus:ring-2 focus:ring-[#00a693]/20 xl:w-[180px] xl:flex-none"
            value={assignedToFilter}
            onChange={(e) => setAssignedToFilter(e.target.value)}
          >
            {assignedToOptions.map((option) => (
              <option key={option} value={option}>
                {option === 'All' ? 'All Owners' : option}
              </option>
            ))}
          </select>
          <span className="text-xs font-semibold text-slate-600 xl:flex-none">Showing {filteredLeads.length} / {leads.length}</span>
          <span className="text-xs text-slate-500 xl:flex-none">Tap Edit to open in Lead Submission</span>
        </div>
        <div className="w-full max-w-full overflow-x-auto">
          <table className="w-full min-w-[760px] text-sm">
            <thead>
              <tr className="text-left text-slate-600">
                <th className="px-3 py-2">Customer</th>
                <th className="px-3 py-2">Mobile</th>
                <th className="px-3 py-2">Email</th>
                <th className="px-3 py-2">Destination</th>
                <th className="px-3 py-2">Status</th>
                <th className="px-3 py-2">Action</th>
                <th className="px-3 py-2">Edited By</th>
                <th className="px-3 py-2">Edited On</th>
              </tr>
            </thead>
            <tbody>
              {isLeadsLoading ? (
                <tr>
                  <td className="px-3 py-3 text-slate-500" colSpan="8">Loading leads...</td>
                </tr>
              ) : filteredLeads.length === 0 ? (
                <tr>
                  <td className="px-3 py-3 text-slate-500" colSpan="8">No leads found for this search.</td>
                </tr>
              ) : (
                filteredLeads.map((lead) => (
                  <tr key={`${lead.rowIndex}-${lead.id || lead.mobileNo || lead.emailId}`} className="border-t border-slate-200">
                    <td className="px-3 py-2 text-slate-900">{lead.customerName || '-'}</td>
                    <td className="px-3 py-2 text-slate-700">{lead.mobileNo || '-'}</td>
                    <td className="px-3 py-2 text-slate-700">{lead.emailId || '-'}</td>
                    <td className="px-3 py-2 text-slate-700">{lead.visitDestination || '-'}</td>
                    <td className="px-3 py-2 text-slate-700">{lead.status || '-'}</td>
                    <td className="px-3 py-2">
                      <div className="flex items-center gap-2">
                        <button
                          className="rounded-lg bg-[#00a693] px-3 py-1 text-xs font-semibold text-white hover:bg-[#008a77]"
                          type="button"
                          onClick={() => onEditLead(lead)}
                        >
                          Edit
                        </button>
                        <button
                          className="rounded-lg bg-[#0d9488] px-3 py-1 text-xs font-semibold text-white hover:bg-[#0f766e]"
                          type="button"
                          onClick={() => onEmailToGuest && onEmailToGuest(lead)}
                          title="Email to Guest"
                        >
                        Email
                        </button>
                        <button
                          className="rounded-lg bg-[#dc2626] px-3 py-1 text-xs font-semibold text-white hover:bg-[#b91c1c]"
                          type="button"
                          onClick={() => handleDeleteLead(lead)}
                          title="Delete Lead"
                        >
                          Delete
                        </button>
                      </div>
                    </td>
                    <td className="px-3 py-2 text-slate-700">{lead.updatedBy || '-'}</td>
                    <td className="px-3 py-2 text-slate-700">{formatUpdatedOn(lead.lastUpdateDate)}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
        {isExportOpen && (
          <ExportColumnPicker
            title="Lead Export"
            columns={LEAD_EXPORT_COLUMNS}
            selectedColumns={selectedExportColumns}
            onToggle={toggleExportColumn}
            onSelectAll={() => setSelectedExportColumns(LEAD_EXPORT_COLUMNS.map((column) => column.key))}
            onUnselectAll={() => setSelectedExportColumns([])}
            onExport={handleExportLeads}
            exportLabel="Download CSV"
            onClose={() => setIsExportOpen(false)}
          />
        )}
        {status && <p className="mt-3 text-sm text-slate-600">{status}</p>}
      </div>
    </div>
  );
}

function BALeadsSection({ onCreateLeadFromBA }) {
  const [status, setStatus] = useState('');
  const [leads, setLeads] = useState([]);
  const [deletingRowIndex, setDeletingRowIndex] = useState(null);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('All');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [isSyncing, setIsSyncing] = useState(false);
  const [syncMeta, setSyncMeta] = useState(null);
  const [isExportOpen, setIsExportOpen] = useState(false);
  const [selectedExportColumns, setSelectedExportColumns] = useState(BA_LEADS_EXPORT_COLUMNS.map((column) => column.key));

  const buildQuery = (includeLimit = true) => {
    const params = new URLSearchParams();
    if (search.trim()) params.set('search', search.trim());
    if (statusFilter !== 'All') params.set('status', statusFilter);
    if (dateFrom) params.set('dateFrom', dateFrom);
    if (dateTo) params.set('dateTo', dateTo);
    if (includeLimit) params.set('limit', '200');
    return params.toString();
  };

  const fetchSyncStatus = async () => {
    const result = await apiFetch('/api/ba-leads/sync/status');
    if (result.ok) {
      const nextSyncMeta = result.data.data || null;
      setSyncMeta(nextSyncMeta);
      setIsSyncing(Boolean(nextSyncMeta && nextSyncMeta.inProgress));
      return nextSyncMeta;
    }
    return null;
  };

  const fetchBALeads = async ({ silent = false } = {}) => {
    if (!silent) {
      setIsLoading(true);
      setStatus('');
    }

    const query = buildQuery(true);
    const endpoint = query ? `/api/ba-leads?${query}` : '/api/ba-leads';
    const result = await apiFetch(endpoint);

    if (result.ok) {
      setLeads(Array.isArray(result.data.data) ? result.data.data : []);
      setSyncMeta(result.data.meta?.sync || null);
      setIsSyncing(Boolean(result.data.meta?.sync?.inProgress));
    } else if (!silent) {
      setStatus(result.data.message || 'Failed to load BA leads');
    }

    if (!silent) {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchBALeads();
  }, []);

  useEffect(() => {
    fetchSyncStatus();
  }, []);

  useEffect(() => {
    if (!isSyncing) return undefined;

    const timer = setInterval(async () => {
      const nextSyncMeta = await fetchSyncStatus();
      if (nextSyncMeta && !nextSyncMeta.inProgress) {
        setIsSyncing(false);
        fetchBALeads({ silent: true });
      }
    }, 3000);

    return () => clearInterval(timer);
  }, [isSyncing]);

  const handleRefresh = async () => {
    await Promise.all([fetchBALeads(), fetchSyncStatus()]);
  };

  const handleStartSync = async () => {
    setStatus('Starting BA sync...');
    const result = await apiFetch('/api/ba-leads/sync', { method: 'POST' });
    if (result.ok) {
      setSyncMeta(result.data.sync || null);
      setIsSyncing(Boolean(result.data.sync?.inProgress) || !result.data.queued);
      setStatus(result.data.message || 'BA sync started.');
      fetchSyncStatus();
      return;
    }

    setStatus(result.data.message || 'Failed to start BA sync');
  };

  const handleDeleteBALead = async (lead) => {
    if (!lead) return;

    const label = lead.customerName || lead.sourceLeadId || 'this lead';
    const confirmed = window.confirm(`Delete ${label} from BALeads sheet?`);
    if (!confirmed) return;

    setDeletingRowIndex(lead.rowIndex || null);
    const encodedId = encodeURIComponent(String(lead.sourceLeadId || ''));
    const endpoint = `/api/ba-leads/${encodedId}?rowIndex=${encodeURIComponent(String(lead.rowIndex || ''))}`;
    const result = await apiFetch(endpoint, { method: 'DELETE' });

    if (result.ok) {
      setLeads((prev) => prev.filter((item) => item.rowIndex !== lead.rowIndex));
      setStatus('BA lead deleted from sheet.');
    } else {
      setStatus(result.data.message || 'Failed to delete BA lead');
    }

    setDeletingRowIndex(null);
  };

  const filteredLeads = useMemo(() => {
    const term = search.trim().toLowerCase();
    return leads.filter((lead) => {
      const matchesStatus = statusFilter === 'All' || (lead.status || '').toLowerCase() === statusFilter.toLowerCase();
      const matchesFrom = !dateFrom || (lead.createdAt && lead.createdAt.slice(0, 10) >= dateFrom);
      const matchesTo = !dateTo || (lead.createdAt && lead.createdAt.slice(0, 10) <= dateTo);

      if (!matchesStatus || !matchesFrom || !matchesTo) return false;

      if (!term) return true;
      const haystack = [
        lead.sourceLeadId,
        lead.customerName,
        lead.phone,
        lead.email,
        lead.visitingLocation,
        lead.currentLocation,
        lead.remarks,
        lead.packageType
      ].map((item) => String(item || '').toLowerCase()).join(' ');

      return haystack.includes(term);
    });
  }, [leads, search, statusFilter, dateFrom, dateTo]);

  const statusOptions = useMemo(() => {
    const values = Array.from(new Set(leads.map((lead) => String(lead.status || '').trim()).filter(Boolean)));
    return ['All', ...values.sort((a, b) => a.localeCompare(b))];
  }, [leads]);

  const toggleExportColumn = (key) => {
    setSelectedExportColumns((prev) => (
      prev.includes(key) ? prev.filter((item) => item !== key) : [...prev, key]
    ));
  };

  const handleExport = () => {
    const columns = BA_LEADS_EXPORT_COLUMNS.filter((column) => selectedExportColumns.includes(column.key));
    if (!columns.length) {
      setStatus('Select at least one BA lead column to export.');
      return;
    }
    if (!filteredLeads.length) {
      setStatus('No BA leads available for export.');
      return;
    }

    downloadCsvFile('offbeattrips-ba-leads.csv', filteredLeads, columns);
    setStatus(`Exported ${filteredLeads.length} BA lead record(s).`);
    setIsExportOpen(false);
  };

  return (
    <div className="rounded-2xl bg-white p-6 shadow-xl overflow-visible lg:p-7">
      <div className="flex flex-col gap-3 md:flex-row md:items-start md:justify-between">
        <div>
          <h2 className="text-xl font-semibold text-slate-900">BA Leads Management</h2>
          <p className="mt-1 text-sm text-slate-500">Read associate portal leads from Azure SQL, review them, and push any row into Lead Submission.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button className="rounded-lg border border-slate-300 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100" type="button" onClick={() => setIsExportOpen((prev) => !prev)}>
            {isExportOpen ? 'Hide Export' : 'Export'}
          </button>
          <button className="rounded-lg border border-slate-300 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100" type="button" onClick={handleRefresh}>
            Refresh
          </button>
          <button
            className="rounded-lg bg-[#00a693] px-3 py-2 text-xs font-semibold text-white hover:bg-[#008a77] disabled:cursor-not-allowed disabled:opacity-70"
            type="button"
            onClick={handleStartSync}
            disabled={isSyncing || !syncMeta?.configured}
            title={syncMeta?.configured ? 'Fetch new BA leads from Azure SQL' : 'Configure Azure SQL and Google Sheets environment variables first'}
          >
            {isSyncing ? 'Syncing...' : 'Sync from BA Portal'}
          </button>
        </div>
      </div>

      <div className="mt-5 grid grid-cols-1 gap-3 xl:grid-cols-[minmax(0,1fr)_220px_170px_170px]">
        <input
          className="w-full min-w-0 rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm focus:border-[#00a693] focus:outline-none focus:ring-2 focus:ring-[#00a693]/20"
          placeholder="Search by lead id, customer, phone, email, destination..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
        <select
          className="w-full rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm focus:border-[#00a693] focus:outline-none focus:ring-2 focus:ring-[#00a693]/20"
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
        >
          {statusOptions.map((option) => (
            <option key={option} value={option}>
              {option === 'All' ? 'All Statuses' : option}
            </option>
          ))}
        </select>
        <input
          type="date"
          className="w-full rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm focus:border-[#00a693] focus:outline-none focus:ring-2 focus:ring-[#00a693]/20"
          value={dateFrom}
          onChange={(e) => setDateFrom(e.target.value)}
        />
        <input
          type="date"
          className="w-full rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm focus:border-[#00a693] focus:outline-none focus:ring-2 focus:ring-[#00a693]/20"
          value={dateTo}
          onChange={(e) => setDateTo(e.target.value)}
        />
      </div>

      <div className="mt-4 grid grid-cols-1 gap-3 lg:grid-cols-4">
        <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4">
          <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Sync Status</p>
          <p className="mt-2 text-lg font-semibold text-slate-900">{syncMeta?.inProgress ? 'Running' : 'Idle'}</p>
          <p className="mt-1 text-xs text-slate-500">Configured: {syncMeta?.configured ? 'Yes' : 'No'}</p>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4">
          <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Last Success</p>
          <p className="mt-2 text-sm font-semibold text-slate-900">{formatDateTimeLabel(syncMeta?.lastSuccessAt)}</p>
          <p className="mt-1 text-xs text-slate-500">Run count: {syncMeta?.runCount || 0}</p>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4">
          <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Sync Output</p>
          <p className="mt-2 text-sm font-semibold text-slate-900">Inserted {syncMeta?.insertedCount || 0}</p>
          <p className="mt-1 text-xs text-slate-500">Skipped {syncMeta?.skippedCount || 0} from {syncMeta?.totalFetched || 0}</p>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4">
          <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Sheet Tab</p>
          <p className="mt-2 text-sm font-semibold text-slate-900">{syncMeta?.tabName || 'BALeads'}</p>
          <p className="mt-1 text-xs text-red-500">{syncMeta?.lastError || 'No sync errors reported'}</p>
        </div>
      </div>

      <div className="mt-6 rounded-2xl border border-slate-200 bg-slate-50 p-4 min-w-0">
        <div className="mb-3 flex items-center justify-between gap-3">
          <h4 className="text-sm font-semibold uppercase tracking-wide text-[#008574]">Synced BA Leads</h4>
          <span className="text-xs font-semibold text-slate-600">Showing {filteredLeads.length} / {leads.length}</span>
        </div>

        <div className="w-full max-w-full overflow-x-auto">
          <table className="w-full min-w-[1220px] text-sm">
            <thead>
              <tr className="text-left text-slate-600">
                <th className="px-3 py-2">Lead ID</th>
                <th className="px-3 py-2">Customer</th>
                <th className="px-3 py-2">Phone</th>
                <th className="px-3 py-2">Email</th>
                <th className="px-3 py-2">Destination</th>
                <th className="px-3 py-2">Travelers</th>
                <th className="px-3 py-2">Budget</th>
                <th className="px-3 py-2">Status</th>
                <th className="px-3 py-2">ERP Import</th>
                <th className="px-3 py-2">Created</th>
                <th className="px-3 py-2">Action</th>
              </tr>
            </thead>
            <tbody>
              {isLoading ? (
                <tr>
                  <td className="px-3 py-3 text-slate-500" colSpan="11">Loading BA leads...</td>
                </tr>
              ) : filteredLeads.length === 0 ? (
                <tr>
                  <td className="px-3 py-3 text-slate-500" colSpan="11">No BA leads found for this filter.</td>
                </tr>
              ) : (
                filteredLeads.map((lead) => (
                  <tr key={`${lead.rowIndex}-${lead.sourceLeadId}`} className="border-t border-slate-200">
                    <td className="px-3 py-2 font-medium text-slate-900">{lead.sourceLeadId || '-'}</td>
                    <td className="px-3 py-2 text-slate-900">{lead.customerName || '-'}</td>
                    <td className="px-3 py-2 text-slate-700">{lead.phone || '-'}</td>
                    <td className="px-3 py-2 text-slate-700">{lead.email || '-'}</td>
                    <td className="px-3 py-2 text-slate-700">{lead.visitingLocation || '-'}</td>
                    <td className="px-3 py-2 text-slate-700">{lead.numberOfPeople || '-'}</td>
                    <td className="px-3 py-2 text-slate-700">{lead.clientBudget ? `INR ${Number(lead.clientBudget || 0).toLocaleString('en-IN')}` : '-'}</td>
                    <td className="px-3 py-2 text-slate-700">{lead.status || '-'}</td>
                    <td className="px-3 py-2 text-slate-700">
                      {String(lead.importedToErp || '').toLowerCase() === 'yes'
                        ? `Imported on ${formatDateTimeLabel(lead.importedAt)}`
                        : 'Pending'}
                    </td>
                    <td className="px-3 py-2 text-slate-700">{formatDateTimeLabel(lead.createdAt)}</td>
                    <td className="px-3 py-2">
                      <div className="flex flex-wrap gap-2">
                        <button
                          className="rounded-lg bg-[#00a693] px-3 py-1 text-xs font-semibold text-white hover:bg-[#008a77] disabled:cursor-not-allowed disabled:opacity-60"
                          type="button"
                          onClick={() => onCreateLeadFromBA(lead)}
                          disabled={String(lead.importedToErp || '').toLowerCase() === 'yes'}
                        >
                          {String(lead.importedToErp || '').toLowerCase() === 'yes' ? 'Already Imported' : 'Open in Lead Submission'}
                        </button>
                        <button
                          className="rounded-lg border border-red-200 bg-red-50 px-3 py-1 text-xs font-semibold text-red-700 hover:bg-red-100 disabled:cursor-not-allowed disabled:opacity-60"
                          type="button"
                          onClick={() => handleDeleteBALead(lead)}
                          disabled={deletingRowIndex === lead.rowIndex}
                        >
                          {deletingRowIndex === lead.rowIndex ? 'Deleting...' : 'Delete'}
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {isExportOpen && (
          <ExportColumnPicker
            title="BA Leads Export"
            columns={BA_LEADS_EXPORT_COLUMNS}
            selectedColumns={selectedExportColumns}
            onToggle={toggleExportColumn}
            onSelectAll={() => setSelectedExportColumns(BA_LEADS_EXPORT_COLUMNS.map((column) => column.key))}
            onUnselectAll={() => setSelectedExportColumns([])}
            onExport={handleExport}
            exportLabel="Download CSV"
            onClose={() => setIsExportOpen(false)}
          />
        )}

        {status && <p className="mt-3 text-sm text-slate-600">{status}</p>}
      </div>
    </div>
  );
}

function HistorySection() {
  const [status, setStatus] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [activeHistoryTab, setActiveHistoryTab] = useState('bookings');
  const [search, setSearch] = useState('');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [isExportOpen, setIsExportOpen] = useState(false);
  const [selectedBookingColumns, setSelectedBookingColumns] = useState(BOOKING_HISTORY_EXPORT_COLUMNS.map((column) => column.key));
  const [selectedVendorColumns, setSelectedVendorColumns] = useState(VENDOR_HISTORY_EXPORT_COLUMNS.map((column) => column.key));
  const [historyData, setHistoryData] = useState({
    bookings: [],
    vendorHistory: []
  });

  const fetchHistory = async () => {
    setIsLoading(true);
    setStatus('');
    const result = await apiFetch('/api/history?limit=100');
    if (result.ok) {
      setHistoryData({
        bookings: Array.isArray(result.data.data?.bookings) ? result.data.data.bookings : [],
        vendorHistory: Array.isArray(result.data.data?.vendorHistory) ? result.data.data.vendorHistory : []
      });
    } else {
      setStatus(result.data.message || 'Failed to load history');
    }
    setIsLoading(false);
  };

  useEffect(() => {
    fetchHistory();
  }, []);

  const formatDateTime = (value) => {
    const raw = String(value || '').trim();
    if (!raw) return '-';
    const parsed = new Date(raw);
    if (Number.isNaN(parsed.getTime())) return raw;
    return parsed.toLocaleString('en-IN', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });
  };

  const bookings = useMemo(() => {
    const term = search.trim().toLowerCase();
    return historyData.bookings.filter((entry) => {
      if ((dateFrom || dateTo) && !matchesDateRange(entry.timestamp, dateFrom, dateTo)) {
        return false;
      }
      if (!term) return true;
      const haystack = [
        entry.guestName,
        entry.recipient,
        entry.destination,
        entry.property,
        entry.type,
        entry.status,
        entry.adminEmail
      ].map((item) => String(item || '').toLowerCase()).join(' ');
      return haystack.includes(term);
    });
  }, [historyData.bookings, search, dateFrom, dateTo]);

  const vendorHistory = useMemo(() => {
    const term = search.trim().toLowerCase();
    return historyData.vendorHistory.filter((entry) => {
      if ((dateFrom || dateTo) && !matchesDateRange(entry.timestamp, dateFrom, dateTo)) {
        return false;
      }
      if (!term) return true;
      const haystack = [
        entry.recipient,
        entry.recipientName,
        entry.subject,
        entry.template,
        entry.destination,
        entry.property,
        entry.adminEmail,
        entry.status
      ].map((item) => String(item || '').toLowerCase()).join(' ');
      return haystack.includes(term);
    });
  }, [historyData.vendorHistory, search, dateFrom, dateTo]);

  const currentRows = activeHistoryTab === 'bookings' ? bookings : vendorHistory;
  const currentColumns = activeHistoryTab === 'bookings' ? BOOKING_HISTORY_EXPORT_COLUMNS : VENDOR_HISTORY_EXPORT_COLUMNS;
  const currentSelectedColumns = activeHistoryTab === 'bookings' ? selectedBookingColumns : selectedVendorColumns;

  const toggleHistoryExportColumn = (key) => {
    if (activeHistoryTab === 'bookings') {
      setSelectedBookingColumns((prev) => (
        prev.includes(key) ? prev.filter((item) => item !== key) : [...prev, key]
      ));
      return;
    }
    setSelectedVendorColumns((prev) => (
      prev.includes(key) ? prev.filter((item) => item !== key) : [...prev, key]
    ));
  };

  const handleExportHistory = () => {
    const selectedColumns = currentColumns.filter((column) => currentSelectedColumns.includes(column.key));
    if (!selectedColumns.length) {
      setStatus('Select at least one column to export history.');
      return;
    }
    if (!currentRows.length) {
      setStatus('No history records available for export.');
      return;
    }

    const filename = activeHistoryTab === 'bookings'
      ? 'offbeattrips-booking-history.csv'
      : 'offbeattrips-vendor-history.csv';
    downloadCsvFile(filename, currentRows, selectedColumns);
    setStatus(`Exported ${currentRows.length} ${activeHistoryTab === 'bookings' ? 'booking' : 'vendor'} record(s).`);
    setIsExportOpen(false);
  };

  const handleClearHistory = async () => {
    if (!dateFrom && !dateTo) {
      setStatus('Select a date range before clearing history.');
      return;
    }
    if (!currentRows.length) {
      setStatus('No records found in the selected date range.');
      return;
    }

    const shouldDelete = window.confirm(`Delete ${currentRows.length} ${activeHistoryTab === 'bookings' ? 'booking' : 'vendor'} record(s) from the selected date range? This cannot be undone.`);
    if (!shouldDelete) return;

    setStatus('Clearing history...');
    const result = await apiFetch('/api/history', {
      method: 'DELETE',
      body: JSON.stringify({
        type: activeHistoryTab,
        dateFrom,
        dateTo
      })
    });

    if (result.ok) {
      await fetchHistory();
      setStatus(result.data.message || 'History cleared successfully.');
      return;
    }

    setStatus(result.data.message || 'Failed to clear history');
  };

  return (
    <div className="rounded-2xl bg-white p-6 shadow-xl overflow-visible lg:p-7">
      <div className="flex flex-col gap-3 md:flex-row md:items-end md:justify-between">
        <div>
          <h2 className="text-xl font-semibold text-slate-900">History</h2>
          <p className="mt-1 text-sm text-slate-500">Bookings and vendor mails pulled from Google Sheets.</p>
        </div>
        <button className="rounded-lg border border-slate-300 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100" type="button" onClick={fetchHistory}>
          Refresh History
        </button>
      </div>

      <div className="mt-5 flex flex-col gap-3 xl:flex-row xl:flex-wrap xl:items-center">
        <input
          className="w-full min-w-0 rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm focus:border-[#00a693] focus:outline-none focus:ring-2 focus:ring-[#00a693]/20 xl:min-w-[320px] xl:flex-1"
          placeholder={activeHistoryTab === 'bookings' ? 'Search bookings by guest, recipient, destination...' : 'Search vendor history by recipient, subject, template...'}
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
        <input
          type="date"
          className="w-full rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm focus:border-[#00a693] focus:outline-none focus:ring-2 focus:ring-[#00a693]/20 xl:w-[170px] xl:flex-none"
          value={dateFrom}
          onChange={(e) => setDateFrom(e.target.value)}
        />
        <input
          type="date"
          className="w-full rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm focus:border-[#00a693] focus:outline-none focus:ring-2 focus:ring-[#00a693]/20 xl:w-[170px] xl:flex-none"
          value={dateTo}
          onChange={(e) => setDateTo(e.target.value)}
        />
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            className={`rounded-xl px-4 py-2 text-sm font-semibold ${activeHistoryTab === 'bookings' ? 'bg-[#e6f7f4] text-[#008574]' : 'border border-slate-200 text-slate-600'}`}
            onClick={() => setActiveHistoryTab('bookings')}
          >
            Bookings ({historyData.bookings.length})
          </button>
          <button
            type="button"
            className={`rounded-xl px-4 py-2 text-sm font-semibold ${activeHistoryTab === 'vendor' ? 'bg-[#e6f7f4] text-[#008574]' : 'border border-slate-200 text-slate-600'}`}
            onClick={() => setActiveHistoryTab('vendor')}
          >
            Vendor History ({historyData.vendorHistory.length})
          </button>
          <button
            type="button"
            className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-semibold text-slate-600"
            onClick={() => setIsExportOpen((prev) => !prev)}
          >
            {isExportOpen ? 'Hide Export' : 'Export'}
          </button>
          <button
            type="button"
            className="rounded-xl border border-red-200 px-4 py-2 text-sm font-semibold text-red-600 hover:bg-red-50"
            onClick={handleClearHistory}
          >
            Clear History
          </button>
        </div>
      </div>

      <div className="mt-6 rounded-2xl border border-slate-200 bg-slate-50 p-4 min-w-0">
        {activeHistoryTab === 'bookings' ? (
          <>
            <div className="mb-3 flex items-center justify-between gap-3">
              <h4 className="text-sm font-semibold uppercase tracking-wide text-[#008574]">Booking History</h4>
              <span className="text-xs font-semibold text-slate-600">Showing {bookings.length} / {historyData.bookings.length}</span>
            </div>
            <div className="w-full max-w-full overflow-x-auto">
              <table className="w-full min-w-[980px] text-sm">
                <thead>
                  <tr className="text-left text-slate-600">
                    <th className="px-3 py-2">Date</th>
                    <th className="px-3 py-2">Guest</th>
                    <th className="px-3 py-2">Type</th>
                    <th className="px-3 py-2">Recipient</th>
                    <th className="px-3 py-2">Destination / Property</th>
                    <th className="px-3 py-2">Travel</th>
                    <th className="px-3 py-2">Guests</th>
                    <th className="px-3 py-2">Total</th>
                    <th className="px-3 py-2">Status</th>
                    <th className="px-3 py-2">Admin</th>
                  </tr>
                </thead>
                <tbody>
                  {isLoading ? (
                    <tr>
                      <td className="px-3 py-3 text-slate-500" colSpan="10">Loading history...</td>
                    </tr>
                  ) : bookings.length === 0 ? (
                    <tr>
                      <td className="px-3 py-3 text-slate-500" colSpan="10">No booking history found.</td>
                    </tr>
                  ) : (
                    bookings.map((entry) => (
                      <tr key={`booking-${entry.rowIndex}`} className="border-t border-slate-200">
                        <td className="px-3 py-2 text-slate-700">{formatDateTime(entry.timestamp)}</td>
                        <td className="px-3 py-2 text-slate-900">{entry.guestName || '-'}</td>
                        <td className="px-3 py-2 text-slate-700">{entry.type || '-'}</td>
                        <td className="px-3 py-2 text-slate-700">{entry.recipient || '-'}</td>
                        <td className="px-3 py-2 text-slate-700">{[entry.destination, entry.property].filter(Boolean).join(' / ') || '-'}</td>
                        <td className="px-3 py-2 text-slate-700">{entry.checkIn || entry.checkOut ? `${entry.checkIn || '-'} to ${entry.checkOut || '-'}` : '-'}</td>
                        <td className="px-3 py-2 text-slate-700">{`${entry.adults || '0'}A / ${entry.kids || '0'}K`}</td>
                        <td className="px-3 py-2 text-slate-700">{entry.totalCost ? `INR ${Number(entry.totalCost || 0).toLocaleString('en-IN')}` : '-'}</td>
                        <td className="px-3 py-2 text-slate-700">{entry.status || '-'}</td>
                        <td className="px-3 py-2 text-slate-700">{entry.adminEmail || '-'}</td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </>
        ) : (
          <>
            <div className="mb-3 flex items-center justify-between gap-3">
              <h4 className="text-sm font-semibold uppercase tracking-wide text-[#008574]">Vendor Mail History</h4>
              <span className="text-xs font-semibold text-slate-600">Showing {vendorHistory.length} / {historyData.vendorHistory.length}</span>
            </div>
            <div className="w-full max-w-full overflow-x-auto">
              <table className="w-full min-w-[1120px] text-sm">
                <thead>
                  <tr className="text-left text-slate-600">
                    <th className="px-3 py-2">Date</th>
                    <th className="px-3 py-2">Recipient</th>
                    <th className="px-3 py-2">Name</th>
                    <th className="px-3 py-2">Subject</th>
                    <th className="px-3 py-2">Template</th>
                    <th className="px-3 py-2">Destination / Property</th>
                    <th className="px-3 py-2">Travel</th>
                    <th className="px-3 py-2">Guests</th>
                    <th className="px-3 py-2">Save Contact</th>
                    <th className="px-3 py-2">Status</th>
                    <th className="px-3 py-2">Admin</th>
                  </tr>
                </thead>
                <tbody>
                  {isLoading ? (
                    <tr>
                      <td className="px-3 py-3 text-slate-500" colSpan="11">Loading history...</td>
                    </tr>
                  ) : vendorHistory.length === 0 ? (
                    <tr>
                      <td className="px-3 py-3 text-slate-500" colSpan="11">No vendor mail history found.</td>
                    </tr>
                  ) : (
                    vendorHistory.map((entry) => (
                      <tr key={`vendor-history-${entry.rowIndex}`} className="border-t border-slate-200">
                        <td className="px-3 py-2 text-slate-700">{formatDateTime(entry.timestamp)}</td>
                        <td className="px-3 py-2 text-slate-700">{entry.recipient || '-'}</td>
                        <td className="px-3 py-2 text-slate-900">{entry.recipientName || '-'}</td>
                        <td className="px-3 py-2 text-slate-700" title={entry.subject || ''}>{entry.subject || '-'}</td>
                        <td className="px-3 py-2 text-slate-700">{entry.template || '-'}</td>
                        <td className="px-3 py-2 text-slate-700">{[entry.destination, entry.property].filter(Boolean).join(' / ') || '-'}</td>
                        <td className="px-3 py-2 text-slate-700">{entry.checkIn || entry.checkOut ? `${entry.checkIn || '-'} to ${entry.checkOut || '-'}` : '-'}</td>
                        <td className="px-3 py-2 text-slate-700">{`${entry.adults || '0'}A / ${entry.kids || '0'}K`}</td>
                        <td className="px-3 py-2 text-slate-700">{entry.saveContact || '-'}</td>
                        <td className="px-3 py-2 text-slate-700">{entry.status || '-'}</td>
                        <td className="px-3 py-2 text-slate-700">{entry.adminEmail || '-'}</td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </>
        )}
        {isExportOpen && (
          <ExportColumnPicker
            title={activeHistoryTab === 'bookings' ? 'Booking History Export' : 'Vendor History Export'}
            columns={currentColumns}
            selectedColumns={currentSelectedColumns}
            onToggle={toggleHistoryExportColumn}
            onSelectAll={() => (
              activeHistoryTab === 'bookings'
                ? setSelectedBookingColumns(BOOKING_HISTORY_EXPORT_COLUMNS.map((column) => column.key))
                : setSelectedVendorColumns(VENDOR_HISTORY_EXPORT_COLUMNS.map((column) => column.key))
            )}
            onUnselectAll={() => (
              activeHistoryTab === 'bookings'
                ? setSelectedBookingColumns([])
                : setSelectedVendorColumns([])
            )}
            onExport={handleExportHistory}
            exportLabel="Download CSV"
            onClose={() => setIsExportOpen(false)}
          />
        )}
        {status && <p className="mt-3 text-sm text-slate-600">{status}</p>}
      </div>
    </div>
  );
}

function VendorMailer() {
  const [status, setStatus] = useState('');
  const [recipient, setRecipient] = useState('');
  const [name, setName] = useState('');
  const [subject, setSubject] = useState('');
  const [template, setTemplate] = useState('query');
  const [salutation, setSalutation] = useState('Dear Partner');
  const [saveContact, setSaveContact] = useState(false);
  const [contacts, setContacts] = useState([]);
  const [contactsStatus, setContactsStatus] = useState('');
  const [lastContactsSyncAt, setLastContactsSyncAt] = useState('');
  const [contactSearch, setContactSearch] = useState('');
  const [isPreviewOpen, setIsPreviewOpen] = useState(false);
  const [previewHtml, setPreviewHtml] = useState('');
  const [templateData, setTemplateData] = useState({
    destination: '',
    rooms: '',
    adults: '',
    kids: '',
    mealPlan: '',
    checkIn: '',
    checkOut: '',
    property: '',
    guestName: '',
    customMessage: ''
  });

  const updateTemplate = (key, value) => {
    setTemplateData((prev) => ({ ...prev, [key]: value }));
  };

  const sendEmail = async () => {
    setStatus('Sending...');
    const payload = {
      recipient,
      name,
      subject,
      template,
      templateData: { ...templateData, salutation },
      saveContact
    };
    const result = await apiFetch('/api/send-email', {
      method: 'POST',
      body: JSON.stringify(payload)
    });
    if (result.ok) {
      setStatus('Email sent successfully.');
      if (saveContact) {
        await fetchContacts({ successMessage: 'Contact saved and synced from Google Sheet.' });
      }
      setRecipient('');
      setName('');
      setSubject('');
    } else {
      setStatus(result.data.message || 'Failed to send email');
    }
  };

  const handleSend = sendEmail;

  const formatSyncLabel = (count, successMessage) => {
    const syncTime = new Date();
    setLastContactsSyncAt(syncTime.toLocaleTimeString('en-IN', {
      hour: '2-digit',
      minute: '2-digit'
    }));
    if (successMessage) {
      return successMessage;
    }
    return `${count} contact${count === 1 ? '' : 's'} synced from Google Sheet.`;
  };

  const fetchContacts = async ({ silent = false, successMessage = '' } = {}) => {
    if (!silent) {
      setContactsStatus('Loading contacts...');
    }
    const result = await apiFetch('/api/contacts');
    if (result.ok) {
      const nextContacts = Array.isArray(result.data) ? result.data : [];
      setContacts(nextContacts);
      setContactsStatus(formatSyncLabel(nextContacts.length, successMessage));
    } else {
      setContactsStatus(result.data.message || 'Failed to load contacts');
    }
  };

  const exportContacts = async () => {
    setContactsStatus('Exporting contacts...');
    try {
      const res = await fetch('/api/contacts/export', { credentials: 'include' });
      if (!res.ok) {
        throw new Error('Export failed');
      }
      const blob = await res.blob();
      const url = window.URL.createObjectURL(blob);
      const anchor = document.createElement('a');
      anchor.href = url;
      anchor.download = 'contacts.csv';
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      window.URL.revokeObjectURL(url);
      setContactsStatus('Contacts exported.');
    } catch (err) {
      setContactsStatus('Failed to export contacts');
    }
  };

  const escapeHtml = (value = '') => String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');

  const formatKidsSummary = (kidsValue) => {
    const kidsRaw = String(kidsValue || '').trim();
    if (!kidsRaw) return '0 Kids';

    // Supported manual format: "2 / 5,7" => "2 Kids (Ages: 5,7)"
    const splitFormat = kidsRaw.match(/^(\d+)\s*\/\s*(.+)$/);
    if (splitFormat) {
      const count = splitFormat[1];
      const ages = splitFormat[2].trim();
      return `${count} Kids (Ages: ${ages})`;
    }

    if (/^\d+$/.test(kidsRaw)) return `${kidsRaw} Kids`;
    return kidsRaw;
  };

  const generatePreviewHtml = () => {
    const data = {
      ...templateData,
      name,
      salutation
    };

    const salLine = data.salutation || (data.name ? `Dear ${data.name}` : 'Hello');
    const isGuest = data.salutation === 'Dear Guest';
    const guestsLine = `${data.adults || '0'} Adults, ${formatKidsSummary(data.kids)}`;
    const customMessage = String(data.customMessage || '').trim();
    const customMessageBlock = customMessage
      ? `<p style="margin: 0 0 14px; color: #444; font-size: 14px; line-height: 1.7; font-family: Arial, sans-serif; white-space: pre-wrap;">${escapeHtml(customMessage).replace(/\r?\n/g, '<br/>')}</p>`
      : '';

    const row = (label, value) => `
      <tr>
        <td style="padding: 10px 12px; border: 1px solid #00a693; font-weight: 700; color: #0f766a; width: 40%; background: #f3fbf9;">${label}</td>
        <td style="padding: 10px 12px; border: 1px solid #00a693; color: #0f172a;">${escapeHtml(value || '-')}</td>
      </tr>
    `;

    if (!isGuest && template === 'confirmation') {
      return `
        <div style="background: #f1f5f9; padding: 20px; font-family: Arial, sans-serif;">
          <div style="max-width: 640px; margin: 0 auto; background: #ffffff; border: 1px solid #d9eeeb; border-radius: 14px; overflow: hidden;">
            <div style="position: relative; background: linear-gradient(135deg, #008f7d 0%, #00a693 100%); text-align: center; padding: 26px 20px;">
              <div style="font-size: 26px; font-weight: 800;"><span style="color:#fff;">Offbeat</span><span style="color:#dbfffa;">Trips</span></div>
              <p style="margin: 8px 0 0; font-size: 11px; color: #d7fff9; letter-spacing: 1.8px; text-transform: uppercase;">Partner Booking Confirmation</p>
              <div style="position: absolute; top: 14px; right: 14px; background: #ffffff; color: #008f7d; border: 2px solid #00a693; border-radius: 999px; padding: 6px 12px; font-size: 10px; font-weight: 800; letter-spacing: 1px;">BOOKED</div>
            </div>
            <div style="padding: 28px 24px;">
              <p style="margin: 0 0 14px; color: #0f172a; font-size: 16px; font-weight: 600;">${escapeHtml(salLine)},</p>
              ${customMessageBlock}
              <table style="width: 100%; border-collapse: collapse; border: 1px solid #00a693;">
                ${row('Check-in', data.checkIn)}
                ${row('Check-out', data.checkOut)}
                ${row('Rooms', data.rooms)}
                ${row('Guests', guestsLine)}
                ${row('Meal Plan', data.mealPlan)}
                ${row('Property', data.property)}
                ${row('Guest Name', data.guestName || data.name)}
              </table>
            </div>
          </div>
        </div>
      `;
    }

    if (!isGuest && template === 'query') {
      return `
        <div style="background: #f1f5f9; padding: 20px; font-family: Arial, sans-serif;">
          <div style="max-width: 640px; margin: 0 auto; background: #ffffff; border: 1px solid #d9eeeb; border-radius: 14px; overflow: hidden;">
            <div style="background: linear-gradient(135deg, #008f7d 0%, #00a693 100%); text-align: center; padding: 26px 20px;">
              <div style="font-size: 26px; font-weight: 800;"><span style="color:#fff;">Offbeat</span><span style="color:#dbfffa;">Trips</span></div>
              <p style="margin: 8px 0 0; font-size: 11px; color: #d7fff9; letter-spacing: 1.8px; text-transform: uppercase;">Partner Rate Query</p>
            </div>
            <div style="padding: 28px 24px;">
              <p style="margin: 0 0 14px; color: #0f172a; font-size: 16px; font-weight: 600;">${escapeHtml(salLine)},</p>
              ${customMessageBlock}
              <div style="border: 1px solid #00a693; background: #ecfdf8; border-left: 6px solid #00a693; border-radius: 8px; padding: 14px 16px; margin-bottom: 18px;">
                <p style="margin: 0; color: #0f766a; font-size: 15px; font-weight: 800;">Kindly provide best rates</p>
                <p style="margin: 6px 0 0; color: #334155; font-size: 13px;">Please share your best available tariff and inclusions for the requested dates and occupancy.</p>
              </div>
              <table style="width: 100%; border-collapse: collapse; border: 1px solid #00a693;">
                ${row('Destination', data.destination)}
                ${row('Check-in', data.checkIn)}
                ${row('Check-out', data.checkOut)}
                ${row('Rooms', data.rooms)}
                ${row('Guests', guestsLine)}
                ${row('Meal Plan', data.mealPlan)}
              </table>
            </div>
          </div>
        </div>
      `;
    }

    return `
      <div style="background-color: #f4f7f9; padding: 20px; font-family: 'Segoe UI', Arial, sans-serif;">
        <div style="max-width: 640px; margin: 0 auto; background: #ffffff; border-radius: 12px; overflow: hidden; box-shadow: 0 4px 18px rgba(0,0,0,0.06);">
          <div style="background: linear-gradient(135deg, #008574 0%, #00a693 100%); padding: 20px; text-align: center; border-radius: 12px 12px 0 0;">
            <div style="font-family: Arial, sans-serif; font-size: 22px; font-weight: 700;">
              <span style="color: #ffffff;">Offbeat</span><span style="color: #e6f7f4;">Trips</span>
            </div>
            <p style="color: #e0f2f1; font-size: 11px; letter-spacing: 2px; margin: 6px 0 0;">${template === 'confirmation' ? 'BOOKING CONFIRMATION' : 'RATE QUERY'}</p>
          </div>
          <div style="padding: 26px 24px;">
            <p style="font-size: 16px; color: #444; margin-bottom: 18px;">${escapeHtml(salLine)},</p>
            ${customMessageBlock}
            <table style="width: 100%; border-collapse: collapse; border: 1px solid #00a693;">
              ${template === 'confirmation'
                ? [
                    row('Property', data.property),
                    row('Guest Name', data.guestName || data.name),
                    row('Check-in', data.checkIn),
                    row('Check-out', data.checkOut),
                    row('Rooms', data.rooms),
                    row('Guests', guestsLine),
                    row('Meal Plan', data.mealPlan)
                  ].join('')
                : [
                    row('Destination', data.destination),
                    row('Query Month', data.checkIn),
                    row('Query Year', data.checkOut),
                    row('Rooms', data.rooms),
                    row('Guests', guestsLine),
                    row('Meal Plan', data.mealPlan)
                  ].join('')
              }
            </table>
            <div style="margin-top: 20px; border-top: 1px solid #e2e8f0; padding-top: 16px; font-size: 13px; color: #64748b;">
              OffbeatTrips Team • ops@offbeattrips.in • www.offbeattrips.in
            </div>
          </div>
        </div>
      </div>
    `;
  };
  const filteredContacts = useMemo(() => {
    const term = contactSearch.trim().toLowerCase();
    if (!term) {
      return contacts;
    }
    return contacts.filter((contact) => {
      const contactName = (contact.name || '').toLowerCase();
      const contactEmail = (contact.email || '').toLowerCase();
      return contactName.includes(term) || contactEmail.includes(term);
    });
  }, [contacts, contactSearch]);

  useEffect(() => {
    fetchContacts();
    const timer = setInterval(() => {
      fetchContacts({ silent: true });
    }, 60000);
    return () => clearInterval(timer);
  }, []);

  const inputClass = 'w-full rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm focus:border-[#00a693] focus:outline-none focus:ring-2 focus:ring-[#00a693]/20';
  const yearOptions = useMemo(() => {
    const currentYear = new Date().getFullYear();
    return Array.from({ length: 21 }, (_, index) => String(currentYear - 5 + index));
  }, []);

  return (
    <div className="rounded-2xl bg-white p-6 shadow-xl">
      <h2 className="text-xl font-semibold text-slate-900">Vendor Mailer</h2>
      <p className="mt-1 text-sm text-slate-500">Send partner or vendor updates with the existing templates.</p>

      <div className="mt-6 grid grid-cols-1 gap-6 md:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
        <div>
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <div className="form-group">
              <label htmlFor="recipient">Recipient Email</label>
              <input id="recipient" name="recipient" className={inputClass} value={recipient} onChange={(e) => setRecipient(e.target.value)} />
            </div>
            <div className="form-group">
              <label htmlFor="name">Recipient Name</label>
              <input id="name" name="name" className={inputClass} value={name} onChange={(e) => setName(e.target.value)} />
            </div>
            <div className="form-group">
              <label htmlFor="subject">Subject</label>
              <input id="subject" name="subject" className={inputClass} value={subject} onChange={(e) => setSubject(e.target.value)} />
            </div>
            <div className="form-group">
              <label htmlFor="template">Template</label>
              <select id="template" name="template" className={inputClass} value={template} onChange={(e) => setTemplate(e.target.value)}>
                <option value="confirmation">Booking Confirmation</option>
                <option value="query">Rate Query</option>
              </select>
            </div>
            <div className="form-group">
              <label htmlFor="salutation">Salutation</label>
              <select id="salutation" name="salutation" className={inputClass} value={salutation} onChange={(e) => setSalutation(e.target.value)}>
                <option value="Dear Guest">Dear Guest</option>
                <option value="Dear Partner">Dear Partner</option>
                <option value="Dear Team">Dear Team</option>
              </select>
            </div>
          </div>

          {template === 'confirmation' ? (
            <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-2">
              <div className="form-group">
                <label htmlFor="checkIn">Check-in</label>
                <input id="checkIn" name="checkIn" type="date" className={inputClass} value={templateData.checkIn} onChange={(e) => updateTemplate('checkIn', e.target.value)} />
              </div>
              <div className="form-group">
                <label htmlFor="checkOut">Check-out</label>
                <input id="checkOut" name="checkOut" type="date" className={inputClass} value={templateData.checkOut} onChange={(e) => updateTemplate('checkOut', e.target.value)} />
              </div>
              <div className="form-group">
                <label htmlFor="adults">Adults</label>
                <input id="adults" name="adults" className={inputClass} value={templateData.adults} onChange={(e) => updateTemplate('adults', e.target.value)} />
              </div>
              <div className="form-group">
                <label htmlFor="kids">Kids</label>
                <input id="kids" name="kids" placeholder="Format: 2 / 5,7" className={inputClass} value={templateData.kids} onChange={(e) => updateTemplate('kids', e.target.value)} />
              </div>
              <div className="form-group">
                <label htmlFor="rooms">Rooms</label>
                <input id="rooms" name="rooms" className={inputClass} value={templateData.rooms} onChange={(e) => updateTemplate('rooms', e.target.value)} />
              </div>
              <div className="form-group">
                <label htmlFor="mealPlan">Meal Plan</label>
                <input id="mealPlan" name="mealPlan" className={inputClass} value={templateData.mealPlan} onChange={(e) => updateTemplate('mealPlan', e.target.value)} />
              </div>
              <div className="form-group">
                <label htmlFor="property">Property</label>
                <input id="property" name="property" className={inputClass} value={templateData.property} onChange={(e) => updateTemplate('property', e.target.value)} />
              </div>
              <div className="form-group">
                <label htmlFor="guestName">Guest Name</label>
                <input id="guestName" name="guestName" className={inputClass} value={templateData.guestName} onChange={(e) => updateTemplate('guestName', e.target.value)} />
              </div>
            </div>
          ) : (
            <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-2">
              <div className="form-group">
                <label htmlFor="destination">Destination</label>
                <input id="destination" name="destination" className={inputClass} value={templateData.destination} onChange={(e) => updateTemplate('destination', e.target.value)} />
              </div>
              <div className="form-group">
                <label htmlFor="rooms">Rooms</label>
                <input id="rooms" name="rooms" className={inputClass} value={templateData.rooms} onChange={(e) => updateTemplate('rooms', e.target.value)} />
              </div>
              <div className="form-group">
                <label htmlFor="adults">Adults</label>
                <input id="adults" name="adults" className={inputClass} value={templateData.adults} onChange={(e) => updateTemplate('adults', e.target.value)} />
              </div>
              <div className="form-group">
                <label htmlFor="kids">Kids</label>
                <input id="kids" name="kids" placeholder="Format: 1 / 6" className={inputClass} value={templateData.kids} onChange={(e) => updateTemplate('kids', e.target.value)} />
              </div>
              <div className="form-group">
                <label htmlFor="mealPlan">Meal Plan</label>
                <input id="mealPlan" name="mealPlan" className={inputClass} value={templateData.mealPlan} onChange={(e) => updateTemplate('mealPlan', e.target.value)} />
              </div>
              <div className="form-group">
                <label htmlFor="checkIn">Query Month</label>
                <select id="checkIn" name="checkIn" className={inputClass} value={templateData.checkIn} onChange={(e) => updateTemplate('checkIn', e.target.value)}>
                  <option value="">Select month</option>
                  {MONTH_OPTIONS.map((month) => (
                    <option key={month} value={month}>{month}</option>
                  ))}
                </select>
              </div>
              <div className="form-group">
                <label htmlFor="checkOut">Query Year</label>
                <select id="checkOut" name="checkOut" className={inputClass} value={templateData.checkOut} onChange={(e) => updateTemplate('checkOut', e.target.value)}>
                  <option value="">Select year</option>
                  {yearOptions.map((year) => (
                    <option key={year} value={year}>{year}</option>
                  ))}
                </select>
              </div>
            </div>
          )}

          <div className="mt-4 form-group md:col-span-2">
            <label htmlFor="customMessage">Additional Notes / Custom Email Body</label>
            <textarea
              id="customMessage"
              name="customMessage"
              rows={5}
              className={inputClass}
              value={templateData.customMessage}
              onChange={(e) => updateTemplate('customMessage', e.target.value)}
            />
          </div>

          <div className="mt-6 flex flex-wrap items-center gap-4">
            <label className="flex items-center gap-2 text-sm text-slate-600">
              <input id="saveContact" name="saveContact" type="checkbox" checked={saveContact} onChange={(e) => setSaveContact(e.target.checked)} />
              Save Contact
            </label>
            <button
              id="previewBtn"
              className="h-12 rounded-xl border border-[#00a693] px-5 text-sm font-semibold text-[#008574]"
              type="button"
              onClick={() => {
                setPreviewHtml(generatePreviewHtml());
                setIsPreviewOpen(true);
              }}
            >
              Preview Email
            </button>
            <button id="sendBtn" className="h-12 rounded-xl bg-[#00a693] px-5 text-sm font-semibold text-white hover:bg-[#008a77] transition-colors" type="button" onClick={handleSend}>Send Email</button>
            {recipient && templateData && <button className="h-12 rounded-xl border-2 border-[#25D366] bg-white px-5 text-sm font-semibold text-[#25D366] hover:bg-[#f0f0f0] transition-colors flex items-center gap-2 min-h-[44px]" type="button" onClick={() => {
              const message = generateWhatsAppMessage('vendor', {
                name,
                property: templateData.property,
                guestName: templateData.guestName,
                checkIn: templateData.checkIn,
                checkOut: templateData.checkOut,
                rooms: templateData.rooms,
                adults: templateData.adults,
                kids: templateData.kids
              });
              openWhatsApp(recipient, message);
            }}>📱 Send via WhatsApp</button>}
            {status && <span className="text-sm text-slate-600">{status}</span>}
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-sm font-semibold text-slate-800">Saved Contacts</h3>
              <p className="text-xs text-slate-500">Pick a contact to fill the recipient. Auto-sync runs on open and after saving.</p>
            </div>
            <span id="contactsCount" className="rounded-full bg-white px-3 py-1 text-xs font-semibold text-slate-600">
              {contacts.length}
            </span>
          </div>

          <div className="mt-3">
            <input
              id="contactSearch"
              name="contactSearch"
              className={inputClass}
              placeholder="Search contacts"
              value={contactSearch}
              onChange={(e) => setContactSearch(e.target.value)}
            />
          </div>

          <div className="mt-3 flex flex-wrap gap-2">
            <button
              id="refreshContacts"
              className="h-10 rounded-lg border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-700"
              type="button"
              onClick={fetchContacts}
            >
              Refresh
            </button>
            <button
              id="exportCsv"
              className="h-10 rounded-lg border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-700"
              type="button"
              onClick={exportContacts}
            >
              Export CSV
            </button>
          </div>

          {contactsStatus && (
            <p className="mt-3 text-xs text-slate-500">
              {contactsStatus}
              {lastContactsSyncAt ? ` Last sync ${lastContactsSyncAt}.` : ''}
            </p>
          )}

          <ul id="contactsList" className="mt-3 max-h-[320px] space-y-2 overflow-auto">
            {filteredContacts.length === 0 ? (
              <li className="rounded-xl border border-dashed border-slate-200 bg-white p-3 text-xs text-slate-500">
                No contacts found.
              </li>
            ) : (
              filteredContacts.map((contact, index) => (
                <li key={`${contact.email || 'contact'}-${index}`}>
                  <button
                    type="button"
                    className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-left text-xs text-slate-700 hover:border-[#00a693]"
                    onClick={() => {
                      setRecipient(contact.email || '');
                      setName(contact.name || '');
                    }}
                  >
                    <div className="font-semibold text-slate-800">{contact.name || 'Unnamed Contact'}</div>
                    <div className="text-[11px] text-slate-500">{contact.email || 'No email saved'}</div>
                  </button>
                </li>
              ))
            )}
          </ul>
        </div>
      </div>

      {isPreviewOpen && (
        <div id="previewPane" className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4">
          <div className="w-full max-w-4xl overflow-hidden rounded-2xl bg-white shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-200 px-4 py-3">
              <h3 className="text-sm font-semibold text-slate-700">Email Preview</h3>
              <button
                id="closePreview"
                type="button"
                className="rounded-lg border border-slate-200 px-3 py-1 text-xs font-semibold text-slate-600"
                onClick={() => setIsPreviewOpen(false)}
              >
                Close
              </button>
            </div>
            <iframe
              id="previewFrame"
              title="Email preview"
              className="h-[70vh] w-full"
              srcDoc={previewHtml}
            />
          </div>
        </div>
      )}
    </div>
  );
}

function GuestConfirmation({ guestEmailRequest, onGuestEmailRequestHandled }) {
  const [status, setStatus] = useState('');
  const [isPreviewOpen, setIsPreviewOpen] = useState(false);
  const [previewTab, setPreviewTab] = useState('email');
  const [previewContent, setPreviewContent] = useState({ emailHtml: '', voucherHtml: '' });
  const [form, setForm] = useState({
    emailType: 'booking',
    salutationPrefix: 'Mr.',
    guestEmail: '',
    whatsappNumber: '',
    guestName: '',
    destination: '',
    property: '',
    checkIn: '',
    checkOut: '',
    adults: '',
    kids: '',
    rooms: '',
    mealPlan: '',
    hotelCost: '',
    transportCost: '',
    flightCost: '',
    activityCost: '',
    otherCost: '',
    customMessage: '',
    option1Details: '',
    option2Details: '',
    inclusions: '',
    exclusions: '',
    paymentPolicy: '',
    cancellationPolicy: '',
    travelQuote: 'The world is a book and those who do not travel read only one page. – Augustine of Hippo'
  });

  const isQuery = form.emailType === 'query';

  const totalCost = useMemo(() => {
    const values = [form.hotelCost, form.transportCost, form.flightCost, form.activityCost, form.otherCost];
    return values.reduce((sum, value) => sum + (Number(value) || 0), 0);
  }, [form.hotelCost, form.transportCost, form.flightCost, form.activityCost, form.otherCost]);

  const updateField = (name, value) => {
    setForm((prev) => ({ ...prev, [name]: value }));
  };

  const resetForm = () => {
    setForm({
      emailType: 'booking',
      salutationPrefix: 'Mr.',
      guestEmail: '',
      whatsappNumber: '',
      guestName: '',
      destination: '',
      property: '',
      checkIn: '',
      checkOut: '',
      adults: '',
      kids: '',
      rooms: '',
      mealPlan: '',
      hotelCost: '',
      transportCost: '',
      flightCost: '',
      activityCost: '',
      otherCost: '',
      travelQuote: 'The world is a book and those who do not travel read only one page. – Augustine of Hippo',
      customMessage: '',
      option1Details: '',
      option2Details: '',
      inclusions: '',
      exclusions: '',
      paymentPolicy: '',
      cancellationPolicy: ''
    });
  };

  useEffect(() => {
    if (!guestEmailRequest) return;
    
    setForm((prev) => ({
      ...prev,
      guestEmail: guestEmailRequest.guestEmail || '',
      whatsappNumber: guestEmailRequest.whatsappNumber || '',
      salutationPrefix: guestEmailRequest.salutationPrefix || 'Mr.',
      guestName: guestEmailRequest.guestName || '',
      destination: guestEmailRequest.destination || '',
      checkIn: guestEmailRequest.checkIn || '',
      adults: guestEmailRequest.adults || '',
      mealPlan: guestEmailRequest.mealPlan || ''
    }));
    
    setStatus('Lead data loaded. Please review and complete the form before sending.');
    
    if (typeof onGuestEmailRequestHandled === 'function') {
      onGuestEmailRequestHandled();
    }
  }, [guestEmailRequest, onGuestEmailRequestHandled]);

  const handlePreview = async () => {
    setStatus('Preparing preview...');
    const result = await apiFetch('/api/bookings/preview', {
      method: 'POST',
      body: JSON.stringify({ ...form, totalCost })
    });

    if (result.ok) {
      setPreviewContent({
        emailHtml: result.data.emailHtml || '',
        voucherHtml: result.data.voucherHtml || ''
      });
      setPreviewTab('email');
      setIsPreviewOpen(true);
      setStatus('');
    } else {
      setStatus(result.data.message || 'Failed to generate preview');
    }
  };

  const handleSend = async () => {
    const emailValue = String(form.guestEmail || '').trim();
    const phoneValue = String(form.whatsappNumber || '').replace(/\D/g, '');

    if (!emailValue || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(emailValue)) {
      setStatus('Please enter a valid guest email.');
      return;
    }

    if (!/^\d{10}$/.test(phoneValue)) {
      setStatus('WhatsApp number must be exactly 10 digits.');
      return;
    }

    if (isQuery && !String(form.destination || '').trim()) {
      setStatus('Destination is required for Guest Query.');
      return;
    }

    if (!isQuery && (!form.checkIn || !form.checkOut)) {
      setStatus('Check-in and check-out are required for Booking Confirmation.');
      return;
    }

    if (!isQuery && form.checkIn && form.checkOut && form.checkOut < form.checkIn) {
      setStatus('Check-out date cannot be before check-in date.');
      return;
    }

    setStatus(isQuery ? 'Generating proposal...' : 'Generating voucher...');
    const result = await apiFetch('/api/bookings/confirm', {
      method: 'POST',
      body: JSON.stringify({ ...form, recipient: emailValue, totalCost })
    });

    if (result.ok) {
      const message = generateWhatsAppMessage('guest', {
        emailType: form.emailType,
        salutationPrefix: form.salutationPrefix,
        guestName: form.guestName,
        property: form.property || form.destination,
        destination: form.destination,
        checkIn: form.checkIn,
        checkOut: form.checkOut,
        adults: form.adults,
        kids: form.kids,
        mealPlan: form.mealPlan,
        option1Details: form.option1Details,
        option2Details: form.option2Details,
        paymentPolicy: form.paymentPolicy,
        cancellationPolicy: form.cancellationPolicy,
        customMessage: form.customMessage,
        totalCost
      });

      await apiFetch('/api/bookings/whatsapp-log', {
        method: 'POST',
        body: JSON.stringify({ ...form, recipient: phoneValue, whatsappNumber: phoneValue, totalCost, messageType: 'whatsapp' })
      }).catch(() => {});

      // Build status message
      let statusMsg = isQuery ? 'Guest query proposal sent!' : 'Confirmation email with voucher sent!';
      if (result.data.whatsappSent) {
        statusMsg += ' ✅ WhatsApp message also sent automatically!';
      } else if (result.data.message === 'WhatsApp API not configured') {
        statusMsg += ' (WhatsApp API not yet configured)';
      }

      setStatus(statusMsg);
      resetForm();
    } else {
      setStatus(result.data.message || (isQuery ? 'Failed to send guest query' : 'Failed to send confirmation'));
    }
  };

  const inputClass = 'w-full rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm focus:border-[#00a693] focus:outline-none focus:ring-2 focus:ring-[#00a693]/20';

  return (
    <div className="rounded-2xl bg-white p-6 shadow-xl">
      <h2 className="text-xl font-semibold text-slate-900">Guest Mailer</h2>
      <p className="mt-1 text-sm text-slate-500">Send booking confirmation or guest query proposal with branded templates.</p>

      <div className="mt-6 grid grid-cols-1 gap-4 md:grid-cols-2">
        <div className="form-group">
          <label htmlFor="emailType">Select Email Type</label>
          <select id="emailType" name="emailType" className={inputClass} value={form.emailType} onChange={(e) => updateField('emailType', e.target.value)}>
            <option value="booking">Booking Confirmation</option>
            <option value="query">Guest Query</option>
          </select>
        </div>
        <div className="form-group">
          <label htmlFor="guestEmail">Guest Email</label>
          <input id="guestEmail" name="guestEmail" type="email" className={inputClass} placeholder="guest@email.com" value={form.guestEmail} onChange={(e) => updateField('guestEmail', e.target.value)} />
        </div>
        <div className="form-group">
          <label htmlFor="salutationPrefix">Salutation</label>
          <select id="salutationPrefix" name="salutationPrefix" className={inputClass} value={form.salutationPrefix} onChange={(e) => updateField('salutationPrefix', e.target.value)}>
            <option value="Mr.">Mr.</option>
            <option value="Mrs.">Mrs.</option>
            <option value="Miss">Miss</option>
          </select>
        </div>
        <div className="form-group">
          <label htmlFor="guestName">Guest Name</label>
          <input id="guestName" name="guestName" className={inputClass} value={form.guestName} onChange={(e) => updateField('guestName', e.target.value)} />
        </div>
        <div className="form-group">
          <label htmlFor="whatsappNumber">WhatsApp Number</label>
          <input id="whatsappNumber" name="whatsappNumber" className={inputClass} placeholder="10 digit mobile" value={form.whatsappNumber} onChange={(e) => updateField('whatsappNumber', e.target.value.replace(/\D/g, '').slice(0, 10))} />
        </div>
        <div className="form-group">
          <label htmlFor="destination">Destination</label>
          <input id="destination" name="destination" className={inputClass} placeholder="Sariska, Rajasthan" value={form.destination} onChange={(e) => updateField('destination', e.target.value)} />
        </div>
        <div className="form-group">
          <label htmlFor="property">Resort / Property</label>
          <input id="property" name="property" className={inputClass} value={form.property} onChange={(e) => updateField('property', e.target.value)} />
        </div>
        <div className="form-group">
          <label htmlFor="mealPlan">Meal Plan</label>
          <input id="mealPlan" name="mealPlan" className={inputClass} value={form.mealPlan} onChange={(e) => updateField('mealPlan', e.target.value)} />
        </div>
        <div className="form-group">
          <label htmlFor="checkIn">Check-in</label>
          <input id="checkIn" name="checkIn" type="date" className={inputClass} value={form.checkIn} onChange={(e) => updateField('checkIn', e.target.value)} />
        </div>
        <div className="form-group">
          <label htmlFor="checkOut">Check-out</label>
          <input id="checkOut" name="checkOut" type="date" className={inputClass} min={form.checkIn || undefined} value={form.checkOut} onChange={(e) => updateField('checkOut', e.target.value)} />
        </div>
        <div className="form-group">
          <label htmlFor="adults">Adults</label>
          <input id="adults" name="adults" className={inputClass} value={form.adults} onChange={(e) => updateField('adults', e.target.value)} />
        </div>
        <div className="form-group">
          <label htmlFor="kids">Kids</label>
          <input id="kids" name="kids" placeholder="Format: 2 / 5,7" className={inputClass} value={form.kids} onChange={(e) => updateField('kids', e.target.value)} />
        </div>
        <div className="form-group">
          <label htmlFor="rooms">Room Category</label>
          <input id="rooms" name="rooms" className={inputClass} value={form.rooms} onChange={(e) => updateField('rooms', e.target.value)} />
        </div>
      </div>

      {isQuery && (
        <div className="mt-6 rounded-2xl bg-[#f4fbfa] p-4">
          <h4 className="text-sm font-semibold uppercase tracking-wide text-[#008574]">Guest Query Fields</h4>
          <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-2">
            <div className="form-group md:col-span-2">
              <label htmlFor="option1Details">Option 1 Details</label>
              <textarea id="option1Details" name="option1Details" rows={4} className={inputClass} value={form.option1Details} onChange={(e) => updateField('option1Details', e.target.value)} />
            </div>
            <div className="form-group md:col-span-2">
              <label htmlFor="option2Details">Option 2 Details</label>
              <textarea id="option2Details" name="option2Details" rows={4} className={inputClass} value={form.option2Details} onChange={(e) => updateField('option2Details', e.target.value)} />
            </div>
            <div className="form-group">
              <label htmlFor="inclusions">Inclusions (one per line)</label>
              <textarea id="inclusions" name="inclusions" rows={5} className={inputClass} value={form.inclusions} onChange={(e) => updateField('inclusions', e.target.value)} />
            </div>
            <div className="form-group">
              <label htmlFor="exclusions">Exclusions (one per line)</label>
              <textarea id="exclusions" name="exclusions" rows={5} className={inputClass} value={form.exclusions} onChange={(e) => updateField('exclusions', e.target.value)} />
            </div>
            <div className="form-group">
              <label htmlFor="paymentPolicy">Payment Policy</label>
              <textarea id="paymentPolicy" name="paymentPolicy" rows={4} className={inputClass} value={form.paymentPolicy} onChange={(e) => updateField('paymentPolicy', e.target.value)} />
            </div>
            <div className="form-group">
              <label htmlFor="cancellationPolicy">Cancellation Policy</label>
              <textarea id="cancellationPolicy" name="cancellationPolicy" rows={4} className={inputClass} value={form.cancellationPolicy} onChange={(e) => updateField('cancellationPolicy', e.target.value)} />
            </div>
          </div>
        </div>
      )}

      {!isQuery && (
        <div className="mt-6 rounded-2xl bg-[#f4fbfa] p-4">
          <h4 className="text-sm font-semibold uppercase tracking-wide text-[#008574]">Costing Section</h4>
          <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-2">
            <div className="form-group">
              <label htmlFor="hotelCost">Hotel</label>
              <input id="hotelCost" name="hotelCost" type="number" className={inputClass} value={form.hotelCost} onChange={(e) => updateField('hotelCost', e.target.value)} />
            </div>
            <div className="form-group">
              <label htmlFor="transportCost">Transport</label>
              <input id="transportCost" name="transportCost" type="number" className={inputClass} value={form.transportCost} onChange={(e) => updateField('transportCost', e.target.value)} />
            </div>
            <div className="form-group">
              <label htmlFor="flightCost">Flight</label>
              <input id="flightCost" name="flightCost" type="number" className={inputClass} value={form.flightCost} onChange={(e) => updateField('flightCost', e.target.value)} />
            </div>
            <div className="form-group">
              <label htmlFor="activityCost">Activity</label>
              <input id="activityCost" name="activityCost" type="number" className={inputClass} value={form.activityCost} onChange={(e) => updateField('activityCost', e.target.value)} />
            </div>
            <div className="form-group">
              <label htmlFor="otherCost">Others</label>
              <input id="otherCost" name="otherCost" type="number" className={inputClass} value={form.otherCost} onChange={(e) => updateField('otherCost', e.target.value)} />
            </div>
            <div className="form-group">
              <label htmlFor="totalCost">Total Cost</label>
              <input id="totalCost" name="totalCost" className={inputClass} value={totalCost} readOnly />
            </div>
          </div>
        </div>
      )}

      <div className="mt-4 form-group">
        <label htmlFor="customMessage">Additional Notes / Custom Email Body</label>
        <textarea
          id="customMessage"
          name="customMessage"
          rows={5}
          className={inputClass}
          value={form.customMessage}
          onChange={(e) => updateField('customMessage', e.target.value)}
        />
      </div>

      <div className="mt-4 form-group">
        <label htmlFor="travelQuote">Travel Quote (shown at bottom of email)</label>
        <textarea
          id="travelQuote"
          name="travelQuote"
          rows={2}
          className={inputClass}
          placeholder="The world is a book and those who do not travel read only one page. – Augustine of Hippo"
          value={form.travelQuote}
          onChange={(e) => updateField('travelQuote', e.target.value)}
        />
      </div>

      <div className="mt-6 flex flex-wrap items-center gap-3">
        <button className="h-12 rounded-xl border border-[#00a693] px-5 text-sm font-semibold text-[#008574] hover:bg-[#f0fdfa] transition-colors" type="button" onClick={handlePreview}>Preview Email & {isQuery ? 'Proposal' : 'Voucher'}</button>
        <button className="h-12 rounded-xl bg-[#00a693] px-5 text-sm font-semibold text-white hover:bg-[#008a77] transition-colors" type="button" onClick={handleSend}>{isQuery ? 'Send Proposal' : 'Send Confirmation'}</button>
        {form.whatsappNumber && <button className="h-12 rounded-xl border-2 border-[#25D366] bg-white px-5 text-sm font-semibold text-[#25D366] hover:bg-[#f0f0f0] transition-colors flex items-center gap-2 min-h-[44px]" type="button" onClick={async () => {
          const message = generateWhatsAppMessage('guest', {
            emailType: form.emailType,
            salutationPrefix: form.salutationPrefix,
            guestName: form.guestName,
            property: form.property || form.destination,
            destination: form.destination,
            checkIn: form.checkIn,
            checkOut: form.checkOut,
            adults: form.adults,
            kids: form.kids,
            mealPlan: form.mealPlan,
            option1Details: form.option1Details,
            option2Details: form.option2Details,
            paymentPolicy: form.paymentPolicy,
            cancellationPolicy: form.cancellationPolicy,
            customMessage: form.customMessage,
            totalCost
          });
          await apiFetch('/api/bookings/whatsapp-log', {
            method: 'POST',
            body: JSON.stringify({ ...form, recipient: form.whatsappNumber, whatsappNumber: form.whatsappNumber, totalCost, messageType: 'whatsapp' })
          }).catch(() => {});
          openWhatsApp(form.whatsappNumber, message);
        }}>📱 Send via WhatsApp</button>}
        {status && <span className="text-sm text-slate-600">{status}</span>}
      </div>

      {isPreviewOpen && (
        <div id="guestPreviewPane" className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4">
          <div className="w-full max-w-5xl overflow-hidden rounded-2xl bg-white shadow-2xl">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 px-4 py-3">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  className={`rounded-lg px-3 py-1 text-xs font-semibold ${previewTab === 'email' ? 'bg-[#e6f7f4] text-[#008574]' : 'border border-slate-200 text-slate-600'}`}
                  onClick={() => setPreviewTab('email')}
                >
                  Email Preview
                </button>
                <button
                  type="button"
                  className={`rounded-lg px-3 py-1 text-xs font-semibold ${previewTab === 'voucher' ? 'bg-[#e6f7f4] text-[#008574]' : 'border border-slate-200 text-slate-600'}`}
                  onClick={() => setPreviewTab('voucher')}
                >
                  {isQuery ? 'Proposal Preview' : 'Voucher Preview'}
                </button>
              </div>
              <button
                type="button"
                className="rounded-lg border border-slate-200 px-3 py-1 text-xs font-semibold text-slate-600"
                onClick={() => setIsPreviewOpen(false)}
              >
                Close
              </button>
            </div>
            <iframe
              title="Guest preview"
              className="h-[72vh] w-full"
              srcDoc={previewTab === 'email' ? previewContent.emailHtml : previewContent.voucherHtml}
            />
          </div>
        </div>
      )}
    </div>
  );
}

export default function App() {
  const dispatch = useDispatch();
  const { email } = useSelector((state) => state.auth);
  const [activeTab, setActiveTab] = useState('hub');
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const [leadEditRequest, setLeadEditRequest] = useState(null);
  const [baLeadPrefillRequest, setBALeadPrefillRequest] = useState(null);
  const [guestEmailRequest, setGuestEmailRequest] = useState(null);

  const moduleMeta = {
    leads: { title: 'Lead Submission', icon: '📋', description: 'Capture customer and costing details.' },
    baLeads: { title: 'BA Leads', icon: '🧾', description: 'Sync associate leads and push them into ERP lead submission.' },
    leadEdit: { title: 'Edit & Update', icon: '✏️', description: 'Find recent leads and open edit mode.' },
    history: { title: 'History', icon: '🕘', description: 'Review bookings and vendor mail logs.' },
    vendor: { title: 'Mail to Vendor', icon: '🤝', description: 'Send queries to partners and vendors.' },
    guest: { title: 'Mail to Guest', icon: '👤', description: 'Send confirmations with vouchers.' }
  };

  const navItems = [
    { key: 'hub', label: 'Dashboard', icon: '🏠' },
    { key: 'leads', label: 'Lead Submission', icon: '📋' },
    { key: 'baLeads', label: 'BA Leads', icon: '🧾' },
    { key: 'leadEdit', label: 'Edit & Update', icon: '✏️' },
    { key: 'history', label: 'History', icon: '🕘' },
    { key: 'vendor', label: 'Mail to Vendor', icon: '🤝' },
    { key: 'guest', label: 'Mail to Guest', icon: '👤' }
  ];

  const openLeadForEdit = (lead) => {
    const lookupId = lead && (lead.id || lead.mobileNo || lead.emailId);
    if (!lookupId) return;
    setLeadEditRequest({
      id: lookupId,
      rowIndex: lead.rowIndex || null,
      token: Date.now()
    });
    setActiveTab('leads');
  };

  const openGuestEmailFromLead = (lead) => {
    if (!lead) return;
    setGuestEmailRequest({
      guestName: lead.customerName || '',
      guestEmail: lead.emailId || '',
      whatsappNumber: lead.mobileNo || '',
      destination: lead.visitDestination || '',
      checkIn: lead.visitDate || '',
      adults: lead.noOfTravelers || '',
      mealPlan: lead.mealPlan || '',
      token: Date.now()
    });
    setActiveTab('guest');
  };

  const openBALeadInSubmission = (lead) => {
    if (!lead || !lead.sourceLeadId) return;
    setBALeadPrefillRequest({
      ...lead,
      token: Date.now()
    });
    setActiveTab('leads');
  };

  useEffect(() => {
    const hydrate = async () => {
      const result = await apiFetch('/api/me');
      if (result.ok && result.data.email) {
        dispatch(setAuthEmail(result.data.email));
      }
    };
    hydrate();
  }, [dispatch]);

  const handleLogout = async () => {
    await apiFetch('/api/logout', { method: 'POST' });
    dispatch(clearAuth());
  };

  if (!email) {
    return <Login />;
  }

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      <header className="sticky top-0 z-40 border-b border-slate-700 bg-gradient-to-r from-[#0f172a] to-[#1a2332]/90 backdrop-blur">
        <div className="mx-auto flex w-full max-w-6xl items-center justify-between px-4 py-4 lg:px-8">
          <div className="flex items-center gap-3">
            <img className="h-10 w-10 rounded-full" src="/logo.svg" alt="OffbeatTrips logo" />
            <div className="flex flex-col">
              <span className="brand-wordmark text-xl font-bold tracking-tight"><span className="text-white">Offbeat</span><span className="text-[#00a693]">Trips</span></span>
              <span className="brand-tagline text-xs text-slate-300 -mt-1 hidden sm:block">Your Reason to Travel</span>
            </div>
          </div>
          <div className="flex items-center gap-3">
            <span className="hidden rounded-full bg-[#e6f7f4] px-3 py-1 text-xs font-semibold text-[#008574] sm:inline-flex">Signed in as {email}</span>
            <button className="hidden h-8 rounded-lg border border-white/30 px-3 text-xs font-medium text-white hover:bg-white/10 transition-colors lg:inline-flex items-center" type="button" onClick={handleLogout}>Logout</button>
            <button className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-white/30 text-white text-sm lg:hidden" type="button" onClick={() => setIsSidebarOpen(true)}>
              ☰
            </button>
          </div>
        </div>
      </header>

      {isSidebarOpen && (
        <div className="fixed inset-0 z-20 bg-black/40 lg:hidden" onClick={() => setIsSidebarOpen(false)} />
      )}

      <div className="mx-auto grid w-full max-w-6xl gap-6 px-4 py-6 lg:grid-cols-[240px_1fr] lg:px-8">
        <aside className={`fixed left-0 top-0 z-30 h-full w-64 bg-white p-6 shadow-xl transition-transform lg:static lg:h-auto lg:w-auto lg:translate-x-0 lg:shadow-none ${isSidebarOpen ? 'translate-x-0' : '-translate-x-full'}`}>
          <div className="mb-6 flex items-center justify-between lg:hidden">
            <span className="text-sm font-semibold text-slate-700">Navigation</span>
            <button className="h-10 w-10 rounded-full border border-slate-200" type="button" onClick={() => setIsSidebarOpen(false)}>✕</button>
          </div>
          <nav className="space-y-2">
            {navItems.map((item) => (
              <button
                key={item.key}
                type="button"
                onClick={() => {
                  setActiveTab(item.key);
                  setIsSidebarOpen(false);
                }}
                className={`flex w-full items-center gap-3 rounded-xl px-3 py-3 text-left text-sm font-semibold ${activeTab === item.key ? 'bg-[#e6f7f4] text-[#008574]' : 'text-slate-600 hover:bg-slate-100'}`}
              >
                <span>{item.icon}</span>
                {item.label}
              </button>
            ))}
          </nav>
          <div className="mt-8 hidden lg:block">
            <button className="h-12 w-full rounded-xl border border-slate-200 text-sm font-semibold text-slate-700" type="button" onClick={handleLogout}>Logout</button>
          </div>
        </aside>

        <main className="min-w-0 overflow-x-hidden">
          {activeTab === 'hub' && (
            <div className="text-center">
              <h2 className="text-2xl font-semibold text-slate-900">Central Hub</h2>
              <p className="mt-1 text-sm text-slate-500">Choose a module to continue.</p>
              <div className="mt-6 grid grid-cols-1 gap-4 sm:gap-6 md:grid-cols-2 lg:grid-cols-3 mx-auto">
                {moduleMeta && (
                  <>
                    <button className="flex items-center gap-4 rounded-2xl bg-white p-5 text-left shadow-xl" type="button" onClick={() => setActiveTab('leads')}>
                      <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[#e6f7f4] text-xl">📋</span>
                      <div>
                        <h3 className="text-base font-semibold text-slate-900">Lead Submission</h3>
                        <p className="text-sm text-slate-500">Capture customer and costing details.</p>
                      </div>
                    </button>
                    <button className="flex items-center gap-4 rounded-2xl bg-white p-5 text-left shadow-xl" type="button" onClick={() => setActiveTab('leadEdit')}>
                      <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[#e6f7f4] text-xl">✏️</span>
                      <div>
                        <h3 className="text-base font-semibold text-slate-900">Edit &amp; Update</h3>
                        <p className="text-sm text-slate-500">Open recent leads and edit safely.</p>
                      </div>
                    </button>
                    <button className="flex items-center gap-4 rounded-2xl bg-white p-5 text-left shadow-xl" type="button" onClick={() => setActiveTab('baLeads')}>
                      <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[#e6f7f4] text-xl">🧾</span>
                      <div>
                        <h3 className="text-base font-semibold text-slate-900">BA Leads</h3>
                        <p className="text-sm text-slate-500">Sync associate portal leads and open them in ERP form.</p>
                      </div>
                    </button>
                    <button className="flex items-center gap-4 rounded-2xl bg-white p-5 text-left shadow-xl" type="button" onClick={() => setActiveTab('history')}>
                      <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[#e6f7f4] text-xl">🕘</span>
                      <div>
                        <h3 className="text-base font-semibold text-slate-900">History</h3>
                        <p className="text-sm text-slate-500">Check booking and vendor communication logs.</p>
                      </div>
                    </button>
                    <button className="flex items-center gap-4 rounded-2xl bg-white p-5 text-left shadow-xl" type="button" onClick={() => setActiveTab('vendor')}>
                      <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[#e6f7f4] text-xl">🤝</span>
                      <div>
                        <h3 className="text-base font-semibold text-slate-900">Mail to Vendor</h3>
                        <p className="text-sm text-slate-500">Send queries to partners and vendors.</p>
                      </div>
                    </button>
                    <button className="flex items-center gap-4 rounded-2xl bg-white p-5 text-left shadow-xl" type="button" onClick={() => setActiveTab('guest')}>
                      <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[#e6f7f4] text-xl">👤</span>
                      <div>
                        <h3 className="text-base font-semibold text-slate-900">Mail to Guest</h3>
                        <p className="text-sm text-slate-500">Send confirmations with vouchers.</p>
                      </div>
                    </button>
                  </>
                )}
              </div>
            </div>
          )}

          {activeTab !== 'hub' && (
            <div className="space-y-6 min-w-0">
              <div className="rounded-2xl bg-white p-4 shadow-xl">
                <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
                  <button className="h-12 rounded-xl border border-slate-200 px-4 text-left text-sm font-semibold text-slate-700" type="button" onClick={() => setActiveTab('hub')}>
                    ← Back to Dashboard
                  </button>
                  <div className="flex items-center gap-3">
                    <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[#e6f7f4] text-xl">{moduleMeta[activeTab].icon}</span>
                    <div>
                      <h3 className="text-base font-semibold text-slate-900">{moduleMeta[activeTab].title}</h3>
                      <p className="text-sm text-slate-500">{moduleMeta[activeTab].description}</p>
                    </div>
                  </div>
                </div>
              </div>
              {activeTab === 'leads' && <LeadForm adminEmail={email} leadEditRequest={leadEditRequest} onLeadEditRequestHandled={() => setLeadEditRequest(null)} baLeadPrefillRequest={baLeadPrefillRequest} onBALeadPrefillHandled={() => setBALeadPrefillRequest(null)} />}
              {activeTab === 'baLeads' && <BALeadsSection onCreateLeadFromBA={openBALeadInSubmission} />}
              {activeTab === 'leadEdit' && <LeadEditSection onEditLead={openLeadForEdit} onEmailToGuest={openGuestEmailFromLead} />}
              {activeTab === 'history' && <HistorySection />}
              {activeTab === 'vendor' && <VendorMailer />}
              {activeTab === 'guest' && <GuestConfirmation guestEmailRequest={guestEmailRequest} onGuestEmailRequestHandled={() => setGuestEmailRequest(null)} />}
            </div>
          )}
        </main>
      </div>
    </div>
  );
}


