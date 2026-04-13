"""SQLite database for persisting test run history and Code2Test data."""

import aiosqlite
import json
from pathlib import Path
from backend.config import settings

DB_PATH = settings.database_path


async def init_db():
    """Initialize the database schema."""
    Path(DB_PATH).parent.mkdir(parents=True, exist_ok=True)
    async with aiosqlite.connect(DB_PATH) as db:
        await db.execute("""
            CREATE TABLE IF NOT EXISTS test_runs (
                run_id TEXT PRIMARY KEY,
                url TEXT NOT NULL,
                status TEXT NOT NULL,
                created_at TEXT NOT NULL,
                completed_at TEXT,
                request_json TEXT NOT NULL,
                result_json TEXT,
                report_path TEXT
            )
        """)

        # Code2Test tables (table names kept as atb_* for backward compat)
        await db.execute("""
            CREATE TABLE IF NOT EXISTS atb_projects (
                id TEXT PRIMARY KEY,
                name TEXT NOT NULL,
                status TEXT NOT NULL DEFAULT 'created',
                created_at TEXT NOT NULL,
                error_message TEXT
            )
        """)
        await db.execute("""
            CREATE TABLE IF NOT EXISTS atb_files (
                id TEXT PRIMARY KEY,
                project_id TEXT NOT NULL,
                filename TEXT NOT NULL,
                language TEXT NOT NULL,
                content TEXT NOT NULL,
                parsed_json TEXT,
                FOREIGN KEY (project_id) REFERENCES atb_projects(id) ON DELETE CASCADE
            )
        """)
        await db.execute("""
            CREATE TABLE IF NOT EXISTS atb_business_rules (
                id TEXT PRIMARY KEY,
                project_id TEXT NOT NULL,
                file_id TEXT NOT NULL,
                rule_text TEXT NOT NULL,
                confidence TEXT NOT NULL DEFAULT 'medium',
                source_function TEXT NOT NULL DEFAULT '',
                approved INTEGER NOT NULL DEFAULT 1,
                FOREIGN KEY (project_id) REFERENCES atb_projects(id) ON DELETE CASCADE,
                FOREIGN KEY (file_id) REFERENCES atb_files(id) ON DELETE CASCADE
            )
        """)
        await db.execute("""
            CREATE TABLE IF NOT EXISTS atb_test_cases (
                id TEXT PRIMARY KEY,
                project_id TEXT NOT NULL,
                rule_id TEXT,
                test_case_label TEXT NOT NULL,
                description TEXT NOT NULL,
                test_objective TEXT DEFAULT '',
                module TEXT DEFAULT '',
                preconditions TEXT DEFAULT '',
                steps TEXT NOT NULL,
                expected_result TEXT NOT NULL,
                test_steps TEXT DEFAULT '[]',
                post_condition TEXT DEFAULT '',
                type TEXT NOT NULL DEFAULT 'functional',
                priority TEXT NOT NULL DEFAULT 'medium',
                tags TEXT DEFAULT '[]',
                FOREIGN KEY (project_id) REFERENCES atb_projects(id) ON DELETE CASCADE
            )
        """)

        # Migrate: add new columns if table already exists from older schema
        for col, default in [("test_objective", "''"), ("module", "''"),
                             ("test_steps", "'[]'"), ("post_condition", "''")]:
            try:
                await db.execute(
                    f"ALTER TABLE atb_test_cases ADD COLUMN {col} TEXT DEFAULT {default}"
                )
            except Exception:
                pass  # column already exists

        await db.commit()


# --- Test Runs (existing) ---

async def save_run(run_id: str, url: str, status: str, created_at: str,
                   request_json: str, result_json: str = None,
                   completed_at: str = None, report_path: str = None):
    async with aiosqlite.connect(DB_PATH) as db:
        await db.execute(
            """INSERT OR REPLACE INTO test_runs
               (run_id, url, status, created_at, completed_at, request_json, result_json, report_path)
               VALUES (?, ?, ?, ?, ?, ?, ?, ?)""",
            (run_id, url, status, created_at, completed_at, request_json, result_json, report_path),
        )
        await db.commit()


async def get_run(run_id: str) -> dict | None:
    async with aiosqlite.connect(DB_PATH) as db:
        db.row_factory = aiosqlite.Row
        cursor = await db.execute("SELECT * FROM test_runs WHERE run_id = ?", (run_id,))
        row = await cursor.fetchone()
        return dict(row) if row else None


async def list_runs(limit: int = 50) -> list[dict]:
    async with aiosqlite.connect(DB_PATH) as db:
        db.row_factory = aiosqlite.Row
        cursor = await db.execute(
            "SELECT run_id, url, status, created_at, completed_at FROM test_runs ORDER BY created_at DESC LIMIT ?",
            (limit,),
        )
        rows = await cursor.fetchall()
        return [dict(row) for row in rows]


# --- Code2Test DB helpers ---

async def c2t_save_project(project_id: str, name: str, status: str, created_at: str,
                           error_message: str = None):
    async with aiosqlite.connect(DB_PATH) as db:
        await db.execute(
            """INSERT OR REPLACE INTO atb_projects (id, name, status, created_at, error_message)
               VALUES (?, ?, ?, ?, ?)""",
            (project_id, name, status, created_at, error_message),
        )
        await db.commit()


async def c2t_update_project_status(project_id: str, status: str, error_message: str = None):
    async with aiosqlite.connect(DB_PATH) as db:
        await db.execute(
            "UPDATE atb_projects SET status = ?, error_message = ? WHERE id = ?",
            (status, error_message, project_id),
        )
        await db.commit()


async def c2t_get_project(project_id: str) -> dict | None:
    async with aiosqlite.connect(DB_PATH) as db:
        db.row_factory = aiosqlite.Row
        cursor = await db.execute("SELECT * FROM atb_projects WHERE id = ?", (project_id,))
        row = await cursor.fetchone()
        return dict(row) if row else None


async def c2t_list_projects(limit: int = 50) -> list[dict]:
    async with aiosqlite.connect(DB_PATH) as db:
        db.row_factory = aiosqlite.Row
        cursor = await db.execute(
            "SELECT * FROM atb_projects ORDER BY created_at DESC LIMIT ?", (limit,),
        )
        rows = await cursor.fetchall()
        results = []
        for row in rows:
            project = dict(row)
            for table, key in [("atb_files", "file_count"), ("atb_business_rules", "rule_count"),
                               ("atb_test_cases", "testcase_count")]:
                c = await db.execute(f"SELECT COUNT(*) FROM {table} WHERE project_id = ?", (project["id"],))
                project[key] = (await c.fetchone())[0]
            results.append(project)
        return results


async def c2t_delete_project(project_id: str):
    async with aiosqlite.connect(DB_PATH) as db:
        await db.execute("DELETE FROM atb_test_cases WHERE project_id = ?", (project_id,))
        await db.execute("DELETE FROM atb_business_rules WHERE project_id = ?", (project_id,))
        await db.execute("DELETE FROM atb_files WHERE project_id = ?", (project_id,))
        await db.execute("DELETE FROM atb_projects WHERE id = ?", (project_id,))
        await db.commit()


async def c2t_save_file(file_id: str, project_id: str, filename: str, language: str,
                        content: str, parsed_json: dict = None):
    async with aiosqlite.connect(DB_PATH) as db:
        await db.execute(
            """INSERT OR REPLACE INTO atb_files (id, project_id, filename, language, content, parsed_json)
               VALUES (?, ?, ?, ?, ?, ?)""",
            (file_id, project_id, filename, language, content,
             json.dumps(parsed_json) if parsed_json else None),
        )
        await db.commit()


async def c2t_get_files(project_id: str) -> list[dict]:
    async with aiosqlite.connect(DB_PATH) as db:
        db.row_factory = aiosqlite.Row
        cursor = await db.execute("SELECT * FROM atb_files WHERE project_id = ?", (project_id,))
        rows = await cursor.fetchall()
        result = []
        for row in rows:
            d = dict(row)
            if d.get("parsed_json"):
                d["parsed_json"] = json.loads(d["parsed_json"])
            result.append(d)
        return result


async def c2t_update_file_parsed(file_id: str, parsed_json: dict):
    async with aiosqlite.connect(DB_PATH) as db:
        await db.execute(
            "UPDATE atb_files SET parsed_json = ? WHERE id = ?",
            (json.dumps(parsed_json), file_id),
        )
        await db.commit()


async def c2t_save_rules(rules: list[dict]):
    async with aiosqlite.connect(DB_PATH) as db:
        for r in rules:
            await db.execute(
                """INSERT OR REPLACE INTO atb_business_rules
                   (id, project_id, file_id, rule_text, confidence, source_function, approved)
                   VALUES (?, ?, ?, ?, ?, ?, ?)""",
                (r["id"], r["project_id"], r["file_id"], r["rule_text"],
                 r["confidence"], r["source_function"], 1 if r.get("approved", True) else 0),
            )
        await db.commit()


async def c2t_get_rules(project_id: str) -> list[dict]:
    async with aiosqlite.connect(DB_PATH) as db:
        db.row_factory = aiosqlite.Row
        cursor = await db.execute(
            "SELECT * FROM atb_business_rules WHERE project_id = ?", (project_id,),
        )
        rows = await cursor.fetchall()
        return [dict(row) for row in rows]


async def c2t_update_rule(rule_id: str, rule_text: str = None, approved: bool = None):
    async with aiosqlite.connect(DB_PATH) as db:
        if rule_text is not None:
            await db.execute("UPDATE atb_business_rules SET rule_text = ? WHERE id = ?", (rule_text, rule_id))
        if approved is not None:
            await db.execute("UPDATE atb_business_rules SET approved = ? WHERE id = ?", (1 if approved else 0, rule_id))
        await db.commit()


async def c2t_clear_rules(project_id: str):
    async with aiosqlite.connect(DB_PATH) as db:
        await db.execute("DELETE FROM atb_business_rules WHERE project_id = ?", (project_id,))
        await db.commit()


async def c2t_save_test_cases(test_cases: list[dict]):
    async with aiosqlite.connect(DB_PATH) as db:
        for tc in test_cases:
            await db.execute(
                """INSERT OR REPLACE INTO atb_test_cases
                   (id, project_id, rule_id, test_case_label, description,
                    test_objective, module, preconditions,
                    steps, expected_result, test_steps, post_condition,
                    type, priority, tags)
                   VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)""",
                (tc["id"], tc["project_id"], tc.get("rule_id"), tc["test_case_label"],
                 tc["description"], tc.get("test_objective", ""), tc.get("module", ""),
                 tc.get("preconditions", ""), tc.get("steps", ""),
                 tc.get("expected_result", ""),
                 json.dumps(tc.get("test_steps", [])),
                 tc.get("post_condition", ""),
                 tc["type"], tc.get("priority", "medium"),
                 json.dumps(tc.get("tags", []))),
            )
        await db.commit()


async def c2t_get_test_cases(project_id: str) -> list[dict]:
    async with aiosqlite.connect(DB_PATH) as db:
        db.row_factory = aiosqlite.Row
        cursor = await db.execute(
            "SELECT * FROM atb_test_cases WHERE project_id = ?", (project_id,),
        )
        rows = await cursor.fetchall()
        result = []
        for row in rows:
            d = dict(row)
            if d.get("tags"):
                d["tags"] = json.loads(d["tags"])
            else:
                d["tags"] = []
            if d.get("test_steps"):
                d["test_steps"] = json.loads(d["test_steps"])
            else:
                d["test_steps"] = []
            result.append(d)
        return result


async def c2t_clear_test_cases(project_id: str):
    async with aiosqlite.connect(DB_PATH) as db:
        await db.execute("DELETE FROM atb_test_cases WHERE project_id = ?", (project_id,))
        await db.commit()
