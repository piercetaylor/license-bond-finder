# Infrastructure

Terraform creates the machine and the things around it. Ansible configures what runs on it.

| Terraform | Ansible |
|---|---|
| EC2 host (Ubuntu 24.04, arm64), Elastic IP, security group | Users, SSH hardening, ufw, fail2ban, unattended upgrades |
| S3 backup bucket, 14-day expiry, public access blocked | PostgreSQL 16, app role and database, local-only `pg_hba` |
| IAM role that can only `PutObject` to that bucket | Node.js 22, Caddy with automatic TLS and security headers |
| Cloudflare A record | App release, migrations, systemd unit, nightly `pg_dump` |
| Ansible inventory file | |

`www.<hostname>` is a CNAME to `<hostname>` added by hand in the Cloudflare dashboard (DNS only, not proxied). Caddy redirects it to `<hostname>`.

The split: anything with a cloud API and a bill is Terraform's. Anything inside the OS is Ansible's. Replacing the host means `terraform apply` then one playbook run.

## First deploy

Prerequisites: AWS credentials, a Cloudflare API token with DNS edit on one zone, an SSH key.

Keep the Cloudflare token in `infra/terraform/.env` (gitignored) as `export CLOUDFLARE_API_TOKEN="..."`, and run `source .env` from `infra/terraform` in each shell (Git Bash on Windows).

```sh
# 1. State bucket and budget alarm (local state, once)
cd infra/terraform/bootstrap
terraform init && terraform apply -var budget_email=you@example.com

# 2. Host, bucket, DNS
cd ..
cp backend.hcl.example backend.hcl            # fill in the state bucket name
cp terraform.tfvars.example terraform.tfvars  # fill in
terraform init -backend-config=backend.hcl
terraform apply                               # writes ../ansible/inventory/production.ini

# 3. Configure the host and deploy (Linux, macOS, or WSL; Ansible does not run on Windows)
cd ../ansible
cp group_vars/app/vault.yml.example group_vars/app/vault.yml   # fill in
ansible-vault encrypt group_vars/app/vault.yml
ansible-galaxy collection install -r requirements.yml
(cd ../.. && npm run release)                 # builds widget + app into app/release.tar.gz
ansible-playbook site.yml --ask-vault-pass
```

A second `ansible-playbook site.yml` run should report `changed=0`.

On Windows, run step 3 in WSL. Copy the SSH key into WSL rather than pointing at `/mnt/c`, since SSH rejects keys with open permissions there:

```sh
mkdir -p ~/.ssh && cp /mnt/c/Users/<you>/.ssh/id_ed25519 ~/.ssh/ && chmod 600 ~/.ssh/id_ed25519
```

Ansible ignores `ansible.cfg` in a world-writable directory, which includes anything under `/mnt/c`. Point at it explicitly from `infra/ansible`:

```sh
export ANSIBLE_CONFIG=$PWD/ansible.cfg
```

## Later deploys

Push a `v*` tag. `deploy.yml` builds the release, runs the `app` role, and checks `/api/bonds?state=MO` over HTTPS.

To configure the whole host from GitHub instead of a laptop (first deploy, or after changing a role), run **Deploy** from the Actions tab with **full** checked.

## Extraction from GitHub

Run **Extract** from the Actions tab. It runs the extraction CLI on the chosen sources and model, writes results to the production database through an SSH tunnel (records that pass the grounding check are published at once), and uploads the raw responses as an artifact. Check or take down records at `/admin/review`. Check **dry_run** to print results without writing.

Extract also runs by itself when a push to `main` adds or changes files in `extract/sources/`, on those files only, with Haiku. The **Sources** workflow opens those pull requests. For it to open them, turn on Settings → Actions → General → "Allow GitHub Actions to create and approve pull requests".

## GitHub settings

The `production` environment needs:

- Secrets: `DEPLOY_SSH_KEY`, `DEPLOY_HOST`, `DB_PASSWORD`, `ADMIN_PASSWORD`, `SESSION_SECRET`, `AWS_DEPLOY_ROLE_ARN` (Terraform output `deploy_role_arn`), `ANTHROPIC_API_KEY`
- Variables: `APP_HOSTNAME`, `AWS_REGION`, `SECURITY_GROUP_ID` (output `security_group_id`), `BACKUP_BUCKET` (output `backup_bucket`)

`DB_PASSWORD`, `ADMIN_PASSWORD`, and `SESSION_SECRET` must match `vault.yml` if you also run Ansible locally. Use a dedicated key for `DEPLOY_SSH_KEY`, not a personal one. Generate it with `ssh-keygen -t ed25519 -f ~/.ssh/lbf-deploy -C lbf-deploy -N ""`, put the private key in the secret, and put the `.pub` line in `common_deploy_public_key` in `group_vars/app/vars.yml`. The next full Ansible run authorizes it.

## SSH access

Port 22 is open only to `admin_cidr`. The site itself is served from the EC2 host; your IP is only an SSH allow-list entry.

- Your IP changed (campus or home DHCP): set the new `/32` in `terraform.tfvars` and run `terraform apply`. Only the SSH rule changes.
- GitHub runners have no fixed IP. `deploy.yml` assumes the `license-bond-finder-deploy` role through GitHub OIDC (no stored AWS keys), adds a rule for the runner's IP, deploys, and removes the rule in an `always()` step. That role can only add and remove rules on this one security group, and only jobs in the `production` environment can assume it.

## Backups

Nightly at 03:17 UTC, `pg_dump --format=custom` streams to `s3://<backup bucket>/pg/`. The host can write but not read or delete, so a compromised host cannot destroy old backups. Restore from a laptop with read access:

```sh
aws s3 cp s3://<bucket>/pg/<file>.dump - | pg_restore --clean --no-owner -d bonds
```
