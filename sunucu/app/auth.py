from datetime import datetime, timedelta, timezone
from typing import Annotated
import bcrypt
import jwt
from fastapi import APIRouter, Depends, HTTPException
from fastapi.security import OAuth2PasswordBearer, OAuth2PasswordRequestForm
from sqlalchemy import select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session as DbSession
from .models import Session, User, settings
from .schemas import Profile, Register

router = APIRouter(prefix="/auth")
oauth = OAuth2PasswordBearer(tokenUrl="/auth/token")


def database():
    with Session() as session:
        yield session


DB = Annotated[DbSession, Depends(database)]


def save(db, obj, message="Bu kayıt kullanımda."):
    try:
        db.add(obj)
        db.commit()
    except IntegrityError:
        db.rollback()
        raise HTTPException(409, message)
    return obj


def password_hash(password):
    if len(password.encode()) > 72:
        raise HTTPException(422, "Şifre en fazla 72 bayt olmalı.")
    return bcrypt.hashpw(password.encode(), bcrypt.gensalt()).decode()


@router.post("/kayit", response_model=Profile, status_code=201)
def register(data: Register, db: DB):
    return save(
        db,
        User(kullanici_adi=data.kullanici_adi, sifre_ozeti=password_hash(data.sifre)),
        "Bu kullanıcı adı alınmış.",
    )


@router.post("/token")
def login(db: DB, form: OAuth2PasswordRequestForm = Depends()):
    user = db.scalar(select(User).where(User.kullanici_adi == form.username))
    if (
        not user
        or len(form.password.encode()) > 72
        or not bcrypt.checkpw(form.password.encode(), user.sifre_ozeti.encode())
    ):
        raise HTTPException(401, "Kullanıcı adı veya şifre hatalı.")
    payload = {
        "sub": str(user.id),
        "exp": datetime.now(timezone.utc) + timedelta(hours=3),
    }
    return {
        "access_token": jwt.encode(payload, settings.secret_key, algorithm="HS256"),
        "token_type": "bearer",
    }


@router.get("/ben", response_model=Profile)
def current(db: DB, token: str = Depends(oauth)):
    try:
        payload = jwt.decode(
            token,
            settings.secret_key,
            algorithms=["HS256"],
            options={"require": ["exp", "sub"]},
        )
        user = db.get(User, int(payload["sub"]))
        if user:
            return user
    except (jwt.InvalidTokenError, ValueError):
        pass
    raise HTTPException(401, "Oturum geçersiz veya süresi doldu.")


def require(role):
    def check(user: User = Depends(current)):
        if user.rol != role:
            raise HTTPException(403, "Bu işlem için yetkiniz yok.")
        return user.id

    return check


Owner = Annotated[int, Depends(require("kullanici"))]
admin = require("yonetici")
