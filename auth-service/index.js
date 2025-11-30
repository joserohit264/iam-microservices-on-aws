require('dotenv').config();
const express = require('express');
const mongoose = require('mongoose');
const jwt = require('jsonwebtoken');
const bcrypt = require('bcryptjs');
const cors = require('cors');
const axios = require('axios');
const speakeasy = require('speakeasy');
const QRCode = require('qrcode');

const app = express();
app.use(express.json());
app.use(cors());

const PORT = process.env.PORT || 3001;
const JWT_SECRET = process.env.JWT_SECRET || 'supersecretkey';
const REFRESH_SECRET = process.env.REFRESH_SECRET || 'superrefreshsecret';
const MONGO_URI = process.env.MONGO_URI || 'mongodb://localhost:27017/iam_auth';

// Connect to MongoDB
mongoose.connect(MONGO_URI)
  .then(() => console.log('Connected to MongoDB'))
  .catch(err => console.error('MongoDB connection error:', err));

// User Schema
const userSchema = new mongoose.Schema({
  username: { type: String, required: true, unique: true },
  password: { type: String, required: true },
  role: { type: String, enum: ['user', 'admin', 'developer', 'auditor'], default: 'user' },
  mfaEnabled: { type: Boolean, default: false },
  mfaSecret: { type: String }, // Base32 secret
  refreshToken: { type: String },
  resetToken: { type: String },
  resetTokenExpiry: { type: Date }
});

const User = mongoose.model('User', userSchema);

// Helper: Audit Log
async function auditLog(action, userId, username, details, ip) {
  try {
    await axios.post('http://audit-service:3003/audit/log', {
      action, userId, username, details, ip
    });
  } catch (err) {
    console.error('Audit log failed:', err.message);
  }
}

// Register
app.post('/auth/register', async (req, res) => {
  const { username, password, role } = req.body;
  if (!username || !password) return res.status(400).json({ message: 'Username and password required' });

  try {
    const existingUser = await User.findOne({ username });
    if (existingUser) return res.status(409).json({ message: 'User already exists' });

    const hashedPassword = await bcrypt.hash(password, 10);
    const newUser = new User({
      username,
      password: hashedPassword,
      role: role || 'user'
    });
    await newUser.save();

    await auditLog('REGISTER_SUCCESS', newUser._id, username, { role: newUser.role }, req.ip);
    res.status(201).json({ message: 'User registered successfully' });
  } catch (err) {
    res.status(500).json({ message: 'Error registering user' });
  }
});

// Login
app.post('/auth/login', async (req, res) => {
  const { username, password, mfaToken } = req.body;

  try {
    const user = await User.findOne({ username });
    if (!user || !(await bcrypt.compare(password, user.password))) {
      await auditLog('LOGIN_FAILED', null, username, { reason: 'Invalid credentials' }, req.ip);
      return res.status(401).json({ message: 'Invalid credentials' });
    }

    // MFA Check
    if (user.mfaEnabled) {
      if (!mfaToken) return res.status(403).json({ message: 'MFA token required', mfaRequired: true });

      const verified = speakeasy.totp.verify({
        secret: user.mfaSecret,
        encoding: 'base32',
        token: mfaToken
      });

      if (!verified) {
        await auditLog('LOGIN_FAILED_MFA', user._id, username, {}, req.ip);
        return res.status(401).json({ message: 'Invalid MFA token' });
      }
    }

    // Generate Tokens
    const accessToken = jwt.sign(
      { id: user._id, username: user.username, role: user.role },
      JWT_SECRET,
      { expiresIn: '15m' }
    );
    const refreshToken = jwt.sign(
      { id: user._id },
      REFRESH_SECRET,
      { expiresIn: '7d' }
    );

    user.refreshToken = refreshToken;
    await user.save();

    await auditLog('LOGIN_SUCCESS', user._id, username, {}, req.ip);
    res.json({ accessToken, refreshToken, user: { username: user.username, role: user.role } });

  } catch (err) {
    res.status(500).json({ message: 'Error logging in' });
  }
});

// Refresh Token
app.post('/auth/refresh', async (req, res) => {
  const { refreshToken } = req.body;
  if (!refreshToken) return res.sendStatus(401);

  try {
    const user = await User.findOne({ refreshToken });
    if (!user) return res.sendStatus(403);

    jwt.verify(refreshToken, REFRESH_SECRET, (err, decoded) => {
      if (err) return res.sendStatus(403);

      const accessToken = jwt.sign(
        { id: user._id, username: user.username, role: user.role },
        JWT_SECRET,
        { expiresIn: '15m' }
      );
      res.json({ accessToken });
    });
  } catch (err) {
    res.sendStatus(500);
  }
});

// Logout
app.post('/auth/logout', async (req, res) => {
  const { refreshToken } = req.body;
  if (refreshToken) {
    await User.findOneAndUpdate({ refreshToken }, { refreshToken: null });
  }
  res.json({ message: 'Logged out' });
});

// MFA Setup (Generate Secret & QR)
app.post('/auth/mfa/setup', async (req, res) => {
  const token = req.headers['authorization']?.split(' ')[1];
  if (!token) return res.sendStatus(401);

  try {
    const decoded = jwt.verify(token, JWT_SECRET);
    const user = await User.findById(decoded.id);

    const secret = speakeasy.generateSecret({ name: `IAM-Platform (${user.username})` });
    user.mfaSecret = secret.base32;
    await user.save();

    QRCode.toDataURL(secret.otpauth_url, (err, data_url) => {
      res.json({ secret: secret.base32, qrCode: data_url });
    });
  } catch (err) {
    res.status(500).json({ message: 'Error setting up MFA' });
  }
});

// MFA Verify & Enable
app.post('/auth/mfa/verify', async (req, res) => {
  const { token, mfaToken } = req.body; // Access token + OTP
  // Ideally use header for access token, but for simplicity:
  const authHeader = req.headers['authorization'];
  const accessToken = authHeader && authHeader.split(' ')[1];

  if (!accessToken) return res.sendStatus(401);

  try {
    const decoded = jwt.verify(accessToken, JWT_SECRET);
    const user = await User.findById(decoded.id);

    const verified = speakeasy.totp.verify({
      secret: user.mfaSecret,
      encoding: 'base32',
      token: mfaToken
    });

    if (verified) {
      user.mfaEnabled = true;
      await user.save();
      await auditLog('MFA_ENABLED', user._id, user.username, {}, req.ip);
      res.json({ message: 'MFA enabled successfully' });
    } else {
      res.status(400).json({ message: 'Invalid OTP' });
    }
  } catch (err) {
    res.status(500).json({ message: 'Error verifying MFA' });
  }
});

// Verify Token (Internal/Gateway use)
app.post('/auth/verify', (req, res) => {
  const token = req.headers['authorization']?.split(' ')[1];
  if (!token) return res.status(401).json({ message: 'No token provided' });

  jwt.verify(token, JWT_SECRET, (err, decoded) => {
    if (err) return res.status(403).json({ message: 'Invalid token' });
    res.json({ valid: true, user: decoded });
  });
});

// Forgot Password (Request)
app.post('/auth/forgot-password', async (req, res) => {
  const { username } = req.body;
  if (!username) return res.status(400).json({ message: 'Username required' });

  try {
    const user = await User.findOne({ username });
    if (!user) return res.status(404).json({ message: 'User not found' });

    // Generate Reset Token (simple random string for demo)
    const resetToken = speakeasy.generateSecret({ length: 20 }).base32;
    user.resetToken = resetToken;
    user.resetTokenExpiry = Date.now() + 3600000; // 1 hour
    await user.save();

    // Send Email via Email Service
    // In a real app, we would look up the user's email. 
    // For this demo, we'll assume username IS the email, or just send to a test address if it's not an email.
    // To make Mailhog testing easy, we'll send to "test@example.com" if username isn't an email.
    const email = username.includes('@') ? username : 'test@example.com';

    await axios.post('http://email-service:3004/email/send-reset', {
      to: email,
      token: resetToken
    });

    await auditLog('PASSWORD_RESET_REQUEST', user._id, username, {}, req.ip);
    res.json({ message: 'Password reset email sent' });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Error sending reset email' });
  }
});

// Reset Password (Verify & Change)
app.post('/auth/reset-password', async (req, res) => {
  const { username, token, newPassword } = req.body;
  if (!username || !token || !newPassword) return res.status(400).json({ message: 'Missing fields' });

  try {
    const user = await User.findOne({
      username,
      resetToken: token,
      resetTokenExpiry: { $gt: Date.now() }
    });

    if (!user) return res.status(400).json({ message: 'Invalid or expired token' });

    const hashedPassword = await bcrypt.hash(newPassword, 10);
    user.password = hashedPassword;
    user.resetToken = undefined;
    user.resetTokenExpiry = undefined;
    await user.save();

    await auditLog('PASSWORD_RESET_SUCCESS', user._id, username, {}, req.ip);
    res.json({ message: 'Password reset successful' });
  } catch (err) {
    res.status(500).json({ message: 'Error resetting password' });
  }
});

app.get('/health', (req, res) => res.send('Auth Service is healthy'));

app.listen(PORT, () => {
  console.log(`Auth Service running on port ${PORT}`);
});
