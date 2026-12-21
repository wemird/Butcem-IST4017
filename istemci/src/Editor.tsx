import { useEffect, useRef, useState } from "react";
import { X, Trash2 } from "lucide-react";
import { Link } from "react-router";
import {
  type Editor,
  type Account,
  type Category,
  useSession,
  amount,
  cents,
  localDate,
  api,
} from "./api";
export const names = {
  hesaplar: "Hesap",
  kategoriler: "Kategori",
  butceler: "Bütçe",
  islemler: "İşlem",
};
type Props = {
  editor: Editor;
  accounts: Account[];
  cats: Category[];
  month: string;
  close: () => void;
  saved: () => void;
};
export default function Edit({
  editor: { type, row },
  accounts,
  cats,
  month,
  close,
  saved,
}: Props) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    ref.current?.showModal();
  }, []);
  const account = type === "hesaplar",
    category = type === "kategoriler",
    entry = type === "islemler",
    budget = type === "butceler";
  const initialCat =
    row && "kategoriId" in row
      ? cats.find((c) => c.id === row.kategoriId)
      : undefined;
  const [kind, setKind] = useState(
    row && "tur" in row
      ? row.tur
      : account
        ? "banka"
        : initialCat?.tur || "gider",
  );
  const [name, setName] = useState(row && "ad" in row ? row.ad : "");
  const [price, setPrice] = useState(
    row && "acilisKurus" in row
      ? amount(row.acilisKurus)
      : row && "tutarKurus" in row
        ? amount(row.tutarKurus)
        : row && "sinirKurus" in row
          ? amount(row.sinirKurus)
          : account
            ? "0"
            : "",
  );
  const [note, setNote] = useState(
    row && "aciklama" in row ? row.aciklama : "",
  );
  const [date, setDate] = useState(
    row && "tarih" in row
      ? row.tarih
      : month === localDate().slice(0, 7)
        ? localDate()
        : month + "-01",
  );
  const [ay, setMonth] = useState(month);
  const [aid, setAid] = useState(
    row && "hesapId" in row ? row.hesapId : accounts[0]?.id,
  );
  const [cid, setCid] = useState(initialCat?.id || 0);
  const [error, setError] = useState(""),
    [busy, setBusy] = useState(false);
  const prefix = useSession().profile.rol === "yonetici" ? "yonetim/" : "";
  const path = prefix + type + (row ? "/" + row.id : "");
  async function submit(del = false) {
    if (
      del &&
      !confirm(
        account ? "Hesap ve tüm işlemleri silinsin mi?" : "Kayıt silinsin mi?",
      )
    )
      return;
    setBusy(true);
    try {
      if (del) await api(path, "DELETE");
      else {
        const value = category ? 0 : cents(price);
        if (!category && !account && value <= 0)
          throw Error("Tutar sıfırdan büyük olmalı.");
        if (!entry && !budget && !name.trim())
          throw Error("Ad alanı boş bırakılamaz.");
        const data = entry
          ? {
              hesapId: aid,
              kategoriId: cid,
              tutarKurus: value,
              tarih: date,
              aciklama: note.trim(),
            }
          : budget
            ? { kategoriId: cid, sinirKurus: value, ay }
            : {
                ad: name.trim(),
                tur: kind,
                ...(account ? { acilisKurus: value } : {}),
              };
        await api(path, row ? "PUT" : "POST", data);
      }
      saved();
    } catch (e) {
      setError((e as Error).message);
      setBusy(false);
    }
  }
  return (
    <dialog ref={ref} aria-label={names[type]} onCancel={close}>
      <div className="between">
        <h2>
          {names[type]} {row ? "düzenle" : "ekle"}
        </h2>
        <button className="icon" title="Kapat" onClick={close}>
          <X />
        </button>
      </div>
      {entry && !accounts.length ? (
        <p>
          İşlem eklemek için önce <Link to="/hesaplar">hesap oluştur</Link>.
        </p>
      ) : (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            submit();
          }}
        >
          {!budget && !account && (
            <div className="tabs">
              {["gider", "gelir"].map((k) => (
                <button
                  key={k}
                  type="button"
                  disabled={category && !!row}
                  aria-pressed={kind === k}
                  onClick={() => {
                    setKind(k);
                    setCid(0);
                  }}
                >
                  {k === "gelir" ? "Gelir" : "Gider"}
                </button>
              ))}
            </div>
          )}
          {(category || account) && (
            <label>
              Ad
              <input
                required
                maxLength={40}
                value={name}
                onChange={(e) => setName(e.target.value)}
              />
            </label>
          )}
          {account && (
            <label>
              Hesap türü
              <select value={kind} onChange={(e) => setKind(e.target.value)}>
                <option value="banka">Banka</option>
                <option value="nakit">Nakit</option>
                <option value="kredi">Kredi</option>
              </select>
            </label>
          )}
          {!category && (
            <label>
              {account ? "Açılış bakiyesi" : budget ? "Aylık sınır" : "Tutar"}{" "}
              (₺)
              <input
                inputMode="decimal"
                required
                value={price}
                onChange={(e) => setPrice(e.target.value)}
                placeholder="0,00"
              />
            </label>
          )}
          {entry && (
            <label>
              Hesap
              <select value={aid} onChange={(e) => setAid(+e.target.value)}>
                {accounts.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.ad}
                  </option>
                ))}
              </select>
            </label>
          )}
          {(entry || budget) && (
            <label>
              Kategori
              <select
                required
                value={cid || ""}
                onChange={(e) => setCid(+e.target.value)}
              >
                <option value="">Kategori seç</option>
                {cats
                  .filter((c) => c.tur === kind)
                  .map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.ad}
                    </option>
                  ))}
              </select>
              {!cats.some((c) => c.tur === kind) && (
                <Link to="/kategoriler">Kategori oluştur</Link>
              )}
            </label>
          )}
          {budget && (
            <label>
              Ay
              <input
                type="month"
                required
                value={ay}
                onChange={(e) => setMonth(e.target.value)}
              />
            </label>
          )}
          {entry && (
            <>
              <label>
                Tarih
                <input
                  type="date"
                  required
                  value={date}
                  onChange={(e) => setDate(e.target.value)}
                />
              </label>
              <label>
                Açıklama
                <input
                  value={note}
                  maxLength={160}
                  placeholder="İsteğe bağlı"
                  onChange={(e) => setNote(e.target.value)}
                />
              </label>
            </>
          )}
          {error && <div role="alert">{error}</div>}
          <div className="between">
            {row && (
              <button
                type="button"
                className="red"
                disabled={busy}
                onClick={() => submit(true)}
              >
                <Trash2 />
                Sil
              </button>
            )}
            <button className="primary" disabled={busy}>
              Kaydet
            </button>
          </div>
        </form>
      )}
    </dialog>
  );
}
