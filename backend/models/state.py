from typing import TypedDict, Annotated, Optional
from operator import add
from backend.models.schemas import TestCaseInput, TestCaseResult, TestStatus


class WorkflowState(TypedDict):
    """LangGraph state for the test execution workflow."""

    # --- Inputs (set once at start) ---
    run_id: str
    url: str
    raw_test_cases: list[TestCaseInput]
    llm_provider: str
    llm_model: str
    api_key: str
    headless: bool
    max_retries: int

    # --- Accumulated during execution ---
    parsed_test_cases: list[TestCaseResult]
    current_test_index: int
    current_step_index: int
    agent_result: Optional[str]
    execution_log: Annotated[list[str], add]  # Append-only via LangGraph reducer

    # --- Final output ---
    overall_status: TestStatus
    report_path: Optional[str]
