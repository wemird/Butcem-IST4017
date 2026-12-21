from datetime import date
from sqlalchemy import ForeignKey, UniqueConstraint, create_engine, event
from sqlalchemy.orm import DeclarativeBase, Mapped, mapped_column, sessionmaker
from pydantic_settings import BaseSettings, SettingsConfigDict
from pydantic import Field


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env")
    secret_key: str = Field(min_length=32)
    database_url: str = "sqlite:///./butce.db"


settings = Settings()
engine = create_engine(settings.database_url, connect_args={"check_same_thread": False})
Session = sessionmaker(engine, expire_on_commit=False)


@event.listens_for(engine, "connect")
def foreign_keys(conn, _):
    conn.execute("PRAGMA foreign_keys=ON")


class Base(DeclarativeBase):
    id: Mapped[int] = mapped_column(primary_key=True)


class User(Base):
    __tablename__ = "kullanicilar"
    kullanici_adi: Mapped[str] = mapped_column(unique=True)
    sifre_ozeti: Mapped[str]
    rol: Mapped[str] = mapped_column(default="kullanici")


class Account(Base):
    __tablename__ = "hesaplar"
    kullanici_id: Mapped[int] = mapped_column(ForeignKey(User.id), index=True)
    ad: Mapped[str]
    tur: Mapped[str]
    acilis_kurus: Mapped[int]


class Category(Base):
    __tablename__ = "kategoriler"
    kullanici_id: Mapped[int | None] = mapped_column(ForeignKey(User.id))
    ad: Mapped[str]
    tur: Mapped[str]


class Entry(Base):
    __tablename__ = "islemler"
    kullanici_id: Mapped[int] = mapped_column(ForeignKey(User.id), index=True)
    hesap_id: Mapped[int] = mapped_column(ForeignKey(Account.id, ondelete="CASCADE"))
    kategori_id: Mapped[int] = mapped_column(ForeignKey(Category.id))
    tutar_kurus: Mapped[int]
    tarih: Mapped[date]
    aciklama: Mapped[str]


class Budget(Base):
    __tablename__ = "butceler"
    __table_args__ = (UniqueConstraint("kullanici_id", "kategori_id", "ay"),)
    kullanici_id: Mapped[int] = mapped_column(ForeignKey(User.id))
    kategori_id: Mapped[int] = mapped_column(ForeignKey(Category.id))
    ay: Mapped[str]
    sinir_kurus: Mapped[int]
