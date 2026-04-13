# Code2Test - Technical User Guide

> Code2Test is a module of the AutoTestBuilder platform.

## Table of Contents

1. [Overview](#1-overview)
2. [Architecture](#2-architecture)
3. [Getting Started](#3-getting-started)
4. [Step-by-Step Usage](#4-step-by-step-usage)
5. [File Upload and Language Support](#5-file-upload-and-language-support)
6. [Code Analysis Pipeline](#6-code-analysis-pipeline)
7. [Business Rule Extraction](#7-business-rule-extraction)
8. [Rule Review and Approval Workflow](#8-rule-review-and-approval-workflow)
9. [Test Case Generation](#9-test-case-generation)
10. [Export System](#10-export-system)
11. [Project Management](#11-project-management)
12. [API Reference](#12-api-reference)
13. [Data Models and Database Schema](#13-data-models-and-database-schema)
14. [Configuration and Tuning](#14-configuration-and-tuning)
15. [Troubleshooting](#15-troubleshooting)

---

## 1. Overview

**Code2Test (C2T)** is an AI-powered module of the AutoTestBuilder platform that extracts business rules from legacy source code and automatically generates comprehensive test cases. It is designed for organizations modernizing legacy systems (VFP, Classic ASP, VB, etc.) where business logic is embedded in code with little or no documentation.

### Key Capabilities

| Capability | Description |
|---|---|
| Multi-Language Code Analysis | Supports 12+ languages including VFP, C#, Python, Java, SQL |
| AI Business Rule Extraction | LLM-powered identification of validations, calculations, workflows, and constraints |
| Confidence Scoring | Each rule is rated high/medium/low based on how explicitly it is coded |
| Rule Review Workflow | Edit, approve, or reject extracted rules before test generation |
| Automatic Test Case Generation | AI creates functional, negative, boundary, and edge test cases per rule |
| Multi-Format Export | Download test cases as Excel, JSON, CSV, or Gherkin (.feature) |
| Project Management | Organize work into projects with persistent SQLite storage |
| ZIP Archive Support | Upload entire codebases as ZIP files for batch processing |

### How It Differs From Test Runner

| Aspect | Test Runner | Code2Test |
|---|---|---|
| Input | Natural language steps | Source code files |
| Output | Browser execution results | Document-style test cases |
| Execution | Real browser automation | No browser involved |
| Purpose | Execute and verify tests | Generate test specifications |
| LLM Usage | Browser agent + validation | Code parsing + rule extraction + test generation |

---

## 2. Architecture

### System Flow

```
User (React SPA)
    |
    v
FastAPI REST API (/api/code2test) ---- SQLite (atb_* tables)
    |
    |--- POST /projects         -->  Upload files, detect languages, persist
    |
    |--- POST /projects/{id}/analyze  -->  Background task:
    |                                       |
    |                                  For each file:
    |                                       |
    |                                  code_parser.parse_code_file()
    |                                       |  (LLM: chunk -> structured JSON)
    |                                       |
    |                                  logic_extractor.extract_business_rules()
    |                                       |  (LLM: functions -> rules with confidence)
    |                                       |
    |                                  Save rules to DB
    |
    |--- PATCH /projects/{id}/rules/{rid}  -->  Edit/approve rules
    |
    |--- POST /projects/{id}/generate  -->  Background task:
    |                                       |
    |                                  testcase_generator.generate_test_cases()
    |                                       |  (LLM: approved rules -> test cases)
    |                                       |
    |                                  Save test cases to DB
    |
    |--- POST /projects/{id}/export  -->  export_service (Excel/JSON/CSV/Gherkin)
    |                                       |
    |                                  StreamingResponse (file download)
```

### Key Components

| Component | File | Responsibility |
|---|---|---|
| Code2Test API Routes | `backend/api/code2test_routes.py` | REST endpoints for projects, analysis, generation, export |
| Code Parser | `backend/services/code_parser.py` | LLM-based code chunking and structural analysis |
| Logic Extractor | `backend/services/logic_extractor.py` | LLM-based business rule identification |
| Test Case Generator | `backend/services/testcase_generator.py` | LLM-based test case creation from rules |
| Export Service | `backend/services/export_service.py` | Multi-format file generation (no LLM) |
| Code2Test Schemas | `backend/models/code2test_schemas.py` | Pydantic models for all Code2Test data types |
| Database | `backend/database.py` | SQLite CRUD for `atb_projects`, `atb_files`, `atb_business_rules`, `atb_test_cases` |
| LLM Factory | `backend/utils/helpers.py` | Creates LangChain chat models (shared with Test Runner) |

### Frontend Components

| Component | File | Responsibility |
|---|---|---|
| Code2Test Layout | `frontend/src/components/code2test/Code2TestLayout.jsx` | 4-step wizard: Upload -> Analyze -> Test Cases -> Export |
| Code2Test Dashboard | `frontend/src/components/code2test/Code2TestDashboard.jsx` | Project list, create, open, delete |
| Code Upload | `frontend/src/components/code2test/CodeUpload.jsx` | Project naming + file drag-and-drop upload |
| Analysis Panel | `frontend/src/components/code2test/AnalysisPanel.jsx` | Trigger analysis, view rules, retry on error |
| File Preview | `frontend/src/components/code2test/FilePreview.jsx` | View uploaded file contents |
| Rule Editor | `frontend/src/components/code2test/RuleEditor.jsx` | Filter, edit, approve/reject rules |
| Test Case Table | `frontend/src/components/code2test/TestCaseTable.jsx` | View generated test cases with type filters |
| Export Panel | `frontend/src/components/code2test/ExportPanel.jsx` | Format selection and download |
| Code2Test Store | `frontend/src/lib/code2testStore.jsx` | React context for Code2Test state + polling |
| Code2Test API Client | `frontend/src/lib/code2testApi.js` | HTTP client for `/api/code2test` endpoints |

---

## 3. Getting Started

### Prerequisites

- Python 3.11 or higher
- Server running via `python run.py` (see Test Runner guide for installation)
- An API key from Anthropic, OpenAI, or Google (configured in the Test Runner API Settings panel)

### Important: Shared LLM Configuration

Code2Test shares the **same LLM provider, model, and API key** configured in the Test Runner's API Settings panel. You must configure and validate your API key on the Test Runner tab before using Code2Test.

### Accessing Code2Test

1. Start the server: `python run.py`
2. Open **http://localhost:8001** in your browser
3. Click the **Code2Test** tab in the navigation bar
4. You will see the Code2Test Dashboard

---

## 4. Step-by-Step Usage

Code2Test follows a **4-step wizard**: Upload, Analyze, Test Cases, Export.

### Step 1: Create Project and Upload Files

1. From the Code2Test Dashboard, click **New Project** (or **Create First Project** if no projects exist)
2. Enter a **Project Name** (required)
3. **Upload files** by either:
   - Dragging and dropping files onto the upload area
   - Clicking to browse and select files
   - Uploading a **ZIP archive** containing multiple source files
4. Review the file list (you can remove individual files before uploading)
5. Click **Create Project & Upload Files**

> If no valid API key is configured in the Test Runner API Settings, a warning banner appears.

### Step 2: Analyze Code

1. After the project is created, you are taken to the **Analysis Panel**
2. The **File Preview** section shows your uploaded files with syntax highlighting
3. Click **Analyze Code** to trigger AI analysis
4. The system processes each file through two LLM stages:
   - **Code Parsing** -- Extracts structural elements (functions, conditions, loops, DB operations)
   - **Rule Extraction** -- Identifies business rules from the parsed structure
5. During analysis, the UI polls every 2 seconds for status updates
6. When complete, extracted business rules appear in the **Rule Editor**

### Step 3: Review and Approve Rules

1. The **Rule Editor** displays all extracted business rules
2. Each rule shows:
   - **Rule text** -- Human-readable business rule statement
   - **Confidence** -- High (explicitly coded), Medium (inferred), or Low (uncertain)
   - **Source function** -- The function/method where the rule was found
   - **Approval toggle** -- Approved by default
3. Use **confidence filters** to focus on specific confidence levels (All / High / Medium / Low)
4. For each rule, you can:
   - **Edit the rule text** -- Click to modify, then save
   - **Toggle approval** -- Only approved rules are used for test case generation
5. Click **Continue to Test Case Generation** when satisfied

### Step 4: Generate Test Cases

1. Click **Generate Test Cases**
2. The AI generates multiple test cases per approved rule:
   - Functional test (happy path)
   - Negative test (invalid input / failure)
   - Boundary test (edge values) where applicable
   - Edge test (unusual but valid scenarios) where applicable
3. The UI polls for completion every 2 seconds
4. Generated test cases appear in a **table with expandable rows**
5. Use **type filter chips** to filter by: Functional, Negative, Boundary, Edge, Integration
6. Click **Continue to Export** when ready

### Step 5: Export Test Cases

1. The **Export Panel** shows summary cards (total test cases, types, priorities)
2. Select your desired export format:
   - **Excel** (.xlsx) -- Styled spreadsheet with color-coded test types
   - **CSV** (.csv) -- Simple comma-separated format
   - **JSON** (.json) -- Machine-readable structured format
   - **Gherkin** (.feature) -- BDD-compatible feature file
3. Click **Download** to save the file

---

## 5. File Upload and Language Support

### Supported File Extensions

| Extension | Language | Category |
|---|---|---|
| `.prg` | Visual FoxPro (VFP) | Legacy |
| `.fxp` | VFP (compiled) | Legacy |
| `.cs` | C# (ASP.NET) | .NET |
| `.aspx` | ASP.NET Web Forms | .NET |
| `.cshtml` | ASP.NET Razor | .NET |
| `.vb` | Visual Basic .NET | .NET |
| `.asp` | Classic ASP | Legacy |
| `.bas` | Visual Basic | Legacy |
| `.frm` | Visual Basic Form | Legacy |
| `.py` | Python | Modern |
| `.js` | JavaScript | Modern |
| `.ts` | TypeScript | Modern |
| `.java` | Java | Modern |
| `.sql` | SQL | Database |
| `.txt` | Text | General |
| `.cfg`, `.ini` | Configuration | Config |
| `.xml`, `.json` | Data | Data |
| `.html` | HTML | Web |
| `.zip` | ZIP Archive | Container |

### ZIP Archive Handling

When you upload a `.zip` file:
1. The server extracts all files from the archive
2. Files in `__MACOSX/` directories are skipped
3. Each extracted file is validated against the allowed extensions list
4. Valid files are decoded as UTF-8 (with `errors="replace"` for binary characters)
5. Only the filename (not the path) is stored

### Language Detection

The system automatically detects the programming language from the file extension. This detection is used:
- During file storage (persisted as the `language` field)
- In the LLM prompt to provide language-specific analysis context

### File Size Considerations

- Files are stored as full text content in SQLite
- Large files are automatically chunked during analysis (see Code Analysis Pipeline)
- There is no hard file size limit, but very large files increase LLM token usage and cost

---

## 6. Code Analysis Pipeline

The analysis pipeline has two sequential LLM-powered stages per file.

### Stage 1: Code Parsing (`code_parser.py`)

**Purpose:** Extract a structured representation of the code's functions, conditions, loops, database operations, and other elements.

#### Chunking Strategy

| Parameter | Value | Description |
|---|---|---|
| `CHUNK_SIZE` | 8,000 characters | Maximum characters per chunk |
| `CHUNK_OVERLAP` | 500 characters | Overlap between consecutive chunks |

- Files under 8,000 characters are processed as a single chunk
- Larger files are split into overlapping chunks to avoid cutting functions mid-definition
- Each chunk is sent as a separate LLM call
- The chunk number and total are appended to the prompt for context

#### Extracted Structure

For each chunk, the LLM returns:

```json
{
  "file_summary": "Brief description of what this file does",
  "language_detected": "Visual FoxPro (VFP)",
  "functions": [
    {
      "name": "ProcessOrder",
      "parameters": [{ "name": "orderId", "type": "string" }],
      "conditions": ["IF order.date > TODAY() THEN reject"],
      "loops": ["FOR i = 1 TO line_count"],
      "db_operations": ["SELECT * FROM orders WHERE id = ?"],
      "api_calls": ["HTTP POST /api/validate"],
      "validations": ["Check if order total > 0"],
      "return_values": ["returns order confirmation number"],
      "line_range": [10, 85]
    }
  ],
  "global_variables": ["g_currentUser", "g_taxRate"],
  "includes_or_imports": ["common.prg", "System.Data"]
}
```

#### Deduplication

After processing all chunks, functions are **deduplicated by name** -- if the same function appears in multiple overlapping chunks, only the first occurrence is kept.

### Stage 2: Business Rule Extraction (`logic_extractor.py`)

**Purpose:** Convert the structural code analysis into human-readable business rules suitable for test case creation.

See the next section for full details.

---

## 7. Business Rule Extraction

### How It Works

The logic extractor takes the parsed code structure (functions, conditions, loops, DB operations) and uses the LLM to identify meaningful business rules.

#### Batching Strategy

| Parameter | Value | Description |
|---|---|---|
| `MAX_FUNCTIONS_PER_CALL` | 10 | Max functions per LLM call |

- Functions are processed in batches of up to 10
- Each batch is sent as a separate LLM call
- All rules from all batches are aggregated

#### LLM Prompt Behavior

The LLM acts as a "senior business analyst who specializes in reverse-engineering business rules from legacy code." It focuses on:

1. **Input validations and constraints** (e.g., "Order date must not be in the future")
2. **Business logic decisions** (IF/THEN rules)
3. **Data transformation rules** (calculation formulas, format conversions)
4. **Database integrity rules** (referential checks, required fields)
5. **Workflow/process rules** (state transitions, approval chains)
6. **Error handling rules** (retry logic, fallback behavior)
7. **Calculation formulas** (tax computation, discount logic)

The prompt explicitly instructs the LLM to **skip trivial rules** like simple variable assignments or logging.

#### Confidence Scoring

Each extracted rule receives a confidence level:

| Level | Meaning | Example |
|---|---|---|
| **High** | Rule is explicitly coded with clear conditional logic | `IF order.total < 0 THEN REJECT` |
| **Medium** | Rule is inferred from coding patterns or conventions | Implied validation from database constraints |
| **Low** | Rule is uncertain, possibly a side effect or assumption | Behavior inferred from variable naming |

#### Output Format

Each rule is stored with:

| Field | Description |
|---|---|
| `id` | Auto-generated unique ID (12-character UUID prefix) |
| `project_id` | Parent project ID |
| `file_id` | Source file ID |
| `rule_text` | Human-readable rule statement |
| `confidence` | high / medium / low |
| `source_function` | Function name where rule was identified |
| `approved` | Default: `true` (user can toggle) |

### Example Extracted Rules

From a VFP invoice processing file:

| Rule Text | Confidence | Source Function |
|---|---|---|
| The system shall validate that the invoice date is not in the future before processing | High | ProcessInvoice |
| When the order total exceeds $10,000, management approval is required | High | ValidateOrder |
| Tax is calculated as subtotal * tax_rate, where tax_rate defaults to 7.5% | Medium | CalculateTotals |
| The system falls back to standard shipping if express shipping is unavailable | Low | GetShippingMethod |

---

## 8. Rule Review and Approval Workflow

### Filtering Rules

The Rule Editor provides confidence-level filter buttons:

| Filter | Shows |
|---|---|
| **All** | Every extracted rule |
| **High** | Only high-confidence rules |
| **Medium** | Only medium-confidence rules |
| **Low** | Only low-confidence rules |

### Editing Rules

Each rule card allows you to:

1. **Edit rule text** -- Modify the human-readable statement to clarify or correct
2. **Save changes** -- Sends `PATCH /api/code2test/projects/{id}/rules/{rid}` with the updated text

### Approving / Rejecting Rules

Each rule has an **approval toggle**:

- **Approved** (default): The rule will be included in test case generation
- **Rejected**: The rule will be **excluded** from test case generation

This workflow allows you to:
- Remove false positives (rules the AI identified incorrectly)
- Remove trivial rules that don't need testing
- Focus test generation on the most important business logic

### Impact on Test Generation

Only rules with `approved = true` are passed to the test case generator. Rejected rules are preserved in the database but not used for generation.

---

## 9. Test Case Generation

### How It Works

The test case generator takes approved business rules and creates comprehensive test cases using the LLM.

#### Batching Strategy

| Parameter | Value | Description |
|---|---|---|
| `RULES_PER_BATCH` | 8 | Max rules per LLM call |

- Rules are processed in batches of up to 8
- Each batch produces multiple test cases per rule
- Test case labels (`TC_001`, `TC_002`, ...) are assigned sequentially across all batches

#### Test Types Generated

For each business rule, the AI generates up to 4 types of test cases:

| Type | Description | Example |
|---|---|---|
| **Functional** | Happy path validation | Verify valid order date is accepted and order processes successfully |
| **Negative** | Invalid input / failure scenario | Verify future date is rejected with appropriate error message |
| **Boundary** | Edge values and limits | Verify order with date equal to today is accepted |
| **Edge** | Unusual but valid scenarios | Verify order with date at midnight boundary is handled correctly |

Not every rule produces all 4 types -- the AI uses judgment based on the rule's nature.

#### Test Case Fields

Each generated test case includes:

| Field | Description | Example |
|---|---|---|
| `test_case_label` | Sequential ID | TC_001 |
| `description` | What is being tested | Verify valid order date is accepted |
| `preconditions` | Required setup state | User is logged in, order form is displayed |
| `steps` | Numbered step-by-step instructions | 1. Navigate to order form\n2. Enter today's date\n3. Click Submit |
| `expected_result` | What should happen | Order is successfully created |
| `type` | functional / negative / boundary / edge / integration | functional |
| `priority` | high / medium / low | high |
| `rule_id` | Links back to the originating business rule | abc123def456 |
| `tags` | Relevant keywords | ["validation", "date", "order"] |

#### Re-Generation

Triggering generation again **clears all previous test cases** for the project before creating new ones. This ensures a clean slate if rules have been modified.

---

## 10. Export System

### Available Formats

#### Excel (.xlsx)

- Professional styled spreadsheet
- Blue header row with white bold text
- Color-coded rows by test type:

| Test Type | Row Color |
|---|---|
| Functional | Light green (#E2EFDA) |
| Negative | Light pink (#FCE4EC) |
| Boundary | Light orange (#FFF3E0) |
| Edge | Light indigo (#E8EAF6) |
| Integration | Light cyan (#E0F7FA) |

- Columns: Test Case ID, Description, Preconditions, Steps, Expected Result, Type, Priority, Tags
- Column widths auto-set for readability
- Text wrapping enabled for long content

#### JSON (.json)

Clean, indented JSON array:

```json
[
  {
    "test_case_id": "TC_001",
    "description": "Verify valid order date is accepted",
    "preconditions": "User is logged in, order form is displayed",
    "steps": "1. Navigate to order form\n2. Enter today's date\n3. Click Submit",
    "expected_result": "Order is successfully created with today's date",
    "type": "functional",
    "priority": "high",
    "tags": ["validation", "date"]
  }
]
```

#### CSV (.csv)

Standard comma-separated format with headers:

```
Test Case ID,Description,Preconditions,Steps,Expected Result,Type,Priority,Tags
TC_001,Verify valid order date is accepted,...,...,...,functional,high,"validation, date"
```

#### Gherkin (.feature)

BDD-compatible feature file:

```gherkin
Feature: MyProject - Generated Test Cases

  @validation @date @functional
  Scenario: [TC_001] Verify valid order date is accepted
    Given User is logged in
    Given Order form is displayed
    When Navigate to order form
    And Enter today's date in the date field
    And Click Submit button
    Then Order is successfully created with today's date
```

Gherkin conversion rules:
- Tags are extracted from the `tags` array plus the test `type`
- Preconditions become `Given` statements
- The first step uses `When`, subsequent steps use `And`
- Leading step numbers (e.g., "1. ") are stripped
- Expected result becomes the `Then` statement

### File Naming

Export filenames follow the pattern: `{project_name}_test_cases.{ext}`

- Spaces in project names are replaced with underscores
- Names are truncated to 50 characters
- Example: `Invoice_Processing_test_cases.xlsx`

### Download Mechanism

Exports are streamed directly to the browser as file downloads. Files are not permanently saved on the server unless `save_export_file()` is explicitly called (currently unused by the HTTP handler).

---

## 11. Project Management

### Dashboard

The Code2Test Dashboard is the landing page when you navigate to `/code2test`. It shows:

- **Project cards** -- Each project displays its name, status, creation date, and file/rule/test case counts
- **New Project** button -- Opens the upload wizard
- **Open** -- Opens a project at the appropriate step based on its status
- **Delete** -- Removes the project and all associated data (files, rules, test cases) with a confirmation dialog

### Project Statuses

| Status | Meaning | Next Action |
|---|---|---|
| `created` | Files uploaded, no analysis yet | Click "Analyze Code" |
| `analyzing` | AI is processing files (background task running) | Wait for completion |
| `analyzed` | Rules extracted, ready for review | Review rules, then generate tests |
| `generating` | AI is creating test cases (background task running) | Wait for completion |
| `completed` | Test cases generated, ready for export | Export test cases |
| `error` | Analysis or generation failed | Check error message, retry |

### Re-Opening Projects

When you open a project from the dashboard, the UI routes to the appropriate wizard step based on the project's current status:

| Status | Opens At |
|---|---|
| `created` | Upload / Analysis step |
| `analyzed` | Analysis step (with rules displayed) |
| `completed` | Test Cases step (with results displayed) |
| `error` | Analysis step (with error and retry option) |

### Data Persistence

All project data is stored in SQLite (`data/test_runs.db`):

- Projects survive server restarts
- Uploaded file content is stored in the database (not as files on disk)
- Rules and test cases are persisted and can be re-accessed anytime
- Deleting a project cascades to remove all associated files, rules, and test cases

---

## 12. API Reference

All endpoints are prefixed with `/api/code2test`.

### Project Management

#### POST /api/code2test/projects

Create a new project with uploaded code files.

**Request:** `multipart/form-data`

| Field | Type | Required | Description |
|---|---|---|---|
| `name` | Form field (string) | Yes | Project name |
| `files` | File upload(s) | Yes | One or more code files or ZIP archives |

**Response:**
```json
{
  "id": "abc123def456",
  "name": "Invoice Processing",
  "status": "created",
  "created_at": "2026-04-08T10:00:00+00:00",
  "files": [
    { "id": "file1id12345", "filename": "invoice.prg", "language": "vfp" }
  ]
}
```

**Errors:**
- `400` -- No files provided or no valid code files found after filtering

#### GET /api/code2test/projects

List all projects with summary counts.

**Response:**
```json
[
  {
    "id": "abc123def456",
    "name": "Invoice Processing",
    "status": "completed",
    "created_at": "2026-04-08T10:00:00+00:00",
    "file_count": 3,
    "rule_count": 15,
    "testcase_count": 42
  }
]
```

#### GET /api/code2test/projects/{project_id}

Get full project details including all files, rules, and test cases.

**Response:** Project object with nested `files`, `rules`, and `test_cases` arrays.

#### DELETE /api/code2test/projects/{project_id}

Delete a project and all associated data.

**Response:**
```json
{ "status": "deleted" }
```

### Analysis

#### POST /api/code2test/projects/{project_id}/analyze

Trigger code analysis and business rule extraction. Runs as a background task.

**Request Body:**
```json
{
  "llm_settings": {
    "provider": "anthropic",
    "api_key": "sk-ant-...",
    "model": "claude-sonnet-4-6"
  }
}
```

**Response:**
```json
{ "status": "analyzing", "project_id": "abc123def456" }
```

**Background behavior:**
1. Sets project status to `analyzing`
2. Clears any previous rules
3. For each file: parse code, then extract rules
4. Sets status to `analyzed` on success, `error` on failure

#### GET /api/code2test/projects/{project_id}/rules

Get all extracted business rules for a project.

**Response:**
```json
[
  {
    "id": "rule1id12345",
    "project_id": "abc123def456",
    "file_id": "file1id12345",
    "rule_text": "The system shall validate that the invoice date is not in the future",
    "confidence": "high",
    "source_function": "ProcessInvoice",
    "approved": 1
  }
]
```

#### PATCH /api/code2test/projects/{project_id}/rules/{rule_id}

Update a business rule's text or approval status.

**Request Body:**
```json
{
  "rule_text": "Updated rule description",
  "approved": false
}
```

Both fields are optional -- you can update one or both.

**Response:**
```json
{ "status": "updated" }
```

### Test Case Generation

#### POST /api/code2test/projects/{project_id}/generate

Trigger test case generation from approved business rules. Runs as a background task.

**Request Body:**
```json
{
  "llm_settings": {
    "provider": "anthropic",
    "api_key": "sk-ant-...",
    "model": "claude-sonnet-4-6"
  }
}
```

**Response:**
```json
{ "status": "generating", "project_id": "abc123def456" }
```

**Background behavior:**
1. Sets project status to `generating`
2. Clears any previous test cases
3. Loads approved rules, generates test cases in batches
4. Sets status to `completed` on success, `error` on failure

#### GET /api/code2test/projects/{project_id}/testcases

Get all generated test cases for a project.

**Response:**
```json
[
  {
    "id": "tc1id1234567",
    "project_id": "abc123def456",
    "rule_id": "rule1id12345",
    "test_case_label": "TC_001",
    "description": "Verify valid invoice date is accepted",
    "preconditions": "User is logged in",
    "steps": "1. Open invoice form\n2. Enter today's date\n3. Submit",
    "expected_result": "Invoice is created successfully",
    "type": "functional",
    "priority": "high",
    "tags": ["validation", "date", "invoice"]
  }
]
```

### Export

#### POST /api/code2test/projects/{project_id}/export?format={format}

Export test cases in the specified format. Returns a file download.

**Query Parameters:**

| Parameter | Values | Default |
|---|---|---|
| `format` | `excel`, `json`, `csv`, `gherkin` | `excel` |

**Response:** File download with appropriate Content-Type and Content-Disposition headers.

| Format | Content-Type | Extension |
|---|---|---|
| Excel | `application/vnd.openxmlformats-officedocument.spreadsheetml.sheet` | `.xlsx` |
| JSON | `application/json` | `.json` |
| CSV | `text/csv` | `.csv` |
| Gherkin | `text/plain` | `.feature` |

**Errors:**
- `404` -- Project not found
- `400` -- No test cases to export

---

## 13. Data Models and Database Schema

### Pydantic Models (`backend/models/code2test_schemas.py`)

#### Enums

| Enum | Values |
|---|---|
| `ProjectStatus` | created, analyzing, analyzed, generating, completed, error |
| `ConfidenceLevel` | high, medium, low |
| `TestCaseType` | functional, negative, boundary, edge, integration |
| `TestCasePriority` | high, medium, low |
| `ExportFormat` | excel, json, csv, gherkin |

#### Data Models

**C2TProject:**

| Field | Type | Description |
|---|---|---|
| `id` | str | Unique project ID |
| `name` | str | Project name |
| `status` | ProjectStatus | Current project status |
| `created_at` | str | ISO timestamp |
| `files` | list[C2TFile] | Uploaded files |
| `rules` | list[BusinessRule] | Extracted rules |
| `test_cases` | list[TestCase] | Generated test cases |
| `error_message` | str or None | Error details if status is "error" |

**BusinessRule:**

| Field | Type | Description |
|---|---|---|
| `id` | str | Unique rule ID |
| `project_id` | str | Parent project |
| `file_id` | str | Source file |
| `rule_text` | str | Human-readable rule statement |
| `confidence` | ConfidenceLevel | high / medium / low |
| `source_function` | str | Function where rule was found |
| `approved` | bool | Whether rule is approved for generation (default: true) |

**TestCase:**

| Field | Type | Description |
|---|---|---|
| `id` | str | Unique test case ID |
| `project_id` | str | Parent project |
| `rule_id` | str or None | Originating business rule |
| `test_case_label` | str | Sequential label (TC_001, TC_002, ...) |
| `description` | str | What is being tested |
| `preconditions` | str | Required setup state |
| `steps` | str | Numbered step instructions |
| `expected_result` | str | Expected outcome |
| `type` | TestCaseType | functional / negative / boundary / edge / integration |
| `priority` | TestCasePriority | high / medium / low |
| `tags` | list[str] | Relevant keywords |

### SQLite Tables

All tables reside in `data/test_runs.db` alongside the Test Runner's `test_runs` table.

#### atb_projects

| Column | Type | Description |
|---|---|---|
| `id` | TEXT (PK) | Unique project ID |
| `name` | TEXT | Project name |
| `status` | TEXT | Project status |
| `created_at` | TEXT | ISO timestamp |
| `error_message` | TEXT | Error details (nullable) |

#### atb_files

| Column | Type | Description |
|---|---|---|
| `id` | TEXT (PK) | Unique file ID |
| `project_id` | TEXT (FK) | Parent project |
| `filename` | TEXT | Original filename |
| `language` | TEXT | Detected language code |
| `content` | TEXT | Full file content |
| `parsed_json` | TEXT | Structured parse result (JSON string) |

#### atb_business_rules

| Column | Type | Description |
|---|---|---|
| `id` | TEXT (PK) | Unique rule ID |
| `project_id` | TEXT (FK) | Parent project |
| `file_id` | TEXT (FK) | Source file |
| `rule_text` | TEXT | Human-readable rule |
| `confidence` | TEXT | high / medium / low |
| `source_function` | TEXT | Originating function name |
| `approved` | INTEGER | 1 = approved, 0 = rejected |

#### atb_test_cases

| Column | Type | Description |
|---|---|---|
| `id` | TEXT (PK) | Unique test case ID |
| `project_id` | TEXT (FK) | Parent project |
| `rule_id` | TEXT (FK) | Originating rule (nullable) |
| `test_case_label` | TEXT | Sequential label |
| `description` | TEXT | Test description |
| `preconditions` | TEXT | Setup conditions |
| `steps` | TEXT | Step-by-step instructions |
| `expected_result` | TEXT | Expected outcome |
| `type` | TEXT | Test type |
| `priority` | TEXT | Test priority |
| `tags` | TEXT | JSON array string |

---

## 14. Configuration and Tuning

### Tunable Parameters (in Code)

These parameters can be adjusted by editing the source files:

| Parameter | File | Default | Description |
|---|---|---|---|
| `CHUNK_SIZE` | `code_parser.py` | 8,000 | Characters per code chunk for LLM parsing |
| `CHUNK_OVERLAP` | `code_parser.py` | 500 | Overlap between consecutive chunks |
| `MAX_FUNCTIONS_PER_CALL` | `logic_extractor.py` | 10 | Functions per rule extraction LLM call |
| `RULES_PER_BATCH` | `testcase_generator.py` | 8 | Rules per test generation LLM call |
| `ALLOWED_EXTENSIONS` | `code2test_routes.py` | (see list above) | Accepted file extensions for upload |

### Adjusting for Large Codebases

If processing large codebases:

1. **Reduce `CHUNK_SIZE`** -- Smaller chunks mean more LLM calls but better analysis granularity
2. **Reduce `MAX_FUNCTIONS_PER_CALL`** -- Prevents token limit issues with complex functions
3. **Reduce `RULES_PER_BATCH`** -- More focused test generation per batch

### Adjusting for Cost Optimization

If LLM costs are a concern:

1. **Increase `CHUNK_SIZE`** -- Fewer LLM calls per file
2. **Increase `MAX_FUNCTIONS_PER_CALL`** -- Fewer rule extraction calls
3. **Increase `RULES_PER_BATCH`** -- Fewer generation calls
4. **Use a faster/cheaper model** -- e.g., Claude Haiku, GPT-4o Mini, or Gemini Flash
5. **Reject low-confidence rules** -- Fewer rules means fewer generation calls

### LLM Token Usage Estimates

| Operation | Approximate Tokens per Call |
|---|---|
| Code Parsing (per chunk) | 2,000-4,000 input + 500-2,000 output |
| Rule Extraction (per batch) | 1,000-3,000 input + 500-2,000 output |
| Test Generation (per batch) | 1,000-2,000 input + 1,000-4,000 output |

---

## 15. Troubleshooting

### Common Issues

| Issue | Cause | Solution |
|---|---|---|
| "Analyze Code" button disabled | No API key configured | Go to Test Runner tab, configure and validate API key |
| Analysis stuck in "analyzing" | LLM call hanging or server restart | Refresh page; if stuck, delete project and recreate |
| No rules extracted | File has no functions, or LLM couldn't parse the language | Check File Preview to verify content was uploaded correctly |
| All rules show "low" confidence | Code is heavily procedural or uncommon language | Review and edit rules manually; the AI may need help with niche languages |
| Test generation produces no results | All rules are rejected (approved = false) | Approve at least some rules before generating |
| Export fails with "No test cases" | Generation hasn't been run or produced no results | Complete the generate step first |
| ZIP upload shows 0 files | ZIP contains only unsupported file types | Check that files have supported extensions |
| "Project not found" error | Project was deleted or server restarted with different database | Recreate the project |

### Error Recovery

When a project enters the `error` state:

1. The error message is displayed in the UI
2. Click **Retry Analysis** to attempt analysis again
3. If the error persists:
   - Check that your API key is still valid
   - Verify the server logs for detailed error messages
   - Try a different LLM provider or model
   - Reduce the number or size of uploaded files

### Monitoring Background Tasks

Analysis and generation run as FastAPI background tasks. The frontend polls the project status every 2 seconds to detect completion. If the page is closed during processing:

- The background task continues running on the server
- Re-opening the project from the dashboard shows the current status
- Results are persisted in the database regardless of the UI state

### Automation Script

For programmatic / CI usage, a test script exists at `test_code2test.py`:

```bash
# Set your API key
set ANTHROPIC_API_KEY=sk-ant-...

# Run the script
python test_code2test.py
```

This script demonstrates the full HTTP API workflow: upload files, trigger analysis, poll for completion, generate test cases, and optionally export results.
