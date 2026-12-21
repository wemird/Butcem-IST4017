from datetime import date
from typing import Annotated, Literal
from pydantic import BaseModel, ConfigDict, Field
from pydantic.alias_generators import to_camel

Money = Annotated[int, Field(strict=True, gt=0, le=10**12)]
Month = Annotated[str, Field(pattern=r"^[1-9][0-9]{3}-(0[1-9]|1[0-2])$")]
Kind = Literal["gelir", "gider"]


class Model(BaseModel):
    model_config = ConfigDict(
        alias_generator=to_camel,
        populate_by_name=True,
        from_attributes=True,
        extra="forbid",
    )


class Register(Model):
    kullanici_adi: str = Field(pattern=r"^[\w.-]{3,32}$")
    sifre: str = Field(min_length=8, max_length=72)


class Profile(Model):
    id: int
    kullanici_adi: str
    rol: str


class AccountIn(Model):
    ad: str = Field(min_length=1, max_length=40, pattern=r"\S")
    tur: Literal["nakit", "banka", "kredi"]
    acilis_kurus: int = Field(strict=True, ge=-(10**12), le=10**12)


class AccountOut(AccountIn):
    id: int
    bakiye_kurus: int


class CategoryIn(Model):
    ad: str = Field(min_length=1, max_length=40, pattern=r"\S")
    tur: Kind


class CategoryOut(CategoryIn):
    id: int
    kullanici_id: int | None


class EntryIn(Model):
    hesap_id: int = Field(gt=0)
    kategori_id: int = Field(gt=0)
    tutar_kurus: Money
    tarih: date
    aciklama: str = Field(default="", max_length=160)


class EntryOut(EntryIn):
    id: int


class BudgetIn(Model):
    kategori_id: int = Field(gt=0)
    ay: Month
    sinir_kurus: Money


class BudgetOut(BudgetIn):
    id: int
