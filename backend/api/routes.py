"""REST API endpoints for test run management."""

from fastapi import APIRouter, BackgroundTasks, HTTPException
from datetime import datetime, timezone
from pydantic import BaseModel
from backend.models.schemas import (
    TestRunRequest, TestRunResponse, TestStatus,
    ValidateKeyRequest, LLMProvider,
)
from backend.utils.helpers import get_llm, parse_json_from_response
from langchain_core.messages import HumanMessage
import uuid
import logging

logger = logging.getLogger(__name__)

router = APIRouter()

# In-memory store for active/recent runs
_runs: dict[str, TestRunResponse] = {}

VALID_USERNAME = "Test"
VALID_PASSWORD = "Test"


class LoginRequest(BaseModel):
    username: str
    password: str


@router.post("/login")
async def login(req: LoginRequest):
    """Validate login credentials."""
    if req.username == VALID_USERNAME and req.password == VALID_PASSWORD:
        return {"success": True, "message": "Login successful", "user": req.username}
    raise HTTPException(status_code=401, detail="Invalid username or password")


@router.post("/settings/validate")
async def validate_api_key(req: ValidateKeyRequest):
    """Validate an LLM API key by making a tiny test call."""
    try:
        llm = get_llm(req.provider.value, req.model, req.api_key)
        response = await llm.ainvoke([HumanMessage(content="Say 'OK' and nothing else.")])
        return {"valid": True, "message": "API key is valid", "response": response.content[:50]}
    except Exception as e:
        error_msg = str(e)
        # Clean up error message for user display
        if "authentication" in error_msg.lower() or "api key" in error_msg.lower():
            error_msg = "Invalid API key. Please check your key and try again."
        elif "model" in error_msg.lower():
            error_msg = f"Model '{req.model}' not found. Please check the model name."
        return {"valid": False, "message": error_msg}


@router.get("/models/{provider}")
async def get_available_models(provider: LLMProvider):
    """Return suggested models for each provider."""
    models = {
        LLMProvider.ANTHROPIC: [
            {"id": "claude-sonnet-4-6", "name": "Claude Sonnet 4 (Recommended)"},
            {"id": "claude-sonnet-4-20250514", "name": "Claude Sonnet 4"},
            {"id": "claude-haiku-4-20250414", "name": "Claude Haiku 4 (Fast)"},
        ],
        LLMProvider.OPENAI: [
            {"id": "gpt-4o", "name": "GPT-4o (Recommended)"},
            {"id": "gpt-4o-mini", "name": "GPT-4o Mini (Fast)"},
            {"id": "gpt-4-turbo", "name": "GPT-4 Turbo"},
        ],
        LLMProvider.GOOGLE: [
            {"id": "gemini-2.0-flash", "name": "Gemini 2.0 Flash (Recommended)"},
            {"id": "gemini-1.5-pro", "name": "Gemini 1.5 Pro"},
            {"id": "gemini-1.5-flash", "name": "Gemini 1.5 Flash (Fast)"},
        ],
    }
    return {"provider": provider.value, "models": models.get(provider, [])}


class GenerateStepsRequest(BaseModel):
    url: str
    provider: str
    api_key: str
    model: str


@router.post("/generate-steps")
async def generate_steps(req: GenerateStepsRequest):
    """Use AI to suggest test steps for a given URL."""
    try:
        llm = get_llm(req.provider, req.model, req.api_key)
        prompt = f"""You are an expert QA engineer. Given this web application URL: {req.url}

Generate 5-8 practical test steps a human tester would perform. Focus on:
- Navigation and page load verification
- Form interactions (login, search, etc.)
- Button clicks and UI interactions
- Verifying expected content is visible

Return ONLY a JSON array of strings, each string being one test step in plain English.
Example: ["Navigate to the login page", "Enter username 'testuser'", "Click the Sign In button", "Verify the dashboard is visible"]

Return ONLY the JSON array, no markdown, no explanation."""

        response = await llm.ainvoke([HumanMessage(content=prompt)])
        steps = parse_json_from_response(response.content)
        if isinstance(steps, list):
            return {"steps": [str(s) for s in steps]}
        return {"steps": []}
    except Exception as e:
        logger.warning(f"Step generation failed: {e}")
        return {"steps": [], "error": str(e)}


@router.post("/test-run")
async def create_test_run(req: TestRunRequest, bg: BackgroundTasks):
    """Start a new test run. Returns immediately with a run_id."""
    run_id = str(uuid.uuid4())[:12]

    _runs[run_id] = TestRunResponse(
        run_id=run_id,
        url=req.url,
        status=TestStatus.PENDING,
        created_at=datetime.now(timezone.utc),
    )

    # Launch the test runner in the background
    from backend.services.test_runner import TestRunnerService
    bg.add_task(TestRunnerService.execute, run_id, req, _runs)

    logger.info(f"Test run {run_id} started for URL: {req.url}")
    return {"run_id": run_id, "status": "started"}


@router.get("/test-run/{run_id}")
async def get_test_run(run_id: str):
    """Get the current status and results of a test run."""
    if run_id not in _runs:
        raise HTTPException(status_code=404, detail="Test run not found")
    return _runs[run_id]


@router.get("/test-runs")
async def list_test_runs():
    """List all test runs (most recent first)."""
    return [
        {
            "run_id": r.run_id,
            "url": r.url,
            "status": r.status.value,
            "created_at": r.created_at.isoformat(),
            "total_passed": r.total_passed,
            "total_failed": r.total_failed,
        }
        for r in sorted(_runs.values(), key=lambda r: r.created_at, reverse=True)
    ]
