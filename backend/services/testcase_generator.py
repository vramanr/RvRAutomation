"""Generate test cases from extracted business rules using LLM."""

import logging
import uuid
from langchain_core.messages import HumanMessage
from backend.utils.helpers import get_llm, parse_json_from_response

logger = logging.getLogger(__name__)

GENERATION_PROMPT = """You are an expert QA engineer creating comprehensive, detailed test cases from business rules.

Project: {project_name}
Business Rules:
{rules_json}

Generate test cases for EACH business rule. For each rule, create:
1. A **functional** test case (happy path)
2. A **negative** test case (invalid input / failure scenario)
3. A **boundary** test case (edge values, limits) where applicable
4. An **edge** test case (unusual but valid scenarios) where applicable

Each test case MUST include ALL of these fields:
- test_case_label: Unique ID like "TC_001", "TC_002", etc.
- test_objective: A one-sentence objective (e.g., "Verify user authentication with valid credentials")
- description: A detailed description of what is being tested and why
- module: The functional module or area being tested (e.g., "User Authentication", "Order Processing", "Invoice Validation")
- preconditions: What must be true before executing (setup state required)
- test_steps: An array of step objects, each with:
  - step_number: Sequential step number (1, 2, 3, ...)
  - user_action: What the tester does in this step (be specific, include test data)
  - expected_result: What should happen after this specific step
- post_condition: The expected system state after all steps complete successfully
- type: One of "functional", "negative", "boundary", "edge", "integration"
- priority: "high", "medium", or "low"
- rule_id: The id of the business rule this test case validates
- tags: Array of relevant tags (e.g., ["validation", "database", "calculation"])

Return ONLY a JSON array:
[
  {{
    "test_case_label": "TC_001",
    "test_objective": "Verify valid order date is accepted and order is processed",
    "description": "Test the order processing to ensure orders with valid dates are accepted and processed correctly.",
    "module": "Order Processing",
    "preconditions": "User has valid account credentials and is on the order entry page.",
    "test_steps": [
      {{
        "step_number": 1,
        "user_action": "Navigate to the order form and enter a valid order date (today's date)",
        "expected_result": "Order form loads successfully and date field accepts the input"
      }},
      {{
        "step_number": 2,
        "user_action": "Fill in required order details (item: Widget-A, quantity: 5)",
        "expected_result": "All fields accept input and show correct values"
      }},
      {{
        "step_number": 3,
        "user_action": "Click 'Submit Order' button",
        "expected_result": "Order is created successfully and confirmation number is displayed"
      }}
    ],
    "post_condition": "Order is saved in the system with status 'Pending' and confirmation is sent.",
    "type": "functional",
    "priority": "high",
    "rule_id": "abc123",
    "tags": ["validation", "date", "order"]
  }}
]

IMPORTANT:
- Each test_steps entry must have a specific user_action with concrete test data and its own expected_result.
- Be specific in user actions -- include actual test values, field names, and button labels.
- Generate thorough, practical test cases. Number them sequentially starting from TC_001."""


async def generate_test_cases(project_id: str, project_name: str,
                              rules: list[dict], provider: str,
                              model: str, api_key: str) -> list[dict]:
    """Generate test cases from business rules."""
    import json

    if not rules:
        return []

    approved_rules = [r for r in rules if r.get("approved", True) or r.get("approved") == 1]
    if not approved_rules:
        return []

    llm = get_llm(provider, model, api_key)
    all_test_cases = []
    tc_counter = 1

    RULES_PER_BATCH = 8

    for i in range(0, len(approved_rules), RULES_PER_BATCH):
        batch = approved_rules[i:i + RULES_PER_BATCH]
        rules_for_prompt = [
            {"id": r["id"], "rule_text": r["rule_text"], "confidence": r["confidence"],
             "source_function": r["source_function"]}
            for r in batch
        ]
        rules_json = json.dumps(rules_for_prompt, indent=2)

        prompt = GENERATION_PROMPT.format(
            project_name=project_name,
            rules_json=rules_json,
        )

        try:
            response = await llm.ainvoke([HumanMessage(content=prompt)])
            tc_data = parse_json_from_response(response.content)

            if isinstance(tc_data, list):
                for tc in tc_data:
                    test_steps = tc.get("test_steps", [])

                    # Build flat steps/expected_result from structured test_steps
                    if test_steps:
                        flat_steps = "\n".join(
                            f"{s.get('step_number', i+1)}. {s.get('user_action', '')}"
                            for i, s in enumerate(test_steps)
                        )
                        flat_expected = test_steps[-1].get("expected_result", "") if test_steps else ""
                    else:
                        flat_steps = tc.get("steps", "")
                        flat_expected = tc.get("expected_result", "")

                    all_test_cases.append({
                        "id": str(uuid.uuid4())[:12],
                        "project_id": project_id,
                        "rule_id": tc.get("rule_id"),
                        "test_case_label": f"TC_{tc_counter:03d}",
                        "test_objective": tc.get("test_objective", ""),
                        "description": tc.get("description", ""),
                        "module": tc.get("module", ""),
                        "preconditions": tc.get("preconditions", ""),
                        "steps": flat_steps,
                        "expected_result": flat_expected,
                        "test_steps": test_steps,
                        "post_condition": tc.get("post_condition", ""),
                        "type": tc.get("type", "functional"),
                        "priority": tc.get("priority", "medium"),
                        "tags": tc.get("tags", []),
                    })
                    tc_counter += 1
        except Exception as e:
            logger.warning(f"Failed to generate test cases for batch {i}: {e}")

    return all_test_cases
