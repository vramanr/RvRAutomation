"""LLM-based code parser for legacy codebases (VFP, ASP.NET, etc.)."""

import logging
from langchain_core.messages import HumanMessage
from backend.utils.helpers import get_llm, parse_json_from_response

logger = logging.getLogger(__name__)

CHUNK_SIZE = 8000  # characters per chunk with overlap
CHUNK_OVERLAP = 500

PARSE_PROMPT = """You are an expert code analyst specializing in legacy systems.
Analyze the following {language} code and extract a structured representation.

For each function/method/procedure found, extract:
- name: the function or method name
- parameters: list of parameter names and types (if discernible)
- conditions: list of IF/ELSE/CASE conditions and what they check
- loops: list of loops (FOR, WHILE, DO, SCAN) and what they iterate over
- db_operations: list of database operations (SELECT, INSERT, UPDATE, DELETE, USE, SQL commands)
- api_calls: list of external API or HTTP calls
- validations: list of input validations or checks
- return_values: what the function returns or outputs
- line_range: approximate start and end line numbers

Return ONLY valid JSON in this format:
{{
  "file_summary": "Brief description of what this file does",
  "language_detected": "{language}",
  "functions": [
    {{
      "name": "FunctionName",
      "parameters": [{{"name": "param1", "type": "string"}}],
      "conditions": ["IF condition1 THEN ...", "CASE value OF ..."],
      "loops": ["FOR i = 1 TO n", "SCAN for records"],
      "db_operations": ["SELECT * FROM table WHERE ...", "INSERT INTO ..."],
      "api_calls": ["HTTP GET /endpoint"],
      "validations": ["Check if field is empty", "Validate date format"],
      "return_values": ["returns calculated total"],
      "line_range": [1, 50]
    }}
  ],
  "global_variables": ["var1", "var2"],
  "includes_or_imports": ["included_file.prg", "System.Data"]
}}

Code to analyze:
```
{code}
```"""


def _chunk_code(content: str) -> list[str]:
    """Split code into overlapping chunks for LLM processing."""
    if len(content) <= CHUNK_SIZE:
        return [content]

    chunks = []
    start = 0
    while start < len(content):
        end = start + CHUNK_SIZE
        chunk = content[start:end]
        chunks.append(chunk)
        start = end - CHUNK_OVERLAP
    return chunks


def _detect_language(filename: str) -> str:
    """Detect programming language from file extension."""
    ext = filename.rsplit(".", 1)[-1].lower() if "." in filename else ""
    mapping = {
        "prg": "Visual FoxPro (VFP)",
        "fxp": "Visual FoxPro (VFP) compiled",
        "scx": "Visual FoxPro (VFP) form",
        "vcx": "Visual FoxPro (VFP) class library",
        "cs": "C# (ASP.NET)",
        "aspx": "ASP.NET Web Forms",
        "cshtml": "ASP.NET Razor",
        "vb": "Visual Basic .NET",
        "asp": "Classic ASP",
        "bas": "Visual Basic",
        "frm": "Visual Basic Form",
        "py": "Python",
        "js": "JavaScript",
        "ts": "TypeScript",
        "java": "Java",
    }
    return mapping.get(ext, f"Unknown ({ext})")


async def parse_code_file(filename: str, content: str, provider: str,
                          model: str, api_key: str) -> dict:
    """Parse a single code file using LLM, returning structured analysis."""
    language = _detect_language(filename)
    chunks = _chunk_code(content)
    llm = get_llm(provider, model, api_key)

    all_functions = []
    file_summary = ""
    global_vars = []
    includes = []

    for i, chunk in enumerate(chunks):
        prompt = PARSE_PROMPT.format(language=language, code=chunk)
        if len(chunks) > 1:
            prompt += f"\n\n(This is chunk {i + 1} of {len(chunks)} from file '{filename}')"

        try:
            response = await llm.ainvoke([HumanMessage(content=prompt)])
            parsed = parse_json_from_response(response.content)

            if isinstance(parsed, dict):
                all_functions.extend(parsed.get("functions", []))
                if not file_summary:
                    file_summary = parsed.get("file_summary", "")
                global_vars.extend(parsed.get("global_variables", []))
                includes.extend(parsed.get("includes_or_imports", []))
        except Exception as e:
            logger.warning(f"Failed to parse chunk {i + 1} of {filename}: {e}")

    # Deduplicate
    seen_funcs = set()
    unique_functions = []
    for f in all_functions:
        if f.get("name") not in seen_funcs:
            seen_funcs.add(f.get("name"))
            unique_functions.append(f)

    return {
        "file_summary": file_summary,
        "language_detected": language,
        "functions": unique_functions,
        "global_variables": list(set(global_vars)),
        "includes_or_imports": list(set(includes)),
    }
