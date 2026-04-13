"""REST API endpoints for Code2Test feature."""

import io
import uuid
import zipfile
import logging
from datetime import datetime, timezone
from fastapi import APIRouter, BackgroundTasks, HTTPException, UploadFile, File, Form
from fastapi.responses import StreamingResponse
from backend.models.code2test_schemas import (
    AnalyzeRequest, GenerateRequest, ExportFormat,
)
from backend.database import (
    c2t_save_project, c2t_update_project_status, c2t_get_project,
    c2t_list_projects, c2t_delete_project, c2t_save_file, c2t_get_files,
    c2t_update_file_parsed, c2t_save_rules, c2t_get_rules, c2t_clear_rules,
    c2t_save_test_cases, c2t_get_test_cases, c2t_clear_test_cases,
    c2t_update_rule,
)
from backend.services.code_parser import parse_code_file
from backend.services.logic_extractor import extract_business_rules
from backend.services.testcase_generator import generate_test_cases
from backend.services.export_service import (
    export_to_json, export_to_csv, export_to_excel, export_to_gherkin,
)

logger = logging.getLogger(__name__)
code2test_router = APIRouter()

ALLOWED_EXTENSIONS = {".prg", ".fxp", ".cs", ".aspx", ".cshtml", ".vb", ".asp",
                      ".bas", ".frm", ".py", ".js", ".ts", ".java", ".zip",
                      ".txt", ".sql", ".cfg", ".ini", ".xml", ".json", ".html"}


def _validate_extension(filename: str) -> bool:
    return any(filename.lower().endswith(ext) for ext in ALLOWED_EXTENSIONS)


async def _read_upload_files(files: list[UploadFile]) -> list[dict]:
    """Read uploaded files, handling ZIP archives."""
    result = []
    for f in files:
        if f.filename.lower().endswith(".zip"):
            content = await f.read()
            with zipfile.ZipFile(io.BytesIO(content)) as zf:
                for name in zf.namelist():
                    if name.endswith("/") or name.startswith("__MACOSX"):
                        continue
                    if _validate_extension(name):
                        try:
                            text = zf.read(name).decode("utf-8", errors="replace")
                            result.append({"filename": name.split("/")[-1], "content": text})
                        except Exception:
                            pass
        elif _validate_extension(f.filename):
            content = await f.read()
            text = content.decode("utf-8", errors="replace")
            result.append({"filename": f.filename, "content": text})
    return result


def _detect_language(filename: str) -> str:
    ext = filename.rsplit(".", 1)[-1].lower() if "." in filename else ""
    mapping = {
        "prg": "vfp", "fxp": "vfp", "scx": "vfp", "vcx": "vfp",
        "cs": "csharp", "aspx": "aspnet", "cshtml": "razor", "vb": "vbnet",
        "asp": "asp", "bas": "vb", "frm": "vb",
        "py": "python", "js": "javascript", "ts": "typescript", "java": "java",
    }
    return mapping.get(ext, "unknown")


# --- Project CRUD ---

@code2test_router.post("/projects")
async def create_project(
    name: str = Form(...),
    files: list[UploadFile] = File(...),
):
    """Create a new Code2Test project with uploaded code files."""
    if not files:
        raise HTTPException(status_code=400, detail="At least one file is required")

    project_id = str(uuid.uuid4())[:12]
    created_at = datetime.now(timezone.utc).isoformat()

    await c2t_save_project(project_id, name, "created", created_at)

    uploaded = await _read_upload_files(files)
    if not uploaded:
        await c2t_delete_project(project_id)
        raise HTTPException(status_code=400, detail="No valid code files found in upload")

    saved_files = []
    for uf in uploaded:
        file_id = str(uuid.uuid4())[:12]
        lang = _detect_language(uf["filename"])
        await c2t_save_file(file_id, project_id, uf["filename"], lang, uf["content"])
        saved_files.append({"id": file_id, "filename": uf["filename"], "language": lang})

    logger.info(f"Code2Test project '{name}' created with {len(saved_files)} files")
    return {
        "id": project_id,
        "name": name,
        "status": "created",
        "created_at": created_at,
        "files": saved_files,
    }


@code2test_router.get("/projects")
async def list_projects():
    """List all Code2Test projects."""
    return await c2t_list_projects()


@code2test_router.get("/projects/{project_id}")
async def get_project(project_id: str):
    """Get full project details including files, rules, and test cases."""
    project = await c2t_get_project(project_id)
    if not project:
        raise HTTPException(status_code=404, detail="Project not found")

    files = await c2t_get_files(project_id)
    rules = await c2t_get_rules(project_id)
    test_cases = await c2t_get_test_cases(project_id)

    return {
        **project,
        "files": files,
        "rules": rules,
        "test_cases": test_cases,
    }


@code2test_router.delete("/projects/{project_id}")
async def delete_project(project_id: str):
    """Delete a project and all associated data."""
    project = await c2t_get_project(project_id)
    if not project:
        raise HTTPException(status_code=404, detail="Project not found")
    await c2t_delete_project(project_id)
    return {"status": "deleted"}


# --- Analysis ---

async def _run_analysis(project_id: str, provider: str, model: str, api_key: str):
    """Background task: parse code and extract business rules."""
    try:
        await c2t_update_project_status(project_id, "analyzing")
        files = await c2t_get_files(project_id)

        await c2t_clear_rules(project_id)

        all_rules = []
        for f in files:
            parsed = await parse_code_file(
                f["filename"], f["content"], provider, model, api_key,
            )
            await c2t_update_file_parsed(f["id"], parsed)

            rules = await extract_business_rules(
                f["id"], project_id, f["filename"], parsed, provider, model, api_key,
            )
            all_rules.extend(rules)

        if all_rules:
            await c2t_save_rules(all_rules)

        await c2t_update_project_status(project_id, "analyzed")
        logger.info(f"Code2Test analysis complete for {project_id}: {len(all_rules)} rules extracted")
    except Exception as e:
        logger.error(f"Code2Test analysis failed for {project_id}: {e}")
        await c2t_update_project_status(project_id, "error", str(e))


@code2test_router.post("/projects/{project_id}/analyze")
async def analyze_project(project_id: str, req: AnalyzeRequest, bg: BackgroundTasks):
    """Trigger code analysis and business rule extraction."""
    project = await c2t_get_project(project_id)
    if not project:
        raise HTTPException(status_code=404, detail="Project not found")

    bg.add_task(
        _run_analysis, project_id,
        req.llm_settings.provider, req.llm_settings.model, req.llm_settings.api_key,
    )
    return {"status": "analyzing", "project_id": project_id}


# --- Rules ---

@code2test_router.get("/projects/{project_id}/rules")
async def get_rules(project_id: str):
    """Get extracted business rules for a project."""
    return await c2t_get_rules(project_id)


@code2test_router.patch("/projects/{project_id}/rules/{rule_id}")
async def update_rule(project_id: str, rule_id: str, body: dict):
    """Update a business rule (text or approval status)."""
    await c2t_update_rule(
        rule_id,
        rule_text=body.get("rule_text"),
        approved=body.get("approved"),
    )
    return {"status": "updated"}


# --- Test Case Generation ---

async def _run_generation(project_id: str, project_name: str,
                          provider: str, model: str, api_key: str):
    """Background task: generate test cases from business rules."""
    try:
        await c2t_update_project_status(project_id, "generating")
        await c2t_clear_test_cases(project_id)

        rules = await c2t_get_rules(project_id)
        test_cases = await generate_test_cases(
            project_id, project_name, rules, provider, model, api_key,
        )

        if test_cases:
            await c2t_save_test_cases(test_cases)

        await c2t_update_project_status(project_id, "completed")
        logger.info(f"Code2Test generation complete for {project_id}: {len(test_cases)} test cases")
    except Exception as e:
        logger.error(f"Code2Test generation failed for {project_id}: {e}")
        await c2t_update_project_status(project_id, "error", str(e))


@code2test_router.post("/projects/{project_id}/generate")
async def generate_project_test_cases(project_id: str, req: GenerateRequest,
                                      bg: BackgroundTasks):
    """Trigger test case generation from extracted rules."""
    project = await c2t_get_project(project_id)
    if not project:
        raise HTTPException(status_code=404, detail="Project not found")

    bg.add_task(
        _run_generation, project_id, project["name"],
        req.llm_settings.provider, req.llm_settings.model, req.llm_settings.api_key,
    )
    return {"status": "generating", "project_id": project_id}


# --- Test Cases ---

@code2test_router.get("/projects/{project_id}/testcases")
async def get_test_cases(project_id: str):
    """Get generated test cases for a project."""
    return await c2t_get_test_cases(project_id)


# --- Export ---

CONTENT_TYPES = {
    ExportFormat.EXCEL: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    ExportFormat.JSON: "application/json",
    ExportFormat.CSV: "text/csv",
    ExportFormat.GHERKIN: "text/plain",
}


@code2test_router.post("/projects/{project_id}/export")
async def export_test_cases(project_id: str, format: ExportFormat = ExportFormat.EXCEL):
    """Export test cases in the specified format."""
    project = await c2t_get_project(project_id)
    if not project:
        raise HTTPException(status_code=404, detail="Project not found")

    test_cases = await c2t_get_test_cases(project_id)
    if not test_cases:
        raise HTTPException(status_code=400, detail="No test cases to export")

    safe_name = project["name"].replace(" ", "_")[:50]

    exporters = {
        ExportFormat.EXCEL: export_to_excel,
        ExportFormat.JSON: export_to_json,
        ExportFormat.CSV: export_to_csv,
        ExportFormat.GHERKIN: export_to_gherkin,
    }

    filename, content = exporters[format](test_cases, safe_name)
    content_type = CONTENT_TYPES[format]

    return StreamingResponse(
        io.BytesIO(content),
        media_type=content_type,
        headers={"Content-Disposition": f'attachment; filename="{filename}"'},
    )
