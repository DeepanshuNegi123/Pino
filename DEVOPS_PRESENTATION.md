# Pioneer — Complete Project & DevOps Presentation Guide

> **Purpose of this document:** A clear, presentation-ready guide explaining the **Pioneer** application and its complete **DevOps architecture** (Terraform, AWS, Docker, Nginx, Ansible, and Nagios) in simple, easy-to-present language.

---

## 1. Problem Solved & Why Choose This Project

### The Problem Pioneer Solves
Students preparing for **aptitude, reasoning, math, and engineering exams** often face cluttered learning websites filled with:
- Forced sign-ups and paywalls before even viewing a single question.
- Heavy ads, slow page loads, and scattered PDFs across multiple links.
- Complicated dashboards that distract from focused problem-solving.

### Why Choose This Project?
1. **Student-First, Zero-Friction Experience:**
   - Students open the site and immediately practice questions, reveal step-by-step solutions, and view embedded PDF study notes—**no login required**.
2. **Built-In Admin Studio (`/admin`):**
   - Admins can publish new categories/topics, add MCQs with explanations, and upload PDF study materials (protected by an `x-admin-key` header in `backend/middleware/auth.js`).
3. **Real-World Full-Stack + DevOps Architecture:**
   - **Frontend:** React 19, React Router 7, Vite 8 (`user/`).
   - **Backend:** Node.js 20, Express 5 (`backend/`), JSON datastore (`backend/data/pioneer-db.json`), static uploads (`backend/uploads/`), and a `/api/health` endpoint.
   - **DevOps:** Instead of manually clicking in the AWS console and SSHing into servers to install packages by hand, the entire **provisioning, deployment, reverse-proxying, containerization, and 24×7 monitoring** is automated with industry-standard DevOps tools.

---

## 2. How DevOps Helps This Project

Without DevOps, deploying this app manually on a cloud server means:
1. Logging into AWS Console and clicking through 15 screens to launch EC2 servers and configure firewall rules.
2. SSHing into servers and manually running `apt update`, installing Node.js, cloning code, building React, setting up Nginx, and creating Linux `systemd` background services.
3. Having no idea if the site crashes at 2:00 AM until a user complains.

**With DevOps in Pioneer, we get:**

| Benefit | How It Helps Pioneer |
| :--- | :--- |
| **Automation (IaC & Config Mgmt)** | **Terraform** creates AWS servers & firewalls in 1 command. **Ansible** configures both servers automatically. |
| **Consistency ("Works on my machine" solved)** | **Docker** packages Node.js, Express, React, and Nginx into identical containers regardless of host OS. |
| **Server Stability on Free-Tier (`t3.micro`)** | Eliminates manual `systemd` scripts, OS dependency conflicts, and messy host-level Nginx configs. |
| **Security & Clean Traffic Routing** | **Nginx** acts as a single entry gateway on Port `80`; backend Port `5000` stays hidden inside Docker's internal network. |
| **24×7 Visibility & Alerts** | A dedicated **Nagios** EC2 server continuously watches the App EC2 and alerts immediately if anything slows down or goes down. |

---

## 3. Each Tool Used & How It Works

### 1) AWS (Amazon Web Services)
- **EC2 (`t3.micro` Ubuntu instances):** Two separate virtual servers in `ap-south-1` (Mumbai):
  - `pioneer-app`: Runs the Pioneer web app (Frontend + Backend containers).
  - `pioneer-nagios`: Dedicated monitoring server watching `pioneer-app`.
- **Security Groups (`nagios-sg`):** Acts as a virtual firewall controlling which ports (`22`, `80`, `5666`) can receive incoming traffic.
- **S3 (`Terraform/storage/main.tf` — Optional):** Object storage configured separately with `prevent_destroy = true` so destroying compute instances never deletes stored PDFs.

### 2) Terraform (Infrastructure as Code)
- **What it does:** Creates, updates, and destroys AWS cloud infrastructure using `.tf` code files instead of manual AWS Console clicks.
- **Files in `Terraform/compute/`:**
  - `main.tf`: Connects to AWS, fetches your current public IP (`checkip.amazonaws.com`), launches `count = 2` EC2 instances, and outputs `nagios_public_ip` and `app_public_ip`.
  - `variables.tf`: Stores configurable defaults (`aws_region = "ap-south-1"`, `instance_type = "t3.micro"`, `ami_id`, `key_name`).
  - `security.tf`: Defines inbound (`ingress`) and outbound (`egress`) firewall rules.
  - `terraform.tfstate`: Tracks the real-world AWS resources Terraform created.

### 3) Git & GitHub
- **What it does:** Acts as the **Single Source of Truth** for both application code and DevOps code (`Terraform/`, `Ansible/`, Dockerfiles).
- Whenever changes are pushed to the `main` branch (`https://github.com/DeepanshuNegi123/Pino.git`), Ansible pulls the latest code onto the EC2 server.

### 4) Docker & Docker Compose (Containerization)
- **What it does:** Packages an application and all its dependencies into lightweight, isolated **containers**.
- **Files in the project:**
  - `backend/dockerfile`: Uses `node:20-alpine` (~50 MB base), installs production dependencies (`npm ci --omit=dev`), copies `backend/` and seed data (`user/src/data/mockTopics.js`), and starts Express on port `5000`.
  - `user/dockerfile`: Uses a **Multi-Stage Build**:
    - *Stage 1 (`node:20-alpine`):* Installs dependencies and runs `npm run build` to compile React into `dist/`.
    - *Stage 2 (`nginx:alpine`):* Throws away Node.js and source files, keeping only the tiny Nginx server + compiled HTML/JS/CSS on port `80`.
  - `docker-compose.yml`: Connects `pioneer-backend` and `pioneer-frontend` on a private Docker bridge network and maps host Port `80` to frontend Port `80`.
  - `.dockerignore`: Excludes `node_modules`, `.git`, `Terraform/`, `Ansible/`, and `Nagious/` from Docker builds so builds stay fast and clean.

### 5) Nginx (Web Server & Reverse Proxy)
- **Why we need Nginx even though Express can serve static files:**
  1. **Performance:** Nginx is built in C specifically to serve static files (`HTML/JS/CSS`) at high speed using very little RAM, leaving Node.js free for API work.
  2. **Single Gateway (No CORS headaches):** Users visit `http://<ip>/`. Nginx serves React for `/` and forwards `/api/...` and `/uploads/...` internally to `http://backend:5000`.
  3. **Production Controls:** Handles upload size limits (`client_max_body_size 20M;`), SPA routing fallback (`try_files $uri $uri/ /index.html;`), and future HTTPS/SSL certificates without changing Node.js code.
- **File:** `user/nginx.conf`.

### 6) Ansible (Configuration Management & Deployment)
- **What it does:** Connects over SSH from your control machine to EC2 instances (agentless—nothing needs to be pre-installed on EC2 except SSH and Python) and executes YAML playbooks.
- **Files in `Ansible/`:**
  - `inventory.ini`: Lists server IPs and SSH keys (`[sshhost]` = `nagios_server`, `[sshhost2]` = `application_server`).
  - `application.yaml`: Installs `git`, `docker.io`, `docker-compose-v2` on App EC2, clones the GitHub repo into `/var/www/pioneer`, and runs `docker compose up --build -d --remove-orphans`.
  - `playbook.yaml`: Installs `docker.io` and `docker-compose-v2` on Nagios EC2, renders `Nagious/pioneer-app.cfg` into `/opt/nagios/conf.d/pioneer-app.cfg` (dynamically injecting the App EC2 IP from `inventory.ini`), mounts `./conf.d:/opt/nagios/etc/conf.d`, enables `cfg_dir=/opt/nagios/etc/conf.d` in `nagios.cfg`, validates config with `nagios -v`, and restarts `pioneer-nagios`.

### 7) Nagios (Continuous Monitoring)
- **What it does:** Runs on its own dedicated EC2 instance (`pioneer-nagios`) using `jasonrivers/nagios:latest` to continuously monitor the App EC2 (`pioneer-app`), checking both **Pioneer Frontend** (`/`) and **Pioneer Backend API** (`/api/health` expecting `"online"`) every 1 minute.
- **File in `Nagious/`:**
  - `Nagious/pioneer-app.cfg`: Jinja2 Nagios configuration template defining `check_pioneer_frontend`, `check_pioneer_api_health`, host `pioneer-app`, and its 2 services. *(Detailed breakdown in Section 7).*

---

## 4. How All Tools Work Together (Step-by-Step Story)

1. **Developer pushes code** (React, Express, Dockerfiles, Compose, Ansible, `Nagious/pioneer-app.cfg`) to **GitHub**.
2. **Terraform** talks to **AWS APIs** and creates:
   - Security Group (`nagios-sg`)
   - EC2 #1 (`pioneer-nagios`)
   - EC2 #2 (`pioneer-app`)
3. We place the 2 public IPs output by Terraform into **`Ansible/inventory.ini`**.
4. **Ansible (`application.yaml`)** SSHs into **EC2 #2 (`pioneer-app`)**:
   - Installs Docker + Compose + Git.
   - Clones the GitHub repo to `/var/www/pioneer`.
   - Runs `docker compose up --build -d` $\to$ builds `pioneer-frontend` (Nginx + React) and `pioneer-backend` (Node/Express) images locally into `/var/lib/docker/` and starts both containers.
5. **Ansible (`playbook.yaml`)** SSHs into **EC2 #1 (`pioneer-nagios`)**:
   - Installs Docker + Compose.
   - Renders `Nagious/pioneer-app.cfg` using `hostvars['application_server']['ansible_host']` from `inventory.ini` into `/opt/nagios/conf.d/pioneer-app.cfg`.
   - Pulls `jasonrivers/nagios:latest` from Docker Hub, mounts `./conf.d:/opt/nagios/etc/conf.d`, ensures `cfg_dir=/opt/nagios/etc/conf.d` is active inside `nagios.cfg`, validates with `/opt/nagios/bin/nagios -v`, and restarts the container.
6. **Students / Users** open `http://<app_public_ip>/` $\to$ hit **Nginx (Port 80)** $\to$ Nginx serves React or proxies `/api/` & `/uploads/` to **Backend (Port 5000)**.
7. **Nagios EC2** checks `pioneer-app` over Port `80` (`/` and `/api/health`) and displays live status for both **Pioneer Frontend** and **Pioneer Backend API** on `http://<nagios_public_ip>/`.

---

## 5. Flow Charts

### Flow Chart A: Infrastructure & Deployment Pipeline

```mermaid
flowchart LR
    Dev["Developer PC (git push)"] --> GH["GitHub Repo (main)"]
    TF["Terraform (apply)"] --> AWS["AWS Cloud: 2x EC2 + Security Group"]
    AWS -->|"Public IPs"| INV["Ansible inventory.ini"]
    INV --> ANS1["Ansible: application.yaml -> App EC2"]
    INV --> ANS2["Ansible: playbook.yaml -> Nagios EC2"]
    CFG["Nagious/pioneer-app.cfg (Template)"] -->|"Injects App IP"| ANS2
    GH -->|"git clone"| ANS1
    ANS1 -->|"docker compose up --build -d"| APP["App Containers (Nginx :80 + Node :5000)"]
    ANS2 -->|"docker compose up -d + cfg_dir"| NAG["Nagios Container (:80)"]
    NAG -->|"Monitors / & /api/health"| APP
```

### Flow Chart B: Live User Request & Container Networking

```text
   Student / Admin Browser
            │
            │  HTTP Request (Port 80)
            ▼
  ┌──────────────────────────────────────────────────────────┐
  │ AWS Security Group (Port 80 Open to 0.0.0.0/0)           │
  └─────────────────────────┬────────────────────────────────┘
                            │
                            ▼
  ┌──────────────────────────────────────────────────────────┐
  │ App EC2 Host  ──►  Docker Port Mapping ("80:80")         │
  │                                                          │
  │   ┌──────────────────────────────────────────────────┐   │
  │   │ Container 1: pioneer-frontend (Nginx :80)        │   │
  │   │  • GET /          ──► Serves React dist/         │   │
  │   │  • /api/*         ──► Proxies to backend:5000    │   │
  │   │  • /uploads/*     ──► Proxies to backend:5000    │   │
  │   └────────────────────────┬─────────────────────────┘   │
  │                            │                             │
  │                            │ Private Docker Network      │
  │                            │ (DNS: http://backend:5000)  │
  │                            ▼                             │
  │   ┌──────────────────────────────────────────────────┐   │
  │   │ Container 2: pioneer-backend (Express :5000)     │   │
  │   │  • Port 5000 is INTERNAL ONLY (Hidden from web!) │   │
  │   │  • Reads/writes backend/data/pioneer-db.json     │   │
  │   └──────────────────────────────────────────────────┘   │
  └──────────────────────────────────────────────────────────┘
```

---

## 6. Ports Mapped & Working of Each Port

| Port | Where Used | Who Can Access It? (`security.tf` / Docker) | Purpose & How It Works |
| :---: | :--- | :--- | :--- |
| **`22`** | Both EC2 instances | **Your Public IP only** (`my_ip/32`) | **SSH:** Used by you and Ansible to securely log in and run commands on EC2. |
| **`80`** | App EC2 (`"80:80"`) & Nagios EC2 (`"80:80"`) | **Public Internet** (`0.0.0.0/0`) | **HTTP:** Main web traffic port. On App EC2, Docker maps EC2 Port `80` $\to$ Nginx Container Port `80`. On Nagios EC2, maps EC2 Port `80` $\to$ Nagios Web Dashboard. |
| **`5000`** | App Backend Container | **Internal Docker Network ONLY** | **Express API Port:** Node.js listens on `5000`. Not exposed in `docker-compose.yml` (`ports:`), so hackers cannot hit Express directly; only Nginx can reach `http://backend:5000`. |
| **`5173`** | Local Dev Only | **Localhost (`npm run dev:user`)** | **Vite Dev Server:** Used only during local development on your laptop (`vite.config.js` proxies `/api` to `localhost:5000`). Not used in Docker/EC2 production. |
| **`5666`** | NRPE Agent (Optional) | **Configured in `security.tf`** | **Nagios NRPE Port:** Used when Nagios asks a remote Linux host to run internal OS checks (CPU, Disk, RAM). *Never* opened in a web browser. |

---

## 7. Nagios — Deep Dive (Most Important Section)

### Why Put Nagios on a Separate EC2 Instance?
Never monitor a server *only* from inside itself. If the App EC2 crashes, freezes, or loses network connectivity, a monitoring tool running on that same App EC2 crashes with it and **cannot send alerts**. Keeping Nagios on **EC2 #1 (`pioneer-nagios`)** ensures an independent "watchdog" outside **EC2 #2 (`pioneer-app`)**.

### How Nagios Evaluates Health: Exit Codes (`0`, `1`, `2`, `3`)
Nagios runs small scripts/binaries called **plugins** and decides status strictly from the program's **Linux exit code**:

| Exit Code | Status | Badge Color | Meaning & Action |
| :---: | :--- | :--- | :--- |
| **`0`** | **OK** | Green | Service/metric is healthy and within thresholds. |
| **`1`** | **WARNING** | Yellow | Warning threshold crossed (e.g., API response > 1.5s, disk 85% full). App still works, needs attention. |
| **`2`** | **CRITICAL** | Red | Service is down or threshold severely broken (e.g., HTTP status != 200, connection refused, disk 98% full). Triggers immediate alert. |
| **`3`** | **UNKNOWN** | Orange / Grey | Plugin failed to run properly (missing dependency, permission denied, wrong syntax, or timeout). |

### What Is "Swap" in Nagios?
- **Swap** is emergency virtual memory on the Linux hard disk used when physical RAM becomes full.
- Nagios includes a default localhost check (`check_swap`).
- **AWS EC2 Nuance:** Default AWS Ubuntu `t3.micro` instances have **1 GB RAM and 0 MB of Swap** configured. Therefore, `check_swap` sees `0 MB out of 0 MB` on fresh EC2 machines unless a swapfile is manually created.

### How Custom Plugins Work in Nagios (6-Step Workflow)
Whether on bare-metal or inside Docker Nagios, custom plugins follow the exact same lifecycle:
1. **Write a Plugin Script** (Bash/Python) that outputs a single status line and exits with `0`, `1`, `2`, or `3` (e.g., curling `http://<app_ip>/api/health` and checking status `200` + response time).
2. **Make It Executable:** `chmod 0755 check_pioneer.sh` (must be executable by the `nagios` user).
3. **Define a `command`:** Map a command name to the script path (e.g., `/opt/Custom-Nagios-Plugins/check_pioneer.sh $HOSTADDRESS$`).
4. **Define a `host` and `service`:** Tell Nagios the App EC2 IP and attach your `check_command`.
5. **Mount into Docker Nagios (`volumes:`):** Mount the `.cfg` file into `/opt/nagios/etc/conf.d/` and the plugin script into `/opt/Custom-Nagios-Plugins/`.
6. **Validate & Restart:** Check container logs (`docker logs pioneer-nagios`) and test manually (`docker exec -it pioneer-nagios ...`).

#### Best Practices: What NOT to Do with Custom Plugins
- **Don't** put plugins inside `/home/ubuntu/` or `/root/` (the `nagios` user gets Permission Denied $\to$ `UNKNOWN`).
- **Don't** omit `exit 0/1/2/3` or print huge multi-line HTML dumps.
- **Don't** mount an empty folder directly over `/opt/nagios/etc` in Docker (that hides Nagios's built-in `nagios.cfg` and `commands.cfg`—mount specific files into `/opt/nagios/etc/conf.d/` instead).

### How Nagios Communicates with the App EC2 (Implemented in `Nagious/pioneer-app.cfg`)
1. **External App Monitoring (Port `80` — Active Now):**
   - `Nagious/pioneer-app.cfg` defines two commands using Nagios's built-in `check_http` plugin:
     - `check_pioneer_frontend`: `$USER1$/check_http -I $HOSTADDRESS$ -p 80 -u /`
     - `check_pioneer_api_health`: `$USER1$/check_http -I $HOSTADDRESS$ -p 80 -u /api/health -s "online"`
   - Host `pioneer-app` receives the App EC2's IP dynamically via Ansible (`{{ hostvars['application_server']['ansible_host'] }}`) and uses `check_pioneer_frontend` as its host check (so AWS blocking ICMP Ping never triggers false `DOWN` alerts).
   - One `/api/health` check verifies **AWS network + Port 80 + Docker + Nginx + Express backend** all at once.
2. **Internal OS Monitoring (Port `5666` via NRPE — Optional Future Add-on):**
   - Requires installing `nagios-nrpe-server` on the App EC2 and opening Port `5666` **from the Nagios EC2's IP** in `Terraform/compute/security.tf` to inspect internal CPU load, disk space, and running processes.

### Why We Switched Nagios from Native `apt` to Docker
- Native Ubuntu `nagios4` + `apache2` restricts `/nagios4` to localhost (`127.0.0.1`) and requires manual `htdigest`/Apache module setup, frequently causing **`403 Forbidden`**.
- Running `jasonrivers/nagios:latest` in Docker keeps Apache + PHP + CGI pre-configured *inside* the container so the dashboard works cleanly on Port `80` with zero host Apache configuration.
- `Ansible/playbook.yaml` automatically mounts `/opt/nagios/conf.d` into `/opt/nagios/etc/conf.d`, waits for `nagios.cfg` inside the container, appends `cfg_dir=/opt/nagios/etc/conf.d`, validates syntax via `/opt/nagios/bin/nagios -v /opt/nagios/etc/nagios.cfg`, and restarts the container.

---

## 8. Commands Used in Each Tool

### Terraform (Run inside `Terraform/compute/`)
```bash
terraform init       # Downloads AWS & HTTP providers
terraform plan       # Previews what EC2 & Security Groups will be created
terraform apply      # Creates the AWS infrastructure and prints IPs
terraform show       # Displays current created resources & details
terraform destroy    # Deletes all created AWS compute resources
```

### Git (Run from repo root `/mnt/d/Pioneer`)
```bash
git status
git add .
git commit -m "Describe your change"
git push origin main
```

### Ansible (Run inside `Ansible/`)
```bash
# Test SSH connectivity to all servers
ansible all -i inventory.ini -m ping

# Deploy Pioneer App (Docker + Nginx + Backend) on App EC2
ansible-playbook -i inventory.ini application.yaml

# Deploy Nagios Monitoring Container on Nagios EC2
ansible-playbook -i inventory.ini playbook.yaml
```

### Docker & Docker Compose (On App EC2 `/var/www/pioneer` or Nagios EC2 `/opt/nagios`)
```bash
docker compose up --build -d --remove-orphans               # Build & start in background
docker compose ps                                            # Check running containers
docker compose logs -f                                       # View live container logs
docker compose down                                          # Stop & remove containers
docker images                                                # List images stored in /var/lib/docker
docker exec pioneer-nagios /opt/nagios/bin/nagios -v /opt/nagios/etc/nagios.cfg  # Validate Nagios cfg
docker exec -it <container_name> sh                          # Open shell inside container
```

---

## 9. Problems Faced & Solutions (Great for Viva / Q&A!)

| # | Problem Faced | Root Cause | Solution Applied |
| :-: | :--- | :--- | :--- |
| **1** | **Heavy Ansible Playbook & EC2 Freeze Risk** | Original `application.yaml` (120 lines) installed Node, Nginx, systemd, and ran `npm run build` directly on bare-metal `t3.micro` (only **1 GB RAM**), risking OOM crashes and CPU credit exhaustion. | Containerized frontend & backend using Docker + multi-stage `nginx:alpine` build; reduced `application.yaml` to 54 lines. |
| **2** | **Backend Container Crash (`ERR_MODULE_NOT_FOUND`)** | `backend/service/dbservice.js` imports `../../user/src/data/mockTopics.js`, which wasn't available when Docker only copied `./backend`. | Set `backend` build context to `.` in `docker-compose.yml` and copied `user/src/data/mockTopics.js` into `/app/user/src/data/mockTopics.js` inside `backend/dockerfile`. |
| **3** | **Nagios `403 Forbidden` Error on `/nagios4`** | Ubuntu's `nagios4` Apache config (`nagios4-cgi.conf`) restricts access to `127.0.0.1` and requires Digest auth + CGI/PHP configuration out of the box. | Replaced native `nagios4`/`apache2` setup in `Ansible/playbook.yaml` with `jasonrivers/nagios:latest` via Docker Compose (pre-configured Apache inside container). |
| **4** | **App EC2 IP Changes on Every Recreate** | Hardcoding the App EC2 IP in Nagios config breaks whenever EC2 restarts or Terraform recreates instances. | Made `Nagious/pioneer-app.cfg` a Jinja2 template using `{{ hostvars['application_server']['ansible_host'] }}` so `playbook.yaml` auto-injects the latest IP from `inventory.ini`. |
| **5** | **Custom `conf.d/` Not Loaded or Verified in Container** | Mounting an empty directory over `/opt/nagios/etc` wipes built-in `nagios.cfg`; also `conf.d` must be registered in `nagios.cfg`. | Mounted only `./conf.d:/opt/nagios/etc/conf.d`, waited for `nagios.cfg`, ensured `cfg_dir=/opt/nagios/etc/conf.d`, validated with `nagios -v`, and restarted `pioneer-nagios`. |
| **6** | **Git Commit Ignored Changes (`Everything up-to-date`)** | On WSL, `cd ansible` (lowercase `a`) worked on Windows NTFS, **but Git is case-sensitive** and tracks `Ansible/` (capital `A`), so `git add playbook.yaml` matched nothing. | Always run Git commands from `/mnt/d/Pioneer` using exact casing (`git add Ansible/playbook.yaml`). |
| **7** | **Frontend API Routing & PDF Upload Limit** | Production React calls `/api/...` and `/uploads/...`; Nginx defaults to 1 MB max upload size (`413 Payload Too Large`) and returns 404 on React Router page refreshes. | Configured `user/nginx.conf` with `try_files $uri $uri/ /index.html;`, `client_max_body_size 20M;`, and reverse proxy rules to `http://backend:5000`. |
| **8** | **AWS Blocking Nagios Ping & NRPE (`5666`)** | AWS Security Groups block ICMP Ping by default, causing Nagios's default `check_ping` to report a healthy EC2 as `DOWN`. Also, `5666` in `security.tf` only allowed `my_ip/32`. | Configured `pioneer-app` host in `Nagious/pioneer-app.cfg` to use `check_pioneer_frontend` (Port `80` HTTP) instead of Ping, and kept `5666` optional for future NRPE OS checks. |
| **9** | **Where Are Docker Images Stored?** | Confusion on whether images go to AWS ECR/S3 or stay on EC2. | In Option 1 (`git clone` + `docker compose up --build`), images are stored locally on EC2's EBS disk at `/var/lib/docker/`. For zero-build EC2 deployments in larger teams, pre-built images are pushed to **Amazon ECR**. |
