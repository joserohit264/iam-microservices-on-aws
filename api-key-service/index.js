require('dotenv').config();
const express = require('express');
const mongoose = require('mongoose');
const cors = require('cors');
const { v4: uuidv4 } = require('uuid');
const bcrypt = require('bcryptjs');

const app = express();
app.use(express.json());
app.use(cors());

const PORT = process.env.PORT || 3005;
const MONGO_URI = process.env.MONGO_URI || 'mongodb://localhost:27017/iam_apikeys';

// Connect to MongoDB
mongoose.connect(MONGO_URI)
    .then(() => console.log('Connected to MongoDB'))
    .catch(err => console.error('MongoDB connection error:', err));

// API Key Schema
const apiKeySchema = new mongoose.Schema({
    name: { type: String, required: true },
    keyHash: { type: String, required: true },
    prefix: { type: String, required: true }, // Store first few chars for display
    ownerId: { type: String, required: true },
    permissions: [{ type: String }], // e.g., 'READ', 'WRITE'
    createdAt: { type: Date, default: Date.now },
    expiresAt: { type: Date }
});

const ApiKey = mongoose.model('ApiKey', apiKeySchema);

// Generate API Key
app.post('/api/keys', async (req, res) => {
    const { name, ownerId, permissions } = req.body;
    if (!name || !ownerId) return res.status(400).json({ message: 'Name and ownerId required' });

    const rawKey = uuidv4().replace(/-/g, '');
    const prefix = rawKey.substring(0, 7);
    const keyHash = await bcrypt.hash(rawKey, 10);

    try {
        const newKey = new ApiKey({
            name,
            keyHash,
            prefix,
            ownerId,
            permissions: permissions || ['READ']
        });
        await newKey.save();

        // Return raw key ONLY ONCE
        res.status(201).json({
            message: 'API Key generated',
            apiKey: rawKey,
            prefix,
            id: newKey._id
        });
    } catch (err) {
        res.status(500).json({ message: 'Error generating key' });
    }
});

// List Keys (for owner)
app.get('/api/keys', async (req, res) => {
    const { ownerId } = req.query;
    if (!ownerId) return res.status(400).json({ message: 'ownerId required' });

    try {
        const keys = await ApiKey.find({ ownerId }).select('-keyHash');
        res.json(keys);
    } catch (err) {
        res.status(500).json({ message: 'Error fetching keys' });
    }
});

// Delete Key
app.delete('/api/keys/:id', async (req, res) => {
    try {
        await ApiKey.findByIdAndDelete(req.params.id);
        res.json({ message: 'Key deleted' });
    } catch (err) {
        res.status(500).json({ message: 'Error deleting key' });
    }
});

// Verify Key (Internal use)
app.post('/api/keys/verify', async (req, res) => {
    const { apiKey } = req.body;
    if (!apiKey) return res.status(400).json({ valid: false });

    // In a real system, we'd optimize this look up (e.g. by prefix or ID)
    // Here we have to scan or user needs to provide ID + Key.
    // Let's assume the client sends the Key. We can try to match by prefix if we stored it?
    // But we didn't require prefix in input.
    // Optimization: Client sends `prefix.secret`.

    // For this demo, we'll just check all keys (inefficient but simple for demo)
    // OR better: require input format `id:secret`

    // Let's assume input is just the secret. We can't efficiently look it up without an ID.
    // Let's change the generation to return `id.secret` as the "Key".

    // For now, let's just return "Not Implemented" for pure verification without ID.
    // But to make it work, let's assume the user sends `id:secret`.

    const parts = apiKey.split(':');
    if (parts.length !== 2) return res.status(400).json({ valid: false, message: 'Format id:secret required' });

    const [id, secret] = parts;

    try {
        const keyRecord = await ApiKey.findById(id);
        if (!keyRecord) return res.json({ valid: false });

        const match = await bcrypt.compare(secret, keyRecord.keyHash);
        if (match) {
            res.json({ valid: true, permissions: keyRecord.permissions, ownerId: keyRecord.ownerId });
        } else {
            res.json({ valid: false });
        }
    } catch (err) {
        res.status(500).json({ valid: false });
    }
});

app.get('/health', (req, res) => res.send('API Key Service is healthy'));

app.listen(PORT, () => {
    console.log(`API Key Service running on port ${PORT}`);
});
