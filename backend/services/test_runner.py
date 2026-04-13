"""Test Runner Service: Bridges the API layer and the LangGraph workflow."""

from backend.agents.workflow import build_workflow
from backend.api.websocket import manager
from backend.models.state import WorkflowState
from backend.models.schemas import TestRunRequest, TestRunResponse, TestStatus
from backend.services.browser_pool import browser_pool
from backend.database import save_run
from backend.config import settings
from datetime import datetime, timezone
from pathlib import Path
import asyncio
import logging

logger = logging.getLogger(__name__)

VIDEO_EXTENSIONS = ("*.webm", "*.mp4", "*.avi", "*.mkv")


class TestRunnerService:

    @staticmethod
    def _find_video(run_id: str) -> str | None:
        """Find the recording file produced by Playwright for this run."""
        rec_dir = Path(settings.recordings_dir) / run_id
        if not rec_dir.exists():
            logger.warning(f"Recording directory does not exist: {rec_dir}")
            return None
        videos = []
        for ext in VIDEO_EXTENSIONS:
            videos.extend(rec_dir.glob(ext))
        if not videos:
            logger.warning(f"No video files found in {rec_dir} (searched {VIDEO_EXTENSIONS})")
            return None
        video = max(videos, key=lambda p: p.stat().st_mtime)
        return f"recordings/{run_id}/{video.name}"

    @staticmethod
    async def _find_video_with_retry(run_id: str, retries: int = 5, delay: float = 1.0) -> str | None:
        """Retry video detection — Playwright may need a moment to flush the file."""
        for attempt in range(retries):
            result = TestRunnerService._find_video(run_id)
            if result:
                return result
            if attempt < retries - 1:
                logger.info(f"Video not found yet for {run_id}, retrying in {delay}s (attempt {attempt + 1}/{retries})")
                await asyncio.sleep(delay)
        return None

    @staticmethod
    async def execute(run_id: str, req: TestRunRequest, runs_store: dict):
        """Execute a full test run using the LangGraph workflow."""
        final_state = None
        try:
            await manager.broadcast(run_id, {
                "type": "log",
                "run_id": run_id,
                "data": {"message": "Starting test run..."},
            })

            await save_run(
                run_id=run_id,
                url=req.url,
                status=TestStatus.RUNNING.value,
                created_at=datetime.now(timezone.utc).isoformat(),
                request_json=req.model_dump_json(exclude={"llm_settings"}),
            )

            initial_state: WorkflowState = {
                "run_id": run_id,
                "url": req.url,
                "raw_test_cases": req.test_cases,
                "llm_provider": req.llm_settings.provider.value,
                "llm_model": req.llm_settings.model,
                "api_key": req.llm_settings.api_key,
                "headless": req.headless,
                "max_retries": req.max_retries,
                "parsed_test_cases": [],
                "current_test_index": 0,
                "current_step_index": 0,
                "agent_result": None,
                "execution_log": [],
                "overall_status": TestStatus.PENDING,
                "report_path": None,
            }

            workflow = build_workflow()
            config = {"recursion_limit": 200}

            final_state = await asyncio.wait_for(
                workflow.ainvoke(initial_state, config=config),
                timeout=settings.test_run_timeout,
            )

        except asyncio.TimeoutError:
            logger.error(f"Test run {run_id} timed out")
            runs_store[run_id].status = TestStatus.ERROR
            await manager.broadcast(run_id, {
                "type": "error",
                "run_id": run_id,
                "data": {"message": f"Test run timed out after {settings.test_run_timeout} seconds"},
            })

        except Exception as e:
            logger.error(f"Test run {run_id} failed: {e}", exc_info=True)
            runs_store[run_id].status = TestStatus.ERROR
            await manager.broadcast(run_id, {
                "type": "error",
                "run_id": run_id,
                "data": {"message": f"Test run failed: {str(e)}"},
            })

        finally:
            # Close the browser so Playwright finalizes the video file
            await browser_pool.close(run_id)

            video_path = await TestRunnerService._find_video_with_retry(run_id)
            if video_path:
                logger.info(f"Recording saved: {video_path}")
            else:
                logger.warning(f"No recording found for run {run_id}")

            if final_state is not None:
                now = datetime.now(timezone.utc)
                response = TestRunResponse(
                    run_id=run_id,
                    url=req.url,
                    status=final_state["overall_status"],
                    created_at=runs_store[run_id].created_at,
                    completed_at=now,
                    test_cases=final_state["parsed_test_cases"],
                    total_passed=sum(
                        1 for tc in final_state["parsed_test_cases"]
                        if tc.status == TestStatus.PASSED
                    ),
                    total_failed=sum(
                        1 for tc in final_state["parsed_test_cases"]
                        if tc.status == TestStatus.FAILED
                    ),
                    total_error=sum(
                        1 for tc in final_state["parsed_test_cases"]
                        if tc.status == TestStatus.ERROR
                    ),
                    report_path=final_state.get("report_path"),
                    video_path=video_path,
                )
                runs_store[run_id] = response

                await save_run(
                    run_id=run_id,
                    url=req.url,
                    status=response.status.value,
                    created_at=runs_store[run_id].created_at.isoformat(),
                    completed_at=now.isoformat(),
                    request_json=req.model_dump_json(exclude={"llm_settings"}),
                    result_json=response.model_dump_json(),
                    report_path=final_state.get("report_path"),
                )

                await manager.broadcast(run_id, {
                    "type": "run_complete",
                    "run_id": run_id,
                    "data": {
                        "status": response.status.value,
                        "total_passed": response.total_passed,
                        "total_failed": response.total_failed,
                        "total_error": response.total_error,
                        "report_path": response.report_path,
                        "video_path": response.video_path,
                    },
                })

                logger.info(
                    f"Test run {run_id} completed: {response.status.value} "
                    f"({response.total_passed}P/{response.total_failed}F/{response.total_error}E)"
                )

            manager.cleanup(run_id)
