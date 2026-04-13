"""Extract human-readable business rules from parsed code structures."""

import logging
import uuid
from langchain_core.messages import HumanMessage
from backend.utils.helpers import get_llm, parse_json_from_response

logger = logging.getLogger(__name__)

EXTRACTION_PROMPT = """You are a senior business analyst who specializes in reverse-engineering business rules from legacy code.

Given the following parsed code analysis from a {language} file, extract clear business rules that a QA engineer or business analyst would understand.

File: {filename}
File Summary: {file_summary}

Parsed functions:
{functions_json}

For each meaningful business rule you identify, provide:
- rule_text: A clear, human-readable statement of the business rule (e.g., "The system shall validate that the order date is not in the future before processing")
- confidence: "high" if the rule is explicitly coded, "medium" if inferred from patterns, "low" if uncertain
- source_function: The function name where this rule originates

Focus on:
1. Input validations and constraints
2. Business logic decisions (IF/THEN rules)
3. Data transformation rules
4. Database integrity rules
5. Workflow/process rules
6. Error handling rules
7. Calculation formulas

Return ONLY a JSON array:
[
  {{
    "rule_text": "The system validates that ...",
    "confidence": "high",
    "source_function": "ProcessOrder"
  }}
]

Do NOT include trivial rules like variable assignments or simple logging. Focus on rules that matter for testing."""


async def extract_business_rules(file_id: str, project_id: str, filename: str,
                                 parsed_data: dict, provider: str,
                                 model: str, api_key: str) -> list[dict]:
    """Extract business rules from a parsed code file."""
    import json

    language = parsed_data.get("language_detected", "Unknown")
    file_summary = parsed_data.get("file_summary", "")
    functions = parsed_data.get("functions", [])

    if not functions:
        return []

    llm = get_llm(provider, model, api_key)
    functions_json = json.dumps(functions, indent=2)

    # Chunk functions if the payload is too large
    MAX_FUNCTIONS_PER_CALL = 10
    all_rules = []

    for i in range(0, len(functions), MAX_FUNCTIONS_PER_CALL):
        batch = functions[i:i + MAX_FUNCTIONS_PER_CALL]
        batch_json = json.dumps(batch, indent=2)

        prompt = EXTRACTION_PROMPT.format(
            language=language,
            filename=filename,
            file_summary=file_summary,
            functions_json=batch_json,
        )

        try:
            response = await llm.ainvoke([HumanMessage(content=prompt)])
            rules_data = parse_json_from_response(response.content)

            if isinstance(rules_data, list):
                for rule in rules_data:
                    all_rules.append({
                        "id": str(uuid.uuid4())[:12],
                        "project_id": project_id,
                        "file_id": file_id,
                        "rule_text": rule.get("rule_text", ""),
                        "confidence": rule.get("confidence", "medium"),
                        "source_function": rule.get("source_function", ""),
                        "approved": True,
                    })
        except Exception as e:
            logger.warning(f"Failed to extract rules from {filename} batch {i}: {e}")

    return all_rules
