require('dotenv').config();
const express = require('express');
const jwt = require('jsonwebtoken');
const cors = require('cors');
const mongoose = require('mongoose');

const app = express();
app.use(express.json());
app.use(cors());

const PORT = process.env.PORT || 3002;
const JWT_SECRET = process.env.JWT_SECRET || 'supersecretkey';
const MONGO_URI = process.env.MONGO_URI || 'mongodb://localhost:27017/iam_auth'; // Connect to same DB as Auth for User model

// Connect to MongoDB
mongoose.connect(MONGO_URI)
    .then(() => console.log('Connected to MongoDB'))
    .catch(err => console.error('MongoDB connection error:', err));

// User Schema (Must match Auth Service)
const userSchema = new mongoose.Schema({
    username: { type: String, required: true, unique: true },
    password: { type: String, required: true },
    role: { type: String, enum: ['user', 'admin', 'developer', 'auditor'], default: 'user' },
    mfaEnabled: { type: Boolean, default: false },
    mfaSecret: { type: String },
    refreshToken: { type: String },
    resetToken: { type: String },
    resetTokenExpiry: { type: Date }
});

const User = mongoose.model('User', userSchema);

// Middleware
const authenticateToken = (req, res, next) => {
    const authHeader = req.headers['authorization'];
    const token = authHeader && authHeader.split(' ')[1];

    if (!token) return res.sendStatus(401);

    jwt.verify(token, JWT_SECRET, (err, user) => {
        if (err) return res.sendStatus(403);
        req.user = user;
        next();
    });
};

const requireRole = (role) => {
    return (req, res, next) => {
        if (req.user.role !== role && req.user.role !== 'admin') { // Admin can access everything
            return res.status(403).json({ message: 'Access denied' });
        }
        next();
    };
};

// Get Profile
app.get('/users/profile', authenticateToken, async (req, res) => {
    try {
        const user = await User.findById(req.user.id).select('-password -mfaSecret -refreshToken');
        if (!user) return res.status(404).json({ message: 'User not found' });
        res.json(user);
    } catch (err) {
        res.status(500).json({ message: 'Error fetching profile' });
    }
});

// Update Profile
app.put('/users/update', authenticateToken, async (req, res) => {
    const { bio, department } = req.body; // Add fields to schema if needed, for now just demo
    // Since we didn't add bio/dept to schema, let's pretend or add them.
    // For this demo, we'll just return success.
    res.json({ message: 'Profile updated (demo)' });
});

// Admin: List Users
app.get('/users/list', authenticateToken, requireRole('admin'), async (req, res) => {
    try {
        const users = await User.find().select('-password -mfaSecret -refreshToken');
        res.json(users);
    } catch (err) {
        res.status(500).json({ message: 'Error fetching users' });
    }
});

app.get('/health', (req, res) => res.send('User Service is healthy'));

app.listen(PORT, () => {
    console.log(`User Service running on port ${PORT}`);
});
