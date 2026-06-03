# Autonomous AI Job Search Agent 🚀

An intelligent, zero-cost, 24/7 automation pipeline that scrapes remote job boards, filters listings using semantic resume matching via LLMs, logs matches to a live dashboard, drafts personalized cold emails, and fires real-time alerts to Telegram.

## 🛠️ System Architecture

The project was engineered through a two-phase architecture workflow:
1. **The Blueprint (n8n):** Originally designed and prototyped locally using **n8n** inside **Docker** to easily map out the complex logic conditional branches, JSON parsing, and multi-endpoint data flows.
2. **The Production Environment (Google Apps Script):** Ported entirely to native JavaScript within Google Apps Script to run fully serverless, 24/7, with zero hosting overhead or maintenance costs.

---

## ✨ Key Features

- **Multi-Source Aggregation:** Fetches raw job feeds from `RemoteOK` and `Jobicy` APIs concurrently.
- **Cost-Optimized Pre-Filtering:** Applies a strict string/keyword matrix matching system *before* executing any AI calls, saving valuable LLM token quota.
- **LLM Resume Scoring Engine:** Orchestrates calls to the **Groq API (LLaMA 3.1 8B)** to dynamically evaluate job descriptions against custom resume coordinates, producing a strict match score (0-100) and analysis.
- **De-duplication Ledger:** Utilizes a custom hashing engine that caches unique job keys into a Google Sheet to prevent redundant processing or double-alerting across cron-cycles.
- **Automated Outreaching:** Dynamically generates context-aware cold application email drafts inside **Gmail** for the highest-scoring leads.
- **Instant Notification Matrix:** Transmits structured rich-text alert payloads via the **Telegram Bot API**.

---

## 🧰 Tech Stack

- **Orchestration:** Google Apps Script (JavaScript V8), n8n (Prototyping)
- **Containerization:** Docker (Local Testing Environments)
- **Inference Pipeline:** Groq Cloud API (`LLaMA-3.1-8b-instant`)
- **Data Storage:** Google Sheets API
- **Communication Layers:** Gmail API, Telegram Bot API
