import base64
from pathlib import Path
from backend.config import settings


async def save_screenshot(
    screenshot_b64: str,
    run_id: str,
    test_id: str,
    step_num: int
) -> str:
    """Save a base64 screenshot to disk and return the relative path."""
    dir_path = Path(settings.screenshots_dir) / run_id
    dir_path.mkdir(parents=True, exist_ok=True)

    filename = f"{test_id}_step{step_num}.png"
    file_path = dir_path / filename

    # Handle both raw base64 and data URI format
    if "," in screenshot_b64:
        screenshot_b64 = screenshot_b64.split(",", 1)[1]

    img_data = base64.b64decode(screenshot_b64)
    file_path.write_bytes(img_data)

    return f"screenshots/{run_id}/{filename}"
