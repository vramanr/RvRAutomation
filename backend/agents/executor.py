"""Executor Node: Runs a SINGLE browser-use Agent invocation for ALL steps."""

from browser_use import Agent
from backend.utils.helpers import get_llm
from backend.utils.screenshot import save_screenshot
from backend.services.browser_pool import browser_pool
from backend.api.websocket import manager
from backend.models.schemas import TestStatus
import time
import logging

logger = logging.getLogger(__name__)

SELF_HEALING_PROMPT = """When an element is not found by its exact text or selector:
1. Look for partial text matches or similar labels on the page
2. Check for elements with matching aria-label, role, or placeholder attributes
3. Try scrolling down to find elements below the fold
4. Wait briefly (1-2 seconds) and retry if the page appears to be loading
5. Look for elements with similar purpose (e.g., a submit button might say 'Go', 'Enter', 'Continue')
6. If the element truly doesn't exist, describe what IS on the page so we can diagnose the issue

IMPORTANT: After completing each step, briefly describe what you observe on the page.
Include details about: visible text, URL changes, new elements that appeared, error messages, etc."""


async def execute_all_steps(state: dict) -> dict:
    """LangGraph node: Execute ALL steps of the current test case in one Agent run."""
    tc = state["parsed_test_cases"][state["current_test_index"]]

    for step in tc.steps:
        step.status = TestStatus.RUNNING

    # Broadcast that execution is starting
    await manager.broadcast(state["run_id"], {
        "type": "step_update",
        "run_id": state["run_id"],
        "data": {
            "test_case_id": tc.id,
            "step_number": 1,
            "status": "running",
            "action": f"Executing all {len(tc.steps)} steps...",
        },
    })

    llm = get_llm(state["llm_provider"], state["llm_model"], state["api_key"])
    browser = await browser_pool.get_or_create(state["run_id"], state["headless"])

    numbered_steps = "\n".join(
        f"{s.step_number}. {s.action}" for s in tc.steps
    )

    task = f"""You are testing a web application at {state["url"]}.

Execute these steps IN ORDER, one at a time. After EACH step, briefly state
what you observe on the page (visible text, URL, elements, errors, etc.).

{numbered_steps}

RULES:
- Execute the steps exactly as listed, in order.
- If a step FAILS or cannot be completed, STOP immediately.
  Report which step failed and describe what you see instead.
- Do NOT skip steps or combine multiple steps into one action.

When you are finished (all steps done, or stopped on failure), provide a
final summary using EXACTLY this format — one line per step you attempted:

STEP 1: PASSED - <brief observation>
STEP 2: PASSED - <brief observation>
...
STEP N: FAILED - <what went wrong>
"""

    max_steps_for_agent = max(len(tc.steps) * 4, 20)

    agent = Agent(
        task=task,
        llm=llm,
        browser=browser,
        max_failures=3,
        max_actions_per_step=5,
        use_vision=True,
        generate_gif=False,
        extend_system_message=SELF_HEALING_PROMPT,
    )

    start_time = time.time()
    agent_result = ""
    agent_error = None

    try:
        history = await agent.run(max_steps=max_steps_for_agent)
        duration = round(time.time() - start_time, 2)

        agent_result = history.final_result() or ""
        if not agent_result:
            extracted = history.extracted_content()
            if extracted:
                agent_result = "\n".join(str(e) for e in extracted)

        if history.has_errors():
            agent_error = "; ".join(str(e) for e in history.errors())

        # Save the final screenshot for the last step attempted
        screenshots = history.screenshots()
        if screenshots:
            path = await save_screenshot(
                screenshots[-1],
                state["run_id"],
                tc.id,
                len(tc.steps),
            )
            tc.steps[-1].screenshot_path = path

        # Distribute the total duration evenly for reporting purposes
        per_step = round(duration / len(tc.steps), 2)
        for step in tc.steps:
            step.duration_seconds = per_step

        logger.info(
            f"Executed all {len(tc.steps)} steps of test '{tc.id}' in {duration}s"
        )

    except Exception as e:
        duration = round(time.time() - start_time, 2)
        agent_error = str(e)
        agent_result = f"Exception during execution: {e}"
        for step in tc.steps:
            step.status = TestStatus.ERROR
            step.error = agent_error
            step.duration_seconds = round(duration / len(tc.steps), 2)
        logger.error(f"Test '{tc.id}' execution failed: {e}")

    return {
        "parsed_test_cases": state["parsed_test_cases"],
        "agent_result": agent_result,
        "execution_log": [
            f"Executed test '{tc.id}' ({len(tc.steps)} steps) in "
            f"{round(time.time() - start_time, 2)}s | "
            f"Agent error: {agent_error or 'None'}"
        ],
    }
