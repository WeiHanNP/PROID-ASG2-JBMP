from typing import Literal

from pydantic import BaseModel, ConfigDict, Field, field_validator
from sqlalchemy import Float, ForeignKey, Index, Integer, Text, UniqueConstraint, text
from sqlalchemy.orm import Mapped, mapped_column

from database import Base


class User(Base):
    __tablename__ = "users"
    __table_args__ = {"sqlite_autoincrement": True}

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    username: Mapped[str] = mapped_column(Text, unique=True, nullable=False)
    password_hash: Mapped[str] = mapped_column(Text, nullable=False)
    points: Mapped[int] = mapped_column(Integer, default=0, server_default=text("0"), nullable=False)
    explorer_mode: Mapped[str] = mapped_column(
        Text, default="solo", server_default=text("'solo'"), nullable=False
    )
    created_at: Mapped[str] = mapped_column(
        Text, server_default=text("CURRENT_TIMESTAMP"), nullable=False
    )
    roles: Mapped[str] = mapped_column(Text, nullable=False)

    @property
    def mode(self) -> str:
        return "meet_and_match" if self.explorer_mode == "meet_match" else self.explorer_mode


class Checkpoint(Base):
    __tablename__ = "checkpoints"
    __table_args__ = {"sqlite_autoincrement": True}

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    code: Mapped[str] = mapped_column(Text, unique=True, nullable=False)
    receipt_type: Mapped[str] = mapped_column(Text, nullable=False)
    title: Mapped[str] = mapped_column(Text, nullable=False)
    clue: Mapped[str] = mapped_column(Text, nullable=False)
    fallback_question: Mapped[str] = mapped_column(Text, nullable=False)
    fallback_answer: Mapped[str] = mapped_column(Text, nullable=False)
    story_title: Mapped[str] = mapped_column(Text, nullable=False)
    story_body: Mapped[str] = mapped_column(Text, nullable=False)
    lat: Mapped[float | None] = mapped_column(Float, nullable=True)
    lng: Mapped[float | None] = mapped_column(Float, nullable=True)
    points_award: Mapped[int] = mapped_column(
        Integer, default=20, server_default=text("20"), nullable=False
    )
    is_active: Mapped[int] = mapped_column(
        Integer, default=1, server_default=text("1"), nullable=False
    )


class PairSession(Base):
    __tablename__ = "pair_sessions"
    __table_args__ = {"sqlite_autoincrement": True}

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    user_a_id: Mapped[int] = mapped_column(ForeignKey("users.id"), nullable=False)
    user_b_id: Mapped[int] = mapped_column(ForeignKey("users.id"), nullable=False)
    quarter_tag: Mapped[str] = mapped_column(Text, nullable=False)
    shared_points: Mapped[int] = mapped_column(
        Integer, default=0, server_default=text("0"), nullable=False
    )
    status: Mapped[str] = mapped_column(
        Text, default="active", server_default=text("'active'"), nullable=False
    )
    created_at: Mapped[str] = mapped_column(
        Text, server_default=text("CURRENT_TIMESTAMP"), nullable=False
    )


class UserProgress(Base):
    __tablename__ = "user_progress"
    __table_args__ = (
        UniqueConstraint("user_id", "checkpoint_id", name="uq_user_progress_user_checkpoint"),
        Index(
            "uq_user_progress_pair_checkpoint",
            "pair_id",
            "checkpoint_id",
            unique=True,
            sqlite_where=text("pair_id IS NOT NULL"),
        ),
        {"sqlite_autoincrement": True},
    )

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id"), nullable=False)
    pair_id: Mapped[int | None] = mapped_column(ForeignKey("pair_sessions.id"), nullable=True)
    checkpoint_id: Mapped[int] = mapped_column(ForeignKey("checkpoints.id"), nullable=False)
    method: Mapped[str] = mapped_column(Text, nullable=False)
    points_earned: Mapped[int] = mapped_column(
        Integer, default=20, server_default=text("20"), nullable=False
    )
    completed_at: Mapped[str] = mapped_column(
        Text, server_default=text("CURRENT_TIMESTAMP"), nullable=False
    )


class RewardRedemption(Base):
    __tablename__ = "reward_redemptions"
    __table_args__ = {"sqlite_autoincrement": True}

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id"), nullable=False)
    pair_id: Mapped[int | None] = mapped_column(ForeignKey("pair_sessions.id"), nullable=True)
    partner_name: Mapped[str] = mapped_column(Text, nullable=False)
    reward_title: Mapped[str] = mapped_column(Text, nullable=False)
    points_spent: Mapped[int] = mapped_column(
        Integer, default=40, server_default=text("40"), nullable=False
    )
    redeemed_at: Mapped[str] = mapped_column(
        Text, server_default=text("CURRENT_TIMESTAMP"), nullable=False
    )


class Credentials(BaseModel):
    username: str = Field(min_length=1, max_length=64)
    password: str = Field(min_length=1, max_length=256)

    @field_validator("password")
    @classmethod
    def password_fits_bcrypt(cls, value: str) -> str:
        if len(value.encode("utf-8")) > 72:
            raise ValueError("Password must be 72 bytes or fewer")
        return value


class SignupRequest(Credentials):
    password: str = Field(min_length=8, max_length=256)
    mode: Literal["solo", "meet_and_match", "meet_match"] = "solo"

    @field_validator("mode")
    @classmethod
    def normalize_mode(cls, value: str) -> str:
        return "meet_match" if value == "meet_and_match" else value


class UserProfile(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    username: str
    points: int
    mode: Literal["solo", "meet_and_match"]


class AuthResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    user: UserProfile
