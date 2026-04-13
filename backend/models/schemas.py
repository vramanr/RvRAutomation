from pydantic import BaseModel, Field
from enum import Enum
from typing import Optional
from datetime import datetime
import uuid


class TestStatus(str, Enum):
    PENDING = "pending"
    RUNNING = "running"
    PASSED = "passed"
    FAILED = "failed"
    ERROR = "error"
    SKIPPED = "skipped"


class LLMProvider(str, Enum):
    ANTHROPIC = "anthropic"
    OPENAI = "openai"
    GOOGLE = "google"


# --- Request Models ---

class LLMSettings(BaseModel):
    provider: LLMProvider = LLMProvider.ANTHROPIC
    api_key: str
    model: str = "claude-sonnet-4-6"


class ValidateKeyRequest(BaseModel):
    provider: LLMProvider
    api_key: str
    model: str


class TestCaseInput(BaseModel):
    id: str = Field(default_factory=lambda: str(uuid.uuid4())[:8])
    description: str  # Natural language, e.g. "Login and verify dashboard"


class TestRunRequest(BaseModel):
    url: str
    test_cases: list[TestCaseInput]
    llm_settings: LLMSettings
    headless: bool = True
    max_retries: int = 2


# --- Internal / Result Models ---

class TestStep(BaseModel):
    step_number: int
    action: str  # "Click the Login button"
    expected: str  # "Login form appears"
    status: TestStatus = TestStatus.PENDING
    actual_result: Optional[str] = None
    screenshot_path: Optional[str] = None
    duration_seconds: Optional[float] = None
    error: Optional[str] = None
    retry_count: int = 0
    ai_reasoning: Optional[str] = None


class TestCaseResult(BaseModel):
    id: str
    description: str
    status: TestStatus = TestStatus.PENDING
    steps: list[TestStep] = []
    ai_reasoning: Optional[str] = None
    duration_seconds: float = 0.0


class TestRunResponse(BaseModel):
    run_id: str
    url: str
    status: TestStatus
    created_at: datetime
    completed_at: Optional[datetime] = None
    test_cases: list[TestCaseResult] = []
    total_passed: int = 0
    total_failed: int = 0
    total_error: int = 0
    report_path: Optional[str] = None
    video_path: Optional[str] = None


# --- WebSocket Message ---

class WSMessage(BaseModel):
    type: str  # "step_update" | "test_case_complete" | "run_complete" | "error" | "log"
    run_id: str
    data: dict
