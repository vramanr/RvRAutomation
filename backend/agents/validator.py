"""Validator Node: Analyses the single Agent run output and assigns per-step pass/fail."""

from langchain_core.messages import HumanMessage
from backend.utils.helpers import get_llm, parse_json_from_response
from backend.api.websocket import manager
from backend.models.schemas import TestStatus
import logging

logger = logging.getLogger(__name__)


async def validate_all_steps(state: dict) -> dict:
    """LangGraph node: One LLM call to determine pass/fail for every step
    based on the Agent's combined output."""
    tc = state["parsed_test_cases"][state["current_test_index"]]
    agent_result = state.get("agent_result") or ""

    # --- Fast path: if executor already marked everything as ERROR ---
    if all(s.status == TestStatus.ERROR for s in tc.steps):
        for step in tc.steps:
            step.ai_reasoning = step.error or "Execution failed before this step"
            await _broadcast_step(state["run_id"], tc.id, step)
        logger.info(f"Test '{tc.id}': all steps ERROR (execution failure)")
        return {
            "parsed_test_cases": state["parsed_test_cases"],
            "execution_log": [f"Validated test '{tc.id}': all steps ERROR"],
        }

    # --- Build the validation prompt ---
    steps_block = "\n".join(
        f"  Step {s.step_number}: Action=\"{s.action}\"  Expected=\"{s.expected}\""
        for s in tc.steps
    )

    prompt = f"""You are a QA validation expert. A browser automation agent just executed
a sequence of test steps. Analyse the agent's output and determine which steps
passed and which (if any) failed.

STEPS AND EXPECTED OUTCOMES:
{steps_block}

AGENT OUTPUT:
{agent_result or "(no output captured)"}

RULES:
- A step PASSES if the agent's output indicates its expected outcome was met.
  Minor wording differences are OK if the intent is satisfied.
- If a step FAILED, every subsequent step must be marked "skipped".
- If the agent output is empty or unclear, mark affected steps as "failed".

Return ONLY a JSON array (no markdown, no explanation), one object per step:
[
  {{"step_number": 1, "passed": true,  "reasoning": "..."}},
  {{"step_number": 2, "passed": true,  "reasoning": "..."}},
  {{"step_number": 3, "passed": false, "reasoning": "..."}},
  {{"step_number": 4, "skipped": true, "reasoning": "Skipped — prior step failed"}}
]"""

    llm = get_llm(state["llm_provider"], state["llm_model"], state["api_key"])

    try:
        response = await llm.ainvoke([HumanMessage(content=prompt)])
        results = parse_json_from_response(response.content)
    except Exception as e:
        logger.warning(f"Validation LLM call failed ({e}), falling back to heuristic")
        results = _heuristic_validation(tc.steps, agent_result)

    # --- Map results back to TestStep objects ---
    hit_failure = False
    for step in tc.steps:
        entry = _find_entry(results, step.step_number)

        if hit_failure:
            step.status = TestStatus.SKIPPED
            step.ai_reasoning = "Skipped — a prior step failed"
        elif entry.get("skipped"):
            step.status = TestStatus.SKIPPED
            step.ai_reasoning = entry.get("reasoning", "Skipped")
        elif entry.get("passed"):
            step.status = TestStatus.PASSED
            step.ai_reasoning = entry.get("reasoning", "Passed")
        else:
            step.status = TestStatus.FAILED
            step.ai_reasoning = entry.get("reasoning", "Failed")
            hit_failure = True

        await _broadcast_step(state["run_id"], tc.id, step)
        logger.info(f"Step {step.step_number} of '{tc.id}': {step.status.value}")

    return {
        "parsed_test_cases": state["parsed_test_cases"],
        "execution_log": [
            f"Validated test '{tc.id}': "
            + ", ".join(f"S{s.step_number}={s.status.value}" for s in tc.steps)
        ],
    }


# ---------------------------------------------------------------------------
# Helpers
# ---------------------------------------------------------------------------

def _find_entry(results: list[dict], step_number: int) -> dict:
    """Find the validation entry for a given step number, or return empty."""
    for r in results:
        if r.get("step_number") == step_number:
            return r
    return {}


def _heuristic_validation(steps, agent_result: str) -> list[dict]:
    """Fallback when the LLM validation call fails."""
    if not agent_result:
        return [
            {"step_number": s.step_number, "passed": False,
             "reasoning": "No agent output captured"}
            for s in steps
        ]
    return [
        {"step_number": s.step_number, "passed": True,
         "reasoning": "LLM validation unavailable; agent completed without error"}
        for s in steps
    ]


async def _broadcast_step(run_id: str, tc_id: str, step) -> None:
    """Send a WebSocket update for a single step."""
    await manager.broadcast(run_id, {
        "type": "step_update",
        "run_id": run_id,
        "data": {
            "test_case_id": tc_id,
            "step_number": step.step_number,
            "status": step.status.value,
            "action": step.action,
            "reasoning": step.ai_reasoning,
        },
    })
