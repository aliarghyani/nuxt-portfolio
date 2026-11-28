# ST-10A — معماری قابل‌بررسی پورتفولیوی Nuxt

**شاهد معماری برای بازبینی تحریریه.** این نقشه از سورس و خروجی انتشار ثبت‌شده استخراج شده است.

```text
Revision  4219e0d062f4c36988f818f1135abcb8676680b3
Nuxt 4.2.1 · Vue 3.5.24 · TypeScript 5.9.3
Nuxt Content 3.8.2 · Nuxt UI 4.11.1 · Nuxt i18n 10.1.1
Nuxt Sitemap 7.4.7 · Nuxt Color Mode 3.5.2
Puppeteer / puppeteer-core 24.31.0 · Sparticuz Chromium 141.0.0
```

نسخه‌ها از lockfile همان SHA هستند. نسخه‌های مرورگر در گزارش‌های آزمون و عملکرد مستقل از نسخهٔ Chromium سرویس PDF ثبت شده‌اند. [lockfile](https://github.com/aliarghyani/nuxt-portfolio/blob/4219e0d062f4c36988f818f1135abcb8676680b3/pnpm-lock.yaml)

```mermaid
flowchart LR
  subgraph Repo["مخزن و ساخت"]
    Sources["داده TypeScript، ترجمه‌های UI و Markdown"]
    Index["Nuxt Content: مجموعه blog"]
    Build["Nuxt + Nitro: رندر و crawl در build"]
    Sources --> Index
    Sources --> Build
    Index --> Build
  end
  subgraph Deploy["Vercel و دامنه"]
    Aliases["میزبان قدیمی و www"]
    Apex["aliarghyani.ir"]
    Artifacts["HTML پیش‌رندر و فایل‌های نسخه‌دار"]
    Aliases -->|"308 با مسیر و query"| Apex
  end
  subgraph Server["سمت سرور: Nitro"]
    Render["رندر Nuxt، مسیرهای پویا و SEO"]
    Feeds["robots، sitemap و دو RSS"]
    PDF["GET /api/resume/pdf"]
    Chromium["Chromium سمت سرور و صفحه چاپ همان زبان"]
    PDF --> Chromium
    Chromium -->|"GET /resume?print=true یا /fa/resume?print=true"| Render
    Render -->|"HTML چاپ و قلم"| Chromium
    Chromium -->|"A4 PDF"| PDF
  end
  subgraph Client["سمت مرورگر"]
    UI["صفحه فارسی RTL یا انگلیسی LTR"]
    Hydration["Vue: تعامل، تم، تغییر زبان و تماس"]
    Button["درخواست دانلود رزومه"]
    UI --> Hydration --> Button
  end
  Build --> Artifacts
  Build --> Render
  Index --> Feeds
  Apex --> Artifacts
  Apex --> Render
  Apex --> Feeds
  Artifacts --> UI
  Render --> UI
  Button --> PDF
  PDF -->|"attachment و noindex"| Button
```

## مسیر داده و مرزهای اجرا

- **پوسته و زبان.** لایهٔ `app/` صفحات Nuxt و مؤلفه‌های Vue را نگه می‌دارد. انگلیسی مسیر بی‌پیشوند و فارسی پیشوند `/fa` دارد. i18n جهت LTR/RTL، ترجمه‌های UI و مسیر را تعیین می‌کند. پوستهٔ اپ زبان و جهت سند را تنظیم می‌کند. Color Mode با کلاس روی سند و ترجیح ذخیره‌شدهٔ مرورگر کار می‌کند. `usePortfolio` دادهٔ محلی را از فایل‌های TypeScript انتخاب می‌کند. EN از `portfolio.ts` می‌آید و FA دادهٔ خودش را دارد. Hero، کارها و کارت پروژه، مصرف‌کنندهٔ همان منبع زبان‌اند. [پیکربندی](https://github.com/aliarghyani/nuxt-portfolio/blob/4219e0d062f4c36988f818f1135abcb8676680b3/nuxt.config.ts) · [پوسته](https://github.com/aliarghyani/nuxt-portfolio/blob/4219e0d062f4c36988f818f1135abcb8676680b3/app/app.vue) · [usePortfolio](https://github.com/aliarghyani/nuxt-portfolio/blob/4219e0d062f4c36988f818f1135abcb8676680b3/app/composables/usePortfolio.ts)
- **محتوا.** مجموعهٔ صفحه‌ای `blog` روی Markdown و schema فرادادهٔ Zod تعریف شده است. فهرست نوشته‌ها زبان و draft را فیلتر می‌کند. مسیر مقاله از زبان و slug به رکورد می‌رسد و نسخهٔ draft خروجی منتشرشده ندارد. برای عنوان‌های دو زبان با slug متفاوت، نگاشت صریح وجود دارد. پیوند alternate به رکورد منتشرشدهٔ واقعی وابسته است. [مجموعه](https://github.com/aliarghyani/nuxt-portfolio/blob/4219e0d062f4c36988f818f1135abcb8676680b3/content.config.ts) · [صفحهٔ مقاله](https://github.com/aliarghyani/nuxt-portfolio/blob/4219e0d062f4c36988f818f1135abcb8676680b3/app/pages/blog/%5B...slug%5D.vue) · [نگاشت](https://github.com/aliarghyani/nuxt-portfolio/blob/4219e0d062f4c36988f818f1135abcb8676680b3/shared/utils/blog.ts)
- **رزومه.** `resume.en.ts` مبنای داده است. FA تاریخ و کلیدواژه را به ارث می‌برد و متن، عنوان و پیوند زبان‌دار را محلی می‌کند. `useResumeData` همان مدل را به `ResumePreview` می‌دهد. مسیر HTML برای مشاهده و چاپ مشترک است. API پس از اعتبارسنجی locale، مسیر چاپ همان زبان را در Chromium باز می‌کند، نشانهٔ آمادگی، قلم‌ها و تصویرها را انتظار می‌کشد، A4 می‌سازد و فرایند مرورگر را می‌بندد. در شاخهٔ Linux Production از Puppeteer Core و Sparticuz Chromium استفاده می‌شود. preview محلی Windows با Chrome محلی اجرا شده است. نسخهٔ چاپ فاقد عکس پرتره است و قلم Vazirmatn برای رزومهٔ فارسی تعریف شده است. انتخاب دانلود با Content-Disposition و کنترل ایندکس PDF با هدر انجام می‌شود. [دادهٔ فارسی](https://github.com/aliarghyani/nuxt-portfolio/blob/4219e0d062f4c36988f818f1135abcb8676680b3/app/data/resume.fa.ts) · [مسیر HTML](https://github.com/aliarghyani/nuxt-portfolio/blob/4219e0d062f4c36988f818f1135abcb8676680b3/app/pages/resume.vue) · [قالب چاپ](https://github.com/aliarghyani/nuxt-portfolio/blob/4219e0d062f4c36988f818f1135abcb8676680b3/app/components/resume/ResumePreview.vue) · [API](https://github.com/aliarghyani/nuxt-portfolio/blob/4219e0d062f4c36988f818f1135abcb8676680b3/server/api/resume/pdf.get.ts)
- **رندر و میزبانی.** SSR در Nuxt فعال است. Nitro ساخت را از خانه، دو فهرست و دو RSS شروع و پیوندها را crawl می‌کند. HTML پیش‌رندرشده و assetها خروجی build هستند. مرورگر کار تعاملی را بعد از hydration ادامه می‌دهد. API رزومه به runtime سرور وابسته است. `payloadExtraction: false` دادهٔ پیش‌رندر را در HTML همراه همان نسخه نگه می‌دارد. فایل‌های هش‌دار در policy طولانی cache می‌شوند و HTML وبلاگ در Vercel no-store است. RSS در Nitro با SWR پیکربندی شده است. رفتار cache و تبدیل preset Vercel فقط در حد اندازه‌گیری‌های ثبت‌شده توصیف می‌شوند. [قواعد Nuxt](https://github.com/aliarghyani/nuxt-portfolio/blob/4219e0d062f4c36988f818f1135abcb8676680b3/nuxt.config.ts) · [هدر Vercel](https://github.com/aliarghyani/nuxt-portfolio/blob/4219e0d062f4c36988f818f1135abcb8676680b3/vercel.json) · [ابهام‌های deployment](../phase01-st04c-production-validation.md)
- **SEO و مسیر انتقال.** `SITE_URL` مبدأ canonical، URLهای JSON-LD، robots و RSS را یک‌دست می‌کند. sitemap یک خروجی دارد و alternate را از HTML پیش‌رندرشده می‌گیرد. RSS هر زبان، مجموعهٔ همان زبان را جدا برقرار می‌کند. رزومهٔ HTML هم از sitemap خارج است و هم meta noindex دارد. API PDF هدر noindex دارد. انتقال دامنه در سطح میزبان با شواهد HTTP ثبت شده و policy دامنه با بخش headers و rewrites فایل Vercel تفاوت دارد. [تغییر canonical](https://github.com/aliarghyani/nuxt-portfolio/commit/82d57719f85fc8a911489a3adfd6ba23d3524082) · [SEO و مسیرها](https://github.com/aliarghyani/nuxt-portfolio/blob/4219e0d062f4c36988f818f1135abcb8676680b3/docs/content/st06-public-route-inventory.json) · [خط پایهٔ ST-08](../phase02-st08-seo-baseline.md)
- **دروازهٔ انتشار.** check:release خروجی محلی Nitro را برای HTML، sitemap، RSS، حذف draft و PDF می‌سنجد. آزمون‌های مرورگر مسیر کاربر و دسترس‌پذیری نمونه‌ها را بررسی می‌کنند. check:production روی دامنه و دو alias پاسخ و حفظ query را می‌سنجد. تأیید هش فعال در Vercel مرحله‌ای جداست. [PR آزمون‌های انتشار](https://github.com/aliarghyani/nuxt-portfolio/pull/14) · [پذیرش پس از انتشار](../quality/st07-post-release-acceptance.md)

سورس فعلی با خواندن مستقیم بررسی شد. نمایهٔ Tier 2 مسیرها را پیدا کرد و برای فایل‌های دارای تغییر فراداده یا خارج از نمایه، خواندن سورس مبنای تأیید بود. [ماتریس شواهد](st10a-evidence-matrix.json)
