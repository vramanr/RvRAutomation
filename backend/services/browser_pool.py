from browser_use import Browser, BrowserConfig, BrowserContextConfig
from backend.config import settings
from pathlib import Path
import asyncio
import logging

logger = logging.getLogger(__name__)


class BrowserPool:
    """Manages one Browser instance per test run. Session state persists across steps."""

    def __init__(self):
        self._browsers: dict[str, Browser] = {}
        self._recording_dirs: dict[str, Path] = {}

    async def get_or_create(self, run_id: str, headless: bool = True) -> Browser:
        if run_id not in self._browsers:
            try:
                loop = asyncio.get_running_loop()
                logger.info(
                    "Asyncio loop=%s policy=%s",
                    type(loop).__name__,
                    type(asyncio.get_event_loop_policy()).__name__,
                )
            except RuntimeError:
                logger.info(
                    "No running loop (policy=%s)",
                    type(asyncio.get_event_loop_policy()).__name__,
                )

            recording_dir = Path(settings.recordings_dir).resolve() / run_id
            recording_dir.mkdir(parents=True, exist_ok=True)
            self._recording_dirs[run_id] = recording_dir

            logger.info(f"Recording directory for run {run_id}: {recording_dir} (exists={recording_dir.exists()})")

            config = BrowserConfig(
                headless=headless,
                disable_security=True,
                new_context_config=BrowserContextConfig(
                    browser_window_size={"width": 1280, "height": 900},
                    wait_between_actions=0.5,
                    maximum_wait_page_load_time=15,
                    highlight_elements=True,
                    save_recording_path=str(recording_dir),
                ),
            )
            browser = Browser(config=config)
            self._browsers[run_id] = browser
            logger.info(f"Created browser for run {run_id} (headless={headless}, recording={recording_dir})")
        return self._browsers[run_id]

    async def close(self, run_id: str):
        if run_id in self._browsers:
            browser = self._browsers.pop(run_id)
            try:
                await browser.close()
                logger.info(f"Closed browser for run {run_id}")
            except Exception as e:
                logger.warning(f"Error closing browser for run {run_id}: {e}")

            rec_dir = self._recording_dirs.pop(run_id, None)
            if rec_dir and rec_dir.exists():
                files = list(rec_dir.iterdir())
                logger.info(f"After browser close, recording dir {rec_dir} has {len(files)} file(s): {[f.name for f in files]}")
            else:
                logger.warning(f"Recording dir for run {run_id} not found or doesn't exist: {rec_dir}")

    async def close_all(self):
        for run_id in list(self._browsers.keys()):
            await self.close(run_id)


# Singleton instance
browser_pool = BrowserPool()
