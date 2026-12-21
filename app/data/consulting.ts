export const consultingAreas = [
  { id: "ai", icon: "i-mdi-robot-outline" },
  { id: "workflow", icon: "i-mdi-sitemap-outline" },
  { id: "knowledge", icon: "i-mdi-bookshelf" },
  { id: "automation", icon: "i-mdi-cog-outline" },
  { id: "research", icon: "i-mdi-book-search-outline" },
  { id: "custom", icon: "i-mdi-code-tags" },
] as const;

type Description = { title: string; description: string };
type ConsultingContent = {
  title: string;
  introduction: string;
  approach: string;
  goal: string;
  audience: string;
  areas: Record<(typeof consultingAreas)[number]["id"], Description>;
  examples: string[];
  steps: Description[];
  terms: string;
};

export const consultingContent: Record<"en" | "fa", ConsultingContent> = {
  en: {
    title: "AI & Digital Productivity Consulting",
    introduction:
      "If part of your day goes into finding information, preparing reports, managing documents or repeating the same tasks, there may be ways to make that work simpler.",
    approach:
      "I start by learning how you work, what you need and what constraints you face. Together we assess where AI and digital tools can help, which tasks could be automated and where a custom solution makes sense.",
    goal: "The aim is to leave you with a solution that fits your work and the understanding to use it with less reliance on outside support.",
    audience:
      "For independent specialists, healthcare professionals, lawyers, managers, business owners, consultants, educators and researchers.",
    areas: {
      ai: {
        title: "Practical AI Adoption",
        description:
          "Choose a tool, write clear prompts and check its answers before using them in everyday work.",
      },
      workflow: {
        title: "Workflow Analysis",
        description:
          "Map a recurring task to spot delays, duplicate effort and manual steps you could simplify.",
      },
      knowledge: {
        title: "Personal Knowledge Management",
        description:
          "Connect documents, reading notes, references and decisions so you can find and reuse them.",
      },
      automation: {
        title: "Workflow Automation",
        description:
          "Assess which steps are worth automating and implement the ones we agree are feasible.",
      },
      research: {
        title: "Research and Learning",
        description:
          "Find, verify and compare sources, then build a reading plan around your questions.",
      },
      custom: {
        title: "Custom Digital Solutions",
        description:
          "Design and build a focused tool when existing software leaves a gap in your workflow.",
      },
    },
    examples: [
      "A researcher could turn public papers and reading notes into a searchable library.",
      "A business owner could map a weekly report and identify which steps to automate.",
    ],
    steps: [
      {
        title: "Discovery",
        description: "Review your tools, workflow, priorities and constraints.",
      },
      {
        title: "Solution Design",
        description: "Agree on scope, deliverables, estimated effort and fees.",
      },
      {
        title: "Training & Implementation",
        description: "Set up the selected workflow and practise it together.",
      },
      {
        title: "Review & Handover",
        description:
          "Check results, refine the process and document it for independent use.",
      },
    ],
    terms:
      "Scope and pricing depend on your needs. Implementation depends on feasibility and our agreement. We use non-sensitive information and practise checking AI answers for accuracy and reliability together. Clinical decisions, patient care and legal advice are outside the scope.",
  },
  fa: {
    title: "مشاوره هوش مصنوعی و بهره‌وری دیجیتال",
    introduction:
      "اگر بخشی از روزتان صرف جست‌وجوی اطلاعات، تهیه گزارش، مدیریت اسناد یا انجام کارهای تکراری می‌شود، احتمالاً فرصت‌هایی برای ساده‌تر کردن این فعالیت‌ها وجود دارد.",
    approach:
      "در این همکاری، ابتدا با شیوه کار، نیازها و محدودیت‌های شما آشنا می‌شوم. سپس با هم بررسی می‌کنیم کجا استفاده از هوش مصنوعی و ابزارهای دیجیتال ارزش دارد، چه فعالیت‌هایی را می‌توان خودکار کرد و کجا به یک راهکار اختصاصی نیاز داریم.",
    goal: "هدف این است که در پایان همکاری، راهکاری متناسب با کارتان داشته باشید و بتوانید با شناخت کافی و وابستگی کمتر از آن استفاده کنید.",
    audience:
      "برای متخصصان مستقل، پزشکان و دیگر فعالان حوزه سلامت، وکلا، مدیران، صاحبان کسب‌وکار، مشاوران، مدرسان و پژوهشگران.",
    areas: {
      ai: {
        title: "آموزش کاربردی هوش مصنوعی",
        description:
          "برای کارهای روزمره ابزار مناسب انتخاب می‌کنیم، درخواست دقیق می‌نویسیم و پاسخ‌ها را پیش از استفاده می‌سنجیم.",
      },
      workflow: {
        title: "تحلیل و بهبود فرایندهای کاری",
        description:
          "مراحل یک کار را مرور می‌کنیم تا گلوگاه‌ها، دوباره‌کاری‌ها و کارهای دستی غیرضروری مشخص شوند.",
      },
      knowledge: {
        title: "مدیریت دانش شخصی",
        description:
          "اسناد، منابع، یادداشت‌های مطالعه و تصمیم‌ها را طوری دسته‌بندی می‌کنیم که پیدا کردن و استفاده دوباره از آن‌ها آسان باشد.",
      },
      automation: {
        title: "اتوماسیون فعالیت‌های تکراری",
        description:
          "امکان و ارزش خودکارسازی هر مرحله را می‌سنجیم و موارد توافق‌شده را در صورت امکان فنی اجرا می‌کنیم.",
      },
      research: {
        title: "تحقیق و یادگیری هوشمند",
        description:
          "منابع را پیدا، اعتبارسنجی و مقایسه می‌کنیم و برای پرسش‌های شما برنامه مطالعه می‌چینیم.",
      },
      custom: {
        title: "طراحی راهکارهای دیجیتال اختصاصی",
        description:
          "اگر نرم‌افزارهای موجود پاسخ‌گوی نیازتان نباشند، برای بخش مشخصی از کارتان ابزار اختصاصی طراحی می‌کنیم و می‌سازیم.",
      },
    },
    examples: [
      "پژوهشگر می‌تواند از مقاله‌های عمومی و یادداشت‌هایش کتابخانه‌ای قابل جست‌وجو بسازد.",
      "صاحب کسب‌وکار می‌تواند مراحل تهیه گزارش هفتگی را مشخص کند و ببیند کدام بخش‌ها را می‌توان خودکار کرد.",
    ],
    steps: [
      {
        title: "شناخت نیاز و شرایط فعلی",
        description:
          "ابزارها، شیوه کار، اولویت‌ها و محدودیت‌های شما را بررسی می‌کنیم.",
      },
      {
        title: "طراحی راهکار و محدوده همکاری",
        description:
          "درباره دامنه کار، خروجی‌ها، زمان تقریبی و هزینه توافق می‌کنیم.",
      },
      {
        title: "آموزش و پیاده‌سازی",
        description:
          "راهکار منتخب را اجرا می‌کنیم و کار با آن را با هم تمرین می‌کنیم.",
      },
      {
        title: "ارزیابی و انتقال دانش",
        description:
          "نتیجه را می‌سنجیم و فرایند را برای استفاده مستقل شما اصلاح و مستند می‌کنیم.",
      },
    ],
    terms:
      "دامنه و هزینه همکاری پس از بررسی نیاز شما مشخص می‌شود. اجرا به امکان فنی و توافق طرفین بستگی دارد. در طول همکاری از اطلاعات غیرحساس استفاده می‌کنیم و نحوه بررسی صحت و اعتبار پاسخ‌های هوش مصنوعی را با هم تمرین می‌کنیم. مراقبت از بیمار، تصمیم‌گیری بالینی و مشاوره حقوقی خارج از محدوده همکاری است.",
  },
};
