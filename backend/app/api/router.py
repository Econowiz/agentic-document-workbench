from fastapi import APIRouter

from app.api.routes import evals, health, runs

api_router = APIRouter()
api_router.include_router(health.router)
api_router.include_router(evals.router, prefix="/api")
api_router.include_router(runs.router, prefix="/api")
