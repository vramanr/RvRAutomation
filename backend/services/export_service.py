"""Export test cases to Excel, JSON, CSV, and Gherkin formats."""

import csv
import io
import json
import logging
from datetime import datetime, timezone
from pathlib import Path

logger = logging.getLogger(__name__)

EXPORTS_DIR = Path("exports")


def _ensure_exports_dir():
    EXPORTS_DIR.mkdir(exist_ok=True)


def _get_test_steps(tc: dict) -> list[dict]:
    """Extract structured test_steps, falling back to parsing flat steps."""
    test_steps = tc.get("test_steps", [])
    if test_steps:
        return test_steps

    flat_steps = tc.get("steps", "")
    if not flat_steps:
        return []

    result = []
    for i, line in enumerate(flat_steps.replace("\\n", "\n").split("\n")):
        line = line.strip()
        if not line:
            continue
        clean = line.lstrip("0123456789.)- ").strip()
        if clean:
            result.append({
                "step_number": i + 1,
                "user_action": clean,
                "expected_result": tc.get("expected_result", "") if i == len(flat_steps.split("\n")) - 1 else "",
            })
    if result and not result[-1].get("expected_result"):
        result[-1]["expected_result"] = tc.get("expected_result", "")
    return result


def export_to_json(test_cases: list[dict], project_name: str) -> tuple[str, bytes]:
    """Export test cases to JSON with full detailed format."""
    clean = []
    for tc in test_cases:
        test_steps = _get_test_steps(tc)
        clean.append({
            "test_case_id": tc.get("test_case_label", ""),
            "test_objective": tc.get("test_objective", ""),
            "description": tc.get("description", ""),
            "module": tc.get("module", ""),
            "priority": tc.get("priority", ""),
            "test_type": tc.get("type", ""),
            "preconditions": tc.get("preconditions", ""),
            "test_steps": [
                {
                    "step_number": s.get("step_number", i + 1),
                    "user_action": s.get("user_action", ""),
                    "expected_result": s.get("expected_result", ""),
                    "actual_result": s.get("actual_result", "[Tester to fill after execution]"),
                }
                for i, s in enumerate(test_steps)
            ],
            "post_condition": tc.get("post_condition", ""),
            "tags": tc.get("tags", []),
        })
    content = json.dumps(clean, indent=2, ensure_ascii=False)
    filename = f"{project_name}_test_cases.json"
    return filename, content.encode("utf-8")


def export_to_csv(test_cases: list[dict], project_name: str) -> tuple[str, bytes]:
    """Export test cases to CSV with one row per test step."""
    output = io.StringIO()
    writer = csv.writer(output)
    writer.writerow([
        "Test Case ID", "Test Objective", "Description", "Module", "Priority",
        "Test Type", "Preconditions", "Step #", "User Action",
        "Expected Result", "Actual Result", "Post Condition", "Tags",
    ])
    for tc in test_cases:
        test_steps = _get_test_steps(tc)
        if test_steps:
            for i, s in enumerate(test_steps):
                writer.writerow([
                    tc.get("test_case_label", "") if i == 0 else "",
                    tc.get("test_objective", "") if i == 0 else "",
                    tc.get("description", "") if i == 0 else "",
                    tc.get("module", "") if i == 0 else "",
                    tc.get("priority", "") if i == 0 else "",
                    tc.get("type", "") if i == 0 else "",
                    tc.get("preconditions", "") if i == 0 else "",
                    s.get("step_number", i + 1),
                    s.get("user_action", ""),
                    s.get("expected_result", ""),
                    s.get("actual_result", "[Tester to fill after execution]"),
                    tc.get("post_condition", "") if i == 0 else "",
                    ", ".join(tc.get("tags", [])) if i == 0 else "",
                ])
        else:
            writer.writerow([
                tc.get("test_case_label", ""), tc.get("test_objective", ""),
                tc.get("description", ""), tc.get("module", ""),
                tc.get("priority", ""), tc.get("type", ""),
                tc.get("preconditions", ""), "", tc.get("steps", ""),
                tc.get("expected_result", ""), "[Tester to fill after execution]",
                tc.get("post_condition", ""), ", ".join(tc.get("tags", [])),
            ])
    filename = f"{project_name}_test_cases.csv"
    return filename, output.getvalue().encode("utf-8")


def export_to_excel(test_cases: list[dict], project_name: str) -> tuple[str, bytes]:
    """Export test cases to Excel in detailed TC_LOGIN_001-style template format."""
    from openpyxl import Workbook
    from openpyxl.styles import Font, PatternFill, Alignment, Border, Side

    wb = Workbook()
    ws = wb.active
    ws.title = "Test Cases"

    thin_border = Border(
        left=Side(style="thin"), right=Side(style="thin"),
        top=Side(style="thin"), bottom=Side(style="thin"),
    )
    label_fill = PatternFill(start_color="E8EAF6", end_color="E8EAF6", fill_type="solid")
    label_font = Font(bold=True, size=10, color="333333")
    value_font = Font(size=10, color="444444")
    header_fill = PatternFill(start_color="4472C4", end_color="4472C4", fill_type="solid")
    header_font = Font(color="FFFFFF", bold=True, size=10)
    step_alt_fill = PatternFill(start_color="F5F5F5", end_color="F5F5F5", fill_type="solid")

    type_label_map = {
        "functional": "Functional Test Case",
        "negative": "Negative Test Case",
        "boundary": "Boundary Test Case",
        "edge": "Edge Case Test",
        "integration": "Integration Test Case",
    }

    ws.column_dimensions["A"].width = 18
    ws.column_dimensions["B"].width = 30
    ws.column_dimensions["C"].width = 50
    ws.column_dimensions["D"].width = 50
    ws.column_dimensions["E"].width = 35

    current_date = datetime.now(timezone.utc).strftime("%Y-%m-%d")
    row = 1

    for tc_idx, tc in enumerate(test_cases):
        test_steps = _get_test_steps(tc)
        tc_label = tc.get("test_case_label", f"TC_{tc_idx + 1:03d}")
        tc_type = tc.get("type", "functional")

        # --- Metadata header block ---
        metadata_fields = [
            ("Test Case ID:", tc_label),
            ("Test Objective:", tc.get("test_objective", tc.get("description", ""))),
            ("Description:", tc.get("description", "")),
            ("Module:", tc.get("module", "")),
            ("Priority:", (tc.get("priority", "medium") or "medium").upper()),
            ("Test Type:", type_label_map.get(tc_type, tc_type.title() + " Test Case")),
            ("Date:", current_date),
            ("Tester:", "RvR AI"),
            ("JIRA Issue #:", "[To be filled]"),
            ("Precondition:", tc.get("preconditions", "")),
        ]

        for label_text, value_text in metadata_fields:
            cell_label = ws.cell(row=row, column=1, value=label_text)
            cell_label.fill = label_fill
            cell_label.font = label_font
            cell_label.border = thin_border
            cell_label.alignment = Alignment(vertical="top")

            cell_value = ws.merge_cells(start_row=row, start_column=2, end_row=row, end_column=5)
            merged_cell = ws.cell(row=row, column=2, value=str(value_text))
            merged_cell.font = value_font
            merged_cell.border = thin_border
            merged_cell.alignment = Alignment(vertical="top", wrap_text=True)
            for c in range(3, 6):
                ws.cell(row=row, column=c).border = thin_border
            row += 1

        # "Test Steps:" label row
        cell = ws.cell(row=row, column=1, value="Test Steps:")
        cell.fill = label_fill
        cell.font = label_font
        cell.border = thin_border
        for c in range(2, 6):
            ws.cell(row=row, column=c).border = thin_border
        row += 1

        # Step table headers
        step_headers = ["Step #", "User Action", "Expected Result", "Actual Result"]
        step_cols = [1, 2, 3, 5]  # Col 2 spans 1, col 3-4 merged for expected, col 5 for actual
        for col_idx, header_text in enumerate(step_headers):
            if col_idx == 0:
                cell = ws.cell(row=row, column=1, value=header_text)
            elif col_idx == 1:
                cell = ws.cell(row=row, column=2, value=header_text)
            elif col_idx == 2:
                ws.merge_cells(start_row=row, start_column=3, end_row=row, end_column=4)
                cell = ws.cell(row=row, column=3, value=header_text)
                ws.cell(row=row, column=4).border = thin_border
            elif col_idx == 3:
                cell = ws.cell(row=row, column=5, value=header_text)
            cell.fill = header_fill
            cell.font = header_font
            cell.border = thin_border
            cell.alignment = Alignment(horizontal="center", vertical="center")
        row += 1

        # Step rows
        for i, step in enumerate(test_steps):
            fill = step_alt_fill if i % 2 == 1 else None
            step_num = step.get("step_number", i + 1)
            user_action = step.get("user_action", "")
            expected = step.get("expected_result", "")
            actual = step.get("actual_result", "[Tester to fill after execution]")

            ws.cell(row=row, column=1, value=step_num).border = thin_border
            ws.cell(row=row, column=1).alignment = Alignment(horizontal="center", vertical="top")
            ws.cell(row=row, column=2, value=user_action).border = thin_border
            ws.cell(row=row, column=2).alignment = Alignment(vertical="top", wrap_text=True)
            ws.merge_cells(start_row=row, start_column=3, end_row=row, end_column=4)
            ws.cell(row=row, column=3, value=expected).border = thin_border
            ws.cell(row=row, column=3).alignment = Alignment(vertical="top", wrap_text=True)
            ws.cell(row=row, column=4).border = thin_border
            ws.cell(row=row, column=5, value=actual).border = thin_border
            ws.cell(row=row, column=5).alignment = Alignment(vertical="top", wrap_text=True)

            if fill:
                for c in range(1, 6):
                    ws.cell(row=row, column=c).fill = fill
            for c in range(1, 6):
                ws.cell(row=row, column=c).font = value_font
            row += 1

        # Post Condition row
        post_cond = tc.get("post_condition", "")
        if post_cond:
            cell_label = ws.cell(row=row, column=1, value="Post Condition:")
            cell_label.fill = label_fill
            cell_label.font = label_font
            cell_label.border = thin_border
            ws.merge_cells(start_row=row, start_column=2, end_row=row, end_column=5)
            ws.cell(row=row, column=2, value=post_cond).font = value_font
            ws.cell(row=row, column=2).border = thin_border
            ws.cell(row=row, column=2).alignment = Alignment(vertical="top", wrap_text=True)
            for c in range(3, 6):
                ws.cell(row=row, column=c).border = thin_border
            row += 1

        # Blank separator row between test cases
        row += 2

    output = io.BytesIO()
    wb.save(output)
    filename = f"{project_name}_test_cases.xlsx"
    return filename, output.getvalue()


def export_to_gherkin(test_cases: list[dict], project_name: str) -> tuple[str, bytes]:
    """Export test cases as Gherkin .feature file with structured steps."""
    lines = [f"Feature: {project_name} - Generated Test Cases", ""]

    for tc in test_cases:
        label = tc.get("test_case_label", "TC")
        desc = tc.get("description", "Untitled")
        tc_type = tc.get("type", "functional")
        tags = tc.get("tags", [])

        tag_line = " ".join(f"@{t}" for t in tags)
        if tc_type:
            tag_line += f" @{tc_type}"
        lines.append(f"  {tag_line.strip()}")
        lines.append(f"  Scenario: [{label}] {desc}")

        preconditions = tc.get("preconditions", "")
        if preconditions:
            for pre in preconditions.split("\n"):
                pre = pre.strip()
                if pre:
                    lines.append(f"    Given {pre}")

        test_steps = _get_test_steps(tc)
        if test_steps:
            for j, step in enumerate(test_steps):
                action = step.get("user_action", "").strip()
                if not action:
                    continue
                keyword = "When" if j == 0 else "And"
                lines.append(f"    {keyword} {action}")
            last_expected = test_steps[-1].get("expected_result", "") if test_steps else ""
            if last_expected:
                lines.append(f"    Then {last_expected}")
        else:
            steps = tc.get("steps", "")
            step_lines = [s.strip() for s in steps.replace("\\n", "\n").split("\n") if s.strip()]
            for j, step in enumerate(step_lines):
                clean = step.lstrip("0123456789.)- ").strip()
                if not clean:
                    continue
                keyword = "When" if j == 0 else "And"
                lines.append(f"    {keyword} {clean}")
            expected = tc.get("expected_result", "")
            if expected:
                lines.append(f"    Then {expected}")

        post_cond = tc.get("post_condition", "")
        if post_cond:
            lines.append(f"    # Post Condition: {post_cond}")

        lines.append("")

    content = "\n".join(lines)
    filename = f"{project_name}_test_cases.feature"
    return filename, content.encode("utf-8")


def save_export_file(filename: str, content: bytes) -> str:
    """Save export to disk and return the relative path."""
    _ensure_exports_dir()
    filepath = EXPORTS_DIR / filename
    filepath.write_bytes(content)
    return str(filepath)
