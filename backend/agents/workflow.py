"""LangGraph Workflow: The orchestration state machine for test execution.

Graph structure (single-agent-run):
  START -> parse_test_cases -> select_next_test_case
  select_next_test_case -> execute_all_steps (if tests remain) | generate_report (if all done)
  execute_all_steps -> validate_all_steps
  validate_all_steps -> select_next_test_case
  generate_report -> END
"""

from langgraph.graph import StateGraph, START, END
from backend.models.state import WorkflowState
from backend.models.schemas import TestStatus
from backend.agents.parser import parse_test_cases
from backend.agents.executor import execute_all_steps
from backend.agents.validator import validate_all_steps
from backend.agents.reporter import generate_report
import logging

logger = logging.getLogger(__name__)


async def select_next_test_case(state: dict) -> dict:
    """Find the next pending test case and set it as current."""
    test_cases = state["parsed_test_cases"]

    # Finalize the status of the previous test case (if any was running)
    for tc in test_cases:
        if tc.status == TestStatus.RUNNING:
            if any(s.status == TestStatus.ERROR for s in tc.steps):
                tc.status = TestStatus.ERROR
            elif any(s.status == TestStatus.FAILED for s in tc.steps):
                tc.status = TestStatus.FAILED
            elif all(s.status in (TestStatus.PASSED, TestStatus.SKIPPED) for s in tc.steps):
                tc.status = TestStatus.PASSED
            else:
                tc.status = TestStatus.FAILED
            tc.duration_seconds = sum(s.duration_seconds or 0 for s in tc.steps)

    # Find next pending test case
    for i, tc in enumerate(test_cases):
        if tc.status == TestStatus.PENDING:
            tc.status = TestStatus.RUNNING
            return {
                "current_test_index": i,
                "current_step_index": 0,
                "agent_result": None,
                "parsed_test_cases": test_cases,
                "execution_log": [f"Starting test case: {tc.id}"],
            }

    # All test cases processed
    return {
        "current_test_index": len(test_cases),
        "current_step_index": 0,
        "parsed_test_cases": test_cases,
        "execution_log": ["All test cases processed"],
    }


def route_after_select(state: dict) -> str:
    if state["current_test_index"] >= len(state["parsed_test_cases"]):
        return "generate_report"
    return "execute_all_steps"


def build_workflow():
    """Construct and compile the LangGraph workflow."""
    graph = StateGraph(WorkflowState)

    graph.add_node("parse_test_cases", parse_test_cases)
    graph.add_node("select_next_test_case", select_next_test_case)
    graph.add_node("execute_all_steps", execute_all_steps)
    graph.add_node("validate_all_steps", validate_all_steps)
    graph.add_node("generate_report", generate_report)

    graph.add_edge(START, "parse_test_cases")
    graph.add_edge("parse_test_cases", "select_next_test_case")

    graph.add_conditional_edges(
        "select_next_test_case",
        route_after_select,
        {"generate_report": "generate_report", "execute_all_steps": "execute_all_steps"},
    )

    graph.add_edge("execute_all_steps", "validate_all_steps")
    graph.add_edge("validate_all_steps", "select_next_test_case")
    graph.add_edge("generate_report", END)

    return graph.compile()
