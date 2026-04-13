# Test Runner - Technical User Guide

## Table of Contents

1. [Overview](#1-overview)
2. [Architecture](#2-architecture)
3. [Getting Started](#3-getting-started)
4. [Step-by-Step Usage](#4-step-by-step-usage)
5. [Writing Effective Test Steps](#5-writing-effective-test-steps)
6. [AI-Powered Step Generation](#6-ai-powered-step-generation)
7. [Execution Engine Deep Dive](#7-execution-engine-deep-dive)
8. [Real-Time Monitoring via WebSocket](#8-real-time-monitoring-via-websocket)
9. [Validation System](#9-validation-system)
10. [Reports, Screenshots, and Session Recordings](#10-reports-screenshots-and-session-recordings)
11. [Configuration Reference](#11-configuration-reference)
12. [API Reference](#12-api-reference)
13. [LLM Provider Setup](#13-llm-provider-setup)
14. [Self-Healing Locators](#14-self-healing-locators)
15. [Troubleshooting](#15-troubleshooting)

---

## 1. Overview

The **Test Runner** is a no-code, AI-powered browser testing feature that lets you write test steps in plain English and have an AI agent execute them in a real Chromium browser. It is designed for QA engineers, developers, and non-technical stakeholders who want to validate web applications without writing code.

### Key Capabilities

| Capability | Description |
|---|---|
| Natural Language Testing | Write steps like "Click the Login button" -- no selectors or code needed |
| Multi-Provider LLM Support | Choose from Anthropic Claude, OpenAI GPT, or Google Gemini |
| Real-Time Execution Updates | WebSocket-based live progress as each step executes |
| Self-Healing Locators | AI automatically finds elements using partial text, ARIA labels, and visual inspection |
| Two-Tier Validation | Rule-based heuristic fallback when AI validation is unavailable |
| Structured Reporting | JSON and HTML reports with per-step reasoning and screenshots |
| Session Recording | Automatic browser session video (`.webm`) playable in the results panel after each run |
| Configurable Browser Modes | Run headless (fast, no UI) or visible (for debugging) |

---

## 2. Architecture

### System Flow

```
User (React SPA)
    |
    v
FastAPI REST + WebSocket ---- SQLite (test_runs table)
    |
    |--- POST /api/test-run  -->  BackgroundTasks
    |                                   |
    |                            TestRunnerService.execute()
    |                                   |
    |                            LangGraph Workflow (recursion_limit: 200)
    |                                   |
    |           +------- parse_test_cases (LLM infers expected outcomes)
    |           |
    |           +------- select_next_test_case (sequential loop)
    |           |              |
    |           |       execute_all_steps (browser-use Agent + Playwright)
    |           |              |
    |           |       validate_all_steps (LLM or heuristic)
    |           |              |
    |           |       [loop back to select_next_test_case]
    |           |
    |           +------- generate_report (JSON + HTML via Jinja2)
    |
    |--- WS /ws/test-run/{run_id}  -->  Real-time step_update, log, run_complete
```

### Key Components

| Component | File | Responsibility |
|---|---|---|
| API Routes | `backend/api/routes.py` | REST endpoints for runs, validation, models |
| WebSocket Handler | `backend/api/websocket.py` | Real-time broadcast to connected clients |
| Test Runner Service | `backend/services/test_runner.py` | Orchestrates workflow execution with timeout |
| LangGraph Workflow | `backend/agents/workflow.py` | State machine: parse -> execute -> validate -> report |
| Parser Node | `backend/agents/parser.py` | Converts NL steps to structured TestSteps |
| Executor Node | `backend/agents/executor.py` | Drives browser-use Agent through all steps |
| Validator Node | `backend/agents/validator.py` | Assigns pass/fail per step via LLM analysis |
| Reporter Node | `backend/agents/reporter.py` | Generates JSON + HTML report files |
| Browser Pool | `backend/services/browser_pool.py` | Manages one Chromium browser per test run |
| Screenshot Utility | `backend/utils/screenshot.py` | Captures and saves step screenshots |
| LLM Factory | `backend/utils/helpers.py` | Creates LangChain chat model for any provider |

### Frontend Components

| Component | File | Responsibility |
|---|---|---|
| App Layout | `frontend/src/App.jsx` | Route `/` renders `TestRunnerLayout` |
| Navbar | `frontend/src/components/Navbar.jsx` | Navigation tabs + 3-step stepper |
| API Settings | `frontend/src/components/ApiSettings.jsx` | LLM provider, model, API key configuration |
| Test Config | `frontend/src/components/TestConfig.jsx` | URL input, step editor with drag-reorder |
| Run Button | `frontend/src/components/RunButton.jsx` | Fixed footer CTA: "Run Tests" / "New Run" |
| Execution Panel | `frontend/src/components/ExecutionPanel.jsx` | Live logs, progress bar, report viewer |
| State Store | `frontend/src/lib/store.jsx` | React context for Test Runner UI state |
| API Client | `frontend/src/lib/api.js` | HTTP + WebSocket client functions |
| Test Runner Hook | `frontend/src/lib/useTestRunner.js` | `useTestRunner` hook: `canRun`, `run`, WS handling |

---

## 3. Getting Started

### Prerequisites

- Python 3.11 or higher
- Node.js 18+ (only for frontend development)
- An API key from one of:
  - [Anthropic](https://console.anthropic.com/) (Claude)
  - [OpenAI](https://platform.openai.com/) (GPT)
  - [Google AI Studio](https://aistudio.google.com/) (Gemini)

### Installation

```bash
cd D:\Venkat\AI\MyDevApp\RvRAutomation

# Install Python dependencies
pip install -r requirements.txt

# Install Chromium for Playwright (required)
playwright install chromium
```

### Start the Server

```bash
python run.py
```

Open **http://localhost:8001** in your browser.

> **Windows Note:** Always use `python run.py` instead of calling `uvicorn` directly. The launcher sets the `ProactorEventLoop` that Playwright requires for subprocess creation on Windows.

### Optional Flags

```bash
python run.py --port 8080        # Custom port (default: 8001)
python run.py --reload           # Auto-reload on code changes
```

---

## 4. Step-by-Step Usage

The Test Runner UI follows a guided **3-step wizard**: API Setup, Test Configuration, and Run & Results.

### Step 1: Configure API Key

1. Open **http://localhost:8001** in your browser
2. In the **API Setup** section, select your LLM provider by clicking one of the provider cards:
   - **Anthropic** (Claude Sonnet 4 recommended)
   - **OpenAI** (GPT-4o recommended)
   - **Google** (Gemini 2.0 Flash recommended)
3. Select a model from the dropdown (populated automatically per provider)
4. Paste your API key into the key field
5. Click **Test Connection** -- this makes a small LLM call to verify your key
6. On success, the stepper advances to Step 2

> API keys are sent per-request and never stored to disk. The backend explicitly excludes `llm_settings` from persisted data.

### Step 2: Configure Test

1. **Enter Application URL** -- The full URL of the web application to test (e.g., `https://your-app.com/login`)
2. **Write Test Steps** -- Each row represents one test step in natural language. You can:
   - **Add steps manually** -- Click "Add Test Case" to add a new row, type your step
   - **Drag to reorder** -- Use the drag handle on each row to rearrange steps
   - **Move up/down** -- Use the arrow buttons on each row
   - **Delete steps** -- Click the trash icon on a row
   - **AI Generate** -- Click the "AI Generate" button to have the LLM suggest 5-8 test steps based on your URL
3. **Browser Mode** -- Toggle "Headless" on/off:
   - **Headless ON** (default in UI: off): Browser runs invisibly, faster execution
   - **Headless OFF**: Browser window is visible, useful for debugging
4. **Retries** -- Select 0-3 retries from the dropdown (default: 2). Controls the `max_retries` parameter sent with the request.

### Step 3: Run & Review Results

1. Click **Run Tests** in the fixed footer bar
2. Watch the **Execution Panel** for real-time updates:
   - Progress bar showing completion percentage
   - Run ID displayed for reference
   - Scrollable log entries with status badges and AI reasoning per step
3. When execution completes, the **Report View** appears:
   - Summary banner with pass/fail/error counts
   - **Session Recording** -- Collapsible video player showing the full browser session (click to expand)
   - AI Insights section highlighting failed test cases
   - Expandable test case cards showing each step's status, AI reasoning, duration, and a **clickable screenshot icon** (opens the captured browser screenshot in a new tab)
   - Download links for JSON and HTML reports
4. Click **New Run** to reset and configure a new test

### Readiness Check

The "Run Tests" button is enabled only when all of the following are true:
- Application URL is non-empty
- At least one test step has non-empty text
- API key is non-empty
- API key has been validated (`apiValid === true`)

---

## 5. Writing Effective Test Steps

Each test step should be a single, clear instruction in natural language. The AI agent interprets and executes each step in a real browser.

### Best Practices

| Do | Don't |
|---|---|
| `Navigate to https://app.com/login` | `Go to login` (ambiguous URL) |
| `Enter "admin@test.com" in the Email field` | `Type admin` (unclear which field) |
| `Click the Sign In button` | `Login` (not an actionable browser step) |
| `Verify that "Welcome, Admin" is displayed` | `Check it works` (too vague) |
| `Wait for the dashboard page to load` | `Pause` (no clear wait condition) |

### Supported Action Types

| Action Type | Examples |
|---|---|
| Navigation | `Navigate to https://example.com/page` |
| Click | `Click the Submit button`, `Click on the "Settings" link` |
| Text Entry | `Enter "john@test.com" in the Email field`, `Type "Hello" in the search box` |
| Verification | `Verify that the dashboard page is displayed`, `Confirm the error message shows "Invalid email"` |
| Selection | `Select "United States" from the Country dropdown` |
| Scrolling | `Scroll down to the footer section` |
| Waiting | `Wait for the loading spinner to disappear` |
| Hover | `Hover over the user profile menu` |

### Multi-Line Test Cases

A single test case input in the UI can contain multiple lines. The parser splits on newlines, creating one `TestStep` per line. For example, entering:

```
Navigate to https://app.com
Verify that the login page is displayed
Enter admin in the Email field
Enter Password123 in the Password field
Click the Sign In button
Verify the dashboard loads
```

This creates 6 individual steps that execute sequentially.

---

## 6. AI-Powered Step Generation

Click the **AI Generate** button to have the LLM analyze your target URL and suggest practical test steps.

### How It Works

1. The frontend sends a `POST /api/generate-steps` request with your URL, provider, API key, and model
2. The backend invokes the LLM with a prompt asking it to behave as an expert QA engineer
3. The LLM returns 5-8 practical steps covering:
   - Navigation and page load verification
   - Form interactions (login, search, etc.)
   - Button clicks and UI interactions
   - Content verification
4. The suggested steps populate the step editor, where you can edit, reorder, add, or remove them

### Limitations

- The AI generates steps based on the URL alone (it does not crawl the page)
- Generated steps are suggestions -- always review and adjust before running
- The quality depends on the LLM provider and model chosen

---

## 7. Execution Engine Deep Dive

### LangGraph Workflow

The Test Runner uses a **LangGraph state machine** to orchestrate execution. The workflow is compiled once per run and invoked with the following configuration:

- **Recursion limit:** 200 (handles ~10 test cases with 5 steps each + retries)
- **Timeout:** 600 seconds (configurable via `test_run_timeout`)

### Workflow Nodes

#### 1. parse_test_cases
- Splits each test case's description into individual steps by newlines
- Uses the LLM to infer **expected outcomes** for each step (e.g., "Login form appears")
- Falls back to "Step completes successfully" if the LLM call fails
- Outputs a list of `TestCaseResult` objects with `TestStep` children

#### 2. select_next_test_case
- Finds the next test case with `PENDING` status
- Finalizes the status of any previously `RUNNING` test case:
  - `PASSED` if all steps are passed or skipped
  - `FAILED` if any step failed
  - `ERROR` if any step errored
- Routes to `execute_all_steps` (more tests) or `generate_report` (all done)

#### 3. execute_all_steps
- Creates a single **browser-use `Agent`** invocation per test case
- All steps are provided as numbered instructions in one task prompt
- The agent executes steps in order and reports observations after each
- On failure, the agent stops and reports which step failed

**Agent Configuration:**

| Parameter | Value | Description |
|---|---|---|
| `max_failures` | 3 | Agent retries on failure before giving up |
| `max_actions_per_step` | 5 | Max browser actions per agent thinking step |
| `use_vision` | True | Agent uses visual page understanding |
| `generate_gif` | False | No GIF generation (performance) |
| `max_steps` | `max(len(steps) * 4, 20)` | Dynamically scaled by step count |

**Browser Configuration:**

| Parameter | Value |
|---|---|
| Window Size | 1280 x 900 |
| Wait Between Actions | 0.5 seconds |
| Max Page Load Wait | 15 seconds |
| Element Highlighting | Enabled |
| Security Features | Disabled (for testing flexibility) |
| Session Recording | Enabled (saved to `recordings/{run_id}/`) |

#### 4. validate_all_steps
- Makes a single LLM call with the agent's output and all step expectations
- Assigns `PASSED`, `FAILED`, or `SKIPPED` status to each step
- If a step fails, all subsequent steps are marked `SKIPPED`
- Falls back to **heuristic validation** if the LLM call fails:
  - No agent output: all steps marked `FAILED`
  - Agent completed without error: all steps marked `PASSED`
- Broadcasts each step's status via WebSocket in real time

#### 5. generate_report
- Computes pass/fail/error totals
- Determines overall status: `PASSED` (no failures/errors) or `FAILED`
- Writes `reports/{run_id}.json` (machine-readable)
- Writes `reports/{run_id}.html` (human-readable, print-friendly)

### Execution Order

Test cases execute **sequentially** (one at a time). There is no parallel execution of multiple test cases within a single run. Each test case gets its own browser-use Agent invocation but shares the same browser session.

### Browser Lifecycle

- One `Browser` instance is created per `run_id` via the `BrowserPool`
- The browser persists across all test cases in a run (session state carries over)
- The browser is always closed in the `finally` block after the run completes or fails

---

## 8. Real-Time Monitoring via WebSocket

### Connection

The frontend establishes a WebSocket connection to `ws://localhost:8001/ws/test-run/{run_id}` immediately after starting a run.

### Message Types

| Type | Trigger | Data |
|---|---|---|
| `log` | Run starts | `{ message: "Starting test run..." }` |
| `step_update` | Execution begins or step validated | `{ test_case_id, step_number, status, action, reasoning }` |
| `run_complete` | Workflow finishes | `{ status, total_passed, total_failed, total_error, report_path, video_path }` |
| `error` | Timeout or exception | `{ message: "Test run failed: ..." }` |

### Frontend Handling

The `useTestRunner` hook processes each message type:

| Message Type | UI Action |
|---|---|
| `log` | Appends to the scrollable log list |
| `step_update` | Adds/updates log entries, updates progress bar from done/total |
| `run_complete` | Fetches full results via `GET /api/test-run/{run_id}`, displays report |
| `error` | Appends error to log, sets run state to error |

### Connection Resilience

- Dead WebSocket connections are automatically detected and removed during broadcast
- The `ConnectionManager` cleans up all connections for a run after completion

---

## 9. Validation System

The Test Runner employs a **two-tier validation** strategy:

### Tier 1: AI Semantic Validation (Primary)

A single LLM call analyzes the browser agent's full output against each step's expected outcome. The LLM acts as a "QA validation expert" and returns:

```json
[
  { "step_number": 1, "passed": true, "reasoning": "Login page loaded successfully" },
  { "step_number": 2, "passed": false, "reasoning": "Submit button was not found" },
  { "step_number": 3, "skipped": true, "reasoning": "Skipped -- prior step failed" }
]
```

**Rules applied:**
- A step PASSES if the expected outcome is met (minor wording differences are OK)
- On FAILURE, all subsequent steps are marked SKIPPED
- Empty or unclear agent output causes steps to be marked FAILED

### Tier 2: Heuristic Validation (Fallback)

If the LLM validation call fails (network error, rate limit, etc.), the system falls back to rule-based logic:

- **No agent output:** All steps marked `FAILED` with reasoning "No agent output captured"
- **Agent completed without error:** All steps marked `PASSED` with reasoning "LLM validation unavailable; agent completed without error"

---

## 10. Reports, Screenshots, and Session Recordings

### JSON Report

Generated at `reports/{run_id}.json`. Contains the full `TestRunResponse` model:

```json
{
  "run_id": "abc123def456",
  "url": "https://app.com",
  "status": "passed",
  "created_at": "2026-04-08T10:30:00Z",
  "completed_at": "2026-04-08T10:32:15Z",
  "test_cases": [
    {
      "id": "tc1",
      "description": "Login flow",
      "status": "passed",
      "steps": [
        {
          "step_number": 1,
          "action": "Navigate to https://app.com/login",
          "expected": "Login page is displayed",
          "status": "passed",
          "ai_reasoning": "Page loaded with login form visible",
          "screenshot_path": "screenshots/abc123def456/tc1_step3.png",
          "duration_seconds": 2.5
        }
      ],
      "duration_seconds": 7.5
    }
  ],
  "total_passed": 1,
  "total_failed": 0,
  "total_error": 0,
  "report_path": "reports/abc123def456.json",
  "video_path": "recordings/abc123def456/9a8b7c6d-e5f4-3210-abcd-ef0123456789.webm"
}
```

### HTML Report

Generated at `reports/{run_id}.html` using the Jinja2 template at `templates/report.html`. Features:
- Styled summary banner with pass/fail/error counts
- Per-test-case sections with step details
- Print-friendly layout via `@media print` CSS
- Accessible via `http://localhost:8001/reports/{run_id}.html`

### Screenshots

Every test run captures screenshots from the browser-use agent's execution history.

**How it works:**

1. During execution, the browser-use agent captures screenshots of the browser viewport as it interacts with the page
2. After each test case completes, the final screenshot from the agent's history is saved to `screenshots/{run_id}/{test_case_id}_step{N}.png`
3. The screenshot path is attached to the corresponding `TestStep` in the results

**In the UI:**

- In the Report View, each step that has a screenshot shows a **clickable image icon** (camera/image button) next to the step's status badge
- Clicking the icon opens the screenshot in a new browser tab at full resolution
- This lets you visually confirm what the browser was showing at that point in the test

**File details:**

- Format: PNG
- Naming: `{test_case_id}_step{N}.png` (e.g., `tc1_step3.png`)
- Location: `screenshots/{run_id}/`
- Directly accessible at `http://localhost:8001/screenshots/{run_id}/{filename}`

### Session Recordings

Every test run automatically records the entire browser session as a `.webm` video using Playwright's built-in video capture.

**How it works:**

1. When a browser is created for a run, Playwright's `record_video_dir` is set to `recordings/{run_id}/`
2. Playwright records the browser viewport throughout the session at the configured window size (1280 x 900)
3. When the browser closes at the end of the run, Playwright finalizes the video file
4. The backend locates the `.webm` file and attaches its path to the `TestRunResponse` as `video_path`
5. The `run_complete` WebSocket message includes the `video_path` so the frontend can display it immediately

**In the UI:**

- After a run completes, a **Session Recording** section appears in the report view (between the summary stats and AI Insights)
- Click the section header to expand it and reveal an embedded video player
- The player supports standard controls: play/pause, seek, volume, fullscreen, and playback speed
- Works in both headless and visible browser modes

**File details:**

- Format: WebM (VP8/VP9 codec, natively supported by all modern browsers)
- Location: `recordings/{run_id}/<auto-generated-name>.webm`
- The video is available at `http://localhost:8001/recordings/{run_id}/<filename>.webm`

> **Note:** Session recordings capture the full browser viewport and include all test cases in the run. For runs with many steps, the video file may be large. Old recordings can be cleaned up by deleting subfolders under `recordings/`.

### Accessing Reports and Artifacts

| Format | URL |
|---|---|
| JSON Report | `http://localhost:8001/reports/{run_id}.json` |
| HTML Report | `http://localhost:8001/reports/{run_id}.html` |
| Screenshots | `http://localhost:8001/screenshots/{run_id}/...` |
| Session Recording | `http://localhost:8001/recordings/{run_id}/...` |

---

## 11. Configuration Reference

### Server Configuration (`backend/config.py`)

| Setting | Default | Env Variable | Description |
|---|---|---|---|
| `host` | `0.0.0.0` | `HOST` | Server bind address |
| `port` | `8000` | `PORT` | Server port (overridden to 8001 by `run.py`) |
| `headless` | `true` | `HEADLESS` | Default browser mode |
| `max_concurrent_runs` | `3` | `MAX_CONCURRENT_RUNS` | Max parallel test runs (reserved for future use) |
| `screenshots_dir` | `screenshots` | `SCREENSHOTS_DIR` | Directory for execution screenshots |
| `recordings_dir` | `recordings` | `RECORDINGS_DIR` | Directory for session recording videos |
| `reports_dir` | `reports` | `REPORTS_DIR` | Directory for generated reports |
| `database_path` | `data/test_runs.db` | `DATABASE_PATH` | SQLite database file |
| `test_run_timeout` | `600` | `TEST_RUN_TIMEOUT` | Max seconds per test run before timeout |

### Launcher Flags (`run.py`)

| Flag | Default | Description |
|---|---|---|
| `--host` | `127.0.0.1` | Server bind address |
| `--port` | `8001` | Server port |
| `--reload` | `false` | Auto-reload on code changes |

### Per-Run Parameters (via UI)

| Parameter | Default | Description |
|---|---|---|
| Headless | Off (UI default) | Whether the browser runs headless |
| Max Retries | 2 | Passed in request (agent uses `max_failures=3` internally) |
| LLM Provider | Anthropic | Provider for all AI operations |
| Model | claude-sonnet-4-6 | Specific model to use |

---

## 12. API Reference

### REST Endpoints

All endpoints are prefixed with `/api`.

#### POST /api/settings/validate

Validate an LLM API key by making a test call.

**Request Body:**
```json
{
  "provider": "anthropic",
  "api_key": "sk-ant-...",
  "model": "claude-sonnet-4-6"
}
```

**Response:**
```json
{ "valid": true, "message": "API key is valid", "response": "OK" }
```

#### GET /api/models/{provider}

Get suggested models for a provider.

**Path Parameters:** `provider` -- one of `anthropic`, `openai`, `google`

**Response:**
```json
{
  "provider": "anthropic",
  "models": [
    { "id": "claude-sonnet-4-6", "name": "Claude Sonnet 4 (Recommended)" },
    { "id": "claude-haiku-4-20250414", "name": "Claude Haiku 4 (Fast)" }
  ]
}
```

#### POST /api/generate-steps

Use AI to suggest test steps for a URL.

**Request Body:**
```json
{
  "url": "https://app.com/login",
  "provider": "anthropic",
  "api_key": "sk-ant-...",
  "model": "claude-sonnet-4-6"
}
```

**Response:**
```json
{
  "steps": [
    "Navigate to the login page",
    "Enter username 'testuser' in the email field",
    "Click the Sign In button",
    "Verify the dashboard is visible"
  ]
}
```

#### POST /api/test-run

Start a new test run. Returns immediately while execution proceeds in the background.

**Request Body:**
```json
{
  "url": "https://app.com",
  "test_cases": [
    { "id": "tc1", "description": "Navigate to https://app.com\nVerify the page loads" }
  ],
  "llm_settings": {
    "provider": "anthropic",
    "api_key": "sk-ant-...",
    "model": "claude-sonnet-4-6"
  },
  "headless": true,
  "max_retries": 2
}
```

**Response:**
```json
{ "run_id": "abc123def456", "status": "started" }
```

#### GET /api/test-run/{run_id}

Get the current status and full results of a test run.

**Response:** Full `TestRunResponse` JSON (see Reports section).

#### GET /api/test-runs

List all test runs (most recent first). Returns lightweight summaries.

### WebSocket Endpoint

#### WS /ws/test-run/{run_id}

Connect to receive real-time execution updates. Messages are JSON objects with `type`, `run_id`, and `data` fields.

---

## 13. LLM Provider Setup

### Supported Providers and Models

| Provider | Recommended Model | Fast Model | Notes |
|---|---|---|---|
| Anthropic | Claude Sonnet 4 (`claude-sonnet-4-6`) | Claude Haiku 4 (`claude-haiku-4-20250414`) | Best overall quality |
| OpenAI | GPT-4o (`gpt-4o`) | GPT-4o Mini (`gpt-4o-mini`) | Wide compatibility |
| Google | Gemini 2.0 Flash (`gemini-2.0-flash`) | Gemini 1.5 Flash (`gemini-1.5-flash`) | Cost-effective |

### Where API Keys Are Used

The LLM is invoked at four points during a test run:

1. **Key validation** -- Small test call ("Say OK") when you click "Test Connection"
2. **Step parsing** -- Infers expected outcomes for each user-written step
3. **Browser execution** -- The browser-use Agent uses the LLM to interpret pages and decide actions
4. **Result validation** -- Analyzes agent output to determine pass/fail per step

### Security

- API keys are entered in the browser and sent per-request over the network
- Keys are **never written to disk** -- the backend explicitly excludes `llm_settings` from persisted JSON
- Keys exist only in server memory for the duration of a test run

---

## 14. Self-Healing Locators

The executor includes a self-healing system prompt that instructs the browser-use Agent to recover when elements are not found. The agent follows this strategy:

1. **Partial text matching** -- Look for elements with similar labels
2. **ARIA attribute search** -- Check `aria-label`, `role`, and `placeholder` attributes
3. **Scroll discovery** -- Scroll down to find elements below the fold
4. **Wait and retry** -- Brief 1-2 second wait for loading pages
5. **Semantic equivalence** -- Look for elements with similar purpose (e.g., "Go" instead of "Submit")
6. **Diagnostic reporting** -- If truly not found, describe what IS on the page

Additionally, `use_vision=True` enables the agent to use **visual page understanding** -- it can recognize elements visually even when DOM-based locators are insufficient.

---

## 15. Troubleshooting

### Common Issues

| Issue | Cause | Solution |
|---|---|---|
| "Run Tests" button stays disabled | Missing URL, empty steps, or unvalidated API key | Fill all fields and click "Test Connection" |
| Test run times out | Complex application or slow LLM responses | Increase `test_run_timeout` in config or reduce step count |
| Browser fails to launch | Playwright Chromium not installed | Run `playwright install chromium` |
| "Invalid API key" error | Wrong key or provider mismatch | Verify key matches the selected provider |
| Steps all show "FAILED" | Agent output empty or unclear | Check if the target URL is accessible; try visible (non-headless) mode |
| WebSocket disconnects | Network instability or server restart | Refresh the page and start a new run |
| "ProactorEventLoop" error on Windows | Using `uvicorn` directly instead of `run.py` | Always start with `python run.py` |

### Debugging Tips

1. **Use visible browser mode** -- Turn off "Headless" to watch the agent interact with your app in real-time
2. **Check the execution log** -- The Execution Panel shows AI reasoning for each step
3. **Review screenshots** -- Click the image icon next to any step in the report view to open the browser screenshot in a new tab; files are also saved at `screenshots/{run_id}/`
4. **Watch the session recording** -- Expand the "Session Recording" section in the report view to replay the entire browser session as video; recordings are also saved at `recordings/{run_id}/`
5. **Read JSON reports** -- The JSON report at `reports/{run_id}.json` contains full agent reasoning and error details
6. **Check server logs** -- The Python backend logs to stdout with `INFO` level by default
7. **Simplify steps** -- If complex steps fail, break them into smaller, more specific instructions

### Database

Test runs are persisted in SQLite at `data/test_runs.db` in the `test_runs` table. Fields:

| Column | Type | Description |
|---|---|---|
| `run_id` | TEXT (PK) | Unique run identifier |
| `url` | TEXT | Target application URL |
| `status` | TEXT | pending / running / passed / failed / error |
| `created_at` | TEXT | ISO timestamp of creation |
| `completed_at` | TEXT | ISO timestamp of completion |
| `request_json` | TEXT | Serialized request (excludes API key) |
| `result_json` | TEXT | Serialized full results |
| `report_path` | TEXT | Path to JSON report file |

> **Note:** The current UI retrieves results from in-memory storage only. Database records are available for direct queries but are not exposed through a "history" UI.
