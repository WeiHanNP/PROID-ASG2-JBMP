import os
from collections.abc import Generator

from sqlalchemy import Engine, create_engine, event, inspect
from sqlalchemy.orm import DeclarativeBase, Session, sessionmaker


DATABASE_URL = os.getenv("DATABASE_URL", "sqlite:///./jbmp.db")
engine_options = {"connect_args": {"check_same_thread": False}} if DATABASE_URL.startswith("sqlite") else {}
engine = create_engine(DATABASE_URL, **engine_options)
SessionLocal = sessionmaker(bind=engine, autoflush=False, autocommit=False)

if engine.dialect.name == "sqlite":
    @event.listens_for(engine, "connect")
    def enable_sqlite_foreign_keys(dbapi_connection, connection_record) -> None:
        cursor = dbapi_connection.cursor()
        cursor.execute("PRAGMA foreign_keys = ON")
        cursor.close()


class Base(DeclarativeBase):
    pass


def migrate_sqlite_schema(target_engine: Engine = engine) -> None:
    required_columns = {
        "id",
        "username",
        "password_hash",
        "points",
        "explorer_mode",
        "created_at",
        "roles",
    }
    if target_engine.dialect.name != "sqlite":
        columns = {column["name"] for column in inspect(target_engine).get_columns("users")}
        if not required_columns.issubset(columns) or "mode" in columns:
            raise RuntimeError(
                "Automatic migration of an existing users table is supported only for SQLite"
            )
        return

    connection = target_engine.raw_connection()
    cursor = connection.cursor()
    foreign_keys_enabled = cursor.execute("PRAGMA foreign_keys").fetchone()[0]
    cursor.execute("PRAGMA foreign_keys = OFF")
    try:
        columns = {row[1] for row in cursor.execute("PRAGMA table_info(users)").fetchall()}
        if not required_columns.issubset(columns) or "mode" in columns:
            if not {"id", "username", "password_hash"}.issubset(columns):
                raise RuntimeError("Cannot migrate users table: required account columns are missing")

            mode_column = "explorer_mode" if "explorer_mode" in columns else "mode"
            mode_value = (
                f"CASE {mode_column} WHEN 'meet_and_match' THEN 'meet_match' "
                f"ELSE {mode_column} END"
                if mode_column in columns
                else "'solo'"
            )
            points_value = "points" if "points" in columns else "0"
            created_at_value = "created_at" if "created_at" in columns else "CURRENT_TIMESTAMP"
            roles_value = "roles" if "roles" in columns else "'User'"

            cursor.execute("BEGIN")
            cursor.execute(
                """
                CREATE TABLE users_new (
                    id INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
                    username TEXT NOT NULL UNIQUE,
                    password_hash TEXT NOT NULL,
                    points INTEGER NOT NULL DEFAULT 0,
                    explorer_mode TEXT NOT NULL DEFAULT 'solo',
                    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
                    roles TEXT NOT NULL
                )
                """
            )
            cursor.execute(
                f"""
                INSERT INTO users_new (
                    id, username, password_hash, points, explorer_mode, created_at, roles
                )
                SELECT id, username, password_hash, {points_value},
                    {mode_value}, {created_at_value}, {roles_value}
                FROM users
                """
            )
            cursor.execute("DROP TABLE users")
            cursor.execute("ALTER TABLE users_new RENAME TO users")
            connection.commit()

        checkpoint_columns = {
            row[1] for row in cursor.execute("PRAGMA table_info(checkpoints)").fetchall()
        }
        for column in ("lat", "lng"):
            if column not in checkpoint_columns:
                cursor.execute(f"ALTER TABLE checkpoints ADD COLUMN {column} REAL")

        for table in ("user_progress", "reward_redemptions"):
            table_columns = {
                row[1] for row in cursor.execute(f"PRAGMA table_info({table})").fetchall()
            }
            if "pair_id" not in table_columns:
                cursor.execute(
                    f"ALTER TABLE {table} ADD COLUMN pair_id INTEGER "
                    "REFERENCES pair_sessions(id)"
                )
        cursor.execute(
            """
            CREATE UNIQUE INDEX IF NOT EXISTS uq_user_progress_pair_checkpoint
            ON user_progress(pair_id, checkpoint_id)
            WHERE pair_id IS NOT NULL
            """
        )
        connection.commit()
    except Exception:
        connection.rollback()
        raise
    finally:
        if foreign_keys_enabled:
            cursor.execute("PRAGMA foreign_keys = ON")
        cursor.close()
        connection.close()


def get_db() -> Generator[Session, None, None]:
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()
