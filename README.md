<div align="center">

# 🏥 SmartHealthCare

**End-to-End Telemedicine, Clinical AI, Biomedical IoT & Mobile Healthcare Platform**

[![Angular](https://img.shields.io/badge/Frontend-Angular%2021-DD0031?style=for-the-badge&logo=angular&logoColor=white)](smart-healthcare-frontend)
[![Ionic & Capacitor](https://img.shields.io/badge/Mobile-Ionic%209%20%2B%20Capacitor%207-3880FF?style=for-the-badge&logo=ionic&logoColor=white)](smart-healthcare-mobile)
[![Spring Boot](https://img.shields.io/badge/Backend-Spring%20Boot%203.4%20(Java%2017)-6DB33F?style=for-the-badge&logo=springboot&logoColor=white)](smart-healthcare-backend)
[![Flask AI](https://img.shields.io/badge/AI%20Service-Flask%203.1%20%2B%20scikit--learn-000000?style=for-the-badge&logo=flask&logoColor=white)](smart-healthcare-ai-modul)
[![MongoDB](https://img.shields.io/badge/Database-MongoDB%20%2F%20Atlas-47A248?style=for-the-badge&logo=mongodb&logoColor=white)](db-backup)
[![Render Cloud](https://img.shields.io/badge/Cloud-Render%20Docker-46E3B7?style=for-the-badge&logo=render&logoColor=black)](render.yaml)

*A unified multi-platform healthcare ecosystem connecting **Patients**, **Doctors**, **Administrators**, **Biomedical ESP32 Hardware**, and **Machine Learning Microservices** across Web, Android APK, and Cloud.*

[Architecture](#-system-architecture) •
[Key Features](#-key-features-by-portal) •
[AI & ML Engine](#-ai--machine-learning-architecture) •
[Tech Stack](#-technology-stack) •
[Quick Start](#-local-development-quick-start) •
[Cloud & Android](#-cloud-deployment--android-build)

</div>

---

## 📖 Overview

**SmartHealthCare** is a full-stack digital health platform designed to streamline the complete care journey:

1. **AI Pre-Diagnosis & Triage:** Interactive French-language symptom chatbot and anatomical body map powered by a severity-weighted Random Forest classifier, guiding patients toward the right medical specialty before booking.
2. **Doctor Workflow & Biomedical Telemetry:** Appointment management, Electronic Medical Records (EMR), medical scan imaging, digitally signed prescriptions, SOAP clinical note generation, and **live ESP32 vital-signs acquisition** (ECG, SpO₂, optical PPG pulse, and skin temperature).
3. **Patient Adherence & Emergency Passport:** Automated daily pillbox scheduling (`Matin`, `Midi`, `Soir`, `Nuit`), 14-day adherence analytics, SMTP HTML email reminders, and an **HMAC-SHA256 verified Emergency Health Passport** accessible via public QR code.
4. **Real-Time Communication & Governance:** JWT-secured **WebSocket/STOMP** messaging with 12 MB medical file attachments, peer-to-peer **WebRTC** video consultations, chat moderation, and an **AI Diploma Authenticity Verifier** for doctor onboarding.

---

## 🏗 System Architecture

```mermaid
flowchart LR
    Web["🌐 Web App<br/>Angular 21 (:4200)"] -->|HTTPS / REST + JWT| API["⚙️ Spring Boot API<br/>Java 17 (:8081)"]
    Mobile["📱 Android / Ionic App<br/>Capacitor 7 (:4300)"] -->|HTTPS / REST + WSS| API
    ESP32["🔌 ESP32-WROOM Kit<br/>MAX30102 · AD8232 · MAX30205"] -->|POST /api/iot/telemetry| API

    API -->|REST JSON| AI["🧠 Flask AI Microservice<br/>Python / scikit-learn (:5000)"]
    API -->|Spring Data| Mongo[("🍃 MongoDB<br/>Local :27017 / Atlas")]
    API -->|STOMP /ws| RT["💬 Chat & WebRTC<br/>Signaling Broker"]
    API -->|STARTTLS :587| SMTP["📧 Gmail SMTP<br/>Adherence Alerts"]

    Sync["🔄 sync_local_atlas.py<br/>SHA-256 Ledger (2s)"] <--> Mongo
```

| Service | Module Path | Default Port | Cloud Runtime |
|---|---|---|---|
| **Web Portal** | `smart-healthcare-frontend/` | `4200` | Angular 21 (SSR-ready) |
| **Mobile & Android APK** | `smart-healthcare-mobile/` | `4300` | Ionic 9 + Capacitor 7 (`tn.smarthealthcare.mobile`) |
| **Core REST & WebSocket API** | `smart-healthcare-backend/` | `8081` | Docker on Render (`smarthealthcare-backend`) |
| **Clinical AI & DocGuard** | `smart-healthcare-ai-modul/` | `5000` | Docker on Render (`smarthealthcare-ai`) |
| **Database & Sync** | `db-backup/`, `scripts/` | `27017` | Local MongoDB ↔ MongoDB Atlas |

---

## ✨ Key Features by Portal

### 👤 Patient Portal (Web & Mobile)
- **AI Pre-Diagnostic Chatbot & Body Map:** Natural French symptom input or interactive body-region symptom picker returning primary prediction, confidence gauge, differential hypotheses, urgency/duration context, precautions, and matching specialists.
- **Smart Appointment Booking (`RDV`):** Search verified doctors by specialty, rating, and availability over an upcoming 21-day slot horizon.
- **Interactive Pill Tracker & SMTP Email Alerts:** Parses active prescriptions into daily time slots (`Matin`, `Midi`, `Soir`, `Nuit`), tracks 7-day and 14-day adherence %, maintains streak counters, supports 1-click renewal requests, stores HTML notifications in MongoDB outbox, and dispatches real HTML emails via SMTP.
- **Digital Prescriptions & Medical Scans:** View signed prescriptions, export PDFs (`jsPDF`), inspect medical scan files, and review archived vital-sign captures.
- **Emergency Health Passport & QR Verification:** Granular privacy switches (blood group, allergies, chronic conditions, active medications, emergency contact) with a public **HMAC-SHA256** verification code (`/verify`).
- **Real-Time Messaging & Video Calls:** STOMP WebSocket chat with up to 12 MB attachments (images/PDFs) and WebRTC audio/video teleconsultations.

### 🩺 Doctor Portal (`Médecin` — Web & Mobile)
- **Clinical Cockpit & Analytics:** Appointment approval queue (`EN_ATTENTE`, `CONFIRME`, `TERMINE`), schedule management (`Disponibilite`), and interactive analytics charts.
- **Live ESP32 Telemetry Console (`telemetrie-esp32`):** Connects to ESP32 biomedical hardware (`ESP32-MED-01`, firmware `v2.4-MedicalKit`) or bench-test mode to stream live **Optical PPG Pulse**, **MAX30102 SpO₂**, **AD8232 ECG waveform**, **MAX30205 Temperature**, RSSI, and **4S Li-Po battery** status, with synchronized 10-second capture directly into a patient's `DossierMedical`.
- **Electronic Medical Records (`Dossiers` & `Dossiers Livrés`):** Create/edit structured patient records, attach diagnostic scan images, apply digital doctor signatures, and deliver finalized dossiers.
- **Cryptographically Signed Prescriptions:** Issue prescriptions signed via `MedicalCryptoService` (HMAC-SHA256 + unique verification code) with optional AI medication suggestions.
- **AI Clinical Copilot & SOAP Notes:** Generate structured clinical notes (`/soap-note`) and decision support insights (`/copilot-analyze`) during consultations.
- **Peer-Doctor & Patient Collaboration:** Direct messaging with both patients and fellow doctors, plus WebRTC calls.

### 🛡️ Admin Portal
- **AI Diploma Authenticity Verifier (`SmartHealth-DocGuard-RF-v1`):** Inspects doctor registration PDFs and scanned diplomas before account approval, producing a confidence score, 4-pillar diagnostic checks, and an `AUTHENTIQUE`, `A_VERIFIER`, or `SUSPECT` verdict.
- **Platform Governance:** Manage users, doctor verification requests, specialties, appointment supervision, system settings, and chat abuse/moderation reports.

---

## 🧠 AI & Machine Learning Architecture

The Flask microservice (`smart-healthcare-ai-modul/`) runs two specialized, self-contained ML engines without external LLM API dependencies:

### 1. Clinical Disease & Symptom Engine (`train_model.py`, `app.py`)
- **Algorithm:** `RandomForestClassifier` (`n_estimators=500`, `max_depth=20`, `random_state=42`) trained with `scikit-learn`.
- **Dataset:** Kaggle *Disease Symptom Prediction* (`trainings.csv`, `testing.csv`, `Symptom-severity.csv`, `symptom_Description.csv`, `symptom_precaution.csv`).
- **Feature Engineering:** Binary symptom vectors multiplied by clinical severity weights from `Symptom-severity.csv`.
- **Bilingual NLP Normalization:** Accent stripping, synonym/fuzzy matching (`difflib`), French-to-English symptom resolution, specialist routing (`specialist_map`), and curated medication mapping (`disease_medication_map.json`).

### 2. Medical Diploma Fraud & Authenticity Engine (`diploma_verifier.py`)
- **Model:** `StandardScaler` + `RandomForestClassifier` (`Pipeline`) serialized with `joblib`.
- **4-Pillar Multi-Modal Inspection:**
  1. **Computer Vision (`OpenCV`):** Paper background ratio, text-line density, edge sharpness, and official ink/stamp-seal detection.
  2. **Visual Forensics (`Pillow`):** Error Level Analysis (ELA) recompression variance to flag tampered regions.
  3. **Document Parsing (`pdfplumber` / `PyPDF2`):** Multi-layer PDF text extraction.
  4. **Semantic Verification:** Medical terminology scoring, suspect watermark detection, regex institution extraction, and doctor name matching.

### Flask AI Endpoints

| Method | Endpoint | Purpose |
|---|---|---|
| `GET` | `/health` | Service health check |
| `GET` | `/symptoms` | List supported normalized symptoms |
| `GET` | `/body-map-symptoms` | Anatomical body-region symptom mapping |
| `POST` | `/predict` | Disease classification from structured symptom keys |
| `POST` | `/predict-from-french` | French free-text / chip symptom prediction + precautions |
| `POST` | `/suggest-precautions` | Care precautions for a predicted condition |
| `POST` | `/suggest-prescription` | Medication draft suggestions for doctors |
| `POST` | `/copilot-analyze` | Clinical copilot triage & differential summary |
| `POST` | `/soap-note` | Structured SOAP note generation |
| `POST` | `/verify-diploma` | `DocGuard-RF-v1` PDF/image diploma authenticity analysis |

---

## 🛠 Technology Stack

| Layer | Technologies & Libraries |
|---|---|
| **Web Frontend** | Angular 21, TypeScript 5.9, RxJS 7.8, Chart.js 4.5, jsPDF 4.2, `@stomp/stompjs` 7.5, Angular SSR (`express` 5.1) |
| **Mobile App** | Ionic Angular 9.1, Capacitor 7.6 (`@capacitor/android`, `@capacitor/core`), Angular 21 |
| **Backend API** | Spring Boot 3.4.1, Java 17, Spring Security (Stateless JWT `jjwt` 0.11.5, BCrypt), Spring WebSocket + STOMP, Spring Mail, Spring Data MongoDB |
| **AI Microservice** | Python 3.10+, Flask 3.1.3, Flask-CORS, `scikit-learn` 1.7.2, `pandas` 2.3.3, `numpy` 2.2.6, `scipy`, `joblib`, `opencv-python`, `Pillow` 12.2, `pdfplumber`, `PyPDF2` |
| **Database & Tooling** | MongoDB / MongoDB Atlas (`pymongo`), Maven Wrapper (`mvnw`), Docker, Render Blueprint (`render.yaml`), SonarQube (`pom.xml` & `package.json`) |

---

## 📂 Repository Structure

```text
SmartHealthCare-main/
├── smart-healthcare-frontend/     # Angular 21 Web Application (Landing, Patient, Medecin, Admin, Verify)
├── smart-healthcare-mobile/       # Ionic 9 + Capacitor 7 Mobile App & Android project
├── smart-healthcare-backend/      # Spring Boot 3.4 REST, STOMP/WebRTC, IoT, SMTP & Security API
├── smart-healthcare-ai-modul/     # Flask ML Service (Symptom Random Forest + DocGuard Diploma Verifier)
├── scripts/
│   └── sync_local_atlas.py        # Bidirectional Local <-> MongoDB Atlas sync daemon (SHA-256 ledger)
├── db-backup/                     # JSON collection dumps for instant local seed
├── db_helper.py                   # CLI tool to export/import MongoDB collections
├── start-db-sync.ps1              # PowerShell launcher for Atlas sync daemon
└── render.yaml                    # Render Docker Blueprint (AI + Backend services)
```

---

## 🚀 Local Development Quick Start

### Prerequisites
- **Java JDK 17** (Maven Wrapper `mvnw.cmd` is included)
- **Node.js 18+ LTS** & npm
- **Python 3.10 / 3.11**
- **MongoDB Community 7.x** running on `localhost:27017`

### 1. Restore Seed Database (Optional, Recommended)
```powershell
python db_helper.py --import
```
*(Automatically installs `pymongo` if needed and restores the `smarthealthcare` collections from `db-backup/`.)*

### 2. Start the AI Microservice (`:5000`)
```powershell
cd smart-healthcare-ai-modul
python -m venv venv
.\venv\Scripts\activate
pip install -r requirements.txt
python app.py
```
*(To retrain the Random Forest disease classifier from CSVs, run `python train_model.py` first.)*

### 3. Configure & Start Spring Boot Backend (`:8081`)
The backend reads `smart-healthcare-backend/src/main/resources/application.properties` and automatically imports an optional git-ignored `.env.local` file for SMTP credentials.

To enable **real Gmail email alerts** locally, create `smart-healthcare-backend/.env.local` (never commit this file — `*.env.local` is in `.gitignore`):
```properties
MAIL_ENABLED=true
MAIL_HOST=smtp.gmail.com
MAIL_PORT=587
MAIL_USERNAME=your-account@gmail.com
MAIL_PASSWORD=your-16-char-google-app-password
MAIL_FROM=your-account@gmail.com
```
Then start the API:
```powershell
cd smart-healthcare-backend
.\mvnw.cmd spring-boot:run
```

### 4. Start the Web Frontend (`:4200`)
```powershell
cd smart-healthcare-frontend
npm install
npx ng serve --host 0.0.0.0 --port 4200 --allowed-hosts
```
Open **http://localhost:4200**.

### 5. Start the Mobile App in Browser (`:4300`)
```powershell
cd smart-healthcare-mobile
npm install
npx ng serve --host 0.0.0.0 --port 4300 --allowed-hosts
```
Open **http://localhost:4300**. *(Note: `smart-healthcare-mobile/src/environments/environment.ts` points to the Render Cloud backend by default; you can override the server target via the mobile settings / `sh_server_host` in `localStorage`.)*

---

## ☁️ Cloud Deployment & Android Build

### Render Cloud (`render.yaml`)
`render.yaml` defines two Docker web services:
1. **`smarthealthcare-ai`** (`smart-healthcare-ai-modul/Dockerfile`, port `5000`)
2. **`smarthealthcare-backend`** (`smart-healthcare-backend/Dockerfile`, `SPRING_PROFILES_ACTIVE=prod`, port `8081`)
   - Links `AI_FLASK_URL` automatically from `smarthealthcare-ai`.
   - Required Render environment variable: **`MONGODB_URI`** (MongoDB Atlas connection string).
   - Auto-generated: **`JWT_SECRET`**.
   - Optional for Cloud SMTP emails: `MAIL_ENABLED=true`, `MAIL_HOST=smtp.gmail.com`, `MAIL_PORT=587`, `MAIL_USERNAME`, `MAIL_PASSWORD`, `MAIL_FROM`.

### Bidirectional Local ↔ Atlas MongoDB Sync
To keep a local MongoDB instance synchronized in real time with MongoDB Atlas (helpful when testing Web locally while Android uses Render + Atlas):
```powershell
python scripts/sync_local_atlas.py --interval 2
```
Or single pass:
```powershell
python scripts/sync_local_atlas.py --once
```

### Building the Android APK (`Capacitor 7`)
```powershell
cd smart-healthcare-mobile
npm run cap:sync
cd android
.\gradlew.bat assembleDebug
```
The compiled debug APK is generated under `smart-healthcare-mobile/android/app/build/outputs/apk/debug/`.

---

## 🔐 Security & Data Integrity

- **Stateless JWT Authentication:** Every protected REST endpoint and STOMP WebSocket `CONNECT`/`SUBSCRIBE` frame verifies a signed Bearer JWT and checks user status (`BANNI` / `INACTIF` accounts are rejected).
- **Password Security:** Credentials hashed with `BCryptPasswordEncoder`.
- **HMAC-SHA256 Clinical Signatures:** `MedicalCryptoService` signs digital prescriptions and Health Passports and verifies authenticity via constant-time digest comparison (`MessageDigest.isEqual`) on `/api/verify/**`.
- **Role-Based Access Control (`SecurityConfig`):** Dedicated authorization boundaries for `PATIENT`, `MEDECIN`, and `ADMIN`, plus public verification endpoints (`/api/verify/**`) and ESP32 hardware ingestion (`/api/iot/telemetry`, `/api/iot/heartbeat`).
- **Secret Hygiene:** Local SMTP overrides (`*.env.local`), `.env`, sync ledgers (`scripts/.sync_ledger*`), and compiled `.apk` binaries are excluded in `.gitignore`.

---

## 📚 Dataset Attribution

The AI disease prediction module uses the **[Disease Symptom Prediction](https://www.kaggle.com/datasets/itachi9604/disease-symptom-description-dataset)** dataset by **Pranay Patil (`itachi9604`)**, licensed under **CC BY-SA 4.0**.
