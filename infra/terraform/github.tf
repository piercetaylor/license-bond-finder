# Lets the deploy workflow open SSH to its own runner IP for the length of one job.
# GitHub OIDC, so no long-lived AWS keys are stored in GitHub.

variable "github_repo" {
  type    = string
  default = "piercetaylor/license-bond-finder"
}

# Repos created after 2026-07-15 get immutable OIDC subjects: owner@id/repo@id.
# gh api repos/OWNER/REPO --jq '"\(.owner.id) \(.id)"'
variable "github_ids" {
  type    = object({ owner = number, repo = number })
  default = { owner = 75853675, repo = 1487370652 }
}

locals {
  github_owner = split("/", var.github_repo)[0]
  github_name  = split("/", var.github_repo)[1]
  github_subjects = [
    "repo:${local.github_owner}@${var.github_ids.owner}/${local.github_name}@${var.github_ids.repo}:environment:production",
    "repo:${var.github_repo}:environment:production",
  ]
}

resource "aws_iam_openid_connect_provider" "github" {
  url            = "https://token.actions.githubusercontent.com"
  client_id_list = ["sts.amazonaws.com"]
}

data "aws_iam_policy_document" "assume_github" {
  statement {
    actions = ["sts:AssumeRoleWithWebIdentity"]
    principals {
      type        = "Federated"
      identifiers = [aws_iam_openid_connect_provider.github.arn]
    }
    condition {
      test     = "StringEquals"
      variable = "token.actions.githubusercontent.com:aud"
      values   = ["sts.amazonaws.com"]
    }
    # Only jobs that run in the repo's `production` environment.
    condition {
      test     = "StringEquals"
      variable = "token.actions.githubusercontent.com:sub"
      values   = local.github_subjects
    }
  }
}

data "aws_iam_policy_document" "deploy_ssh" {
  statement {
    actions = [
      "ec2:AuthorizeSecurityGroupIngress",
      "ec2:RevokeSecurityGroupIngress",
    ]
    resources = [aws_security_group.web.arn]
  }
}

resource "aws_iam_role" "deploy" {
  name               = "license-bond-finder-deploy"
  assume_role_policy = data.aws_iam_policy_document.assume_github.json
}

resource "aws_iam_role_policy" "deploy_ssh" {
  name   = "temporary-ssh"
  role   = aws_iam_role.deploy.id
  policy = data.aws_iam_policy_document.deploy_ssh.json
}

output "deploy_role_arn" {
  value = aws_iam_role.deploy.arn
}

output "security_group_id" {
  value = aws_security_group.web.id
}
