const API_URL = 'https://localhost';

const state = {
    token: localStorage.getItem('token'),
    user: null
};

const views = {
    hero: document.getElementById('hero-view'),
    login: document.getElementById('login-view'),
    register: document.getElementById('register-view'),
    dashboard: document.getElementById('dashboard-view'),
    admin: document.getElementById('admin-view'),
    'forgot-password': document.getElementById('forgot-password-view'),
    'reset-confirm': document.getElementById('reset-confirm-view')
};

const navBtns = {
    login: document.getElementById('nav-login-btn'),
    register: document.getElementById('nav-register-btn'),
    dashboard: document.getElementById('nav-dashboard-btn'),
    admin: document.getElementById('nav-admin-btn'),
    logout: document.getElementById('nav-logout-btn')
};

function showView(viewId) {
    console.log('Switching to view:', viewId);
    Object.values(views).forEach(view => {
        if (view) view.classList.remove('active');
    });

    // Handle both 'login-view' and 'login' formats
    const key = viewId.replace('-view', '');
    const target = views[key];

    if (target) {
        target.classList.add('active');
    } else {
        console.error('View not found:', viewId);
    }
    updateNavbar();
}

function updateNavbar() {
    if (state.token) {
        navBtns.login.classList.add('hidden');
        navBtns.register.classList.add('hidden');
        navBtns.dashboard.classList.remove('hidden');
        navBtns.logout.classList.remove('hidden');

        if (state.user && state.user.role === 'admin') {
            navBtns.admin.classList.remove('hidden');
        } else {
            navBtns.admin.classList.add('hidden');
        }
    } else {
        navBtns.login.classList.remove('hidden');
        navBtns.register.classList.remove('hidden');
        navBtns.dashboard.classList.add('hidden');
        navBtns.admin.classList.add('hidden');
        navBtns.logout.classList.add('hidden');
    }
}

async function login(username, password, mfaToken) {
    try {
        const res = await fetch(`${API_URL}/auth/login`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ username, password, mfaToken })
        });

        const data = await res.json();

        if (res.status === 403 && data.mfaRequired) {
            document.getElementById('mfa-input-group').classList.remove('hidden');
            showToast('MFA Token Required', 'error');
            return;
        }

        if (res.ok) {
            state.token = data.accessToken;
            localStorage.setItem('token', data.accessToken);
            state.user = data.user;
            showToast('Login successful!', 'success');
            await loadProfile();
            showView('dashboard-view');
        } else {
            showToast(data.message || 'Login failed', 'error');
        }
    } catch (err) {
        showToast('Connection error', 'error');
    }
}

async function register(username, password, role) {
    try {
        const res = await fetch(`${API_URL}/auth/register`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ username, password, role })
        });

        if (res.ok) {
            showToast('Account created! Please login.', 'success');
            showView('login-view');
        } else {
            const data = await res.json();
            showToast(data.message || 'Registration failed', 'error');
        }
    } catch (err) {
        showToast('Connection error', 'error');
    }
}

async function loadProfile() {
    if (!state.token) return;
    try {
        const res = await fetch(`${API_URL}/users/profile`, {
            headers: { 'Authorization': `Bearer ${state.token}` }
        });
        if (res.ok) {
            const user = await res.json();
            state.user = user;
            document.getElementById('profile-username').textContent = user.username;
            document.getElementById('profile-role').textContent = user.role;
            document.getElementById('user-avatar').textContent = user.username.charAt(0).toUpperCase();
            loadApiKeys();
            updateNavbar();
        } else {
            logout();
        }
    } catch (err) { console.error(err); }
}

async function setupMFA() {
    try {
        const res = await fetch(`${API_URL}/auth/mfa/setup`, {
            method: 'POST',
            headers: { 'Authorization': `Bearer ${state.token}` }
        });
        const data = await res.json();
        document.getElementById('mfa-qr').src = data.qrCode;
        document.getElementById('mfa-setup-area').classList.remove('hidden');
    } catch (err) { showToast('Error setting up MFA', 'error'); }
}

async function verifyMFA() {
    const code = document.getElementById('mfa-verify-code').value;
    try {
        const res = await fetch(`${API_URL}/auth/mfa/verify`, {
            method: 'POST',
            headers: {
                'Authorization': `Bearer ${state.token}`,
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({ mfaToken: code })
        });
        if (res.ok) {
            showToast('MFA Enabled!', 'success');
            document.getElementById('mfa-setup-area').classList.add('hidden');
        } else {
            showToast('Invalid Code', 'error');
        }
    } catch (err) { showToast('Error verifying MFA', 'error'); }
}

async function generateApiKey() {
    const name = prompt("Enter a name for this key:");
    if (!name) return;

    try {
        const res = await fetch(`${API_URL}/api/keys`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({ name, ownerId: state.user._id })
        });
        const data = await res.json();
        alert(`API Key Generated: ${data.apiKey}\nSAVE THIS! It won't be shown again.`);
        loadApiKeys();
    } catch (err) { showToast('Error generating key', 'error'); }
}

async function loadApiKeys() {
    if (!state.user) return;
    try {
        const res = await fetch(`${API_URL}/api/keys?ownerId=${state.user._id}`);
        const keys = await res.json();
        const list = document.getElementById('api-keys-list');
        list.innerHTML = keys.map(k => `
            <div style="background:rgba(255,255,255,0.1); padding:10px; margin-bottom:5px; border-radius:5px; display:flex; justify-content:space-between;">
                <span>${k.name} (${k.prefix}...)</span>
                <button onclick="deleteApiKey('${k._id}')" style="color:red; background:none; border:none; cursor:pointer;">Delete</button>
            </div>
        `).join('');
    } catch (err) { console.error(err); }
}

async function deleteApiKey(id) {
    if (!confirm('Delete this key?')) return;
    await fetch(`${API_URL}/api/keys/${id}`, { method: 'DELETE' });
    loadApiKeys();
}

async function loadAuditLogs() {
    try {
        const res = await fetch(`${API_URL}/audit/logs`, {
            headers: { 'Authorization': `Bearer ${state.token}` } // Assuming admin check
        });
        const logs = await res.json();
        const tbody = document.getElementById('audit-log-table');
        tbody.innerHTML = logs.map(l => `
            <tr style="border-bottom: 1px solid #333;">
                <td style="padding: 10px;">${new Date(l.timestamp).toLocaleTimeString()}</td>
                <td style="padding: 10px;">${l.action}</td>
                <td style="padding: 10px;">${l.username || '-'}</td>
                <td style="padding: 10px;">${l.ip || '-'}</td>
            </tr>
        `).join('');
    } catch (err) { console.error(err); }
}

function logout() {
    localStorage.removeItem('token');
    state.token = null;
    state.user = null;
    showView('hero-view');
}

function showToast(msg, type) {
    const t = document.createElement('div');
    t.className = `toast ${type}`;
    t.textContent = msg;
    document.getElementById('toast-container').appendChild(t);
    setTimeout(() => t.remove(), 3000);
}

// Listeners
document.getElementById('login-form').addEventListener('submit', (e) => {
    e.preventDefault();
    login(
        document.getElementById('login-username').value,
        document.getElementById('login-password').value,
        document.getElementById('login-mfa').value
    );
});

document.getElementById('register-form').addEventListener('submit', (e) => {
    e.preventDefault();
    register(
        document.getElementById('reg-username').value,
        document.getElementById('reg-password').value,
        document.getElementById('reg-role').value
    );
});

document.getElementById('forgot-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const username = document.getElementById('forgot-username').value;
    try {
        const res = await fetch(`${API_URL}/auth/forgot-password`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ username })
        });
        const data = await res.json();
        if (res.ok) {
            showToast('Email sent! Check Mailhog.', 'success');
            showView('reset-confirm-view');
        } else {
            showToast(data.message, 'error');
        }
    } catch (err) { showToast('Error sending request', 'error'); }
});

document.getElementById('reset-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const username = document.getElementById('reset-username').value;
    const token = document.getElementById('reset-token').value;
    const newPassword = document.getElementById('reset-new-password').value;

    try {
        const res = await fetch(`${API_URL}/auth/reset-password`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ username, token, newPassword })
        });
        const data = await res.json();
        if (res.ok) {
            showToast('Password changed! Please login.', 'success');
            showView('login-view');
        } else {
            showToast(data.message, 'error');
        }
    } catch (err) { showToast('Error resetting password', 'error'); }
});

// Init
window.addEventListener('DOMContentLoaded', () => {
    if (state.token) {
        loadProfile().then(() => showView('dashboard-view'));
    } else {
        showView('hero-view');
    }
});
