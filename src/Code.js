/**************************************************************
 INTERNSHIP AGENT v4 — RIHAN PATHAN (FINAL PRODUCTION)
 ✅ 24/7 FREE on Google Apps Script
 ✅ 5x/day checks (every ~5 hours)
 ✅ Smart pre-filter BEFORE any AI call (saves Groq quota)
 ✅ Seen Keys dedup — never re-calls AI on same job
 ✅ HR Email Finder: page scan → Hunter.io → pattern guess → LinkedIn
 ✅ Gmail Draft + Telegram Alert per match
 ✅ Built-in debug/test/reset utilities — no more manual pasting

 DAILY COST BREAKDOWN:
   Google Apps Script  : FREE (6 min/run, resets daily)
   Groq llama-3.1-8b   : FREE tier = 14,400 req/day
                         With dedup+filter: ≤10 AI calls/run × 5 runs = ≤50/day
   Hunter.io           : FREE = 25 domain searches/month (optional)
   Telegram            : FREE unlimited
   Gmail               : FREE

 SETUP (ONE TIME):
   1. Open script.google.com → paste this file
   2. Fill CONFIG section below with your keys
   3. Run → firstRunSetup()
   4. Done. It runs itself forever.
**************************************************************/


const scriptProperties = PropertiesService.getScriptProperties();

const CONFIG = {
  GROQ_API_KEY        : scriptProperties.getProperty("GROQ_API_KEY") || "YOUR_GROQ_API_KEY",
  TELEGRAM_BOT_TOKEN  : scriptProperties.getProperty("TELEGRAM_BOT_TOKEN") || "YOUR_TELEGRAM_BOT_TOKEN",
  TELEGRAM_CHAT_ID    : scriptProperties.getProperty("TELEGRAM_CHAT_ID") || "YOUR_TELEGRAM_CHAT_ID",
  USER_EMAIL          : scriptProperties.getProperty("USER_EMAIL") || "YOUR_EMAIL@gmail.com",
  SPREADSHEET_ID      : scriptProperties.getProperty("SPREADSHEET_ID") || "YOUR_SPREADSHEET_ID",
  HUNTER_API_KEY      : scriptProperties.getProperty("HUNTER_API_KEY") || "",  // optional, leave "" to skip
  MAX_AI_CALLS_PER_RUN: 10   // 10 × 5 runs = 50/day max (Groq free: 14,400/day)
};


/**
 * Utility: Set script properties. Run this once in Apps Script Editor to set your keys,
 * then you can clear or comment out this function's body.
 */
function setMyScriptProperties() {
  const properties = {
    GROQ_API_KEY        : "YOUR_GROQ_API_KEY",
    TELEGRAM_BOT_TOKEN  : "YOUR_TELEGRAM_BOT_TOKEN",
    TELEGRAM_CHAT_ID    : "YOUR_TELEGRAM_CHAT_ID",
    USER_EMAIL          : "YOUR_EMAIL@gmail.com",
    SPREADSHEET_ID      : "YOUR_SPREADSHEET_ID",
    HUNTER_API_KEY      : "" // optional, leave "" to skip
  };
  PropertiesService.getScriptProperties().setProperties(properties);
  Logger.log("✅ Script properties updated successfully.");
}



/***********************
 SHEET NAMES
***********************/

const SHEETS = {
  OPPORTUNITIES : "Opportunities",
  APPLIED       : "Applied",
  SEEN_KEYS     : "Seen Keys",
  SUMMARY       : "Daily Summary"
};


/**************************************************************
 CANDIDATE PROFILE — Edit this if skills change
**************************************************************/

const PROFILE = `
Candidate: Rihan Pathan
Location: Kopargaon, Maharashtra — open to Remote, Hybrid, Pune

Target Roles (ANY of these):
  AI Engineer Intern, GenAI Intern, LLM Engineer Intern,
  AI Automation Intern, Agentic AI Intern, ML Intern,
  Python Developer Intern, FastAPI Intern,
  Full Stack Intern (AI-focused), Working Student AI/ML/Python

Core Skills:
  Python, FastAPI, React, JavaScript,
  LangChain, LangGraph, Multi-Agent Systems, RAG Pipelines,
  Agentic Memory, ReAct Pattern,
  Google Gemini API, OpenAI API, Anthropic Claude API,
  n8n, Make.com, Google Apps Script,
  Vector Databases, SQLite, MongoDB, Git, REST APIs, OAuth2

Projects (mention these in emails):
  1. Smart Email Classifier (GAS+Telegram+Gmail) — 95%+ accuracy, 100+ emails/day, zero-cost serverless
  2. AI-Powered Business Automation Assistant (Python+Gemini+Streamlit) — deployed, 50+ daily transactions
  3. Multi-Agent LLM Career Guidance (LangChain+OpenAI+RAG) — 50+ test users
  4. RAG Resume Intelligence System (LangChain+VectorDB) — 20+ candidate profiles

Experience: Web Developer Intern @ HCLTech Pune (Jun–Dec 2025)
Education:  B.Tech CSE @ Sanjivani COE (Expected May 2027), CGPA 7.2

Hard Reject: Sales, HR, Marketing, Data Entry, Senior/Lead/Architect/Staff,
             Node.js-only, Django-only, plain Web Dev with no AI
`;


/**************************************************************
 KEYWORD FILTERS
 Pre-filter runs FREE (no AI). Only jobs passing this get an AI call.
**************************************************************/

// ✅ PASS if title contains ANY of these
const TARGET_KEYWORDS = [
  // AI / GenAI core
  "ai engineer", "ai developer", "ai specialist", "ai researcher",
  "ai system", "ai software", "ai native", "ai trainer",
  "genai", "generative ai",
  "llm engineer", "llm developer",
  "agentic", "agentic ai", "agentic platform",
  "ai automation", "automation engineer",
  "applied ml", "applied ai",
  "machine learning", "ml engineer", "ml developer",
  "nlp engineer", "nlp developer",
  "prompt engineer",
  "computer vision",

  // Frameworks in title (signals AI role)
  "langchain", "langgraph",
  "rag", "retrieval augmented",
  "multi-agent", "multiagent",
  "vector database", "vector db",
  "openai", "gemini",

  // Python / Backend
  "python developer", "python engineer", "python specialist",
  "fastapi", "python backend", "backend python",

  // Automation
  "n8n", "workflow automation",
  "make.com", "zapier developer",

  // Full Stack with AI signal
  "full stack developer", "full stack engineer",
  "full stack intern", "fullstack developer",
  "react developer", "react engineer",

  // Intern/Junior/Working student — most important bucket
  "ai intern", "ml intern", "tech intern",
  "software engineer intern", "software developer intern",
  "developer intern", "engineering intern",
  "working student", "werkstudent",
  "junior ai", "junior ml", "junior python",
  "junior developer", "junior engineer",
  "associate engineer", "associate developer",
  "entry level developer", "entry level engineer",

  // Platform / deployed engineer (seen on RemoteOK)
  "forward deployed",
  "platform engineer"
];

// ❌ REJECT if title contains ANY of these (exact match, no partial)
const REJECT_KEYWORDS = [
  // Non-tech — hard block
  "sales representative", "sales manager", "sales engineer",
  "marketing manager", "marketing specialist", "digital marketing",
  "hr specialist", "human resources specialist",
  "business development", "customer support", "customer success",
  "customer service", "graphic design", "content writer",
  "content creator", "seo specialist", "social media manager",
  "telecaller", "call center", "insurance agent", "real estate",
  "accountant", "finance analyst", "tax specialist",
  "product manager", "video editor",
  "data entry", "bookkeeper", "receptionist", "virtual assistant",
  "interpreter", "janitor", "pest control", "curriculum developer",
  "professor", "teacher", "freelance trainer", "data annotator",

  // Too senior — SPECIFIC phrases only (avoids blocking "senior AI engineer intern")
  "lead engineer", "lead developer", "lead instructor",
  "principal engineer", "staff engineer",
  "chief technology officer", "chief engineer",
  "head of engineering", "head of product",
  "vice president", "director of engineering", "director of product",
  "technical architect", "solutions architect",

  // Wrong stack (no AI)
  "node.js developer", "nodejs developer",
  "django developer", "ruby developer", "php developer",
  "ios developer", "android developer", "swift developer",
  "site reliability engineer", "devops engineer",
  "mechanical engineer", "robotics engineer",
  "cyber security engineer", "cybersecurity engineer",
  "web developer intern"  // plain web dev, no AI
];

// ⭐ HIGH VALUE — processed first if quota is tight
const HIGH_VALUE_KEYWORDS = [
  "ai engineer", "ai developer", "ai intern", "ai automation",
  "genai", "generative ai", "llm engineer", "llm developer",
  "agentic", "applied ml", "applied ai",
  "langchain", "rag", "fastapi",
  "ml intern", "junior ai", "junior ml", "junior python",
  "working student"
];


/**************************************************************
 SHEET SETUP
**************************************************************/

function setupProject() {
  const ss = SpreadsheetApp.openById(CONFIG.SPREADSHEET_ID);
  _createOpportunitiesSheet(ss);
  _createAppliedSheet(ss);
  _createSeenKeysSheet(ss);
  _createSummarySheet(ss);
  SpreadsheetApp.flush();
  Logger.log("Setup Complete ✅");
}

function _createOpportunitiesSheet(ss) {
  let s = ss.getSheetByName(SHEETS.OPPORTUNITIES);
  if (!s) s = ss.insertSheet(SHEETS.OPPORTUNITIES);
  s.clear();
  s.getRange(1,1,1,13).setValues([[
    "Date","Company","Role","Source","Location",
    "Match Score","Priority","HR Email","HR LinkedIn",
    "Apply Link","Draft Created","Status","Unique Key"
  ]]);
  s.setFrozenRows(1);
}

function _createAppliedSheet(ss) {
  let s = ss.getSheetByName(SHEETS.APPLIED);
  if (!s) s = ss.insertSheet(SHEETS.APPLIED);
  s.clear();
  s.getRange(1,1,1,7).setValues([[
    "Date Applied","Company","Role","Email Used","Application Link","Status","Notes"
  ]]);
  s.setFrozenRows(1);
}

function _createSeenKeysSheet(ss) {
  let s = ss.getSheetByName(SHEETS.SEEN_KEYS);
  if (!s) s = ss.insertSheet(SHEETS.SEEN_KEYS);
  s.clear();
  s.getRange(1,1,1,2).setValues([["Unique Key","Date Seen"]]);
  s.setFrozenRows(1);
}

function _createSummarySheet(ss) {
  let s = ss.getSheetByName(SHEETS.SUMMARY);
  if (!s) s = ss.insertSheet(SHEETS.SUMMARY);
  s.clear();
  s.getRange(1,1,1,7).setValues([[
    "Date","Jobs Fetched","Pre-Filter Passed","AI Calls Used",
    "Matches Found","Drafts Created","Alerts Sent"
  ]]);
  s.setFrozenRows(1);
}

function _getSheet(name) {
  return SpreadsheetApp.openById(CONFIG.SPREADSHEET_ID).getSheetByName(name);
}

function _generateKey(company, role, url) {
  return (company + "|" + role + "|" + url).toLowerCase().trim();
}


/**************************************************************
 SEEN KEYS ENGINE
 Prevents re-processing already-seen jobs → biggest Groq saver
**************************************************************/

function _loadSeenKeys() {
  const sheet = _getSheet(SHEETS.SEEN_KEYS);
  const data  = sheet.getDataRange().getValues();
  const keys  = new Set();
  for (let i = 1; i < data.length; i++) {
    if (data[i][0]) keys.add(String(data[i][0]));
  }
  return keys;
}

function _saveSeenKeys(newKeys) {
  if (!newKeys || newKeys.length === 0) return;
  const sheet = _getSheet(SHEETS.SEEN_KEYS);
  const rows  = newKeys.map(k => [k, new Date()]);
  sheet.getRange(sheet.getLastRow() + 1, 1, rows.length, 2).setValues(rows);
}

function _isInOpportunities(uniqueKey) {
  const sheet = _getSheet(SHEETS.OPPORTUNITIES);
  const data  = sheet.getDataRange().getValues();
  for (let i = 1; i < data.length; i++) {
    if (data[i][12] === uniqueKey) return true;
  }
  return false;
}


/**************************************************************
 JOB COLLECTION ENGINE
 Sources:
   1. RemoteOK Dev  — general dev/engineering roles
   2. RemoteOK AI   — AI/ML/LLM specific roles
   3. Jobicy        — English-only, intern/junior friendly, AI+Python focus
**************************************************************/

function collectJobs() {
  let jobs = [];
  jobs = jobs.concat(_fetchRemoteOK("https://remoteok.com/remote-dev-jobs.rss", "RemoteOK Dev"));
  jobs = jobs.concat(_fetchRemoteOK("https://remoteok.com/remote-ai-jobs.rss",  "RemoteOK AI"));
  jobs = jobs.concat(_fetchJobicy());
  Logger.log("Raw jobs fetched: " + jobs.length);
  return jobs;
}

function _fetchRemoteOK(url, source) {
  try {
    const xml   = UrlFetchApp.fetch(url, { muteHttpExceptions: true }).getContentText();
    const doc   = XmlService.parse(xml);
    const items = doc.getRootElement().getChild("channel").getChildren("item");
    const jobs  = [];
    items.forEach(item => {
      const rawTitle = _safeXml(item, "title");
      const title    = rawTitle.replace(/\s+/g, " ").trim();
      // RemoteOK puts company in its own <company> tag
      let company    = _safeXml(item, "company").replace(/\s+/g, " ").trim();
      // Fallback: parse "Role at Company" format
      if (!company && title.includes(" at ")) {
        company = title.split(" at ").pop().trim();
      }
      const desc  = _safeXml(item, "description").trim();
      const link  = _safeXml(item, "link").trim();
      // Only add if we have a valid company name
      if (title && company && company.length > 1 && company !== "Unknown") {
        // For "Role at Company" titles, clean the display title
        const displayTitle = title.includes(" at " + company)
          ? title.split(" at " + company)[0].trim()
          : title;
        jobs.push({ title: displayTitle, company, description: desc, url: link, source, location: "Remote" });
      }
    });
    Logger.log(source + ": " + jobs.length + " valid jobs");
    return jobs;
  } catch(e) {
    Logger.log("RSS Error [" + source + "]: " + e);
    return [];
  }
}

function _fetchJobicy() {
  try {
    // English-only remote jobs, intern+full-time, AI/Python/ML keywords, last 7 days
    const url = "https://jobicy.com/?feed=job_feed&job_categories=dev&job_types=full-time,internship&search_keywords=python+ai+ml+intern&listing_duration=7";
    const xml  = UrlFetchApp.fetch(url, { muteHttpExceptions: true }).getContentText();
    const doc  = XmlService.parse(xml);
    const ch   = doc.getRootElement().getChild("channel");
    if (!ch) return [];
    const items = ch.getChildren("item");
    const jobs  = [];
    items.forEach(item => {
      const rawTitle = _safeXml(item, "title").replace(/\s+/g, " ").trim();
      const link     = _safeXml(item, "link").trim();
      const desc     = _safeXml(item, "description").trim();
      // Jobicy format: "Role at Company"
      if (!rawTitle.includes(" at ")) return;
      const parts   = rawTitle.split(" at ");
      const company = parts.pop().trim();
      const title   = parts.join(" at ").trim();
      if (title && company && company.length > 1) {
        jobs.push({ title, company, description: desc, url: link, source: "Jobicy", location: "Remote" });
      }
    });
    Logger.log("Jobicy: " + jobs.length + " valid jobs");
    return jobs;
  } catch(e) {
    Logger.log("Jobicy Error: " + e);
    return [];
  }
}

function _safeXml(item, tag) {
  try { const c = item.getChild(tag); return c ? c.getText() : ""; }
  catch(e) { return ""; }
}


/**************************************************************
 SMART PRE-FILTER (zero AI calls — pure string matching)
 Sorts high-value jobs to top so quota is spent on best matches
**************************************************************/

function _preFilterJobs(jobs, seenKeys) {
  const passed    = [];
  const newKeyLog = [];

  for (const job of jobs) {
    if (!job.title || !job.company) continue;

    const key   = _generateKey(job.company, job.title, job.url);
    const title = job.title.toLowerCase();

    // Skip already-seen jobs (biggest quota saver)
    if (seenKeys.has(key)) continue;

    // Mark seen regardless (even rejected ones — prevents re-checking next run)
    newKeyLog.push(key);
    seenKeys.add(key);

    // Hard reject check (exact substring match)
    if (REJECT_KEYWORDS.some(kw => title.includes(kw))) continue;

    // Must match at least one target keyword
    const matchesTarget = TARGET_KEYWORDS.some(kw => {
      // Short keywords (≤3 chars like "rag", "ai") need word-boundary match to avoid false hits
      if (kw.length <= 3) return new RegExp("\\b" + kw + "\\b", "i").test(title);
      return title.includes(kw);
    });
    if (!matchesTarget) continue;

    // Flag high-value for priority processing
    job.isHighValue = HIGH_VALUE_KEYWORDS.some(kw => title.includes(kw));
    passed.push(job);
  }

  // High-value jobs first — ensures best matches get AI calls if quota is tight
  passed.sort((a, b) => (b.isHighValue ? 1 : 0) - (a.isHighValue ? 1 : 0));

  return { filtered: passed, newKeys: newKeyLog };
}


/**************************************************************
 HR CONTACT FINDER
 Layer 1: Scan job page HTML for real HR email
 Layer 2: Hunter.io verified email (if key set)
 Layer 3: Pattern guess — hr@company.com
 Layer 4: LinkedIn people search URL
**************************************************************/

function _findHRContact(company, pageText, jobUrl) {
  const result = { email: "", linkedin: "" };

  // Layer 1: Check page for email
  const fromPage = _extractEmailFromText(pageText);
  if (fromPage) { result.email = fromPage; return result; }

  const domain = _extractDomain(jobUrl);

  // Layer 2: Hunter.io
  if (CONFIG.HUNTER_API_KEY && domain) {
    const hunterEmail = _callHunter(domain);
    if (hunterEmail) { result.email = hunterEmail; return result; }
  }

  // Layer 3: Pattern guess
  if (domain) {
    result.email = "hr@" + domain + " (pattern guess — verify before sending)";
  }

  // Layer 4: LinkedIn search (always set as fallback)
  result.linkedin = _buildLinkedInSearch(company);
  return result;
}

function _extractEmailFromText(text) {
  if (!text) return "";
  const matches = text.match(/[a-zA-Z0-9._%+\-]+@[a-zA-Z0-9.\-]+\.[a-zA-Z]{2,}/g);
  if (!matches) return "";
  const hrPrefixes = ["hr@","recruit","talent","careers","hiring","jobs@","people@","apply@","tech@"];
  const skip       = ["@example","@gmail","@yahoo","@hotmail","noreply","sentry","support@","info@"];
  // Prefer HR-prefixed emails
  for (const m of matches) {
    if (hrPrefixes.some(p => m.toLowerCase().includes(p))) return m;
  }
  // Fallback: any company email (not a generic provider)
  for (const m of matches) {
    if (!skip.some(s => m.toLowerCase().includes(s))) return m;
  }
  return "";
}

function _extractDomain(url) {
  try {
    const m    = url.match(/https?:\/\/(?:www\.)?([^\/\?#]+)/);
    if (!m) return "";
    const host = m[1];
    // Don't guess email for known job boards — it would just be board's own domain
    const boards = ["remoteok.com","remotive.com","wellfound.com","linkedin.com",
                    "indeed.com","greenhouse.io","lever.co","workable.com",
                    "jobicy.com","arbeitnow.com"];
    return boards.some(b => host.includes(b)) ? "" : host;
  } catch(e) { return ""; }
}

function _callHunter(domain) {
  try {
    const url  = "https://api.hunter.io/v2/domain-search?domain=" + domain
               + "&department=human%20resources,management&api_key=" + CONFIG.HUNTER_API_KEY;
    const json = JSON.parse(
      UrlFetchApp.fetch(url, { muteHttpExceptions: true }).getContentText()
    );
    if (!json.data || !json.data.emails || json.data.emails.length === 0) return "";
    const hrTitles = ["hr","talent","recruit","hiring","people","cto","founder","engineering","technical"];
    for (const e of json.data.emails) {
      if (hrTitles.some(t => (e.position || "").toLowerCase().includes(t))) return e.value;
    }
    return json.data.emails[0].value;
  } catch(e) { return ""; }
}

function _buildLinkedInSearch(company) {
  const q = encodeURIComponent('"HR" OR "Talent Acquisition" OR "Technical Recruiter" ' + company);
  return "https://www.linkedin.com/search/results/people/?keywords=" + q;
}

function _fetchPageText(url) {
  try {
    let html = UrlFetchApp.fetch(url, { muteHttpExceptions: true }).getContentText();
    html = html.replace(/<script[\s\S]*?<\/script>/gi, "")
               .replace(/<style[\s\S]*?<\/style>/gi, "")
               .replace(/<[^>]+>/g, " ")
               .replace(/\s+/g, " ");
    return html.substring(0, 5000);
  } catch(e) { return ""; }
}


/**************************************************************
 AI ANALYSIS ENGINE — GROQ (llama-3.1-8b-instant)
 Called ONLY on pre-filtered, non-duplicate jobs
 Compact prompt = ~40% fewer tokens = more quota headroom
**************************************************************/

function _analyzeWithAI(job) {
  const pageText  = _fetchPageText(job.url);
  const hrContact = _findHRContact(job.company, pageText, job.url);
  job.hrEmail     = hrContact.email;
  job.hrLinkedin  = hrContact.linkedin;

  const prompt = _buildPrompt(job, pageText);
  const raw    = _callGroq(prompt);
  return _parseAIResponse(raw, job);
}

function _buildPrompt(job, pageText) {
  return `You are a job application assistant scoring fit between a candidate and a job.

CANDIDATE SNAPSHOT:
Skills: Python, FastAPI, LangChain, LangGraph, RAG, Multi-Agent, GenAI, React, n8n, GAS, OpenAI/Gemini/Anthropic APIs
Targets: AI/GenAI/LLM/ML/Automation/Python intern or junior roles. Remote/Hybrid/Pune OK.
REJECT if: non-tech, sales, marketing, senior/lead/principal/architect/staff/director/VP level.

JOB:
Title: ${job.title}
Company: ${job.company}
Source: ${job.source}
Description: ${job.description.substring(0, 1200)}
Page text: ${pageText.substring(0, 1800)}

INSTRUCTIONS:
1. Return ONLY a raw JSON object. No markdown, no backticks, no text before or after.
2. Never use Python None — use the string "None" instead.
3. Never use Python True/False — use JSON true/false.
4. contactEmail and linkedinContact must always be strings.
5. emailDraft must be under 130 words: professional cold email referencing 1-2 specific projects
   (Smart Email Classifier, AI Business Assistant, Multi-Agent Career Guidance, RAG Resume Intelligence),
   mentioning HCLTech internship, and signing off as Rihan Pathan.

SCORING:
  90-100: AI/GenAI/LLM/Agentic core role, strong skill match
  80-89:  Python/automation/full-stack+AI, good match
  60-79:  Partial match — set apply:false
  <60:    No match or senior/lead role — set apply:false

OUTPUT FORMAT (exactly this, no changes):
{"score":85,"apply":true,"priority":"HIGH","reason":"one line why this matches","missingSkills":"None or list","contactEmail":"${job.hrEmail || ""}","linkedinContact":"${job.hrLinkedin || ""}","emailDraft":"...your draft under 130 words..."}`;
}

function _callGroq(prompt) {
  const res = UrlFetchApp.fetch("https://api.groq.com/openai/v1/chat/completions", {
    method            : "post",
    contentType       : "application/json",
    headers           : { "Authorization": "Bearer " + CONFIG.GROQ_API_KEY },
    payload           : JSON.stringify({
      model       : "llama-3.1-8b-instant",
      messages    : [{ role: "user", content: prompt }],
      max_tokens  : 900,
      temperature : 0.2
    }),
    muteHttpExceptions: true
  });
  try {
    return JSON.parse(res.getContentText()).choices[0].message.content;
  } catch(e) {
    Logger.log("Groq raw error: " + res.getContentText().substring(0, 500));
    throw new Error("Groq call failed");
  }
}

function _parseAIResponse(text, job) {
  try {
    let clean = text
      .replace(/```json/gi, "")
      .replace(/```/g, "")
      .replace(/:\s*None\b/g,  ': "None"')   // Python None → JSON string
      .replace(/:\s*True\b/g,  ': true')      // Python True → JSON true
      .replace(/:\s*False\b/g, ': false')     // Python False → JSON false
      .trim();

    // Extract JSON object if surrounded by extra text
    const m = clean.match(/\{[\s\S]*\}/);
    if (m) clean = m[0];

    const r = JSON.parse(clean);
    r.job   = job;
    return r;
  } catch(e) {
    Logger.log("JSON parse failed. Raw AI output:\n" + text.substring(0, 600));
    throw new Error("JSON parse failed");
  }
}


/**************************************************************
 ACTION ENGINE — Creates draft, logs to sheet
**************************************************************/

function _processMatch(analysis) {
  try {
    const job = analysis.job;
    const key = _generateKey(job.company, job.title, job.url);

    if (_isInOpportunities(key)) {
      Logger.log("Already in Opportunities sheet — skip: " + job.company + " / " + job.title);
      return null;
    }

    // Create Gmail draft
    const toEmail = analysis.contactEmail && !analysis.contactEmail.includes("(pattern guess")
      ? analysis.contactEmail
      : CONFIG.USER_EMAIL;

    const draft = GmailApp.createDraft(
      toEmail,
      "Application for " + job.title + " — Rihan Pathan",
      analysis.emailDraft
    );
    Logger.log("✅ Draft created → " + toEmail);

    // Log to Opportunities sheet
    const priority = analysis.score >= 90 ? "🔥 HIGH" : "🚀 MEDIUM";
    _getSheet(SHEETS.OPPORTUNITIES).appendRow([
      new Date(),
      job.company,
      job.title,
      job.source,
      job.location,
      analysis.score,
      priority,
      analysis.contactEmail || job.hrEmail || "—",
      analysis.linkedinContact || job.hrLinkedin || "—",
      job.url,
      "YES",
      "NEW",
      key
    ]);

    return draft;
  } catch(e) {
    Logger.log("_processMatch error: " + e);
    return null;
  }
}


/**************************************************************
 TELEGRAM
**************************************************************/

function _tg(msg) {
  try {
    UrlFetchApp.fetch(
      "https://api.telegram.org/bot" + CONFIG.TELEGRAM_BOT_TOKEN + "/sendMessage",
      {
        method      : "post",
        contentType : "application/json",
        payload     : JSON.stringify({
          chat_id    : CONFIG.TELEGRAM_CHAT_ID,
          text       : msg,
          parse_mode : "HTML"
        })
      }
    );
  } catch(e) {
    Logger.log("Telegram error: " + e);
  }
}

function _sendMatchAlert(a) {
  const j   = a.job;
  const emo = a.score >= 90 ? "🔥" : "🚀";
  _tg(`${emo} <b>NEW MATCH — RIHAN PATHAN</b>

🏢 <b>Company:</b> ${j.company}
💼 <b>Role:</b> ${j.title}
📊 <b>Score:</b> ${a.score}/100 — ${a.score >= 90 ? "🔥 HIGH PRIORITY" : "🚀 GOOD MATCH"}
📌 <b>Why:</b> ${a.reason || "Strong skill match"}
🔧 <b>Missing:</b> ${a.missingSkills || "None"}

📧 <b>HR Email:</b> ${a.contactEmail || j.hrEmail || "Not found — use LinkedIn below"}
🔗 <b>HR LinkedIn:</b> ${a.linkedinContact || j.hrLinkedin || "N/A"}

🌐 <b>Apply:</b> ${j.url}
📬 <b>Gmail Draft:</b> Created ✅ — Review &amp; send within 24h`);
}

function sendDailySummary() {
  const s    = _getSheet(SHEETS.SUMMARY);
  const last = s.getLastRow();
  if (last < 2) { _tg("📊 Daily Summary: No runs logged yet."); return; }
  const d = s.getRange(last, 1, 1, 7).getValues()[0];
  _tg(`📊 <b>DAILY REPORT — RIHAN PATHAN</b>

📥 Jobs Fetched: <b>${d[1]}</b>
🔍 Pre-Filter Passed: <b>${d[2]}</b>
🤖 AI Calls Used: <b>${d[3]}</b>
✅ Matches Found: <b>${d[4]}</b>
📬 Drafts Created: <b>${d[5]}</b>
📲 Alerts Sent: <b>${d[6]}</b>

🕐 Last Run: ${d[0]}`);
}


/**************************************************************
 ★ MAIN AGENT — RUNS ON TRIGGER 5x/DAY ★
 Flow:
   1. Fetch RSS (free)
   2. Load Seen Keys (free)
   3. Pre-filter keywords (free)
   4. Save all new keys (prevents re-check next run)
   5. AI analysis — ONLY on shortlisted new jobs (costs quota)
   6. If score ≥ 80 → Gmail draft + Telegram alert
   7. Log run summary
**************************************************************/

function runInternshipAgent() {
  Logger.log("=== Internship Agent v4 START ===");

  // Step 1: Fetch
  const allJobs = collectJobs();
  Logger.log("Fetched: " + allJobs.length + " raw jobs");

  // Step 2: Load seen keys
  const seenKeys = _loadSeenKeys();
  Logger.log("Known keys in DB: " + seenKeys.size);

  // Step 3: Pre-filter (free)
  const { filtered, newKeys } = _preFilterJobs(allJobs, seenKeys);
  Logger.log("Pre-filter passed: " + filtered.length + " new jobs");

  // Step 4: Persist all new keys immediately
  _saveSeenKeys(newKeys);

  // Step 5: Cap AI calls
  const toAnalyze = filtered.slice(0, CONFIG.MAX_AI_CALLS_PER_RUN);
  Logger.log("AI calls this run: " + toAnalyze.length + "/" + CONFIG.MAX_AI_CALLS_PER_RUN);

  const matches     = [];
  let   drafts      = 0;
  let   alerts      = 0;
  let   aiCallsUsed = 0;

  for (const job of toAnalyze) {
    try {
      Logger.log("AI → " + job.title + " @ " + job.company);
      const analysis = _analyzeWithAI(job);
      aiCallsUsed++;

      if (analysis.apply && analysis.score >= 80) {
        matches.push(analysis);
        const draft = _processMatch(analysis);
        if (draft) {
          drafts++;
          _sendMatchAlert(analysis);
          alerts++;
          Utilities.sleep(2500); // small delay between Telegram messages
        }
      } else {
        Logger.log("  Score: " + analysis.score + " — skipped (too low or apply:false)");
      }

      Utilities.sleep(5000); // Groq rate limit buffer (~12 req/min)
    } catch(e) {
      Logger.log("Job processing error: " + e);
    }
  }

  // Step 6: Log run
  _getSheet(SHEETS.SUMMARY).appendRow([
    new Date(), allJobs.length, filtered.length,
    aiCallsUsed, matches.length, drafts, alerts
  ]);

  Logger.log("=== DONE | AI calls: " + aiCallsUsed + " | Matches: " + matches.length + " ===");
}


/**************************************************************
 TRIGGER SETUP
 Runs agent every 5 hours (~5x/day)
 Daily summary at 10 PM IST
 NOTE: Set timezone to Asia/Kolkata in Project Settings first
**************************************************************/

function createAutomationTriggers() {
  // Clear all existing triggers
  ScriptApp.getProjectTriggers().forEach(t => ScriptApp.deleteTrigger(t));

  // Main agent every 5 hours
  ScriptApp.newTrigger("runInternshipAgent")
    .timeBased()
    .everyHours(5)
    .create();

  // Daily summary at 10 PM IST
  ScriptApp.newTrigger("sendDailySummary")
    .timeBased()
    .everyDays(1)
    .atHour(22)
    .create();

  Logger.log("✅ Triggers created: runInternshipAgent every 5h + sendDailySummary at 10 PM");
  _tg(`⏰ <b>Agent v4 Triggers Set</b>
✅ runInternshipAgent — every 5 hours (~5x/day)
✅ sendDailySummary — daily at 10:00 PM IST
AI call budget: max ${CONFIG.MAX_AI_CALLS_PER_RUN}/run × 5 = ${CONFIG.MAX_AI_CALLS_PER_RUN * 5}/day
Groq free limit: 14,400/day ✅`);
}


/**************************************************************
 FIRST RUN — Call this ONCE to initialise everything
**************************************************************/

function firstRunSetup() {
  setupProject();      // Create all sheets
  testTelegram();      // Confirm Telegram works
  createAutomationTriggers();  // Set recurring triggers
  Logger.log("✅ First Run Setup Complete — agent is now live 24/7");
}


/**************************************************************
 MARK APPLIED — Call manually after you send an application
 Usage: markAsApplied("Cohere", "Forward Deployed Engineer", "Applied via LinkedIn")
**************************************************************/

function markAsApplied(company, role, notes) {
  _getSheet(SHEETS.APPLIED).appendRow([
    new Date(), company, role, CONFIG.USER_EMAIL, "", "APPLIED", notes || ""
  ]);
  Logger.log("Marked applied: " + company + " / " + role);
}


/**************************************************************
 ★ TEST & DEBUG UTILITIES (built-in — no manual pasting needed) ★
**************************************************************/

/** Test 1: Verify Telegram connection */
function testTelegram() {
  _tg(`✅ <b>Agent v4 Connected — Rihan Pathan</b>

Credit budget per day:
• Pre-filter rejects irrelevant jobs (0 AI calls)
• Seen Keys dedup skips already-checked jobs (0 AI calls)
• Cap: max ${CONFIG.MAX_AI_CALLS_PER_RUN} AI calls/run × 5 runs = ${CONFIG.MAX_AI_CALLS_PER_RUN * 5}/day
• Compact prompt: ~40% fewer tokens per call
• Groq free limit: 14,400 req/day

Sources: RemoteOK Dev + RemoteOK AI + Jobicy
Hunter.io: ${CONFIG.HUNTER_API_KEY ? "✅ Enabled" : "⚠️ Not set (pattern guess fallback)"}
Runs: Every 5 hours (5x/day) ✅`);
  Logger.log("✅ Telegram test sent");
}

/** Test 2: Check how many jobs pass the pre-filter and which ones are missed */
function testPreFilter() {
  const jobs     = collectJobs();
  const seenKeys = _loadSeenKeys();
  const { filtered, newKeys } = _preFilterJobs(jobs, seenKeys);

  Logger.log("=== PRE-FILTER TEST ===");
  Logger.log("Total fetched: " + jobs.length);
  Logger.log("New (unseen): " + newKeys.length);
  Logger.log("Passed filter: " + filtered.length);
  Logger.log("");
  Logger.log("=== ✅ TOP 10 PASSING JOBS ===");
  filtered.slice(0, 10).forEach((j, i) => {
    Logger.log((j.isHighValue ? "⭐ " : "   ") + i + " | " + j.title + " @ " + j.company);
  });

  // Show missed tech jobs to help tune keywords
  const missed = [];
  jobs.forEach(job => {
    if (!job.title || !job.company) return;
    const title = job.title.toLowerCase();
    const looksTech = ["engineer","developer","software","intern","python",
                       "backend","frontend","data","ml","ai","tech","api","react","llm"];
    const isFiltered = filtered.some(f => f.title === job.title && f.company === job.company);
    if (!isFiltered && looksTech.some(t => title.includes(t))) {
      missed.push(job.title + " @ " + job.company);
    }
  });
  Logger.log("");
  Logger.log("=== ❌ MISSED TECH JOBS (consider adding keywords) ===");
  missed.slice(0, 15).forEach(j => Logger.log("  " + j));
  Logger.log("Passed: " + filtered.length + " | Missed tech: " + missed.length);
}

/** Test 3: HR email finder on a sample job */
function testHRFinder() {
  const pageText = "For applications contact hr@sampletech.io or careers@sampletech.io";
  const r = _findHRContact("SampleTech", pageText, "https://sampletech.io/jobs/ai-intern");
  Logger.log("Email found:    " + r.email);
  Logger.log("LinkedIn URL:   " + r.linkedin);
}

/** Test 4: Run AI analysis on 1 real job from the live feed */
function testOneJobAI() {
  const jobs = collectJobs();
  const seenKeys = _loadSeenKeys();
  const { filtered } = _preFilterJobs(jobs, seenKeys);

  if (filtered.length === 0) {
    Logger.log("No new jobs after filter. Run clearSeenKeys() first if testing.");
    return;
  }

  const job = filtered[0];
  Logger.log("Testing AI on: " + job.title + " @ " + job.company);
  try {
    const result = _analyzeWithAI(job);
    Logger.log(JSON.stringify(result, null, 2));
    Logger.log("Score: " + result.score + " | Apply: " + result.apply);
  } catch(e) {
    Logger.log("AI test failed: " + e);
  }
}

/** Test 5: Full agent dry run — shows what WOULD be sent without creating drafts */
function testDryRun() {
  Logger.log("=== DRY RUN (no drafts, no alerts) ===");
  const allJobs = collectJobs();
  const seenKeys = _loadSeenKeys();
  const { filtered } = _preFilterJobs(allJobs, seenKeys);
  const toAnalyze = filtered.slice(0, 3); // limit to 3 for dry run

  Logger.log("Would analyze: " + toAnalyze.length + " jobs");
  for (const job of toAnalyze) {
    try {
      const a = _analyzeWithAI(job);
      const action = a.apply && a.score >= 80 ? "✅ WOULD DRAFT" : "❌ skip (score " + a.score + ")";
      Logger.log(action + " | " + job.title + " @ " + job.company);
      if (a.apply && a.score >= 80) {
        Logger.log("  Email: " + (a.contactEmail || "none found"));
        Logger.log("  Draft preview: " + a.emailDraft.substring(0, 100) + "...");
      }
      Utilities.sleep(5000);
    } catch(e) {
      Logger.log("Error: " + e);
    }
  }
  Logger.log("=== DRY RUN COMPLETE ===");
}

/** Reset: Clear Seen Keys sheet so agent re-checks all current jobs */
function clearSeenKeys() {
  const sheet = _getSheet(SHEETS.SEEN_KEYS);
  sheet.clearContents();
  sheet.getRange(1, 1, 1, 2).setValues([["Unique Key", "Date Seen"]]);
  Logger.log("✅ Seen Keys cleared — agent will re-check all jobs on next run");
}

/** Utility: Show current trigger list in log */
function listTriggers() {
  const triggers = ScriptApp.getProjectTriggers();
  Logger.log("Active triggers: " + triggers.length);
  triggers.forEach(t => {
    Logger.log("  Function: " + t.getHandlerFunction() + " | Type: " + t.getEventType());
  });
}
