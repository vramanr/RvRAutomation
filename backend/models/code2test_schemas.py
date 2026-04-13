"""Pydantic models for Code2Test feature."""

from pydantic import BaseModel, Field
from enum import Enum
from datetime import datetime


class ProjectStatus(str, Enum):
    CREATED = "created"
    ANALYZING = "analyzing"
    ANALYZED = "analyzed"
    GENERATING = "generating"
    COMPLETED = "completed"
    ERROR = "error"


class ConfidenceLevel(str, Enum):
    HIGH = "high"
    MEDIUM = "medium"
    LOW = "low"


class TestCaseType(str, Enum):
    FUNCTIONAL = "functional"
    NEGATIVE = "negative"
    BOUNDARY = "boundary"
    EDGE = "edge"
    INTEGRATION = "integration"


class TestCasePriority(str, Enum):
    HIGH = "high"
    MEDIUM = "medium"
    LOW = "low"


# --- Request models ---

class LLMSettings(BaseModel):
    provider: str
    api_key: str
    model: str


class CreateProjectRequest(BaseModel):
    name: str
    llm_settings: LLMSettings


class AnalyzeRequest(BaseModel):
    llm_settings: LLMSettings


class GenerateRequest(BaseModel):
    llm_settings: LLMSettings


class ExportFormat(str, Enum):
    EXCEL = "excel"
    JSON = "json"
    CSV = "csv"
    GHERKIN = "gherkin"


# --- Data models ---

class C2TFile(BaseModel):
    id: str
    project_id: str
    filename: str
    language: str
    content: str
    parsed_json: dict | None = None


class BusinessRule(BaseModel):
    id: str
    project_id: str
    file_id: str
    rule_text: str
    confidence: ConfidenceLevel
    source_function: str
    approved: bool = True


class TestStep(BaseModel):
    step_number: int
    user_action: str
    expected_result: str
    actual_result: str = "[Tester to fill after execution]"


class TestCase(BaseModel):
    id: str
    project_id: str
    rule_id: str | None = None
    test_case_label: str
    description: str
    test_objective: str = ""
    module: str = ""
    preconditions: str = ""
    steps: str = ""
    expected_result: str = ""
    test_steps: list[TestStep] = Field(default_factory=list)
    post_condition: str = ""
    type: TestCaseType
    priority: TestCasePriority = TestCasePriority.MEDIUM
    tags: list[str] = Field(default_factory=list)


class C2TProject(BaseModel):
    id: str
    name: str
    status: ProjectStatus
    created_at: str
    files: list[C2TFile] = Field(default_factory=list)
    rules: list[BusinessRule] = Field(default_factory=list)
    test_cases: list[TestCase] = Field(default_factory=list)
    error_message: str | None = None


class ProjectSummary(BaseModel):
    id: str
    name: str
    status: ProjectStatus
    created_at: str
    file_count: int = 0
    rule_count: int = 0
    testcase_count: int = 0
