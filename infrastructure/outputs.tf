output "instance_public_ip" {
  description = "Public IP address of the EC2 instance"
  value       = aws_instance.app_server.public_ip
}

output "ssh_command" {
  description = "Command to SSH into the instance"
  value       = "ssh -i infrastructure/${var.key_name}.pem ec2-user@${aws_instance.app_server.public_ip}"
}

output "deploy_instructions" {
  value = "After the instance is ready, run: scp -i infrastructure/${var.key_name}.pem -r ../iam-microservices-on-aws ec2-user@${aws_instance.app_server.public_ip}:~/iam-platform"
}
