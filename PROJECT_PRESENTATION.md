# Pioneer — Complete Project & Presentation Guide

> **Purpose:** A complete, up-to-date reference and slide-ready presentation document covering **every working part** of the **Pioneer** platform—both the full-stack web application and its automated AWS DevOps pipeline.

---

## 1. Project Overview

**Pioneer** is a fast, distraction-free **Practice & Knowledge Platform** for aptitude, reasoning, math, and engineering preparation.

### Problem Solved
- Traditional exam-prep sites lock questions behind forced sign-ups, paywalls, and ad-heavy layouts.
- Study PDFs and practice questions are often scattered across different links.
- Manual cloud deployments (clicking AWS Console screens, SSHing to configure Node/Nginx/systemd) are slow, error-prone, and lack uptime monitoring.

### Solution Delivered
1. **Zero-Friction Student Experience:** Students open the site and immediately browse topics, solve MCQs, reveal step-by-step explanations, and read embedded PDF study materials—**with no login required**.
2. **Protected Admin Studio (`/admin`):** Authorized admins can create topics/categories, add questions with explanations, and attach/import PDF notes.
3. **End-to-End Automated DevOps:** Cloud servers, security groups, multi-container Docker deployment, Nginx reverse proxying, Ansible automation, and 24×7 Nagios health monitoring are all defined as code.

---

## 2. Everything Working in the Application

### A. Frontend (`user/`)
- **Tech Stack:** React `19.3.1`, React Router DOM `7.18.6`, Vite `8.3.6`
- **Routing (`user/src/App.jsx`):**
  | Route | Page / View | Access |
  | :--- | :--- | :--- |
  | `/` | Landing Page with hero, topic explorer & stats | Public |
  | `/practice` | Interactive MCQ practice with step-by-step solutions & sidebar navigation | Public |
  | `/notes` | Study materials & embedded PDF viewer | Public |
  | `/course` | Course overview & details | Public |
  | `/admin` | Admin Studio for managing topics, questions & PDFs | Admin (`x-admin-key`) |
- **UI Components (`user/src/components/`):**
  - `Navbar.jsx` — Top navigation & search bar
  - `LandingPage.jsx` — Topic discovery & quick-start entry
  - `SidebarExplorer.jsx` — Category & topic tree navigation
  - `QuestionCard.jsx` — MCQ options, answer validation & explanation reveal
  - `MaterialViewer.jsx` — Embedded PDF & study material viewer (`user/public/docs/` + `/uploads/`)
  - `CoursePage.jsx` — Course view
  - `AdminDashboard.jsx` & `AdminImportModal.jsx` — Admin management & import tools
  - `loader.jsx` — Loading state indicator
- **Client Persistence (`user/src/utils/pdfStorage.js` & `App.jsx`):**
  - Caches topic categories in `localStorage` and uploaded PDFs in browser `IndexedDB` alongside server-side persistence.

### B. Backend (`backend/`)
- **Tech Stack:** Node.js `20`, Express `5.3.0` (`backend/app.js`, `backend/server.js`), running on port `5000` (`process.env.PORT || 5000`).
- **API Endpoints:**
  | Endpoint Prefix | File | Purpose |
  | :--- | :--- | :--- |
  | `/api/topics` | `backend/routes/topic.js` | Fetch all categories/topics, get topic by ID, create topics, attach PDF/S3 materials |
  | `/api/courses` | `backend/routes/course.js` | List/search courses, get course by ID, create/update courses |
  | `/api/enrollments` | `backend/routes/enrollment.js` | List enrollments, enroll, cancel enrollment |
  | `/api/users` | `backend/routes/user.js` | List/get users & update profile |
  | `/api/health` | `backend/app.js` | Returns `{ status: "online", timestamp, service: "Pioneer API" }` for monitoring |
  | `/uploads/*` | `backend/app.js` | Serves static uploaded PDFs/images with cross-origin headers |
- **Authentication Middleware (`backend/middleware/auth.js`):**
  - All `GET` and `OPTIONS` requests are **100% public** for zero-friction student access.
  - Write operations (`POST`, `PUT`, `DELETE`) require the `x-admin-key` header (`process.env.ADMIN_KEY` or configured default).
- **Data Storage (`backend/service/dbservice.js`):**
  - Persists categories, courses, and users to `backend/data/pioneer-db.json`, auto-seeded on first run from `user/src/data/mockTopics.js`.
  - Also supports serving the built `user/dist` SPA directly when run in single-server mode (`npm start` from root).

---

## 3. Complete DevOps Architecture & Working Components

### 1) Cloud Infrastructure — AWS & Terraform (`Terraform/`)
- **Compute (`Terraform/compute/`):**
  - `variables.tf`: Deploys in `ap-south-1` (Mumbai) using `t3.micro` Ubuntu instances (`ami-083cf4acad89c8905`) and SSH key `aws-key-pair`.
  - `main.tf`: Provisions `count = 2` EC2 instances:
    1. `pioneer-nagios` (Index `0`) — Dedicated monitoring server
    2. `pioneer-app` (Index `1`) — Application host (Frontend + Backend containers)
    - Outputs `nagios_public_ip` and `app_public_ip`.
  - `security.tf`: Creates Security Group `nagios-sg` using `checkip.amazonaws.com` to dynamically lock admin ports to the developer's current public IP:
    - Port `22` (SSH): `my_ip/32`
    - Port `80` (HTTP): `0.0.0.0/0`
    - Port `5666` (NRPE): `my_ip/32`
    - Outbound (`egress`): All traffic allowed (for `apt`, Docker Hub, GitHub).
- **Isolated Storage (`Terraform/storage/main.tf`):**
  - Optional S3 bucket configuration kept in a **separate Terraform state** with `lifecycle { prevent_destroy = true }` so running `terraform destroy` on `compute/` never deletes stored PDFs.

### 2) Containerization — Docker & Docker Compose
- **Backend Image (`backend/dockerfile`):**
  - Base: `node:20-alpine`
  - Installs production-only dependencies (`npm ci --omit=dev`).
  - Copies `backend/` and seed file `user/src/data/mockTopics.js` into `/app/user/src/data/mockTopics.js`.
  - Exposes port `5000` and runs `node server.js`.
- **Frontend Image (`user/dockerfile` — Multi-Stage Build):**
  - **Stage 1 (`node:20-alpine`):** Installs packages (`npm ci`) and builds production bundle (`npm run build` → `/app/dist`).
  - **Stage 2 (`nginx:alpine`):** Copies only `/app/dist` and `user/nginx.conf`, discarding Node.js and source code to keep the runtime image tiny.
- **Orchestration (`docker-compose.yml`):**
  - Runs `pioneer-backend` (build context `.` so it can access both `backend/` and `user/src/data/mockTopics.js`) and `pioneer-frontend` (port `80:80`, `depends_on: backend`).
  - `.dockerignore` excludes `node_modules`, `.git`, `Terraform/`, `Ansible/`, and `Nagious/` from image builds.

### 3) Reverse Proxy & Gateway — Nginx (`user/nginx.conf`)
- Listens on port `80` inside `pioneer-frontend` and acts as the single entry point:
  - `/` → Serves static React build (`/usr/share/nginx/html`) with SPA fallback (`try_files $uri $uri/ /index.html;`) so page refreshes on `/practice`, `/notes`, or `/admin` never 404.
  - `/api/` → Reverse-proxies internally to `http://backend:5000` over Docker's private bridge network.
  - `/uploads/` → Proxies uploaded PDFs/files to `http://backend:5000` with `client_max_body_size 20M;` (preventing `413 Payload Too Large` on PDF uploads).
- Keeps Express port `5000` completely hidden from the public internet.

### 4) Configuration Management — Ansible (`Ansible/`)
- **Inventory (`Ansible/inventory.ini`):**
  - `[sshhost]` → `nagios_server`
  - `[sshhost2]` → `application_server`
- **App Deployment (`Ansible/application.yaml` targeting `sshhost2`):**
  - Updates `apt` cache, installs `git`, `docker.io`, and `docker-compose-v2`, and ensures `docker` service is enabled/started.
  - Adds `ubuntu` user to `docker` group and clones/pulls `main` branch into `/var/www/pioneer`.
  - Runs `docker compose up --build -d --remove-orphans`.
- **Nagios Deployment (`Ansible/playbook.yaml` targeting `sshhost`):**
  - Updates `apt` cache, installs `docker.io` and `docker-compose-v2`, and starts `docker`.
  - Creates `/opt/nagios` and `/opt/nagios/conf.d`.
  - Uses Ansible `template:` to render `Nagious/pioneer-app.cfg` into `/opt/nagios/conf.d/pioneer-app.cfg`, automatically injecting `application_server`'s IP from `inventory.ini`.
  - Generates `/opt/nagios/docker-compose.yml` using `jasonrivers/nagios:latest` (port `80:80`, volume `./conf.d:/opt/nagios/etc/conf.d`, credentials `NAGIOSADMIN_USER`/`NAGIOSADMIN_PASS`) with a built-in Docker `healthcheck` (`test -f /opt/nagios/etc/nagios.cfg`).
  - Starts the container with `docker compose up -d --wait --remove-orphans`.

### 5) Continuous Monitoring — Nagios (`Nagious/pioneer-app.cfg`)
- Runs on a **separate EC2 instance (`pioneer-nagios`)** so monitoring remains independent even if `pioneer-app` crashes.
- **Custom Checks Configured (`Nagious/pioneer-app.cfg`):**
  - `check_pioneer_frontend`: `$USER1$/check_http -I $HOSTADDRESS$ -p 80 -u /`
  - `check_pioneer_api_health`: `$USER1$/check_http -I $HOSTADDRESS$ -p 80 -u /api/health -s "online"`
  - Host `pioneer-app`: Uses `check_pioneer_frontend` as its host check (avoiding false `DOWN` alerts caused by AWS blocking ICMP Ping) and checks every `1` minute (`max_check_attempts 3`).
  - Two monitored services on `pioneer-app`: **Pioneer Frontend** and **Pioneer Backend API**.
- **Nagios Health Exit Codes:** `0` = `OK` (Green), `1` = `WARNING` (Yellow), `2` = `CRITICAL` (Red), `3` = `UNKNOWN` (Orange/Grey).

---

## 4. Architecture & Traffic Flow Diagrams

### Flow A: Infrastructure & Deployment Pipeline
```mermaid
flowchart LR
    Dev["Developer (git push)"] --> GH["GitHub Repo (main)"]
    TF["Terraform (apply)"] --> AWS["AWS Cloud: 2x t3.micro EC2 + nagios-sg"]
    AWS -->|"Public IPs"| INV["Ansible/inventory.ini"]
    INV --> APP_ANS["Ansible: application.yaml -> pioneer-app"]
    INV --> NAG_ANS["Ansible: playbook.yaml -> pioneer-nagios"]
    GH -->|"git clone"| APP_ANS
    CFG["Nagious/pioneer-app.cfg (Jinja2)"] -->|"Injects App IP"| NAG_ANS
    APP_ANS -->|"docker compose up --build -d"| APP["pioneer-frontend (:80) + pioneer-backend (:5000)"]
    NAG_ANS -->|"docker compose up -d --wait"| NAG["pioneer-nagios (:80)"]
    NAG -->|"HTTP checks: / & /api/health"| APP
```

### Flow B: Live User Request & Container Networking
```mermaid
flowchart TB
    User["Student / Admin Browser"] -->|"HTTP :80"| SG["AWS Security Group (Port 80 Open)"]
    SG --> FE["pioneer-frontend (Nginx :80)"]
    FE -->|"GET / (React SPA)"| DIST["Static /usr/share/nginx/html"]
    FE -->|"GET/POST /api/*"| BE["pioneer-backend (Express :5000 - Internal Only)"]
    FE -->|"GET /uploads/*"| BE
    BE <-->|"Read/Write"| DB["backend/data/pioneer-db.json & uploads/"]
```

---

## 5. Ports, Security & Data Lifecycle Summary

| Port | Where Used | Access Control | Role |
| :---: | :--- | :--- | :--- |
| **`22`** | Both EC2 instances | Developer IP only (`/32`) | SSH & Ansible automation |
| **`80`** | `pioneer-app` & `pioneer-nagios` | Public (`0.0.0.0/0`) | Nginx app gateway & Nagios Web UI |
| **`5000`** | `pioneer-backend` container | Internal Docker bridge only | Express API (never exposed publicly) |
| **`5173`** | Local development only | `localhost` | Vite dev server (`npm run dev:user`) |
| **`5666`** | Security Group (`nagios-sg`) | Developer IP (`/32`) | Optional future NRPE OS monitoring |

- **Instance Ephemerality:** App code, Dockerfiles, and Nagios configs live in Git/Ansible, while `/opt/nagios/conf.d` and `/var/lib/docker/` live on EC2's root disk. Running `terraform destroy` tears down instances cleanly, and re-running Terraform + Ansible rebuilds the entire environment from scratch.

---

## 6. Slide-by-Slide PPT Content (12 Slides)

### Slide 1: Title Slide
- **Title:** Pioneer — Practice & Knowledge Platform with Automated Cloud DevOps
- **Subtitle:** Full-Stack Web App + Terraform, Docker, Nginx, Ansible & Nagios on AWS
- **Speaker Notes:** Introduce Pioneer as both a student-focused learning platform and a complete automated DevOps deployment on AWS.

### Slide 2: Problem Statement & Objectives
- **Bullets:**
  - Forced logins, ads, and paywalls slow down exam preparation.
  - Study PDFs and practice questions are fragmented.
  - Manual cloud deployments are inconsistent and lack uptime alerts.
  - **Goal:** Zero-login learning platform + fully automated, monitored cloud infrastructure.
- **Visual:** 2-column comparison (*Problem* vs. *Pioneer Solution*).

### Slide 3: Application Features & Tech Stack
- **Bullets:**
  - **Frontend:** React 19, React Router 7, Vite 8 (`/`, `/practice`, `/notes`, `/course`, `/admin`).
  - **Backend:** Node.js 20, Express 5 REST API + `/api/health` + JSON datastore (`pioneer-db.json`).
  - **Access Model:** Public read-only `GET` for students; `x-admin-key` header required for Admin writes.
  - **PDF Notes:** Built-in viewer + 20 MB upload support + client `IndexedDB` caching.
- **Visual:** App UI screenshot + Frontend-to-Backend API diagram.

### Slide 4: Why DevOps? (Manual vs. Automated)
- **Bullets:**
  - **Terraform** replaces manual AWS Console setup with repeatable IaC.
  - **Docker** eliminates "works on my machine" dependency issues on `t3.micro` (1 GB RAM).
  - **Nginx** serves static files fast and shields Express port `5000`.
  - **Ansible** automates server setup and dynamic monitoring config.
  - **Nagios** provides 24×7 external health checks.
- **Visual:** Comparison table (*Manual Deployment* vs. *DevOps Pipeline*).

### Slide 5: Overall System Architecture
- **Bullets:**
  - Single GitHub repository (`main`) holds application + IaC + automation code.
  - Terraform provisions 2 EC2s (`pioneer-app`, `pioneer-nagios`) and `nagios-sg`.
  - Ansible deploys Dockerized app on `pioneer-app` and Dockerized Nagios on `pioneer-nagios`.
- **Visual:** Flow A diagram (GitHub → Terraform → Ansible → App EC2 + Nagios EC2).

### Slide 6: Cloud Infrastructure (AWS & Terraform)
- **Bullets:**
  - Region: `ap-south-1` | Compute: `2 × t3.micro` Ubuntu EC2 instances.
  - `Terraform/compute/main.tf`: Provisions instances and outputs public IPs.
  - `Terraform/compute/security.tf`: Locks SSH (`22`) & NRPE (`5666`) to `my_ip/32`; opens HTTP (`80`).
  - `Terraform/storage/main.tf`: Isolated S3 bucket config with `prevent_destroy = true`.
- **Visual:** AWS architecture block diagram.

### Slide 7: Containerization (Docker & Compose)
- **Bullets:**
  - **Multi-stage `user/dockerfile`:** Builds React in `node:20-alpine`, serves `dist/` in lightweight `nginx:alpine`.
  - **`backend/dockerfile`:** Runs Express 5 on `node:20-alpine` (port `5000`).
  - **`docker-compose.yml`:** Connects `pioneer-frontend` (`80:80`) and `pioneer-backend` over a private Docker network.
  - **`.dockerignore`:** Excludes `node_modules` and IaC folders for fast builds.
- **Visual:** Multi-stage build diagram + 2-container Compose box.

### Slide 8: Reverse Proxy & Routing (Nginx)
- **Bullets:**
  - Single entry point on Port `80` (eliminates CORS errors).
  - Serves React static build for `/` with `try_files` SPA routing fallback.
  - Proxies `/api/` and `/uploads/` internally to `http://backend:5000`.
  - Enforces `client_max_body_size 20M;` for PDF uploads.
- **Visual:** Flow B request-routing diagram.

### Slide 9: Automation with Ansible
- **Bullets:**
  - Agentless automation over SSH using `Ansible/inventory.ini`.
  - **`application.yaml`:** Installs Docker & Compose v2, clones repo, runs `docker compose up --build -d`.
  - **`playbook.yaml`:** Installs Docker, renders `pioneer-app.cfg` via Jinja2 `template:` with App IP, and starts Nagios with `healthcheck` + `--wait`.
- **Visual:** Ansible control node pushing playbooks to App EC2 and Nagios EC2.

### Slide 10: Continuous Monitoring with Nagios
- **Bullets:**
  - Runs on dedicated `pioneer-nagios` EC2 using `jasonrivers/nagios:latest`.
  - Monitors **Pioneer Frontend** (`/`) and **Pioneer Backend API** (`/api/health` expecting `"online"`) every 1 minute.
  - Uses HTTP check instead of ICMP Ping (since AWS blocks Ping by default).
  - Exit codes: `0 = OK`, `1 = WARNING`, `2 = CRITICAL`, `3 = UNKNOWN`.
- **Visual:** Nagios Web UI screenshot showing green `OK` checks + Exit Code table.

### Slide 11: Security, Ports & Challenges Solved
- **Bullets:**
  - **Network Isolation:** Only Port `80` is public; SSH is restricted to `/32`; Backend `5000` is internal only.
  - **Challenges Solved:**
    - Replaced native `nagios4`/Apache (`403 Forbidden`) with Dockerized Nagios.
    - Fixed backend container seed import (`mockTopics.js`) using root Docker build context.
    - Used Ansible `template:` so Nagios always gets the latest Terraform App IP.
    - Replaced manual `nagios.cfg` wait loops with Docker `healthcheck` + `--wait`.
- **Visual:** Port table + 3-row "Challenge → Solution" highlight box.

### Slide 12: Conclusion & Future Scope
- **Bullets:**
  - **Summary:** Built a complete, zero-friction learning platform deployed and monitored end-to-end with Terraform, Docker, Nginx, Ansible, and Nagios.
  - **Future Enhancements:**
    - **CI/CD:** GitHub Actions for automated testing & deployment on push.
    - **HTTPS/TLS:** SSL certificates via Let's Encrypt or AWS ALB.
    - **Managed Persistence:** PostgreSQL/RDS database + S3 PDF storage integration.
    - **OS Metrics:** NRPE (`5666`) monitoring for CPU, RAM, and disk usage.
- **Visual:** Roadmap arrow showing Current Stack → Future Enhancements.

---

## 7. Quick Demo & Verification Commands

```bash
# 1. Provision AWS EC2 instances & Security Group (inside Terraform/compute/)
terraform init
terraform apply

# 2. Verify SSH connectivity & deploy via Ansible (inside Ansible/)
ansible all -i inventory.ini -m ping
ansible-playbook -i inventory.ini application.yaml
ansible-playbook -i inventory.ini playbook.yaml

# 3. Verify App & API Health
curl http://<app_public_ip>/api/health

# 4. Verify Nagios Config & Loaded Objects (on pioneer-nagios EC2)
sudo docker exec pioneer-nagios grep -n "conf.d" /opt/nagios/etc/nagios.cfg
sudo docker exec pioneer-nagios /opt/nagios/bin/nagios -v /opt/nagios/etc/nagios.cfg
sudo docker exec pioneer-nagios grep -n "pioneer-app" /opt/nagios/var/objects.cache
```

---

## 8. Viva / Q&A Quick Reference

1. **Why use `template:` instead of `copy:` for `Nagious/pioneer-app.cfg`?**  
   Because `pioneer-app.cfg` uses `{{ hostvars['application_server']['ansible_host'] }}` to dynamically inject the App EC2 IP from `inventory.ini`. Using `copy:` would leave the raw Jinja string unbroken and fail Nagios checks.
2. **Why put Nagios on a separate EC2 instance?**  
   If Nagios ran on `pioneer-app` and that server crashed or froze, monitoring would go down with it. A separate `pioneer-nagios` server provides independent watchdog monitoring.
3. **Why use Nginx in front of Express when Express can serve static files?**  
   Nginx serves React's static build faster with minimal RAM on `t3.micro`, provides SPA fallback (`try_files`), enforces `20M` upload limits, eliminates CORS by unifying UI + API on port `80`, and keeps Express port `5000` hidden inside Docker's private network.
4. **Why use `jasonrivers/nagios:latest` in Docker instead of `apt install nagios4`?**  
   Native Ubuntu `nagios4` + `apache2` often triggers `403 Forbidden` due to localhost-only Apache rules and manual CGI/auth setup. Dockerized Nagios comes pre-configured and isolates dependencies.
5. **What happens to Nagios data when running `terraform destroy`?**  
   `/opt/nagios/conf.d` and `/var/lib/docker/` live on the EC2 root disk and are destroyed with the instance, while your source config remains safe in Git/Ansible and is recreated automatically on the next `terraform apply` + `ansible-playbook` run.
