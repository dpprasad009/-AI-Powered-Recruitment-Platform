import os

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
import logging
from sqlalchemy import inspect

app = FastAPI(title="BHR1 API", version="1.0.0")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

@app.get("/")
def read_root():
    return {"message": "Welcome to BHR1 AI-Powered Recruitment API"}

import models
from database import engine, ensure_schema_upgrades, get_database_runtime_label, is_sqlite_database
from routers import jobs

logger = logging.getLogger("bhr1.startup")
AUTO_CREATE_SCHEMA_ON_STARTUP = os.getenv("AUTO_CREATE_SCHEMA_ON_STARTUP", "false").strip().lower() in {"1", "true", "yes", "on"}


@app.get("/health/db")
def database_health():
    inspector = inspect(engine)
    return {
        "connected": True,
        "database": "sqlite" if is_sqlite_database() else engine.dialect.name,
        "mode": get_database_runtime_label(),
        "tables": inspector.get_table_names(),
    }

logger.info("Database startup mode: %s", get_database_runtime_label())
if is_sqlite_database() or AUTO_CREATE_SCHEMA_ON_STARTUP:
    models.Base.metadata.create_all(bind=engine)
else:
    logger.info("Skipping automatic schema creation for managed Postgres startup")

ensure_schema_upgrades()

app.include_router(jobs.router)

