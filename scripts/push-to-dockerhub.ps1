# Docker Hub Push Script
# This script builds the images with the correct tags and pushes them to Docker Hub.

Write-Host "Logging into Docker Hub..." -ForegroundColor Cyan
# docker login

Write-Host "Building images..." -ForegroundColor Yellow
docker-compose build

Write-Host "Pushing images to Docker Hub..." -ForegroundColor Green
docker-compose push

Write-Host "All images pushed successfully!" -ForegroundColor Cyan
