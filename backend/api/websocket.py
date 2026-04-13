"""WebSocket handler for real-time test execution updates."""

from fastapi import APIRouter, WebSocket, WebSocketDisconnect
import logging

logger = logging.getLogger(__name__)

ws_router = APIRouter()


class ConnectionManager:
    """Manages WebSocket connections per test run."""

    def __init__(self):
        self.connections: dict[str, list[WebSocket]] = {}

    async def connect(self, run_id: str, ws: WebSocket):
        await ws.accept()
        self.connections.setdefault(run_id, []).append(ws)
        logger.info(f"WebSocket connected for run {run_id}")

    async def disconnect(self, run_id: str, ws: WebSocket):
        conns = self.connections.get(run_id, [])
        if ws in conns:
            conns.remove(ws)
        if not conns and run_id in self.connections:
            del self.connections[run_id]

    async def broadcast(self, run_id: str, message: dict):
        """Send a message to all WebSocket clients watching this run."""
        dead_connections = []
        for ws in self.connections.get(run_id, []):
            try:
                await ws.send_json(message)
            except Exception:
                dead_connections.append(ws)

        # Clean up dead connections
        for ws in dead_connections:
            await self.disconnect(run_id, ws)

    def cleanup(self, run_id: str):
        """Remove all connections for a completed run."""
        self.connections.pop(run_id, None)


# Singleton instance - imported by workflow nodes for broadcasting
manager = ConnectionManager()


@ws_router.websocket("/test-run/{run_id}")
async def ws_test_run(ws: WebSocket, run_id: str):
    """WebSocket endpoint for real-time test run updates."""
    await manager.connect(run_id, ws)
    try:
        # Keep the connection alive by reading messages (client can send pings)
        while True:
            await ws.receive_text()
    except WebSocketDisconnect:
        await manager.disconnect(run_id, ws)
        logger.info(f"WebSocket disconnected for run {run_id}")
