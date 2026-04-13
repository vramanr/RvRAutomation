"""Parser Node: Converts natural language test cases into structured TestSteps.

The user provides steps directly (one per line).  The parser turns each line
into a TestStep, using the LLM only to infer the *expected outcome* for each
step.
"""

from langchain_core.messages import HumanMessage
from backend.models.schemas import TestCaseResult, TestStep, TestStatus
from backend.utils.helpers import get_llm, parse_json_from_response
import logging

logger = logging.getLogger(__name__)


def _extract_user_steps(description: str) -> list[str]:
    """Split the user's multi-line description into individual step strings."""
    lines = [line.strip() for line in description.splitlines()]
    return [line for line in lines if line]


async def parse_test_cases(state: dict) -> dict:
    """LangGraph node: Build TestSteps from the user's own steps, using the
    LLM only to generate expected outcomes."""
    llm = get_llm(state["llm_provider"], state["llm_model"], state["api_key"])
    parsed = []

    for tc_input in state["raw_test_cases"]:
        user_steps = _extract_user_steps(tc_input.description)

        if not user_steps:
            logger.warning(f"Test case '{tc_input.id}' has no steps, skipping")
            continue

        # Ask the LLM to supply expected outcomes for the user-provided steps
        numbered = "\n".join(f"{i+1}. {s}" for i, s in enumerate(user_steps))
        prompt = f"""You are a test automation expert. The user provided these steps for testing a web application at {state["url"]}:

{numbered}

For EACH step, provide a short expected outcome that is observable in a browser
(element visible, text appears, URL changes, field contains value, etc.).

Return a JSON array with one object per step, keeping the EXACT same action text
the user wrote.  Format:
[
  {{"step_number": 1, "action": "<user's step text unchanged>", "expected": "<observable outcome>"}},
  ...
]

Rules:
- Do NOT rewrite, split, or reorder the user's steps
- Do NOT add extra steps — use exactly the steps listed above
- Return ONLY the JSON array, no markdown, no explanations"""

        try:
            response = await llm.ainvoke([HumanMessage(content=prompt)])
            steps_data = parse_json_from_response(response.content)
        except Exception as e:
            logger.warning(f"LLM expected-outcome generation failed ({e}), using defaults")
            steps_data = [
                {"step_number": i + 1, "action": s, "expected": "Step completes successfully"}
                for i, s in enumerate(user_steps)
            ]

        steps: list[TestStep] = []
        for i, user_action in enumerate(user_steps):
            expected = "Step completes successfully"
            if i < len(steps_data):
                expected = steps_data[i].get("expected", expected)

            steps.append(TestStep(
                step_number=i + 1,
                action=user_action,
                expected=expected,
            ))

        test_result = TestCaseResult(
            id=tc_input.id,
            description=tc_input.description,
            status=TestStatus.PENDING,
            steps=steps,
        )
        parsed.append(test_result)
        logger.info(f"Parsed test case '{tc_input.id}' into {len(steps)} steps (user-provided)")

    return {
        "parsed_test_cases": parsed,
        "current_test_index": 0,
        "current_step_index": 0,
        "execution_log": [f"Parsed {len(parsed)} test case(s) with {sum(len(tc.steps) for tc in parsed)} total steps"],
    }
