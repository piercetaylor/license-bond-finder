variable "aws_region" {
  type    = string
  default = "us-east-2"
}

variable "instance_type" {
  description = "Graviton (arm64). t4g.small has 2 GB RAM for Node and Postgres."
  type        = string
  default     = "t4g.small"
}

variable "admin_cidr" {
  description = "Your current public IP as a /32. Only this address can reach SSH. Update and re-apply when it changes."
  type        = string

  validation {
    condition     = can(cidrhost(var.admin_cidr, 0)) && endswith(var.admin_cidr, "/32")
    error_message = "admin_cidr must be a single IPv4 address, e.g. 203.0.113.7/32."
  }
}

variable "ssh_public_key" {
  description = "Contents of the public key used by Ansible, e.g. ~/.ssh/id_ed25519.pub."
  type        = string
}

variable "cloudflare_zone_id" {
  type = string
}

variable "hostname" {
  description = "Full DNS name for the site, e.g. bonds.example.com."
  type        = string
}

variable "backup_retention_days" {
  type    = number
  default = 14
}
