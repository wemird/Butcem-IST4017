from datetime import date
from fastapi import FastAPI, APIRouter, Depends, HTTPException, Query, Response
from fastapi.staticfiles import StaticFiles
from pathlib import Path
from sqlalchemy import select, func, case, or_
from sqlalchemy.exc import IntegrityError
from .models import Base, engine, Account, Budget, Category, Entry, User
from .auth import router, DB, Owner, admin, save
from . import schemas as s

Base.metadata.create_all(engine)
app = FastAPI(title="Bütçem")
app.include_router(router)
management = APIRouter(prefix="/yonetim", dependencies=[Depends(admin)])


def owned(db, model, uid, key):
    row = db.scalar(select(model).where(model.id == key, model.kullanici_id == uid))
    if not row:
        raise HTTPException(404, "Kayıt bulunamadı.")
    return row


def change(db, row, data):
    for field, value in data.model_dump().items():
        setattr(row, field, value)
    return save(db, row)


def remove(db, row):
    db.delete(row)
    try:
        db.commit()
    except IntegrityError:
        db.rollback()
        raise HTTPException(409, "Bu kategori kullanımda.")


def balance(db, account):
    signed = case(
        (Category.tur == "gelir", Entry.tutar_kurus), else_=-Entry.tutar_kurus
    )
    total = db.scalar(
        select(func.sum(signed))
        .join(Category, Entry.kategori_id == Category.id)
        .where(Entry.hesap_id == account.id, Entry.kullanici_id == account.kullanici_id)
    )
    account.bakiye_kurus = account.acilis_kurus + (total or 0)
    return account


@app.get("/hesaplar", response_model=list[s.AccountOut])
def accounts(db: DB, uid: Owner):
    return [
        balance(db, a)
        for a in db.scalars(select(Account).where(Account.kullanici_id == uid))
    ]


@app.post("/hesaplar", status_code=201, response_model=s.AccountOut)
def add_account(data: s.AccountIn, db: DB, uid: Owner):
    return balance(db, save(db, Account(kullanici_id=uid, **data.model_dump())))


@app.get("/hesaplar/{key}", response_model=s.AccountOut)
def account(key: int, db: DB, uid: Owner):
    return balance(db, owned(db, Account, uid, key))


@app.put("/hesaplar/{key}", response_model=s.AccountOut)
def update_account(key: int, data: s.AccountIn, db: DB, uid: Owner):
    return balance(db, change(db, owned(db, Account, uid, key), data))


@app.delete("/hesaplar/{key}", status_code=204)
def delete_account(key: int, db: DB, uid: Owner):
    remove(db, owned(db, Account, uid, key))


def visible(uid):
    return or_(Category.kullanici_id == uid, Category.kullanici_id.is_(None))


@app.get("/kategoriler", response_model=list[s.CategoryOut])
def categories(db: DB, uid: Owner):
    return db.scalars(select(Category).where(visible(uid))).all()


@app.post("/kategoriler", status_code=201, response_model=s.CategoryOut)
def add_category(data: s.CategoryIn, db: DB, uid: Owner):
    return save(db, Category(kullanici_id=uid, **data.model_dump()))


def edit_category(db, uid, key, data):
    row = owned(db, Category, uid, key)
    if data.tur != row.tur:
        raise HTTPException(
            409, "Geçmiş kayıtları korumak için kategori türü değiştirilemez."
        )
    return change(db, row, data)


@app.put("/kategoriler/{key}", response_model=s.CategoryOut)
def update_category(key: int, data: s.CategoryIn, db: DB, uid: Owner):
    return edit_category(db, uid, key, data)


@app.delete("/kategoriler/{key}", status_code=204)
def delete_category(key: int, db: DB, uid: Owner):
    remove(db, owned(db, Category, uid, key))


@management.get("/kategoriler", response_model=list[s.CategoryOut])
def defaults(db: DB):
    return db.scalars(select(Category).where(Category.kullanici_id.is_(None))).all()


@management.post("/kategoriler", status_code=201, response_model=s.CategoryOut)
def create_default(data: s.CategoryIn, db: DB):
    return save(db, Category(**data.model_dump()))


@management.put("/kategoriler/{key}", response_model=s.CategoryOut)
def update_default(key: int, data: s.CategoryIn, db: DB):
    return edit_category(db, None, key, data)


@management.delete("/kategoriler/{key}", status_code=204)
def delete_default(key: int, db: DB):
    remove(db, owned(db, Category, None, key))


@management.get("/ozet")
def stats(db: DB):
    return {
        "kullaniciSayisi": db.scalar(
            select(func.count(User.id)).where(User.rol == "kullanici")
        ),
        "kategoriSayisi": db.scalar(
            select(func.count(Category.id)).where(Category.kullanici_id.is_(None))
        ),
    }


def category(db, uid, key):
    row = db.scalar(select(Category).where(Category.id == key, visible(uid)))
    if not row:
        raise HTTPException(404, "Kategori bulunamadı.")
    return row


@app.get("/islemler", response_model=list[s.EntryOut])
def entries(
    response: Response,
    db: DB,
    uid: Owner,
    baslangic: date | None = None,
    bitis: date | None = None,
    hesapId: int | None = None,
    kategoriId: int | None = None,
    tur: s.Kind | None = None,
    sayfa: int = Query(1, ge=1),
    boyut: int = Query(10, ge=1, le=100),
):
    q = select(Entry).join(Category).where(Entry.kullanici_id == uid)
    if baslangic and bitis and baslangic > bitis:
        raise HTTPException(422, "Başlangıç tarihi bitişten sonra olamaz.")
    if baslangic:
        q = q.where(Entry.tarih >= baslangic)
    if bitis:
        q = q.where(Entry.tarih <= bitis)
    if hesapId is not None:
        owned(db, Account, uid, hesapId)
        q = q.where(Entry.hesap_id == hesapId)
    if kategoriId is not None:
        category(db, uid, kategoriId)
        q = q.where(Entry.kategori_id == kategoriId)
    if tur:
        q = q.where(Category.tur == tur)
    rows = db.scalars(
        q.order_by(Entry.tarih.desc(), Entry.id.desc())
        .offset((sayfa - 1) * boyut)
        .limit(boyut + 1)
    ).all()
    response.headers["X-Has-Next"] = "1" if len(rows) > boyut else "0"
    return rows[:boyut]


def check_entry(db, uid, data):
    owned(db, Account, uid, data.hesap_id)
    category(db, uid, data.kategori_id)


@app.post("/islemler", status_code=201, response_model=s.EntryOut)
def add_entry(data: s.EntryIn, db: DB, uid: Owner):
    check_entry(db, uid, data)
    return save(db, Entry(kullanici_id=uid, **data.model_dump()))


@app.get("/islemler/{key}", response_model=s.EntryOut)
def entry(key: int, db: DB, uid: Owner):
    return owned(db, Entry, uid, key)


@app.put("/islemler/{key}", response_model=s.EntryOut)
def update_entry(key: int, data: s.EntryIn, db: DB, uid: Owner):
    row = owned(db, Entry, uid, key)
    check_entry(db, uid, data)
    return change(db, row, data)


@app.delete("/islemler/{key}", status_code=204)
def delete_entry(key: int, db: DB, uid: Owner):
    remove(db, owned(db, Entry, uid, key))


@app.get("/butceler", response_model=list[s.BudgetOut])
def budgets(ay: s.Month, db: DB, uid: Owner):
    return db.scalars(
        select(Budget).where(Budget.kullanici_id == uid, Budget.ay == ay)
    ).all()


def check_budget(db, uid, data, key=None):
    if category(db, uid, data.kategori_id).tur != "gider":
        raise HTTPException(422, "Yalnız gider kategorilerine bütçe atanabilir.")
    if db.scalar(
        select(Budget).where(
            Budget.kullanici_id == uid,
            Budget.ay == data.ay,
            Budget.kategori_id == data.kategori_id,
            Budget.id != key,
        )
    ):
        raise HTTPException(409, "Bu ay ve kategori için zaten bütçe var.")


@app.post("/butceler", status_code=201, response_model=s.BudgetOut)
def add_budget(data: s.BudgetIn, db: DB, uid: Owner):
    check_budget(db, uid, data)
    return save(db, Budget(kullanici_id=uid, **data.model_dump()), "Bütçe zaten var.")


@app.get("/butceler/{key}", response_model=s.BudgetOut)
def budget(key: int, db: DB, uid: Owner):
    return owned(db, Budget, uid, key)


@app.put("/butceler/{key}", response_model=s.BudgetOut)
def update_budget(key: int, data: s.BudgetIn, db: DB, uid: Owner):
    row = owned(db, Budget, uid, key)
    check_budget(db, uid, data, key)
    return change(db, row, data)


@app.delete("/butceler/{key}", status_code=204)
def delete_budget(key: int, db: DB, uid: Owner):
    remove(db, owned(db, Budget, uid, key))


@app.get("/raporlar/aylik")
def report(ay: s.Month, db: DB, uid: Owner):
    # Önce kategori başına tek satır üret. Bütçesi olup işlemi olmayan kategorileri de koru.
    sums = (
        select(Entry.kategori_id, func.sum(Entry.tutar_kurus).label("amount"))
        .where(Entry.kullanici_id == uid, func.strftime("%Y-%m", Entry.tarih) == ay)
        .group_by(Entry.kategori_id)
        .subquery()
    )
    query = (
        select(Category, sums.c.amount, Budget.sinir_kurus)
        .outerjoin(sums, sums.c.kategori_id == Category.id)
        .outerjoin(
            Budget,
            (Budget.kategori_id == Category.id)
            & (Budget.ay == ay)
            & (Budget.kullanici_id == uid),
        )
        .where(visible(uid))
        .order_by(sums.c.amount.desc())
    )
    totals = {"gelir": 0, "gider": 0}
    items = []
    for cat, amount, limit in db.execute(query):
        totals[cat.tur] += amount or 0
        if cat.tur == "gider" and (amount or limit):
            items.append(
                {
                    "kategoriId": cat.id,
                    "ad": cat.ad,
                    "harcamaKurus": amount or 0,
                    "sinirKurus": limit,
                }
            )
    return {
        "gelirKurus": totals["gelir"],
        "giderKurus": totals["gider"],
        "netKurus": totals["gelir"] - totals["gider"],
        "kategoriler": items,
    }


app.include_router(management)
dist = Path(__file__).resolve().parents[2] / "istemci" / "dist"
if dist.exists():
    app.mount("/", StaticFiles(directory=dist, html=True), name="web")
