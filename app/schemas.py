from datetime import datetime, timezone
from typing import Literal

from pydantic import BaseModel, ConfigDict, EmailStr, Field, field_validator


class UtcModel(BaseModel):
    @field_validator("created_at", mode="after", check_fields=False)
    @classmethod
    def make_utc(cls, value: datetime) -> datetime:
        if value.tzinfo is None:
            return value.replace(tzinfo=timezone.utc)
        return value.astimezone(timezone.utc)


class UserRegister(BaseModel):
    name: str = Field(min_length=2, max_length=50)
    email: EmailStr
    password: str = Field(min_length=6, max_length=72)

    @field_validator("name")
    @classmethod
    def clean_name(cls, value: str) -> str:
        value = value.strip()
        if len(value) < 2:
            raise ValueError("Имя должно содержать минимум 2 символа")
        return value


class UserLogin(BaseModel):
    email: EmailStr
    password: str = Field(min_length=1, max_length=72)


class UserOut(UtcModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    name: str
    email: EmailStr
    created_at: datetime


class Token(BaseModel):
    access_token: str
    token_type: str = "bearer"
    user: UserOut


class SessionOut(UtcModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    created_at: datetime


class MessageCreate(BaseModel):
    session_id: int = Field(gt=0)
    text: str = Field(min_length=1, max_length=500)

    @field_validator("text")
    @classmethod
    def clean_text(cls, value: str) -> str:
        value = value.strip()
        if not value:
            raise ValueError("Сообщение не может быть пустым")
        return value


class MessageOut(UtcModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    sender: Literal["user", "bot"]
    text: str
    created_at: datetime


class ChatResponse(BaseModel):
    session_id: int
    user_message: MessageOut
    bot_message: MessageOut
    intent: str
    suggestions: list[str] = []


class ChatHistory(BaseModel):
    session_id: int
    messages: list[MessageOut]
