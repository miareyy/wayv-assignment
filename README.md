# Wayv Match

AI-powered influencer-campaign matching platform with personalized brief generation.

---

## Setup

### 1. Install dependencies

```bash
npm install
```

### 2. Generate Prisma Client

```bash
npx prisma generate
```

### 3. Configure `.env`

Copy `.env.example` to `.env` and fill in:

```env
DATABASE_URL="postgresql://..."
DIRECT_URL="postgresql://..."

# CodeFast (default)
CODEFAST_API_URL="https://codex.codefast.app/v1/responses"
CODEFAST_API_KEY=""

# OpenAI (optional)
OPENAI_API_URL="https://api.openai.com/v1/chat/completions"
OPENAI_API_KEY=""
```

> Both providers are supported. Select the active one from the **Settings** panel in the app.

### 4. Push database schema

```bash
npx prisma db push
```

### 5. Seed data

```bash
npx prisma db seed
```

### 6. Run

```bash
npm run dev
```

Open `http://localhost:3000`

---

## Campaign Matching Engine

`getMatchedCreators` tRPC procedure scores all creators and returns the **Top 20** for a given campaign.

### Scoring Weights

| Component | Max | Description |
|---|---|---|
| `nicheMatch` | 25 | Overlap between campaign and creator niches |
| `audienceCountryMatch` | 20 | Target country (10) + Gender ratio (5) + Age range (5) |
| `engagementWeight` | 15 | `min(1, engagementRate / 0.10) * 15` |
| `watchTime` | 10 | `min(1, avgWatchTime / minAvgWatchTime) * 10` |
| `followerRangeFit` | 15 | Fit within budget range; linear decay if outside |
| `hookMatch` | 15 | Full score if creator's primary hook type matches campaign preference |
| `brandSafetyPenalty` | -20 / hit | -20 per overlap between `brandSafetyFlags` and `doNotUseWords` |

`totalScore` is clamped to `[0, 100]`.

### Example Response

```json
{
  "creatorId": "cr_012",
  "totalScore": 62,
  "scoreBreakdown": {
    "nicheMatch": 25.0,
    "audienceCountryMatch": 20.0,
    "engagementWeight": 13.0,
    "watchTime": 8.5,
    "followerRangeFit": 15.0,
    "hookMatch": 0.0,
    "brandSafetyPenalty": -20.0,
    "penaltyReasons": ["Flagged keyword matched: 'supplement'"]
  }
}
```

---

## AI Brief Generation

`generateBrief` tRPC mutation generates a personalized outreach brief per creator.

### Flow

1. Check DB cache by `(campaignId, creatorId)` -> if exists, return instantly (**Cache Hit**).
2. Build structured prompt from campaign objectives + creator profile.
3. Send request to the selected provider (CodeFast or OpenAI).
4. Validate response with **Zod schema** -> `outreachMessage` (string), `contentIdeas` (5 strings), `hooks` (3 strings).
5. On validation failure -> **repair prompt** feeds the error back to the LLM (max 3 retries).
6. Save to DB via upsert. "Regenerate" button bypasses cache and produces a fresh brief.

| Requirement | Implementation |
|---|---|
| Strict JSON output | Zod schema validation |
| Validate AI response | Schema-level field + length checks |
| Handle malformed JSON | Regex extraction + repair prompt (3 attempts) |
| Cache AI output | DB cache with `(campaignId, creatorId)` unique key |

---

## Trade-offs & Improvements

- **Top 20 Limit** -> Applied server-side via `slice(0, 20)`. UI pagination works within this set.
- **Caching** -> Briefs persisted in DB. "Regenerate" triggers upsert. Prevents redundant LLM calls.
- **Retry/Repair** -> Auto-correction on malformed JSON. Extra token cost but higher reliability.
- **Language** -> Prompt guides `outreachMessage` to match `targetCountry` language.
- **Dual Provider** -> CodeFast and OpenAI both supported. Switchable from Settings panel.
- **Possible Improvements** -> Rate limiting, streaming responses, batch matching, provider-agnostic adapter pattern.

---

| Layer | Stack |
|---|---|
| Frontend | Next.js 15 (App Router), React 19, Tailwind CSS v4 |
| API | tRPC |
| Database | Prisma ORM + Supabase (PostgreSQL) |

---
---

<details>
<summary>🇹🇷 Türkçe</summary>

## Kurulum

### 1. Bağımlılıkları yükle

```bash
npm install
```

### 2. Prisma Client oluştur

```bash
npx prisma generate
```

### 3. `.env` dosyasını oluştur

`.env.example` dosyasını `.env` olarak kopyala ve değerleri doldur:

```env
DATABASE_URL="postgresql://..."
DIRECT_URL="postgresql://..."

# CodeFast (varsayılan)
CODEFAST_API_URL="https://codex.codefast.app/v1/responses"
CODEFAST_API_KEY=""

# OpenAI (opsiyonel)
OPENAI_API_URL="https://api.openai.com/v1/chat/completions"
OPENAI_API_KEY=""
```

> Her iki sağlayıcı da desteklenir. Hangisinin kullanılacağı uygulama içindeki **Settings** panelinden seçilir.

### 4. Veritabanı şemasını oluştur

```bash
npx prisma db push
```

### 5. Seed verilerini yükle

```bash
npx prisma db seed
```

### 6. Başlat

```bash
npm run dev
```

`http://localhost:3000` adresini aç.

---

## Kampanya Eşleştirme Motoru

`getMatchedCreators` tRPC procedure'ü tüm creator'leri puanlayıp **Top 20**'yi döndürür.

### Puanlama

| Bileşen | Maks | Açıklama |
|---|---|---|
| `nicheMatch` | 25 | Kampanya ile creator niche kesişimi |
| `audienceCountryMatch` | 20 | Hedef ülke (10) + Cinsiyet oranı (5) + Yaş aralığı (5) |
| `engagementWeight` | 15 | `min(1, engagement / 0.10) * 15` |
| `watchTime` | 10 | `min(1, avgWatchTime / minAvgWatchTime) * 10` |
| `followerRangeFit` | 15 | Bütçe aralığına uyum; dışarıdaysa lineer düşüş |
| `hookMatch` | 15 | Creator'ın hook tipi kampanya tercihiyle eşleşirse tam puan |
| `brandSafetyPenalty` | -20 / eşleşme | `brandSafetyFlags` × `doNotUseWords` kesişimi başına -20 |

`totalScore` -> `[0, 100]` aralığına sabitlenir.

---

## AI Brief Üretimi

`generateBrief` tRPC mutation'ı her creator için kişiselleştirilmiş brief üretir.

### Akış

1. `(campaignId, creatorId)` çifti DB'de mevcutsa -> **Cache Hit**, anında döner.
2. Kampanya + creator profili birleştirilerek yapılandırılmış prompt oluşturulur.
3. Seçilen provider'a istek gönderilir.
4. Yanıt **Zod şemasıyla** doğrulanır.
5. Doğrulama başarısızsa **repair prompt** ile hata LLM'e geri beslenir (maks 3 deneme).
6. Başarılı yanıt DB'ye kaydedilir (upsert). "Regenerate" ile yeniden üretilebilir.

---

## Notlar

- **Top 20:** Sunucu tarafında `slice(0, 20)` uygulanır.
- **Cache:** Brief'ler DB'de saklanır. "Regenerate" ile yeniden üretilir.
- **Retry/Repair:** Hatalı JSON'da otomatik düzeltme döngüsü çalışır.
- **Dil:** Prompt, `outreachMessage`'ı hedef ülke diline göre üretir.
- **Çift Provider:** CodeFast ve OpenAI paralel desteklenir. Settings'den seçilir.

</details>
