from fastapi import APIRouter, Depends, Query
from sqlalchemy import func, select
from sqlalchemy.orm import selectinload

from app.dependencies import Database, get_current_user
from app.models import ChatMessage, User
from app.schemas import ChatMessageCreateRequest, ChatMessageList, ChatMessagePublic

router = APIRouter(prefix="/chat", tags=["chat"])


def chat_public(message: ChatMessage) -> ChatMessagePublic:
    return ChatMessagePublic(
        id=message.id,
        sender_id=message.sender_id,
        sender_name=message.sender.name,
        sender_role=message.sender.role,
        body=message.body,
        created_at=message.created_at,
    )


@router.get("/messages", response_model=ChatMessageList)
def list_messages(
    db: Database,
    _user: User = Depends(get_current_user),
    limit: int = Query(100, ge=1, le=200),
):
    total = db.scalar(select(func.count()).select_from(ChatMessage)) or 0
    rows = db.scalars(
        select(ChatMessage)
        .options(selectinload(ChatMessage.sender))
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
    message = ChatMessage(sender_id=user.id, body=payload.body)
    db.add(message)
    db.commit()
    db.refresh(message)
    message.sender = user
    return chat_public(message)
