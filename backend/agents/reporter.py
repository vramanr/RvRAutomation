"""Reporter Node: Generates JSON and HTML test reports."""

from pathlib import Path
from datetime import datetime, timezone
from jinja2 import Environment, FileSystemLoader
from backend.models.schemas import TestRunResponse, TestStatus
from backend.config import settings, BASE_DIR
import logging
import json

logger = logging.getLogger(__name__)

# Initialize Jinja2 environment
jinja_env = Environment(
    loader=FileSystemLoader(str(BASE_DIR / "templates")),
    autoescape=True,
)


async def generate_report(state: dict) -> dict:
    """LangGraph node: Generate the final test execution report."""
    test_cases = state["parsed_test_cases"]

    # Compute totals
    total_passed = sum(1 for tc in test_cases if tc.status == TestStatus.PASSED)
    total_failed = sum(1 for tc in test_cases if tc.status == TestStatus.FAILED)
    total_error = sum(1 for tc in test_cases if tc.status == TestStatus.ERROR)

    overall = TestStatus.PASSED if (total_failed == 0 and total_error == 0) else TestStatus.FAILED

    now = datetime.now(timezone.utc)

    report = TestRunResponse(
        run_id=state["run_id"],
        url=state["url"],
        status=overall,
        created_at=now,
        completed_at=now,
        test_cases=test_cases,
        total_passed=total_passed,
        total_failed=total_failed,
        total_error=total_error,
    )

    reports_dir = Path(settings.reports_dir)
    reports_dir.mkdir(parents=True, exist_ok=True)

    # Save JSON report
    json_path = reports_dir / f"{state['run_id']}.json"
    json_path.write_text(report.model_dump_json(indent=2), encoding="utf-8")

    # Save HTML report
    html_path = reports_dir / f"{state['run_id']}.html"
    try:
        template = jinja_env.get_template("report.html")
        report_data = report.model_dump()
        # Convert datetime objects to strings for Jinja2
        report_data["created_at"] = report.created_at.strftime("%Y-%m-%d %H:%M:%S UTC")
        report_data["completed_at"] = report.completed_at.strftime("%Y-%m-%d %H:%M:%S UTC") if report.completed_at else "N/A"
        html_content = template.render(report=report_data)
        html_path.write_text(html_content, encoding="utf-8")
    except Exception as e:
        logger.warning(f"Failed to generate HTML report: {e}")

    report_relative = f"reports/{state['run_id']}.json"
    report.report_path = report_relative

    logger.info(
        f"Report generated for run {state['run_id']}: "
        f"{total_passed} passed, {total_failed} failed, {total_error} errors"
    )

    return {
        "overall_status": overall,
        "report_path": report_relative,
        "execution_log": [
            f"Report generated: {total_passed} passed, {total_failed} failed, {total_error} errors"
        ],
    }
