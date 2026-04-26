# WorkKit — AI Productivity Suite

4 AI-powered business tools in one page. Built with React + Vite + Groq API.

---

## 🚀 Deploy in 5 minutes

### 1. Groq API Key al
- groq.com/keys adresine git
- Ücretsiz hesap aç
- API key oluştur

### 2. GitHub'a yükle
- GitHub'da yeni bir repo oluştur (public veya private, fark etmez)
- Bu klasörün içindekilerini o repo'ya at

### 3. Vercel'e deploy et
- vercel.com → "Add New Project"
- GitHub repo'nu seç
- **Environment Variables** bölümüne şunu ekle:
  ```
  VITE_GROQ_API_KEY = (groq.com'dan aldığın key)
  ```
- Deploy!

### 4. Domain bağla (non-media.com.tr)
- Vercel → Project → Settings → Domains
- `non-media.com.tr` yaz → Add
- Domain kayıt firmanın panelinden DNS ayarı yap:
  ```
  Type:  CNAME
  Name:  @
  Value: cname.vercel-dns.com
  ```

### 5. Lemon Squeezy bağla
- lemonsqueezy.com'da hesap aç
- $9/ay abonelik ürünü oluştur
- Ödeme linkini kopyala
- `src/App.jsx` içinde şu satırı bul:
  ```
  href="https://your-lemon-squeezy-link.lemonsqueezy.com"
  ```
  Kendi linkinle değiştir.

---

## 💻 Local geliştirme

```bash
npm install
cp .env.example .env
# .env dosyasına Groq key'ini yaz
npm run dev
```

---

## 🛠 Teknolojiler

- React 18 + Vite
- Groq API (llama-3.3-70b-versatile)
- Lemon Squeezy (ödeme)
- Vercel (hosting)
