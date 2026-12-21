import os, tempfile, secrets
from pathlib import Path
import pytest
from fastapi.testclient import TestClient

tmp = tempfile.TemporaryDirectory(ignore_cleanup_errors=True)
os.environ["DATABASE_URL"] = "sqlite:///" + Path(tmp.name, "test.db").as_posix()
os.environ["SECRET_KEY"] = secrets.token_hex(32)
from app.main import app, engine, Base
from app.tohum import seed

client = TestClient(app)
acc = {"ad": "Kart", "tur": "banka", "acilisKurus": 1000}
cat = {"ad": "Kitap", "tur": "gider"}
month = "2026-11"


def login(name, password):
    res = client.post("/auth/token", data={"username": name, "password": password})
    return {"Authorization": "Bearer " + res.json()["access_token"]}


@pytest.fixture(scope="module", autouse=True)
def setup():
    global a, b, admin, aid, cid, eid, bid, entry, budget
    seed()
    a = login("deniz", "Deniz1234")
    admin = login("admin", "Yonetim1234")
    res = client.post("/auth/kayit", json={"kullaniciAdi": "elif", "sifre": "Elif1234"})
    assert res.status_code == 201 and set(res.json()) == {"id", "kullaniciAdi", "rol"}
    b = login("elif", "Elif1234")
    aid = client.post("/hesaplar", json=acc, headers=b).json()["id"]
    cid = client.post("/kategoriler", json=cat, headers=b).json()["id"]
    entry = dict(hesapId=aid, kategoriId=cid, tutarKurus=1250, tarih=month + "-02")
    eid = client.post("/islemler", json=entry, headers=b).json()["id"]
    budget = dict(kategoriId=cid, sinirKurus=2000, ay=month)
    bid = client.post("/butceler", json=budget, headers=b).json()["id"]
    yield
    engine.dispose()
    tmp.cleanup()


@pytest.mark.parametrize(
    "route", ["hesaplar", "islemler", "butceler", "kategoriler", "yonetim/ozet"]
)
def test_auth(route):
    assert client.get("/" + route).status_code == 401


@pytest.mark.parametrize(
    "route",
    [
        "hesaplar",
        "islemler",
        "kategoriler",
        "butceler?ay=2026-11",
        "raporlar/aylik?ay=2026-11",
    ],
)
def test_admin_privacy(route):
    assert client.get("/" + route, headers=admin).status_code == 403


@pytest.mark.parametrize("method", ["GET", "PUT", "DELETE"])
@pytest.mark.parametrize("route", ["hesaplar", "islemler", "butceler", "kategoriler"])
def test_owner(route, method):
    key, data = {
        "hesaplar": (aid, acc),
        "islemler": (eid, entry),
        "butceler": (bid, budget),
        "kategoriler": (cid, cat),
    }[route]
    if route == "kategoriler" and method == "GET":
        assert cid not in [
            c["id"] for c in client.get("/kategoriler", headers=a).json()
        ]
    else:
        assert (
            client.request(
                method,
                f"/{route}/{key}",
                headers=a,
                json=data if method == "PUT" else None,
            ).status_code
            == 404
        )


def test_foreign_keys():
    assert client.post("/islemler", headers=a, json=entry).status_code == 404
    own = client.get("/hesaplar", headers=a).json()[0]["id"]
    assert (
        client.post("/islemler", headers=a, json=dict(entry, hesapId=own)).status_code
        == 404
    )
    assert client.post("/butceler", headers=a, json=budget).status_code == 404


def test_role():
    assert client.get("/yonetim/ozet", headers=b).status_code == 403
    assert set(client.get("/yonetim/ozet", headers=admin).json()) == {
        "kullaniciSayisi",
        "kategoriSayisi",
    }
    assert client.post("/yonetim/kategoriler", headers=a, json=cat).status_code == 403


@pytest.mark.parametrize("value", [0, -1, 1.25, "12,50"])
def test_money(value):
    assert (
        client.post(
            "/islemler", headers=b, json=dict(entry, tutarKurus=value)
        ).status_code
        == 422
    )


def test_duplicate():
    assert client.post("/butceler", headers=b, json=budget).status_code == 409


def test_report():
    r = client.get("/raporlar/aylik?ay=" + month, headers=b).json()
    assert r["netKurus"] == -1250 and r["kategoriler"][0]["sinirKurus"] == 2000
    assert client.get(f"/hesaplar/{aid}", headers=b).json()["bakiyeKurus"] == -250
    assert client.get("/raporlar/aylik?ay=2026-13", headers=b).status_code == 422


def test_filters():
    assert client.get("/islemler?boyut=1", headers=a).headers["X-Has-Next"] == "1"
    assert client.get("/islemler?boyut=1", headers=b).headers["X-Has-Next"] == "0"
    assert client.get("/islemler?tur=gelir", headers=b).json() == []
    assert client.get("/islemler?sayfa=2&boyut=1", headers=b).json() == []
    assert client.get(f"/islemler?hesapId={aid}", headers=a).status_code == 404
    assert client.get("/islemler?baslangic=2026-11-03", headers=b).json() == []


def test_cascade():
    key = client.post("/hesaplar", headers=b, json=acc).json()["id"]
    item = client.post("/islemler", headers=b, json=dict(entry, hesapId=key)).json()[
        "id"
    ]
    assert client.delete(f"/hesaplar/{key}", headers=b).status_code == 204
    assert client.get(f"/islemler/{item}", headers=b).status_code == 404
