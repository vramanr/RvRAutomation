"""
Code2Test Test — VFP Invoice Programs
Runs the full pipeline: Upload → Analyze → Generate → Report

Usage:
  1. Start server: python run.py
  2. Run this:     python test_atb.py
"""
import httpx
import asyncio
import json
import os
import getpass
from pathlib import Path

BASE = "http://127.0.0.1:8001/api/code2test"
VFP_DIR = Path(r"D:\Venkat\Migration\Avenue_Insights\Code\Invoice\programs")
PROJECT_ID = None


async def main():
    global PROJECT_ID

    # Get API key
    api_key = os.environ.get("ANTHROPIC_API_KEY", "")
    if not api_key:
        api_key = getpass.getpass("Enter Anthropic API key: ").strip()
    if not api_key:
        print("No API key provided. Exiting.")
        return

    llm = {"provider": "anthropic", "api_key": api_key, "model": "claude-sonnet-4-6"}

    # Collect .PRG files
    prg_files = sorted([f for f in VFP_DIR.iterdir() if f.suffix.lower() == ".prg" and f.is_file()])
    print(f"\n{'='*65}")
    print(f"  Code2Test — VFP Invoice System ({len(prg_files)} files)")
    print(f"{'='*65}\n")

    async with httpx.AsyncClient(timeout=300) as c:
        # ── 1. Upload ──
        print("[1/4] Uploading files...")
        handles = []
        upload = []
        for f in prg_files:
            fh = open(f, "rb")
            handles.append(fh)
            upload.append(("files", (f.name, fh, "text/plain")))

        resp = await c.post(f"{BASE}/projects",
                            data={"name": "VFP Invoice System", "description": "Legacy VFP tax invoice programs"},
                            files=upload)
        for fh in handles:
            fh.close()

        if resp.status_code != 200:
            print(f"  Upload failed: {resp.status_code} {resp.text[:200]}")
            return
        proj = resp.json()
        PROJECT_ID = proj["id"]
        print(f"  Project: {PROJECT_ID}")
        print(f"  Files: {len(proj.get('files', []))}")

        # ── 2. Analyze ──
        print(f"\n[2/4] Analyzing code (LLM extracting business rules)...")
        resp = await c.post(f"{BASE}/projects/{PROJECT_ID}/analyze",
                            json={"llm_settings": llm})
        if resp.status_code != 200:
            print(f"  Analyze request failed: {resp.status_code} {resp.text[:300]}")
            return
        print(f"  Analysis started. Polling for completion...")

        for i in range(120):
            await asyncio.sleep(5)
            st = (await c.get(f"{BASE}/projects/{PROJECT_ID}")).json()
            status = st.get("status", "unknown")
            err = st.get("error_message")
            rule_count = st.get("rule_count", 0)
            print(f"  [{i*5:>3}s] status={status}  rules={rule_count}")
            if status == "analyzed":
                break
            if status == "error":
                print(f"  ERROR: {err}")
                return

        # Get rules
        rules_resp = await c.get(f"{BASE}/projects/{PROJECT_ID}/rules")
        rules = rules_resp.json() if rules_resp.status_code == 200 else []
        if isinstance(rules, dict):
            rules = rules.get("rules", [])
        print(f"\n  Business rules extracted: {len(rules)}")
        for i, r in enumerate(rules[:15]):
            txt = r.get("rule_text", str(r))[:110]
            conf = r.get("confidence", "?")
            src = r.get("source_function", "?")
            print(f"  {i+1:>3}. [{conf.upper():>6}] ({src}) {txt}")

        # ── 3. Generate test cases ──
        print(f"\n[3/4] Generating test cases...")
        resp = await c.post(f"{BASE}/projects/{PROJECT_ID}/generate",
                            json={"llm_settings": llm})
        if resp.status_code != 200:
            print(f"  Generate failed: {resp.status_code} {resp.text[:300]}")
        else:
            print(f"  Generation started. Polling...")
            for i in range(60):
                await asyncio.sleep(5)
                st = (await c.get(f"{BASE}/projects/{PROJECT_ID}")).json()
                status = st.get("status", "unknown")
                tc_count = st.get("testcase_count", 0)
                print(f"  [{i*5:>3}s] status={status}  testcases={tc_count}")
                if status == "completed":
                    break
                if status == "error":
                    print(f"  ERROR: {st.get('error_message')}")
                    break

        # Get test cases
        tc_resp = await c.get(f"{BASE}/projects/{PROJECT_ID}/testcases")
        test_cases = tc_resp.json() if tc_resp.status_code == 200 else []
        if isinstance(test_cases, dict):
            test_cases = test_cases.get("test_cases", [])

        # ── 4. Report ──
        print(f"\n{'='*65}")
        print(f"  RESULTS")
        print(f"{'='*65}")
        print(f"  Project:      VFP Invoice System ({PROJECT_ID})")
        print(f"  Files:        {len(prg_files)}")
        print(f"  Rules:        {len(rules)}")
        print(f"  Test Cases:   {len(test_cases)}")
        print(f"{'='*65}\n")

        if test_cases:
            print("  GENERATED TEST CASES:")
            print(f"  {'-'*60}")
            for i, tc in enumerate(test_cases):
                label = tc.get("test_case_label") or tc.get("name") or f"TC-{i+1}"
                prio = tc.get("priority", "medium").upper()
                typ = tc.get("type", "functional")
                desc = tc.get("description", "")
                steps = tc.get("steps", "")
                expected = tc.get("expected_result", "")
                print(f"\n  TC-{i+1}: {label}")
                print(f"    Type: {typ}  |  Priority: {prio}")
                if desc:
                    print(f"    Description: {desc[:150]}")
                if steps:
                    print(f"    Steps: {steps[:150]}")
                if expected:
                    print(f"    Expected: {expected[:150]}")

        # Save JSON
        output = {
            "project_id": PROJECT_ID,
            "files": [f.name for f in prg_files],
            "rules_count": len(rules),
            "rules": rules,
            "test_cases_count": len(test_cases),
            "test_cases": test_cases,
        }
        out_path = Path("reports") / f"c2t_vfp_invoice_{PROJECT_ID}.json"
        out_path.parent.mkdir(exist_ok=True)
        out_path.write_text(json.dumps(output, indent=2, default=str), encoding="utf-8")
        print(f"\n  Full results saved: {out_path}")

        # Try Excel export
        try:
            resp = await c.post(f"{BASE}/projects/{PROJECT_ID}/export",
                                json={"format": "excel", "llm_settings": llm})
            if resp.status_code == 200:
                xlsx_path = Path("exports") / f"vfp_invoice_testcases.xlsx"
                xlsx_path.parent.mkdir(exist_ok=True)
                xlsx_path.write_bytes(resp.content)
                print(f"  Excel export: {xlsx_path}")
        except Exception as e:
            print(f"  Excel export skipped: {e}")

        print(f"\nDone!\n")


if __name__ == "__main__":
    asyncio.run(main())
