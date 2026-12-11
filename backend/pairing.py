from datetime import datetime, timezone
from typing import Annotated, Literal

from fastapi import APIRouter, Depends, HTTPException, Query, status
from pydantic import BaseModel, Field
from sqlalchemy import or_, select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from auth import get_current_user
from database import get_db
from models import PairSession, User


router = APIRouter(prefix="/api/pairing", tags=["pairing"])
OPEN_PAIR_STATUSES = ("pending", "active")


class PairingCandidate(BaseModel):
    id: int
    username: str
    mode: Literal["solo", "meet_and_match"]


class PairRequestItem(BaseModel):
    id: int
    username: str
    quarter_tag: str
    created_at: str


class ActivePairItem(BaseModel):
    id: int
    partner_id: int
    partner_username: str
    quarter_tag: str


class PairingState(BaseModel):
    active_pair: ActivePairItem | None
    incoming_requests: list[PairRequestItem]
    outgoing_requests: list[PairRequestItem]


class CreatePairRequest(BaseModel):
    target_user_id: int = Field(gt=0)


def has_open_pair(db: Session, user_id: int, exclude_pair_id: int | None = None) -> bool:
    query = select(PairSession.id).where(
        PairSession.status.in_(OPEN_PAIR_STATUSES),
        or_(PairSession.user_a_id == user_id, PairSession.user_b_id == user_id),
    )
    if exclude_pair_id is not None:
        query = query.where(PairSession.id != exclude_pair_id)
    return db.scalar(query.limit(1)) is not None


def current_quarter_tag() -> str:
    now = datetime.now(timezone.utc)
    return f"{now.year}-Q{((now.month - 1) // 3) + 1}"


@router.get("/users", response_model=list[PairingCandidate])
def search_users(
    q: Annotated[str, Query(min_length=2, max_length=32)],
    current_user: Annotated[User, Depends(get_current_user)],
    db: Annotated[Session, Depends(get_db)],
) -> list[PairingCandidate]:
    search_term = q.strip().lower()
    if len(search_term) < 2:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail="Enter at least two characters to search",
        )

    unavailable = (
        select(PairSession.id)
        .where(
            PairSession.status.in_(OPEN_PAIR_STATUSES),
            or_(PairSession.user_a_id == User.id, PairSession.user_b_id == User.id),
        )
        .exists()
    )
    users = db.scalars(
        select(User)
        .where(
            User.id != current_user.id,
            User.username.contains(search_term, autoescape=True),
            ~unavailable,
        )
        .order_by(User.username)
        .limit(20)
    ).all()
    return [
        PairingCandidate(id=user.id, username=user.username, mode=user.mode)
        for user in users
    ]


@router.get("", response_model=PairingState)
def pairing_state(
    current_user: Annotated[User, Depends(get_current_user)],
    db: Annotated[Session, Depends(get_db)],
) -> PairingState:
    pending_pairs = db.scalars(
        select(PairSession)
        .where(
            PairSession.status == "pending",
            or_(PairSession.user_a_id == current_user.id, PairSession.user_b_id == current_user.id),
        )
        .order_by(PairSession.created_at.desc())
    ).all()
    incoming_requests = []
    outgoing_requests = []
    for pair in pending_pairs:
        is_incoming = pair.user_b_id == current_user.id
        other_user_id = pair.user_a_id if is_incoming else pair.user_b_id
        other_user = db.get(User, other_user_id)
        if other_user is None:
            raise RuntimeError(f"Pairing request {pair.id} references a missing user")
        request = PairRequestItem(
            id=pair.id,
            username=other_user.username,
            quarter_tag=pair.quarter_tag,
            created_at=pair.created_at,
        )
        (incoming_requests if is_incoming else outgoing_requests).append(request)

    pair = db.scalar(
        select(PairSession).where(
            PairSession.status == "active",
            or_(PairSession.user_a_id == current_user.id, PairSession.user_b_id == current_user.id),
        )
    )
    active_pair = None
    if pair is not None:
        partner_id = pair.user_b_id if pair.user_a_id == current_user.id else pair.user_a_id
        partner = db.get(User, partner_id)
        if partner is None:
            raise RuntimeError(f"Pair session {pair.id} references a missing user")

        active_pair = ActivePairItem(
            id=pair.id,
            partner_id=partner.id,
            partner_username=partner.username,
            quarter_tag=pair.quarter_tag,
        )

    return PairingState(
        active_pair=active_pair,
        incoming_requests=incoming_requests,
        outgoing_requests=outgoing_requests,
    )


@router.post("/requests", response_model=PairRequestItem, status_code=status.HTTP_201_CREATED)
def create_pairing_request(
    payload: CreatePairRequest,
    current_user: Annotated[User, Depends(get_current_user)],
    db: Annotated[Session, Depends(get_db)],
) -> PairRequestItem:
    if payload.target_user_id == current_user.id:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail="You cannot pair with your own account",
        )
    target_user = db.get(User, payload.target_user_id)
    if target_user is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="User not found")
    if has_open_pair(db, current_user.id) or has_open_pair(db, target_user.id):
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="You or this user already has an active pair or pending request",
        )

    pair = PairSession(
        user_a_id=current_user.id,
        user_b_id=target_user.id,
        quarter_tag=current_quarter_tag(),
        shared_points=0,
        status="pending",
    )
    db.add(pair)
    try:
        db.commit()
    except IntegrityError:
        db.rollback()
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="This pairing request could not be created",
        ) from None
    db.refresh(pair)
    return PairRequestItem(
        id=pair.id,
        username=target_user.username,
        quarter_tag=pair.quarter_tag,
        created_at=pair.created_at,
    )


@router.post("/requests/{pair_id}/accept", response_model=PairRequestItem)
def accept_pairing_request(
    pair_id: int,
    current_user: Annotated[User, Depends(get_current_user)],
    db: Annotated[Session, Depends(get_db)],
) -> PairRequestItem:
    pair = db.scalar(
        select(PairSession).where(
            PairSession.id == pair_id,
            PairSession.user_b_id == current_user.id,
            PairSession.status == "pending",
        )
    )
    if pair is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Pairing request not found")
    if has_open_pair(db, pair.user_a_id, pair.id) or has_open_pair(
        db, pair.user_b_id, pair.id
    ):
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="One of you already has another active pair or pending request",
        )

    partner = db.get(User, pair.user_a_id)
    if partner is None:
        raise RuntimeError(f"Pairing request {pair.id} references a missing user")
    acceptor = db.get(User, pair.user_b_id)
    if acceptor is None:
        raise RuntimeError(f"Pairing request {pair.id} references a missing user")
    pair.status = "active"
    partner.explorer_mode = "meet_match"
    acceptor.explorer_mode = "meet_match"
    try:
        db.commit()
    except IntegrityError:
        db.rollback()
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="This pairing request could not be accepted",
        ) from None
    return PairRequestItem(
        id=pair.id,
        username=partner.username,
        quarter_tag=pair.quarter_tag,
        created_at=pair.created_at,
    )


@router.delete("/requests/{pair_id}")
def remove_pairing_request(
    pair_id: int,
    current_user: Annotated[User, Depends(get_current_user)],
    db: Annotated[Session, Depends(get_db)],
) -> dict[str, str]:
    pair = db.scalar(
        select(PairSession).where(
            PairSession.id == pair_id,
            PairSession.status == "pending",
            or_(PairSession.user_a_id == current_user.id, PairSession.user_b_id == current_user.id),
        )
    )
    if pair is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Pairing request not found")
    action = "cancelled" if pair.user_a_id == current_user.id else "declined"
    db.delete(pair)
    db.commit()
    return {"status": action}


@router.delete("/pairs/{pair_id}")
def unpair(
    pair_id: int,
    current_user: Annotated[User, Depends(get_current_user)],
    db: Annotated[Session, Depends(get_db)],
) -> dict[str, str]:
    pair = db.scalar(
        select(PairSession).where(
            PairSession.id == pair_id,
            PairSession.status == "active",
            or_(PairSession.user_a_id == current_user.id, PairSession.user_b_id == current_user.id),
        )
    )
    if pair is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Active pair not found")

    user_a = db.get(User, pair.user_a_id)
    user_b = db.get(User, pair.user_b_id)
    if user_a is None or user_b is None:
        raise RuntimeError(f"Pair session {pair.id} references a missing user")

    pair.status = "completed"
    user_a.explorer_mode = "solo"
    user_b.explorer_mode = "solo"
    db.commit()
    return {"status": "unpaired"}
