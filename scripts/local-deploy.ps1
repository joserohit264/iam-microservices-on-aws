# Local Deployment Script for Windows

Write-Host "Starting Local Deployment..." -ForegroundColor Cyan

# 1. Create certs directory
if (-not (Test-Path "certs")) {
    New-Item -ItemType Directory -Force -Path "certs" | Out-Null
    Write-Host "Created 'certs' directory." -ForegroundColor Green
}

# 2. Generate Self-Signed Certificates using Docker (avoids installing OpenSSL locally)
Write-Host "Generating SSL Certificates..." -ForegroundColor Yellow
try {
    docker run --rm -v "${PWD}/certs:/certs" alpine/openssl req -x509 -nodes -days 365 -newkey rsa:2048 -keyout /certs/nginx-selfsigned.key -out /certs/nginx-selfsigned.crt -subj "/C=US/ST=Local/L=Local/O=Dev/OU=Dev/CN=localhost"
    Write-Host "Certificates generated successfully." -ForegroundColor Green
}
catch {
    Write-Error "Failed to generate certificates. Ensure Docker is running."
    exit 1
}

# 3. Start Docker Compose
Write-Host "Starting Application..." -ForegroundColor Yellow
docker-compose up --build -d

Write-Host "`nDeployment Complete!" -ForegroundColor Cyan
Write-Host "Access the application at: https://localhost" -ForegroundColor Green
Write-Host "Note: Accept the security warning for the self-signed certificate." -ForegroundColor Gray
