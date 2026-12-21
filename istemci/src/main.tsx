import { useState, useEffect } from "react";
import { createRoot } from "react-dom/client";
import {
  HashRouter,
  Routes,
  Route,
  NavLink,
  Navigate,
  Link,
  useNavigate,
  Outlet,
} from "react-router";
import {
  LayoutDashboard,
  Wallet,
  ArrowLeftRight,
  Tags,
  ChartPie,
  ShieldCheck,
  LogOut,
  ArrowRight,
  WalletMinimal,
  Eye,
  EyeOff,
} from "lucide-react";
import { api, Session, useSession, type Profile } from "./api";
import Page from "./Page";
import "@fontsource-variable/manrope";
import "./style.css";

const userMenu = [
  ["/", "Genel bakış", LayoutDashboard],
  ["/islemler", "İşlemler", ArrowLeftRight],
  ["/hesaplar", "Hesaplar", Wallet],
  ["/butceler", "Bütçeler", ChartPie],
  ["/kategoriler", "Kategoriler", Tags],
] as const;
const adminMenu = [["/yonetim", "Yönetim", ShieldCheck]] as const;
function Logo() {
  return (
    <div className="logo">
      <i>
        <WalletMinimal size={23} />
      </i>
      Bütçem
    </div>
  );
}
function Layout() {
  const { profile, logout } = useSession();
  const admin = profile.rol === "yonetici";
  return (
    <div className="shell">
      <aside>
        <Logo />
        <small>MENÜ</small>
        <nav>
          {(admin ? adminMenu : userMenu).map(([path, label, Icon]) => (
            <NavLink key={path} to={path}>
              <Icon />
              {label}
            </NavLink>
          ))}
        </nav>
        <footer>
          <i>{profile.kullaniciAdi[0].toLocaleUpperCase("tr")}</i>
          <div>
            <strong>{profile.kullaniciAdi}</strong>
            <span>{admin ? "Yönetici" : "Kişisel hesap"}</span>
          </div>
          <button className="icon" title="Çıkış yap" onClick={logout}>
            <LogOut />
          </button>
        </footer>
      </aside>
      <main>
        <Outlet />
      </main>
    </div>
  );
}

function Auth({
  register = false,
  done,
}: {
  register?: boolean;
  done: (u: Profile) => void;
}) {
  const [name, setName] = useState(""),
    [password, setPassword] = useState(""),
    [error, setError] = useState(""),
    [show, setShow] = useState(false),
    [busy, setBusy] = useState(false);
  async function submit(username = name, pwd = password) {
    setBusy(true);
    setError("");
    try {
      if (register)
        await api("auth/kayit", "POST", { kullaniciAdi: username, sifre: pwd });
      const result = await api<{ access_token: string }>(
        "auth/token",
        "POST",
        new URLSearchParams({ username, password: pwd }),
      );
      localStorage.setItem("token", result.access_token);
      done(await api<Profile>("auth/ben"));
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="login">
      <section className="pitch">
        <Logo />
        <div>
          <h1>
            Paranın nereye
            <br />
            gittiğini gör.
          </h1>
          <p>
            Gelirini, harcamalarını ve aylık hedeflerini tek ekrandan takip et.
          </p>
        </div>
        <div className="sample">
          <span>Örnek bütçe · Market</span>
          <h2>
            ₺4.200 <span>/ ₺6.000</span>
          </h2>
          <div className="track">
            <div style={{ width: "70%" }} />
          </div>
          <span>%70 kullanıldı</span>
        </div>
      </section>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          submit();
        }}
      >
        <Logo />
        <h1>{register ? "Hesap oluştur" : "Tekrar hoş geldin"}</h1>
        <p>
          {register
            ? "Bütçeni takip etmeye başla."
            : "Devam etmek için hesabına giriş yap."}
        </p>
        <label>
          Kullanıcı adı
          <input
            required
            minLength={3}
            maxLength={32}
            autoComplete="username"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder={register ? "En az 3 karakter" : "Kullanıcı adın"}
          />
        </label>
        <label>
          Şifre
          <div className="password">
            <input
              type={show ? "text" : "password"}
              autoComplete={register ? "new-password" : "current-password"}
              required
              minLength={8}
              maxLength={72}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="En az 8 karakter"
            />
            <button
              type="button"
              className="icon"
              title="Şifreyi göster / gizle"
              onClick={() => setShow(!show)}
            >
              {show ? <EyeOff /> : <Eye />}
            </button>
          </div>
        </label>
        {error && <p role="alert">{error}</p>}
        <button className="primary" disabled={busy}>
          {register ? "Kayıt ol" : "Giriş yap"}
          <ArrowRight />
        </button>
        <center>
          {register ? "Zaten hesabın var mı?" : "Hesabın yok mu?"}{" "}
          <Link to={register ? "/giris" : "/kayit"}>
            {register ? "Giriş yap" : "Kayıt ol"}
          </Link>
        </center>
        {!register && (
          <button
            type="button"
            disabled={busy}
            onClick={() => submit("deniz", "Deniz1234")}
          >
            Demo hesabını dene
          </button>
        )}
      </form>
    </div>
  );
}

function App() {
  const [user, set] = useState<Profile | null>(null),
    [waiting, wait] = useState(!!localStorage.getItem("token"));
  const navigate = useNavigate();
  function logout() {
    localStorage.removeItem("token");
    set(null);
    navigate("/giris", { replace: true });
  }
  useEffect(() => {
    window.addEventListener("expired", logout);
    if (waiting)
      api<Profile>("auth/ben")
        .then(set)
        .catch(logout)
        .finally(() => wait(false));
    return () => window.removeEventListener("expired", logout);
  }, []);
  if (waiting) return <p>Oturum yükleniyor…</p>;
  const admin = user?.rol === "yonetici";
  return (
    <Session.Provider value={user ? { profile: user, logout } : null}>
      <Routes>
        {user ? (
          <Route element={<Layout />}>
            {(admin ? adminMenu : userMenu).map(([path, title]) => (
              <Route
                key={path}
                path={path}
                element={<Page key={path} path={path} title={title} />}
              />
            ))}
          </Route>
        ) : (
          <>
            <Route path="/giris" element={<Auth key="login" done={set} />} />
            <Route
              path="/kayit"
              element={<Auth key="register" register done={set} />}
            />
          </>
        )}
        <Route
          path="*"
          element={
            <Navigate
              replace
              to={!user ? "/giris" : admin ? "/yonetim" : "/"}
            />
          }
        />
      </Routes>
    </Session.Provider>
  );
}
createRoot(document.getElementById("root")!).render(
  <HashRouter>
    <App />
  </HashRouter>,
);
