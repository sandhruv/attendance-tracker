import uuid

from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy import and_, func, or_, select
from sqlalchemy.orm import selectinload

from app.dependencies import Database, get_current_user
from app.models import ChatMessage, User
from app.schemas import (
    ChatContactList,
    ChatContactPublic,
    ChatMessageCreateRequest,
    ChatMessageList,
    ChatMessagePublic,
)

router = APIRouter(prefix="/chat", tags=["chat"])


def chat_public(message: ChatMessage) -> ChatMessagePublic:
    return ChatMessagePublic(
        id=message.id,
        sender_id=message.sender_id,
        sender_name=message.sender.name,
        sender_role=message.sender.role,
        recipient_id=message.recipient_id,
        body=message.body,
        created_at=message.created_at,
    )


def direct_filter(user_id: uuid.UUID, other_id: uuid.UUID):
    return or_(
        and_(ChatMessage.sender_id == user_id, ChatMessage.recipient_id == other_id),
        and_(ChatMessage.sender_id == other_id, ChatMessage.recipient_id == user_id),
    )


@router.get("/messages", response_model=ChatMessageList)
def list_team_messages(
    db: Database,
    _user: User = Depends(get_current_user),
    limit: int = Query(100, ge=1, le=200),
):
    team_filter = ChatMessage.recipient_id.is_(None)
    total = db.scalar(select(func.count()).select_from(ChatMessage).where(team_filter)) or 0
    rows = db.scalars(
        select(ChatMessage)
        .options(selectinload(ChatMessage.sender))
        .where(team_filter)
        .order_by(ChatMessage.created_at.desc(), ChatMessage.id.desc())
        .limit(limit)
    ).all()
    items = [chat_public(row) for row in reversed(rows)]
    return ChatMessageList(items=items, total=total)


@router.post("/messages", response_model=ChatMessagePublic, status_code=201)
def send_message(
    payload: ChatMessageCreateRequest,
    db: Database,
    user: User = Depends(get_current_user),
):
    if payload.recipient_id is not None:
        if payload.recipient_id == user.id:
            raise HTTPException(status_code=422, detail="Cannot send a direct message to yourself")
        recipient = db.get(User, payload.recipient_id)
        if recipient is None or not recipient.is_active:
            raise HTTPException(status_code=404, detail="Recipient not found")
    message = ChatMessage(sender_id=user.id, recipient_id=payload.recipient_id, body=payload.body)
    db.add(message)
    db.commit()
    db.refresh(message)
    message.sender = user
    return chat_public(message)


@router.get("/contacts", response_model=ChatContactList)
def list_contacts(
    db: Database,
    user: User = Depends(get_current_user),
):
    others = db.scalars(
        select(User).where(User.id != user.id, User.is_active.is_(True))
    ).all()
    rows = db.scalars(
        select(ChatMessage)
        .where(
            ChatMessage.recipient_id.is_not(None),
            or_(ChatMessage.sender_id == user.id, ChatMessage.recipient_id == user.id),
        )
        .order_by(ChatMessage.created_at.desc(), ChatMessage.id.desc())
    ).all()
    latest: dict[uuid.UUID, ChatMessage] = {}
    for message in rows:
        peer_id = message.recipient_id if message.sender_id == user.id else message.sender_id
        if peer_id is not None and peer_id not in latest:
            latest[peer_id] = message

    items: list[ChatContactPublic] = []
    for other in others:
        last = latest.get(other.id)
        preview = None
        if last is not None:
            preview = last.body if len(last.body) <= 160 else f"{last.body[:159]}…"
        items.append(
            ChatContactPublic(
                user_id=other.id,
                name=other.name,
                email=other.email,
                role=other.role,
                last_message=preview,
                last_message_at=last.created_at if last is not None else None,
                last_message_sender_id=last.sender_id if last is not None else None,
            )
        )
    items.sort(key=lambda item: item.name.lower())
    items.sort(key=lambda item: item.last_message_at.timestamp() if item.last_message_at else 0.0, reverse=True)
    return ChatContactList(items=items)


@router.get("/messages/direct/{user_id}", response_model=ChatMessageList)
def list_direct_messages(
    user_id: uuid.UUID,
    db: Database,
    user: User = Depends(get_current_user),
    limit: int = Query(100, ge=1, le=200),
):
    if user_id == user.id:
        raise HTTPException(status_code=422, detail="Cannot open a direct chat with yourself")
    other = db.get(User, user_id)
    if other is None or not other.is_active:
        raise HTTPException(status_code=404, detail="User not found")
    thread_filter = direct_filter(user.id, other.id)
    total = db.scalar(select(func.count()).select_from(ChatMessage).where(thread_filter)) or 0
    rows = db.scalars(
        select(ChatMessage)
        .options(selectinload(ChatMessage.sender))
        .where(thread_filter)
        .order_by(ChatMessage.created_at.desc(), ChatMessage.id.desc())
        .limit(limit)
    ).all()
    items = [chat_public(row) for row in reversed(rows)]
    return ChatMessageList(items=items, total=total)
