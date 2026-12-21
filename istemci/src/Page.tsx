import { useState } from "react";
import { Link, useSearchParams } from "react-router";
import {
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  Plus,
  ArrowRight,
  ArrowDownLeft,
  ArrowUpRight,
  Wallet,
  ShoppingCart,
  Utensils,
  Bus,
  Receipt,
  Popcorn,
  Tags,
  Landmark,
  Coins,
  CreditCard,
  Pencil,
  BriefcaseBusiness,
  House,
  HeartPulse,
  ShoppingBag,
} from "lucide-react";
import {
  api,
  useData,
  localDate,
  labelDate,
  money,
  type Account,
  type Budget,
  type Category,
  type Entry,
  type Editor,
  type Resource,
  type Report,
  type Part,
} from "./api";
import Edit, { names } from "./Editor";
const palette = [
  "#5064ef",
  "#ff9951",
  "#18b69a",
  "#a278ef",
  "#ed709c",
  "#57adde",
];
const icons: Record<string, typeof Tags> = {
  Market: ShoppingCart,
  "Yeme içme": Utensils,
  Ulaşım: Bus,
  Eğlence: Popcorn,
  Faturalar: Receipt,
  Maaş: BriefcaseBusiness,
  Kira: House,
  Sağlık: HeartPulse,
  Alışveriş: ShoppingBag,
  banka: Landmark,
  nakit: Coins,
  kredi: CreditCard,
};
function Badge({ name, idx = 0 }: { name: string; idx?: number }) {
  const Icon = icons[name] || Tags;
  const color = palette[idx % palette.length];
  return (
    <i style={{ color, background: color + "18" }}>
      <Icon />
    </i>
  );
}
function Empty({ text = "Bu dönemde kayıt yok." }: { text?: string }) {
  return <div className="empty">{text}</div>;
}
function Cards({ report: r }: { report: Report }) {
  return (
    <div className="cards">
      {[r.netKurus, r.gelirKurus, r.giderKurus].map((n, i) => {
        const Icon = [Wallet, ArrowDownLeft, ArrowUpRight][i];
        return (
          <section key={i} className={"metric m" + i}>
            <div>
              <i>
                <Icon />
              </i>
              {["Aylık net", "Toplam gelir", "Toplam gider"][i]}
            </div>
            <strong>{money(n)}</strong>
            <svg className="wave" viewBox="0 0 180 120" aria-hidden="true">
              {Array.from({ length: 18 }, (_, j) => (
                <path
                  key={j}
                  d={`M 0 ${129 + j * 2} C 55 ${30 + j * 5} 110 ${150 - j * 4} 190 ${5 + j * 5}`}
                />
              ))}
            </svg>
          </section>
        );
      })}
    </div>
  );
}
function Donut({ report: r }: { report: Report }) {
  let start = 0;
  const parts = r.kategoriler.filter((c) => c.harcamaKurus);
  const shown =
    parts.length > 5
      ? [
          ...parts.slice(0, 4),
          {
            ad: "Diğer",
            harcamaKurus: parts
              .slice(4)
              .reduce((sum, c) => sum + c.harcamaKurus, 0),
          },
        ]
      : parts;
  return (
    <section>
      <h2>Harcama dağılımı</h2>
      {!parts.length ? (
        <Empty />
      ) : (
        <div className="chart">
          <div className="donut">
            <svg viewBox="0 0 120 120" aria-hidden="true">
              {shown.map((c, i) => {
                const length = (c.harcamaKurus / r.giderKurus) * 100;
                const offset = start;
                start += length;
                return (
                  <circle
                    key={i}
                    cx="60"
                    cy="60"
                    r="51"
                    pathLength="100"
                    stroke={palette[i]}
                    strokeWidth="14"
                    fill="none"
                    strokeDasharray={
                      Math.max(
                        0.02,
                        length -
                          (shown.length > 1 ? Math.min(length / 2, 0.65) : 0),
                      ) + " 100"
                    }
                    strokeDashoffset={-offset}
                  />
                );
              })}
            </svg>
            <div>
              <span>Toplam</span>
              <b>{money(r.giderKurus)}</b>
            </div>
          </div>
          <div className="legend">
            {shown.map((c, i) => (
              <div key={i} title={money(c.harcamaKurus)}>
                <em style={{ background: palette[i] }} />
                {c.ad}
                <b>
                  %
                  {((100 * c.harcamaKurus) / r.giderKurus).toLocaleString(
                    "tr",
                    { maximumFractionDigits: 1 },
                  )}
                </b>
              </div>
            ))}
          </div>
        </div>
      )}
    </section>
  );
}
function Bar({ item: c, idx }: { item: Part; idx: number }) {
  const pct = (c.harcamaKurus / c.sinirKurus!) * 100;
  const color = pct > 100 ? "#db3e5d" : pct > 80 ? "#ef8b2c" : "#5265eb";
  return (
    <div className="bar">
      <Badge name={c.ad} idx={idx} />
      <div>
        <div className="between">
          <strong>{c.ad}</strong>
          <span>
            {money(c.harcamaKurus)} / {money(c.sinirKurus!)}
          </span>
        </div>
        <div className="track">
          <div style={{ width: Math.min(100, pct) + "%", background: color }} />
        </div>
      </div>
      <b style={{ color }}>
        %{pct.toLocaleString("tr-TR", { maximumFractionDigits: 1 })}
      </b>
    </div>
  );
}
function Filters({
  accounts,
  cats,
}: {
  accounts: Account[];
  cats: Category[];
}) {
  const [params, set] = useSearchParams();
  function bind(key: string) {
    return {
      value: params.get(key) || "",
      onChange: (e: { target: { value: string } }) => {
        if (e.target.value) params.set(key, e.target.value);
        else params.delete(key);
        params.delete("sayfa");
        set(params);
      },
    };
  }
  return (
    <section className="filters">
      <label>
        Başlangıç
        <input type="date" {...bind("baslangic")} />
      </label>
      <label>
        Bitiş
        <input type="date" {...bind("bitis")} />
      </label>
      <label>
        Hesap
        <select {...bind("hesapId")}>
          <option value="">Tümü</option>
          {accounts.map((a) => (
            <option key={a.id} value={a.id}>
              {a.ad}
            </option>
          ))}
        </select>
      </label>
      <label>
        Kategori
        <select {...bind("kategoriId")}>
          <option value="">Tümü</option>
          {cats.map((c) => (
            <option key={c.id} value={c.id}>
              {c.ad}
            </option>
          ))}
        </select>
      </label>
      <label>
        Tür
        <select {...bind("tur")}>
          <option value="">Tümü</option>
          <option value="gelir">Gelir</option>
          <option value="gider">Gider</option>
        </select>
      </label>
      <button onClick={() => set({})}>Temizle</button>
    </section>
  );
}

export default function Page({ path, title }: { path: string; title: string }) {
  const home = path === "/",
    admin = path === "/yonetim",
    transactions = path === "/islemler",
    budget = path === "/butceler";
  const type: Resource = home
    ? "islemler"
    : admin
      ? "kategoriler"
      : (path.slice(1) as Resource);
  const [params, set] = useSearchParams();
  const month = /^[1-9]\d{3}-(0[1-9]|1[0-2])$/.test(params.get("ay") || "")
    ? params.get("ay")!
    : localDate().slice(0, 7);
  const day = new Date(month + "-01T12:00");
  const shift = (n: number) =>
    localDate(new Date(day.getFullYear(), day.getMonth() + n, 1)).slice(0, 7);
  const range =
    "baslangic=" +
    month +
    "-01&bitis=" +
    localDate(new Date(day.getFullYear(), day.getMonth() + 1, 0));
  const [editor, edit] = useState<Editor>(),
    [version, refresh] = useState(0);
  const page = Number(params.get("sayfa") || 1);
  function turn(n: number) {
    params.set("sayfa", String(n));
    set(params);
  }
  const { data, error } = useData(
    async () => {
      let hasNext = false;
      const [accounts, cats, entries, budgets, report, stats] =
        await Promise.all([
          admin ? [] : api<Account[]>("hesaplar"),
          api<Category[]>((admin ? "yonetim/" : "") + "kategoriler"),
          home || transactions
            ? api<Entry[]>(
                "islemler?" + (home ? range + "&boyut=5" : params.toString()),
                "GET",
                undefined,
                (headers) => {
                  hasNext = headers.get("X-Has-Next") === "1";
                },
              )
            : [],
          budget ? api<Budget[]>("butceler?ay=" + month) : [],
          home || budget ? api<Report>("raporlar/aylik?ay=" + month) : null,
          admin
            ? api<{ kullaniciSayisi: number; kategoriSayisi: number }>(
                "yonetim/ozet",
              )
            : null,
        ]);
      return { accounts, cats, entries, budgets, report, stats, hasNext };
    },
    params.toString() + "#" + version,
  );
  const limits = data?.report?.kategoriler.filter((c) => c.sinirKurus) || [];
  return (
    <>
      <header>
        <h1>{title}</h1>
        <div className="actions">
          {(home || budget) && (
            <div className="month">
              <button title="Önceki ay" onClick={() => set({ ay: shift(-1) })}>
                <ChevronLeft />
              </button>
              <label>
                <CalendarDays />
                {day.toLocaleDateString("tr", {
                  month: "long",
                  year: "numeric",
                })}
                <input
                  aria-label="Ay seç"
                  type="month"
                  value={month}
                  onClick={(e) => e.currentTarget.showPicker?.()}
                  onChange={(e) =>
                    e.target.value && set({ ay: e.target.value })
                  }
                />
              </label>
              <button title="Sonraki ay" onClick={() => set({ ay: shift(1) })}>
                <ChevronRight />
              </button>
            </div>
          )}
          <button
            disabled={!data}
            className="primary"
            onClick={() => edit({ type })}
          >
            <Plus />
            {names[type]} ekle
          </button>
        </div>
      </header>
      {error ? (
        <section role="alert">
          {error} <button onClick={() => set({})}>Sıfırla</button>
        </section>
      ) : !data ? (
        <Empty text="Yükleniyor…" />
      ) : (
        <>
          {editor && (
            <Edit
              editor={editor}
              accounts={data.accounts}
              cats={data.cats}
              month={month}
              close={() => edit(undefined)}
              saved={() => {
                edit(undefined);
                refresh(version + 1);
              }}
            />
          )}
          {home && data.report && (
            <>
              <Cards report={data.report} />
              <div className="split">
                <Donut report={data.report} />
                <section>
                  <div className="between">
                    <h2>Bütçe durumu</h2>
                    <Link to={"/butceler?ay=" + month}>
                      Tümü <ArrowRight />
                    </Link>
                  </div>
                  {limits.length ? (
                    limits
                      .slice(0, 4)
                      .map((c) => (
                        <Bar
                          key={c.kategoriId}
                          item={c}
                          idx={data.report!.kategoriler.indexOf(c)}
                        />
                      ))
                  ) : (
                    <Empty text="Bu ay için bütçe eklemedin." />
                  )}
                </section>
              </div>
            </>
          )}
          {transactions && (
            <Filters accounts={data.accounts} cats={data.cats} />
          )}
          {(home || transactions) && (
            <section className="history">
              <div className="between">
                <h2>{home ? "Son işlemler" : "İşlem listesi"}</h2>
                {home && (
                  <Link to={"/islemler?" + range}>
                    Tümünü gör <ArrowRight />
                  </Link>
                )}
              </div>
              {!data.entries.length ? (
                <Empty />
              ) : (
                <>
                  <div className="line head">
                    <span>Açıklama</span>
                    <span>Kategori</span>
                    <span>Hesap</span>
                    <span>Tarih</span>
                    <span>Tutar</span>
                  </div>
                  {data.entries.map((e) => {
                    const c = data.cats.find((c) => c.id === e.kategoriId)!;
                    const income = c.tur === "gelir";
                    return (
                      <button
                        key={e.id}
                        className="line"
                        title="İşlemi düzenle"
                        onClick={() => edit({ type, row: e })}
                      >
                        <strong>
                          <Badge
                            name={c.ad}
                            idx={Math.max(
                              0,
                              data.report?.kategoriler.findIndex(
                                (k) => k.kategoriId === c.id,
                              ) ?? c.id % 5,
                            )}
                          />
                          {e.aciklama || c.ad}
                        </strong>
                        <span>{c.ad}</span>
                        <span>
                          {data.accounts.find((a) => a.id === e.hesapId)?.ad}
                        </span>
                        <span>{labelDate(e.tarih)}</span>
                        <b className={income ? "green" : "red"}>
                          {income ? "+" : "−"}
                          {money(e.tutarKurus)}
                        </b>
                      </button>
                    );
                  })}
                </>
              )}
              {transactions && (
                <div className="between pager">
                  <button disabled={page <= 1} onClick={() => turn(page - 1)}>
                    Önceki
                  </button>
                  {page}. sayfa
                  <button
                    disabled={!data.hasNext}
                    onClick={() => turn(page + 1)}
                  >
                    Sonraki
                  </button>
                </div>
              )}
            </section>
          )}
          {budget && (
            <section>
              <h2>Aylık sınırlar</h2>
              {limits.length ? (
                limits.map((c, i) => (
                  <button
                    key={c.kategoriId}
                    className="row"
                    onClick={() =>
                      edit({
                        type,
                        row: data.budgets.find(
                          (b) => b.kategoriId === c.kategoriId,
                        ),
                      })
                    }
                  >
                    <Bar item={c} idx={i} />
                    <Pencil />
                  </button>
                ))
              ) : (
                <Empty text="İlk bütçeni ekleyerek bir harcama sınırı belirle." />
              )}
            </section>
          )}
          {type === "hesaplar" && (
            <>
              <section>
                <span>Toplam bakiye</span>
                <h1>
                  {money(data.accounts.reduce((n, a) => n + a.bakiyeKurus, 0))}
                </h1>
              </section>
              <div className="grid">
                {data.accounts.map((a, i) => (
                  <button
                    className="tile"
                    key={a.id}
                    onClick={() => edit({ type, row: a })}
                  >
                    <div className="between">
                      <Badge name={a.tur} idx={i} />
                      <Pencil />
                    </div>
                    <h2>{a.ad}</h2>
                    <span>
                      {a.tur} · Açılış {money(a.acilisKurus)}
                    </span>
                    <h2>{money(a.bakiyeKurus)}</h2>
                  </button>
                ))}
              </div>
              {!data.accounts.length && <Empty text="İlk hesabını ekle." />}
            </>
          )}
          {admin && data.stats && (
            <section>
              Toplam kullanıcı <b>{data.stats.kullaniciSayisi}</b> · Varsayılan
              kategori <b>{data.stats.kategoriSayisi}</b>
            </section>
          )}
          {type === "kategoriler" && (
            <div className="split">
              {["gider", "gelir"].map((kind) => (
                <section key={kind}>
                  <h2>{kind === "gelir" ? "Gelir" : "Gider"} kategorileri</h2>
                  {data.cats
                    .filter((c) => c.tur === kind)
                    .map((c, i) => (
                      <button
                        disabled={!admin && !c.kullaniciId}
                        className="row"
                        key={c.id}
                        onClick={() => edit({ type, row: c })}
                      >
                        <Badge name={c.ad} idx={i} />
                        {c.ad}
                        {admin || c.kullaniciId ? (
                          <Pencil />
                        ) : (
                          <span>Varsayılan</span>
                        )}
                      </button>
                    ))}
                  {!data.cats.some((c) => c.tur === kind) && (
                    <Empty text="Kategori yok." />
                  )}
                </section>
              ))}
            </div>
          )}
        </>
      )}
    </>
  );
}
