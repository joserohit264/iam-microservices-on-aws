provider "aws" {
  region = var.aws_region
}

# Generate a new SSH key pair
resource "tls_private_key" "pk" {
  algorithm = "RSA"
  rsa_bits  = 4096
}

resource "aws_key_pair" "kp" {
  key_name   = var.key_name
  public_key = tls_private_key.pk.public_key_openssh
}

# Save the private key locally
resource "local_file" "ssh_key" {
  filename        = "${path.module}/${var.key_name}.pem"
  content         = tls_private_key.pk.private_key_pem
  file_permission = "0400"
}

# Security Group
resource "aws_security_group" "iam_sg" {
  name        = "iam-platform-sg"
  description = "Allow HTTP, HTTPS, and SSH"

  ingress {
    from_port   = 80
    to_port     = 80
    protocol    = "tcp"
    cidr_blocks = ["0.0.0.0/0"]
  }

  ingress {
    from_port   = 443
    to_port     = 443
    protocol    = "tcp"
    cidr_blocks = ["0.0.0.0/0"]
  }

  ingress {
    from_port   = 22
    to_port     = 22
    protocol    = "tcp"
    cidr_blocks = ["0.0.0.0/0"]
  }

  egress {
    from_port   = 0
    to_port     = 0
    protocol    = "-1"
    cidr_blocks = ["0.0.0.0/0"]
  }
}

# EC2 Instance
resource "aws_instance" "app_server" {
  ami           = "ami-0230bd60aa48260c6" # Amazon Linux 2023 AMI in us-east-1 (Check for latest if needed)
  instance_type = var.instance_type
  key_name      = aws_key_pair.kp.key_name
  security_groups = [aws_security_group.iam_sg.name]

  user_data = <<-EOF
              #!/bin/bash
              yum update -y
              yum install -y docker git
              service docker start
              usermod -a -G docker ec2-user
              
              # Install Docker Compose
              curl -L "https://github.com/docker/compose/releases/download/v2.20.2/docker-compose-$(uname -s)-$(uname -m)" -o /usr/local/bin/docker-compose
              chmod +x /usr/local/bin/docker-compose

              # Clone/Copy Project (Simulated by creating files directly or cloning if it was a public repo)
              # Since this is a local project, we assume the user will SCP the files OR we can clone from a repo if provided.
              # For this automation to be fully self-contained without SCP, we'd need to upload files to S3 or use a git repo.
              # HERE: We will just set up the environment so it's ready for the 'deploy.sh' script or manual SCP.
              
              echo "Environment Ready. Please SCP your project files to /home/ec2-user/iam-platform and run deploy.sh"
              EOF

  tags = {
    Name = "IAM-Platform-Instance"
  }
}
