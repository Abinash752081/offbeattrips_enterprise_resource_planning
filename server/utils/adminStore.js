const fs = require('fs');
const path = require('path');
const bcrypt = require('bcryptjs');

const file = path.join(__dirname, '..', 'admin.json');

function readRawSync() {
  try {
    const raw = fs.readFileSync(file, 'utf8');
    return JSON.parse(raw || '{}');
  } catch (e) {
    return null;
  }
}

function readSync() {
  const parsed = readRawSync();
  return normalizeData(parsed);
}

function normalizeData(data) {
  if (!data) return null;
  if (Array.isArray(data.admins)) {
    return data;
  }
  if (data.email && data.passwordHash) {
    return {
      admins: [
        {
          email: data.email,
          passwordHash: data.passwordHash,
          createdAt: data.createdAt || new Date().toISOString()
        }
      ],
      resetTokenHash: data.resetTokenHash || null,
      note: data.note
    };
  }
  return null;
}

function writeSync(obj) {
  const tmp = file + '.tmp';
  fs.writeFileSync(tmp, JSON.stringify(obj, null, 2), 'utf8');
  fs.renameSync(tmp, file);
}

function parseAdminEnv(env) {
  const emailsRaw = (env.ADMIN_EMAILS || env.ADMIN_EMAIL || '').trim();
  const passwordsRaw = (env.ADMIN_PASSWORDS || env.ADMIN_PASSWORD || '').trim();
  if (!emailsRaw || !passwordsRaw) return null;
  const emails = emailsRaw.split(',').map((e) => e.trim()).filter(Boolean);
  const passwords = passwordsRaw.split(',').map((p) => p.trim()).filter(Boolean);
  if (!emails.length || emails.length !== passwords.length) return null;
  return emails.map((email, idx) => ({ email, password: passwords[idx] }));
}

function initIfMissingFromEnv(env) {
  const existingRaw = readRawSync();
  const existing = normalizeData(existingRaw);
  const fromEnv = parseAdminEnv(env);
  const resetToken = (env.ADMIN_RESET_TOKEN || '').trim();
  const resetTokenHash = resetToken ? bcrypt.hashSync(resetToken, 10) : null;

  if (!existing && !fromEnv) {
    console.warn('No admin credentials found. Set ADMIN_EMAILS/ADMIN_PASSWORDS (or ADMIN_EMAIL/ADMIN_PASSWORD) to bootstrap login.');
    return;
  }

  if (fromEnv) {
    const shouldReplace = !existing || !Array.isArray(existing.admins) || existing.admins.length !== fromEnv.length;
    if (shouldReplace) {
      const admins = fromEnv.map(({ email, password }) => ({
        email,
        passwordHash: bcrypt.hashSync(password, 10),
        createdAt: new Date().toISOString()
      }));
      writeSync({ admins, resetTokenHash: resetTokenHash });
      return;
    }
  }

  if (existing && (!existingRaw || !Array.isArray(existingRaw.admins))) {
    const merged = { ...existing, resetTokenHash: existing.resetTokenHash || resetTokenHash };
    writeSync(merged);
  } else if (existing && resetTokenHash && !existing.resetTokenHash) {
    writeSync({ ...existing, resetTokenHash });
  }
}

function verifyPasswordSync(email, password) {
  const data = readSync();
  if (!data || !Array.isArray(data.admins)) return false;
  const admin = data.admins.find((item) => (item.email || '').toLowerCase() === (email || '').toLowerCase());
  if (!admin || !admin.passwordHash) return false;
  return bcrypt.compareSync(password, admin.passwordHash);
}

function setPasswordSync(email, newPassword) {
  const data = readSync() || { admins: [] };
  const admin = data.admins.find((item) => (item.email || '').toLowerCase() === (email || '').toLowerCase());
  if (!admin) return false;
  admin.passwordHash = bcrypt.hashSync(newPassword, 10);
  admin.updatedAt = new Date().toISOString();
  writeSync(data);
  return true;
}

function verifyResetTokenSync(token) {
  const data = readSync();
  if (!data || !data.resetTokenHash) return false;
  if (!token) return false;
  return bcrypt.compareSync(token, data.resetTokenHash);
}

function setResetTokenSync(token) {
  if (!token) return false;
  const data = readSync() || { admins: [] };
  data.resetTokenHash = bcrypt.hashSync(token, 10);
  data.resetTokenUpdatedAt = new Date().toISOString();
  writeSync(data);
  return true;
}

function getEmails() {
  const data = readSync();
  if (!data || !Array.isArray(data.admins)) return [];
  return data.admins.map((admin) => admin.email).filter(Boolean);
}

function getDefaultEmail() {
  const emails = getEmails();
  return emails[0] || null;
}

module.exports = {
  initIfMissingFromEnv,
  verifyPasswordSync,
  setPasswordSync,
  verifyResetTokenSync,
  setResetTokenSync,
  getEmails,
  getDefaultEmail
};
