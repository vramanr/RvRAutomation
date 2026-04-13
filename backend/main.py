"""FastAPI application entry point."""

from fastapi import FastAPI
from fastapi.staticfiles import StaticFiles
from fastapi.middleware.cors import CORSMiddleware
from contextlib import asynccontextmanager
from pathlib import Path
from backend.api.routes import router
from backend.api.websocket import ws_router
from backend.api.code2test_routes import code2test_router
from backend.services.browser_pool import browser_pool
from backend.config import settings
from backend.database import init_db
import logging

# Ensure static directories exist before mounting (use absolute paths from settings)
for _d in (settings.reports_dir, settings.screenshots_dir, settings.recordings_dir,
           str(Path(settings.database_path).parent), "exports"):
    Path(_d).mkdir(parents=True, exist_ok=True)

# Configure logging
logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s [%(levelname)s] %(name)s: %(message)s",
)
logger = logging.getLogger(__name__)


@asynccontextmanager
async def lifespan(app: FastAPI):
    """App startup and shutdown lifecycle."""
    for _d in (settings.reports_dir, settings.screenshots_dir, settings.recordings_dir,
               str(Path(settings.database_path).parent), "exports"):
        Path(_d).mkdir(parents=True, exist_ok=True)
    await init_db()
    logger.info("AI Test Automation server started")
    yield
    await browser_pool.close_all()
    logger.info("AI Test Automation server stopped")


app = FastAPI(
    title="AI Test Automation",
    description="No-code AI-powered test automation using natural language",
    version="1.0.0",
    lifespan=lifespan,
)

# CORS - allow all origins for local development
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# API routes
app.include_router(router, prefix="/api")
app.include_router(code2test_router, prefix="/api/code2test")
app.include_router(ws_router, prefix="/ws")

# Static file serving (absolute paths to avoid CWD issues)
app.mount("/reports", StaticFiles(directory=settings.reports_dir), name="reports")
app.mount("/screenshots", StaticFiles(directory=settings.screenshots_dir), name="screenshots")
app.mount("/recordings", StaticFiles(directory=settings.recordings_dir), name="recordings")
app.mount("/exports", StaticFiles(directory="exports"), name="exports")
# Frontend must be last (catch-all)
app.mount("/", StaticFiles(directory="dist", html=True), name="frontend")
