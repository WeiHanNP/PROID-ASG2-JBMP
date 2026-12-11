from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from auth import get_secret_key, password_context, router
from database import Base, SessionLocal, engine, migrate_sqlite_schema
from models import User
from pairing import router as pairing_router


app = FastAPI(title="Jalan Besar Mystery Passport API", version="1.0.0")
app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)
app.include_router(router)
app.include_router(pairing_router)


def initialize_database() -> None:
    get_secret_key()
    Base.metadata.create_all(bind=engine)
    migrate_sqlite_schema(engine)
    with SessionLocal() as db:
        demo_user = db.query(User).filter(User.username == "@john").first()
        if demo_user is None:
            db.add(
                User(
                    username="@john",
                    password_hash=password_context.hash("password123"),
                    points=0,
                    explorer_mode="solo",
                    roles="User",
                )
            )
        jane_user = db.query(User).filter(User.username == "@jane").first()
        if jane_user is None:
            db.add(
                User(
                    username="@jane",
                    password_hash=password_context.hash("password123"),
                    points=0,
                    explorer_mode="solo",
                    roles="User",
                )
            )
        db.commit()


@app.on_event("startup")
def startup() -> None:
    initialize_database()


@app.get("/api/health")
def health() -> dict[str, str]:
    return {"status": "ok"}
