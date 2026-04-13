"""
Launch script for AI Test Automation server.

IMPORTANT: On Windows, Playwright requires ProactorEventLoop to spawn browser
subprocesses. Uvicorn's --reload flag and default loop selection can override
the event loop policy set in main.py. This launcher forces the correct loop
BEFORE uvicorn touches anything.

Usage:
    python run.py
    python run.py --port 8080
    python run.py --no-headless
"""

import sys
import asyncio
import argparse

# ── STEP 1: Force ProactorEventLoop on Windows ──────────────────────────
# This MUST happen before ANY other import that might create an event loop.
if sys.platform == "win32":
    asyncio.set_event_loop_policy(asyncio.WindowsProactorEventLoopPolicy())
    # Verify it took effect
    _loop = asyncio.new_event_loop()
    assert "Proactor" in type(_loop).__name__, (
        f"Expected ProactorEventLoop, got {type(_loop).__name__}. "
        "Playwright will not work without ProactorEventLoop on Windows."
    )
    _loop.close()
    del _loop

# ── STEP 2: Now it's safe to import everything else ─────────────────────
import uvicorn


def main():
    parser = argparse.ArgumentParser(description="AI Test Automation Server")
    parser.add_argument("--host", default="127.0.0.1", help="Bind host")
    parser.add_argument("--port", type=int, default=8001, help="Bind port")
    parser.add_argument("--reload", action="store_true", help="Enable auto-reload")
    args = parser.parse_args()

    print(f"\n>> AI Test Automation Server")
    print(f"   http://{args.host}:{args.port}\n")

    uvicorn.run(
        "backend.main:app",
        host=args.host,
        port=args.port,
        reload=args.reload,
        # CRITICAL: force asyncio event loop (not uvloop) so our
        # WindowsProactorEventLoopPolicy stays in effect.
        loop="asyncio",
        # Use 'auto' for http — httptools if available, else h11
        http="auto",
        # Log level
        log_level="info",
    )


if __name__ == "__main__":
    main()
