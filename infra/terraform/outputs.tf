output "public_ip" {
  value = aws_eip.app.public_ip
}

output "url" {
  value = "https://${var.hostname}"
}

output "backup_bucket" {
  value = aws_s3_bucket.backup.bucket
}

# Ansible reads this file. Terraform owns the machine; Ansible owns what runs on it.
resource "local_file" "inventory" {
  filename        = "${path.module}/../ansible/inventory/production.ini"
  file_permission = "0644"
  content         = <<-EOT
    [app]
    ${aws_eip.app.public_ip} ansible_user=ubuntu

    [app:vars]
    app_hostname=${var.hostname}
    backup_bucket=${aws_s3_bucket.backup.bucket}
    aws_region=${var.aws_region}
  EOT
}
