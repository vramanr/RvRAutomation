# AutoTestBuilder Platform

A full-stack, AI-powered test automation platform with two core modules: **Test Runner** for no-code browser testing from natural language, and **Code2Test** for extracting business rules from legacy code and generating test cases automatically.

## Features

### Test Runner
- Write test steps in plain English, AI executes them in a real browser
- Multi-provider LLM support (Anthropic Claude, OpenAI GPT, Google Gemini)
- Real-time execution with WebSocket live updates
- Self-healing locators with AI-assisted element detection
- Two-tier validation (rule-based + AI semantic)
- Structured reports with screenshots and session recordings (JSON + HTML)
- Configurable retries and headless/visible browser modes

### Code2Test
- Upload source code files (supports 12+ languages including VFP, C#, Python, Java, SQL)
- AI-powered business rule extraction with confidence scoring
- Automatic test case generation from extracted rules
- Rule review and approval workflow
- Multi-format export (Excel, JSON, CSV, Gherkin)
- Project management with persistent storage

## Architecture

```
User (React SPA)
    |
    v
FastAPI + WebSocket ---- SQLite (persistence)
    |
    |--- Test Runner ----> LangGraph Workflow ---> browser-use + Playwright
    |                          |
    |                     Parse -> Execute -> Validate -> Report
    |
    |--- Code2Test ------> Code Parser -> LLM Rule Extraction
                                |
                           Rule Review -> Test Case Generation -> Export
```

## Quick Start

### Prerequisites

- Python 3.11+
- Node.js 18+ (for frontend development only)
- An API key from [Anthropic](https://console.anthropic.com/), [OpenAI](https://platform.openai.com/), or [Google AI Studio](https://aistudio.google.com/)

### Installation

```bash
cd D:\Venkat\AI\MyDevApp\RvRAutomation

# Install Python dependencies
pip install -r requirements.txt

# Install Chromium for Playwright (required for Test Runner)
playwright install chromium
```

### Run the Server

```bash
python run.py
```

Open **http://localhost:8001** in your browser.

> **Windows Note:** Always use `python run.py` instead of calling `uvicorn` directly. The launcher sets the `ProactorEventLoop` that Playwright needs for subprocess creation on Windows.

Optional flags:
```bash
python run.py --port 8080        # Custom port
python run.py --reload           # Auto-reload on code changes
```

### Frontend Development (Optional)

For hot-reload during UI development:

```bash
cd frontend
npm install
npm run dev
```

The Vite dev server runs on **http://localhost:5173** and proxies API calls to the backend on port 8001.

To build for production:

```bash
cd frontend
npx vite build    # Outputs to ../dist/
```

## Usage

### Test Runner

1. **Configure API Key** -- Select your LLM provider, paste your API key, click **Test Connection**
2. **Enter Application URL** -- The web app to test (e.g., `https://your-app.com`)
3. **Write Test Steps** -- One step per line in natural language:
   ```
   Navigate to https://your-app.com
   Verify that the login page is displayed
   Enter admin in the Email field
   Enter Password123 in the Password field
   Click on the Sign In button
   Verify that the dashboard page loads
   ```
4. **Click Run Tests** -- Watch steps execute in real-time
5. **Review Report** -- Per-step results with AI reasoning, screenshots, session recording, and pass/fail status

### Code2Test

1. **Create Project** -- Name your project and upload source code files
2. **Analyze Code** -- AI extracts business rules from your code with confidence scores
3. **Review Rules** -- Edit, approve, or reject extracted rules
4. **Generate Tests** -- AI creates test cases from approved rules
5. **Export** -- Download test cases as Excel, JSON, CSV, or Gherkin format

## API Endpoints

### Test Runner (`/api`)

| Method | Endpoint | Description |
|--------|----------|-------------|
| `POST` | `/api/settings/validate` | Validate an LLM API key |
| `GET` | `/api/models/{provider}` | Get available models for a provider |
| `POST` | `/api/generate-steps` | AI-generate test steps from a URL |
| `POST` | `/api/test-run` | Start a new test run (returns `run_id`) |
| `GET` | `/api/test-run/{run_id}` | Get test run status and results |
| `GET` | `/api/test-runs` | List all test runs |
| `WS` | `/ws/test-run/{run_id}` | WebSocket for real-time execution updates |

### Code2Test (`/api/code2test`)

| Method | Endpoint | Description |
|--------|----------|-------------|
| `POST` | `/api/code2test/projects` | Create project with uploaded files |
| `GET` | `/api/code2test/projects` | List all projects |
| `GET` | `/api/code2test/projects/{id}` | Get project details |
| `DELETE` | `/api/code2test/projects/{id}` | Delete project |
| `POST` | `/api/code2test/projects/{id}/analyze` | Extract business rules from code |
| `GET` | `/api/code2test/projects/{id}/rules` | Get extracted business rules |
| `PATCH` | `/api/code2test/projects/{id}/rules/{rid}` | Update a rule (text/approval) |
| `POST` | `/api/code2test/projects/{id}/generate` | Generate test cases from rules |
| `GET` | `/api/code2test/projects/{id}/testcases` | Get generated test cases |
| `POST` | `/api/code2test/projects/{id}/export` | Export test cases (Excel/JSON/CSV/Gherkin) |

## Project Structure

```
RvRAutomation/
├── backend/
│   ├── main.py                     # FastAPI app entry point
│   ├── config.py                   # Server settings
│   ├── database.py                 # SQLite async database
│   ├── api/
│   │   ├── routes.py               # Test Runner endpoints
│   │   ├── code2test_routes.py     # Code2Test endpoints
│   │   └── websocket.py            # WebSocket handler
│   ├── models/
│   │   ├── schemas.py              # Test Runner data models
│   │   ├── code2test_schemas.py    # Code2Test data models
│   │   └── state.py                # LangGraph workflow state
│   ├── agents/
│   │   ├── workflow.py             # LangGraph state machine
│   │   ├── parser.py               # NL test case parser
│   │   ├── executor.py             # Browser-use agent executor
│   │   ├── validator.py            # AI + rule-based validation
│   │   └── reporter.py             # Report generation
│   ├── services/
│   │   ├── test_runner.py          # Test execution orchestrator
│   │   ├── browser_pool.py         # Browser lifecycle manager
│   │   ├── code_parser.py          # Multi-language code parser
│   │   ├── logic_extractor.py      # AI business rule extraction
│   │   ├── testcase_generator.py   # AI test case generation
│   │   └── export_service.py       # Multi-format export
│   └── utils/
│       ├── helpers.py              # LLM factory, JSON parser
│       └── screenshot.py           # Screenshot utility
├── frontend/
│   ├── src/
│   │   ├── App.jsx                 # Router (/ and /code2test)
│   │   ├── lib/
│   │   │   ├── store.jsx           # Test Runner state
│   │   │   ├── code2testStore.jsx  # Code2Test state
│   │   │   ├── api.js              # Test Runner API client
│   │   │   └── code2testApi.js     # Code2Test API client
│   │   └── components/
│   │       ├── Navbar.jsx           # Navigation with feature tabs
│   │       ├── ApiSettings.jsx      # LLM configuration
│   │       ├── TestConfig.jsx       # Test step editor (drag-reorder)
│   │       ├── ExecutionPanel.jsx   # Live results + AI insights
│   │       ├── RunButton.jsx        # Gradient CTA
│   │       └── code2test/
│   │           ├── Code2TestLayout.jsx    # Code2Test workspace
│   │           ├── Code2TestDashboard.jsx # Project management
│   │           ├── CodeUpload.jsx   # File upload (drag-drop)
│   │           ├── AnalysisPanel.jsx# Rule extraction
│   │           ├── RuleEditor.jsx   # Rule review
│   │           ├── TestCaseTable.jsx# Generated tests
│   │           ├── ExportPanel.jsx  # Export controls
│   │           └── FilePreview.jsx  # Code viewer
│   └── vite.config.js              # Build config + API proxy
├── dist/                            # Built production assets
├── templates/
│   └── report.html                  # Jinja2 HTML report template
├── data/                            # SQLite database
├── reports/                         # Generated test reports
├── screenshots/                     # Execution screenshots
├── recordings/                      # Session recording videos
├── exports/                         # Exported test case files
├── run.py                           # Server launcher (Windows-safe)
├── requirements.txt                 # Python dependencies
└── .claude/launch.json              # Dev server configurations
```

## Tech Stack

### Backend
| Package | Purpose |
|---------|---------|
| FastAPI + Uvicorn | Async web server with WebSocket |
| browser-use | AI agent for browser automation |
| Playwright | Browser engine (Chromium) |
| LangGraph | Stateful workflow orchestration |
| LangChain | LLM provider integrations |
| Pydantic | Data validation and serialization |
| aiosqlite | Async SQLite persistence |
| Jinja2 | HTML report templates |
| openpyxl | Excel export |

### Frontend
| Package | Purpose |
|---------|---------|
| React 19 | UI framework |
| Vite 8 | Build tool + dev server |
| Tailwind CSS 4 | Utility-first styling |
| React Router 7 | Client-side routing |
| Lucide React | Icon library |
| dnd-kit | Drag-and-drop step reordering |

## Supported LLM Providers

| Provider | Recommended Model | Fast Model |
|----------|-------------------|------------|
| Anthropic | Claude Sonnet 4 | Claude Haiku 4 |
| OpenAI | GPT-4o | GPT-4o Mini |
| Google | Gemini 2.0 Flash | Gemini 1.5 Flash |

## Supported Languages (Code2Test)

VFP (.prg), C# (.cs), ASP.NET (.aspx), VB (.vb), Python (.py), JavaScript (.js), TypeScript (.ts), Java (.java), SQL (.sql), and more. ZIP archives are also supported for batch upload.

## Configuration

| Variable | Default | Description |
|----------|---------|-------------|
| `--host` | `127.0.0.1` | Server bind address |
| `--port` | `8001` | Server port |
| `--reload` | `false` | Auto-reload on code changes |
| `HEADLESS` | `true` | Default browser headless mode |
| `MAX_CONCURRENT_RUNS` | `3` | Max parallel test runs |
| `TEST_RUN_TIMEOUT` | `600` | Max seconds per test run |

LLM API keys are entered by the user in the web UI and sent per-request. They are never persisted to disk.

## License

MIT
