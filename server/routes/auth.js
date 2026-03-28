const express = require('express');
const router = express.Router();
const jwt = require('jsonwebtoken');

const JWT_SECRET = process.env.JWT_SECRET || 'dev-secret';
const TOKEN_EXPIRES = process.env.JWT_EXPIRES || '8h';
const adminStore = require('../utils/adminStore');
const auth = require('../middleware/auth');

router.post('/login', (req, res) => {
  const { email, password } = req.body || {};
  if (!email) return res.status(400).json({ message: 'Email required' });
  if (!password) return res.status(400).json({ message: 'Password required' });
  const ok = adminStore.verifyPasswordSync(email, password);
  if (!ok) return res.status(401).json({ message: 'Invalid credentials' });
  const token = jwt.sign({ role: 'admin', email }, JWT_SECRET, { expiresIn: TOKEN_EXPIRES });
  // set token as httpOnly cookie
  const maxAge = 8 * 3600 * 1000; // 8 hours
  res.cookie('token', token, { httpOnly: true, sameSite: 'lax', secure: process.env.NODE_ENV === 'production', maxAge });
  res.json({ email });
});

// Logout endpoint (client should clear token)
// Logout: clear cookie
router.post('/logout', (req, res) => {
  res.clearCookie('token');
  res.json({ ok: true });
});

// Protected: reset password
router.get('/me', auth, (req, res) => {
  res.json({ email: req.user && req.user.email });
});

router.post('/admin/reset-password', auth, (req, res) => {
  const { currentPassword, newPassword } = req.body || {};
  const email = (req.user && req.user.email) || '';
  if (!currentPassword || !newPassword) return res.status(400).json({ message: 'currentPassword and newPassword required' });
  const ok = adminStore.verifyPasswordSync(email, currentPassword);
  if (!ok) return res.status(401).json({ message: 'Current password incorrect' });
  if (typeof newPassword !== 'string' || newPassword.length < 8) return res.status(400).json({ message: 'New password must be at least 8 chars' });
  const updated = adminStore.setPasswordSync(email, newPassword);
  if (!updated) return res.status(404).json({ message: 'Admin not found' });
  res.json({ ok: true });
});

router.post('/admin/forgot-password', (req, res) => {
  const { email, resetToken, newPassword } = req.body || {};
  if (!email || !resetToken || !newPassword) {
    return res.status(400).json({ message: 'email, resetToken, and newPassword required' });
  }
  if (typeof newPassword !== 'string' || newPassword.length < 8) {
    return res.status(400).json({ message: 'New password must be at least 8 chars' });
  }
  const tokenOk = adminStore.verifyResetTokenSync(resetToken);
  if (!tokenOk) return res.status(401).json({ message: 'Invalid reset token' });
  const updated = adminStore.setPasswordSync(email, newPassword);
  if (!updated) return res.status(404).json({ message: 'Admin not found' });
  res.json({ ok: true });
});

module.exports = router;
