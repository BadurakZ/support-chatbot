from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.models import Message, Session, User


async def get_user_by_email(db: AsyncSession, email: str) -> User | None:
    result = await db.execute(select(User).where(User.email == email))
    return result.scalar_one_or_none()


async def create_user(db: AsyncSession, name: str, email: str, hashed_password: str) -> User:
    user = User(name=name, email=email, hashed_password=hashed_password)
    db.add(user)
    await db.commit()
    await db.refresh(user)
    return user


async def create_session(db: AsyncSession, user_id: int) -> Session:
    session = Session(user_id=user_id)
    db.add(session)
    await db.commit()
    await db.refresh(session)
    return session


async def get_user_session(db: AsyncSession, session_id: int, user_id: int) -> Session | None:
    result = await db.execute(
        select(Session).where(Session.id == session_id, Session.user_id == user_id),
    )
    return result.scalar_one_or_none()


async def add_message_pair(
    db: AsyncSession,
    session_id: int,
    user_text: str,
    bot_text: str,
) -> tuple[Message, Message]:
    user_message = Message(session_id=session_id, sender="user", text=user_text)
    bot_message = Message(session_id=session_id, sender="bot", text=bot_text)
    db.add_all([user_message, bot_message])
    await db.commit()
    await db.refresh(user_message)
    await db.refresh(bot_message)
    return user_message, bot_message


async def get_session_messages(db: AsyncSession, session_id: int) -> list[Message]:
    result = await db.execute(
        select(Message).where(Message.session_id == session_id).order_by(Message.id),
    )
    return list(result.scalars().all())
