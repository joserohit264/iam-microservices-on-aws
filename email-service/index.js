require('dotenv').config();
const express = require('express');
const nodemailer = require('nodemailer');
const cors = require('cors');

const app = express();
app.use(express.json());
app.use(cors());

const PORT = process.env.PORT || 3004;
const MAIL_HOST = process.env.MAIL_HOST || 'localhost';
const MAIL_PORT = process.env.MAIL_PORT || 1025;

// Create Transporter (Mailhog)
const transporter = nodemailer.createTransport({
    host: MAIL_HOST,
    port: MAIL_PORT,
    secure: false,
    ignoreTLS: true
});

app.post('/email/send-otp', async (req, res) => {
    const { to, otp } = req.body;
    if (!to || !otp) return res.status(400).json({ message: 'Missing to or otp' });

    try {
        await transporter.sendMail({
            from: '"IAM Platform" <no-reply@iam.local>',
            to,
            subject: 'Your Login OTP',
            text: `Your OTP is: ${otp}. It expires in 10 minutes.`,
            html: `<b>Your OTP is: ${otp}</b><br>It expires in 10 minutes.`
        });
        console.log(`OTP sent to ${to}`);
        res.json({ message: 'OTP sent' });
    } catch (err) {
        console.error('Error sending email:', err);
        res.status(500).json({ message: 'Error sending email' });
    }
});

app.post('/email/send-reset', async (req, res) => {
    const { to, token } = req.body;
    if (!to || !token) return res.status(400).json({ message: 'Missing to or token' });

    try {
        await transporter.sendMail({
            from: '"IAM Platform" <no-reply@iam.local>',
            to,
            subject: 'Password Reset Request',
            text: `Use this token to reset your password: ${token}`,
            html: `<b>Use this token to reset your password:</b><br>${token}`
        });
        console.log(`Reset token sent to ${to}`);
        res.json({ message: 'Reset email sent' });
    } catch (err) {
        console.error('Error sending email:', err);
        res.status(500).json({ message: 'Error sending email' });
    }
});

app.get('/health', (req, res) => res.send('Email Service is healthy'));

app.listen(PORT, () => {
    console.log(`Email Service running on port ${PORT}`);
});
