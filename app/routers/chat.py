from fastapi import APIRouter, Depends, HTTPException, Path, status
from sqlalchemy.ext.asyncio import AsyncSession

from app import crud
from app.bot import generate_reply
from app.database import get_db
from app.models import User
from app.schemas import (
    ChatHistory,
    ChatResponse,
    MessageCreate,
    MessageOut,
    SessionOut,
)
from app.security import get_current_user

router = APIRouter(prefix="/chat", tags=["chat"])


@router.post(
    "/session",
    response_model=SessionOut,
    status_code=status.HTTP_201_CREATED,
    summary="Создать новую сессию диалога",
)
async def create_chat_session(
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> SessionOut:
    session = await crud.create_session(db, current_user.id)
    return SessionOut.model_validate(session)


@router.post("/message", response_model=ChatResponse, summary="Отправить сообщение боту")
async def send_message(
    payload: MessageCreate,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> ChatResponse:
    session = await crud.get_user_session(db, payload.session_id, current_user.id)
    if session is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Сессия не найдена")

    result = generate_reply(payload.text)
    user_message, bot_message = await crud.add_message_pair(
        db,
        session.id,
        payload.text,
        result["reply"],
    )
    return ChatResponse(
        session_id=session.id,
        user_message=MessageOut.model_validate(user_message),
        bot_message=MessageOut.model_validate(bot_message),
        intent=result["intent"],
        suggestions=result["suggestions"],
    )


@router.get("/history/{session_id}", response_model=ChatHistory, summary="История сообщений сессии")
async def get_history(
    session_id: int = Path(gt=0, description="ID сессии"),
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> ChatHistory:
    session = await crud.get_user_session(db, session_id, current_user.id)
    if session is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Сессия не найдена")

    messages = await crud.get_session_messages(db, session.id)
    return ChatHistory(
        session_id=session.id,
        messages=[MessageOut.model_validate(message) for message in messages],
    )
