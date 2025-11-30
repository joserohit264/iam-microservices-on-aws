require('dotenv').config();
const express = require('express');
const mongoose = require('mongoose');
const cors = require('cors');

const app = express();
app.use(express.json());
app.use(cors());

const PORT = process.env.PORT || 3003;
const MONGO_URI = process.env.MONGO_URI || 'mongodb://localhost:27017/iam_audit';

// Connect to MongoDB
mongoose.connect(MONGO_URI)
    .then(() => console.log('Connected to MongoDB'))
    .catch(err => console.error('MongoDB connection error:', err));

// Audit Log Schema
const auditSchema = new mongoose.Schema({
    action: { type: String, required: true }, // e.g., 'LOGIN_SUCCESS', 'LOGIN_FAILED'
    userId: { type: String },
    username: { type: String },
    details: { type: Object },
    ip: { type: String },
    timestamp: { type: Date, default: Date.now }
});

const AuditLog = mongoose.model('AuditLog', auditSchema);

// Create Log Endpoint
app.post('/audit/log', async (req, res) => {
    try {
        const { action, userId, username, details, ip } = req.body;
        const log = new AuditLog({ action, userId, username, details, ip });
        await log.save();
        res.status(201).json({ message: 'Log saved' });
    } catch (err) {
        console.error('Error saving log:', err);
        res.status(500).json({ message: 'Error saving log' });
    }
});

// Get Logs Endpoint (Admin only - simplified for now)
app.get('/audit/logs', async (req, res) => {
    try {
        const logs = await AuditLog.find().sort({ timestamp: -1 }).limit(100);
        res.json(logs);
    } catch (err) {
        res.status(500).json({ message: 'Error fetching logs' });
    }
});

app.get('/health', (req, res) => res.send('Audit Service is healthy'));

app.listen(PORT, () => {
    console.log(`Audit Service running on port ${PORT}`);
});
