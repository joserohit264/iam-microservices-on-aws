# Enterprise IAM Microservices Platform

A production-grade Identity and Access Management (IAM) platform built with a microservices architecture. It features Role-Based Access Control (RBAC), Multi-Factor Authentication (MFA), Audit Logging, API Key Management, and a secure Password Reset flow.

## 🏗 Architecture

The platform is composed of 7 containerized microservices orchestrated via Docker Compose:

| Service | Technology | Description |
|---------|------------|-------------|
| **NGINX Gateway** | NGINX | Reverse proxy, SSL termination, rate limiting, and static frontend serving. |
| **Auth Service** | Node.js / Express | Handles registration, login, JWT issuance, MFA (TOTP), and Password Reset. |
| **User Service** | Node.js / Express | Manages user profiles and role-based authorization. |
| **Audit Service** | Node.js / Express | Centralized logging for security events (logins, failures, admin actions). |
| **Email Service** | Node.js / Nodemailer | Sends transactional emails (OTPs, Reset Tokens) via SMTP. |
| **API Key Service** | Node.js / Express | Manages machine-to-machine API keys with verification logic. |
| **MongoDB** | MongoDB | Persistent data storage for users, logs, and keys. |
| **Mailhog** | Go | Local SMTP server and Web UI for testing email workflows. |

## ✨ Features

-   **Authentication**: Secure JWT-based auth with Refresh Tokens.
-   **RBAC**: Granular access control with roles (`user`, `developer`, `admin`).
-   **MFA**: Time-based One-Time Password (TOTP) integration (Google Authenticator).
-   **Password Reset**: Secure email-based password reset flow using OTPs.
-   **Audit Logging**: Immutable logs for all security-critical actions.
-   **API Keys**: Generate and manage API keys for external service integration.
-   **Security**: Rate limiting, Helmet headers, bcrypt hashing, and TLS encryption.
-   **Frontend**: Modern, responsive UI with glassmorphism design.

## 🚀 Getting Started

### Prerequisites

-   Docker & Docker Compose
-   Node.js (optional, for local dev)
-   Git

### Local Deployment

1.  **Clone the repository**:
    ```bash
    git clone https://github.com/joserohit264/A-Secure-Microservices-Based-Identity-and-Access-Management-System
    cd A-Secure-Microservices-Based-Identity-and-Access-Management-System/
    ```

2.  **Generate SSL Certificates**:
    ```powershell
    ./scripts/local-deploy.ps1
    ```
    *This script generates self-signed certificates for `localhost` and builds the Docker images.*

3.  **Start the Platform**:
    ```bash
    docker-compose up -d --build
    ```

4.  **Access the Application**:
    -   **Frontend**: [https://localhost](https://localhost) (Accept the self-signed cert warning)
    -   **Mailhog (Email Test UI)**: [http://localhost:8025](http://localhost:8025)

## 🧪 Testing the Features

### 1. Registration & Login
-   Go to `https://localhost`.
-   Click **"Get Started"** to register.
-   Choose a role (select **Admin** to see all features).
-   Login with your new credentials.

### 2. Multi-Factor Authentication (MFA)
-   In the Dashboard, click **"Setup MFA"**.
-   Scan the QR code with **Google Authenticator** (or use a helper app).
-   Enter the code and click **Verify**.
-   Logout and Login again; you will now be prompted for the MFA code.

### 3. Password Reset
-   On the Login screen, click **"Forgot Password?"**.
-   Enter your username.
-   Open **Mailhog** at [http://localhost:8025](http://localhost:8025).
-   Find the "Password Reset" email and copy the **Token**.
-   Paste the token and your new password into the IAM form.
-   Login with the new password.

### 4. Audit Logs (Admin Only)
-   Login as an **Admin**.
-   Click the **"Admin"** button in the navbar.
-   View the real-time table of system events.

### 5. API Keys
-   In the Dashboard, click **"Generate New Key"**.
-   Copy the key (it's only shown once).
-   You can verify keys via the backend API: `POST /api/keys/verify`.

## 📦 Docker Hub Deployment

To push these images to Docker Hub for remote deployment:

1.  **Login to Docker Hub**:
    ```bash
    docker login
    ```

2.  **Run the Push Script**:
    ```powershell
    ./scripts/push-to-dockerhub.ps1
    ```

## ☁️ AWS Deployment

See `scripts/deploy.sh` for a user-data script compatible with Amazon Linux 2 EC2 instances. This script installs Docker, generates certs, and pulls images to start the stack.


