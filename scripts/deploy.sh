#!/bin/bash
set -e

echo "Starting deployment..."

# Update system
if [ -f /etc/os-release ]; then
    . /etc/os-release
    OS=$NAME
fi

if [[ "$OS" == *"Amazon Linux"* ]]; then
    sudo yum update -y
    sudo yum install docker -y
    sudo service docker start
    sudo usermod -a -G docker ec2-user
elif [[ "$OS" == *"Ubuntu"* ]]; then
    sudo apt-get update -y
    sudo apt-get install docker.io -y
    sudo systemctl start docker
    sudo usermod -aG docker ubuntu
else
    echo "Unsupported OS. Please install Docker manually."
    exit 1
fi

# Install Docker Compose
if ! command -v docker-compose &> /dev/null; then
    echo "Installing Docker Compose..."
    sudo curl -L "https://github.com/docker/compose/releases/download/v2.20.2/docker-compose-$(uname -s)-$(uname -m)" -o /usr/local/bin/docker-compose
    sudo chmod +x /usr/local/bin/docker-compose
fi

# Generate Certs
chmod +x scripts/generate-certs.sh
./scripts/generate-certs.sh

# Build and Run
echo "Building and starting containers..."
# Use docker-compose or docker compose depending on version
if command -v docker-compose &> /dev/null; then
    sudo docker-compose up -d --build
else
    sudo docker compose up -d --build
fi

echo "Deployment complete! Access the application at https://<EC2-Public-IP>"
