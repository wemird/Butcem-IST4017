# Bütçem

KTÜ IST4017 Web Programlama, Proje 5. Hesap bakiyelerini, kategori bazında gelir ve giderleri ve aylık harcama sınırlarını takip eden Türkçe web uygulaması.

## Hızlı açılış

Windows'ta ZIP dosyasını tamamen çıkarın ve **Baslat.cmd** dosyasına çift tıklayın. İlk kurulum için Python 3.12 ve Python Launcher (py), internet bağlantısı ve derleme yoksa Node.js 24 ile npm gerekir. Başlatıcı eksik ortamı kurar, yerel anahtar oluşturur ve boş veritabanına örnek kayıtları ekler. Tarayıcı otomatik açılmazsa terminaldeki yerel adresi kullanın. Pencereyi açık tutun. Durdurmak için Ctrl+C kullanın.

| Rol | Kullanıcı adı | Şifre |
| --- | --- | --- |
| Kullanıcı | deniz | Deniz1234 |
| Yönetici | admin | Yonetim1234 |

Hesaplar yalnız yerel gösterim içindir. Gerçek finansal veri girmeyin. Örnek işlem tarihleri ilk kurulum ayına aittir. Daha sonra açtığınızda ay seçiciden o aya dönebilirsiniz.

## Sıfırdan kurulum

Python 3.12, Node.js 24 LTS (en az 22.12) ve npm 11 kullanın. Windows PowerShell için proje kökünden aşağıdaki komutları çalıştırın.

```powershell
py -3.12 -m venv .venv
.venv\Scripts\python.exe -m pip install -r sunucu/requirements.txt
cd sunucu
if (!(Test-Path .env)) { Copy-Item .env.example .env }
```

`.env` içinde boş SECRET_KEY alanını yalnızca yerel olarak üretilmiş bir anahtarla doldurun. Yeni kurulumda aşağıdaki komut boş alanı otomatik doldurur. DATABASE_URL başlangıçta sqlite:///./butce.db değerindedir.

```powershell
..\.venv\Scripts\python.exe -c "import secrets,pathlib; p=pathlib.Path('.env'); s=p.read_text(); p.write_text(s.replace('SECRET_KEY=\n','SECRET_KEY='+secrets.token_urlsafe(48)+'\n'))"
..\.venv\Scripts\python.exe -m app.tohum
..\.venv\Scripts\python.exe -m uvicorn app.main:app --reload
```

Örnek verileri ilk kayıttan önce yükleyin. Tohum komutu kullanıcı varsa hiçbir kaydı değiştirmez. API belgesi [Swagger UI](http://127.0.0.1:8000/docs) üzerinden açılır. İkinci terminalde proje kökünden devam edin.

```powershell
cd istemci
npm install
npm run dev
```

[Vite arayüzünü açın](http://localhost:5173). Geliştirmede /api, 8000 portuna yönlendirilir. Üretim derlemesini sunmak için npm run build sonrasında FastAPI'yi yeniden başlatın. Baslat.cmd var olan derlemeyi kullanır. Kaynakları değiştirdiğinizde yeniden derleyin.

## Doğrulama

```powershell
cd sunucu
..\.venv\Scripts\python.exe -m pytest -q
cd ../istemci
npx tsc --noEmit
npm run build
```

32 test ayrı bir geçici SQLite dosyasında çalışır. Testlerde Starlette ile AnyIO arasında bir kullanımdan kalkma uyarısı görülebilir. Vite, React Router içindeki use client yönergesini atladığını bildirebilir.

## API özeti

| Yol | İşlem ve kapsam |
| --- | --- |
| POST /auth/kayit, POST /auth/token, GET /auth/ben | JSON ile kayıt, form ile giriş, oturum profili |
| /hesaplar, /islemler, /butceler | GET liste, POST ekleme, /{id} altında GET, PUT ve DELETE. Yalnız sahip |
| /kategoriler | GET ortak ve kişisel, POST kişisel, /{id} altında PUT ve DELETE kişisel |
| GET /raporlar/aylik?ay=2026-12 | Aylık gelir, gider, net, harcama ve sınırlar |
| GET /yonetim/ozet | Yalnız yöneticiye anonim sayılar |
| /yonetim/kategoriler | Yönetici için GET, POST ve /{id} altında PUT, DELETE |

Bütçe listesi ay parametresi alır. İşlem sorgusunda baslangic, bitis, hesapId, kategoriId, tur, sayfa ve boyut kullanılabilir. 201 oluşturma, 204 silme, 401 kimlik, 403 rol, 404 kayıt, 409 çakışma ve 422 doğrulama durumlarını belirtir.

## Sunum ve ek puan

1. Deniz ile giriş yapın. Sayfayı yenileyin. Hesaplar ekranında tüm zamanların bakiyesi, genel bakışta seçili ayın neti gösterilir.
2. Örnek ayda Yeme içme bütçesinin 2.200 / 2.500 TL olduğuna bakın. Cüzdandan 312,50 TL gider ekleyin. Kullanım %100,5 olur. Satıra tıklayarak düzenleyin veya silin.
3. **E3** için sunucu/app/main.py içindeki report fonksiyonunu inceleyin. func.sum ve group_by kullanan alt sorgu, dış birleştirmelerle tek SQL ifadesinde çalışır. Aynı ay ve kategoriye ikinci sınır ekleyin. 409 dönmeli. models.py içinde UniqueConstraint eşzamanlı yazımları da korur.
4. Swagger'da Authorize ile deniz olarak giriş yapın. GET /yonetim/ozet 403 döner. admin ile GET /islemler de 403 döner. Yöneticinin özel kullanıcı verilerine ihtiyacı yoktur.

## Kapsam ve teslim

JWT tarayıcıda localStorage içinde tutulur. Süre üç saattir. Çıkış yerel anahtarı siler. Sunucuda iptal listesi, sürekli oturum yenileme, hız sınırlama, CSV, tekrarlayan işlem veya Docker kurulumu yoktur. Uygulama yerel ders demosu içindir. Hesap silinince bağlı hareketler de silinir. Kategorilerin türü sonradan değiştirilemez.

Rapor.pdf tasarım, test ve YZ beyanını içerir. Demo.mp4 Türkçe sistem sesiyle hazırlanmış ekran görüntülü anlatımdır. Kodun tamamı için OpenAI Codex desteği kullanıldı. Teslim öncesi her ekip üyesi akışları ve kodu incelemelidir. GitHub deposu, gerekiyorsa öğretim üyesine okuma erişimi ve video bağlantısının forma yazılması ayrı teslim adımlarıdır. .env, .venv, node_modules ve veritabanını paylaşmayın.
