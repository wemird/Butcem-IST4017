from datetime import date, timedelta
from sqlalchemy import select
from .models import Base, engine, Session, User, Category, Account, Entry, Budget
from .auth import password_hash


def seed():
    Base.metadata.create_all(engine)
    with Session() as db:
        if db.scalar(select(User.id).limit(1)):
            print("Veritabanı dolu, örnek veriler atlandı.")
            return
        user = User(kullanici_adi="deniz", sifre_ozeti=password_hash("Deniz1234"))
        db.add_all(
            [
                user,
                User(
                    kullanici_adi="admin",
                    sifre_ozeti=password_hash("Yonetim1234"),
                    rol="yonetici",
                ),
            ]
        )
        db.flush()
        cats = {
            name: Category(
                ad=name,
                tur="gelir" if name in ("Maaş", "Burs", "Ek gelir") else "gider",
            )
            for name in [
                "Market",
                "Ulaşım",
                "Yeme içme",
                "Faturalar",
                "Eğlence",
                "Kira",
                "Sağlık",
                "Alışveriş",
                "Maaş",
                "Burs",
                "Ek gelir",
            ]
        }
        accounts = [
            Account(ad=name, tur=kind, acilis_kurus=start, kullanici_id=user.id)
            for name, kind, start in [
                ("Banka hesabı", "banka", 500000),
                ("Cüzdan", "nakit", 80000),
                ("Kredi kartı", "kredi", 0),
            ]
        ]
        db.add_all([*cats.values(), *accounts])
        db.flush()
        today = date.today()
        for offset, name, price, note, account in [
            (
                20,
                "Maaş",
                28500,
                "Aralık maaşı" if today.month == 12 else "Aylık maaş",
                0,
            ),
            (18, "Market", 2200, "Haftalık alışveriş", 0),
            (16, "Ulaşım", 1100, "Ulaşım kartı", 0),
            (14, "Yeme içme", 1550, "Akşam yemeği", 2),
            (12, "Eğlence", 900, "Konser bileti", 2),
            (10, "Faturalar", 1250, "Elektrik ve su", 0),
            (8, "Burs", 3000, "Öğrenim bursu", 0),
            (6, "Market", 1350, "Ev alışverişi", 0),
            (4, "Ulaşım", 750, "Akaryakıt", 2),
            (3, "Yeme içme", 650, "Öğle yemeği", 1),
            (2, "Ek gelir", 1500, "Özel ders", 0),
            (1, "Ulaşım", 250, "Otobüs kartı", 0),
            (0, "Market", 650.50, "Migros alışverişi", 2),
        ]:
            db.add(
                Entry(
                    kullanici_id=user.id,
                    hesap_id=accounts[account].id,
                    kategori_id=cats[name].id,
                    tarih=today.replace(day=max(1, today.day - offset)),
                    aciklama=note,
                    tutar_kurus=round(price * 100),
                )
            )
        for name, limit in [
            ("Market", 6000),
            ("Yeme içme", 2500),
            ("Ulaşım", 3000),
            ("Faturalar", 2000),
            ("Eğlence", 1500),
        ]:
            db.add(
                Budget(
                    kullanici_id=user.id,
                    kategori_id=cats[name].id,
                    ay=today.strftime("%Y-%m"),
                    sinir_kurus=limit * 100,
                )
            )
        db.commit()


if __name__ == "__main__":
    seed()
