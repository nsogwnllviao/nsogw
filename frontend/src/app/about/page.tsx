import type { Metadata } from "next";
import Link from "next/link";
import {
  ArrowLeft,
  BellRing,
  BookOpenCheck,
  BrainCircuit,
  ChartLine,
  ClipboardPen,
  GraduationCap,
  Route,
  School,
  ShieldCheck,
  UserRound,
  Users,
  type LucideIcon,
} from "lucide-react";
import { Cta } from "@/components/landing/Cta";
import { Footer } from "@/components/landing/Footer";
import { Header } from "@/components/landing/Header";
import { Reveal, Stagger, StaggerItem } from "@/components/landing/Reveal";

export const metadata: Metadata = {
  title: "درباره ما | Nowvis",
  description:
    "Nowvis (نوویس) پلتفرم هوشمند آموزشی پایه‌های اول تا دوازدهم است؛ معلم هوشمند منطبق با کتب رسمی وزارت، نمای شفاف برای ولی و ابزار برای معلم و مدرسه.",
};

const offerings: { title: string; body: string; detail: string; icon: LucideIcon }[] = [
  {
    title: "معلم هوشمند (AI Tutor)",
    body: "پرسش متنی بنویسید یا عکس تکلیف بفرستید؛ گفتگو روی مبحث کتاب درسی همان پایه پیش می‌رود و راهنمایی سقراطی، قدم‌به‌قدم جلو می‌برد — نه اینکه جواب آماده بدهد.",
    detail: "پایه‌های اول تا دوازدهم · کتب رسمی وزارت",
    icon: BrainCircuit,
  },
  {
    title: "آزمون‌ساز و بانک سؤال",
    body: "آزمون و پرسش ارزیابی بسازید و نتیجه را ببینید؛ پاسخ‌ها و نقاط ضعف هر مبحث برای مرور بعدی ذخیره می‌شوند تا تمرین بعدی دقیقاً روی همان نقطه متمرکز شود.",
    detail: "آزمون · تمرین · تحلیل نتیجه",
    icon: ClipboardPen,
  },
  {
    title: "تحلیل پیشرفت درسی",
    body: "روند یادگیری هر درس و هر مبحث را ببینید، قوت‌ها و ضعف‌ها را از هم جدا کنید و گزارش پیشرفت بگیرید — برای اینکه مرور، حدسی و پراکنده نباشد.",
    detail: "روند · گزارش پیشرفت · مرور هدفمند",
    icon: ChartLine,
  },
  {
    title: "نمای اولیاء",
    body: "ولیِ پیوندشده پیشرفت فرزند را دنبال می‌کند و وقتی توجه ویژه لازم است اعلان می‌گیرد؛ متن گفتگوی دانش‌آموز با معلم هوشمند برای ولی ارسال نمی‌شود.",
    detail: "گزارش پیشرفت · اعلان هوشمند",
    icon: BellRing,
  },
];

const roles: { title: string; body: string; icon: LucideIcon; tone: "primary" | "accent" }[] = [
  {
    title: "دانش‌آموز",
    body: "راهنمایی مرحله‌ای روی مباحث کتاب درسی پایه‌های اول تا دوازدهم، آمادگی آزمون، و مرور نقاط ضعف.",
    icon: GraduationCap,
    tone: "primary",
  },
  {
    title: "ولی",
    body: "داشبورد پیشرفت فرزند از ابتدایی تا متوسطه، گزارش هفتگی، و اعلان وقتی توجه ویژه لازم است.",
    icon: Users,
    tone: "accent",
  },
  {
    title: "معلم",
    body: "طرح‌درس و آزمون‌ساز هوشمند برای همه پایه‌ها، منطبق با اهداف برنامه درسی وزارت.",
    icon: UserRound,
    tone: "primary",
  },
  {
    title: "مدیر مدرسه",
    body: "نمای یکپارچه از عملکرد آموزشی همه پایه‌ها، ارتباط با اولیاء، و گزارش‌های مدیریتی.",
    icon: School,
    tone: "accent",
  },
];

const principles: { title: string; body: string; icon: LucideIcon }[] = [
  {
    title: "دقیقاً مطابق کتاب درسی",
    body: "آموزش روی کتب رسمی وزارت آموزش‌وپرورش و اهداف برنامه‌ی درسی سوار است؛ Nowvis ادعای مالکیت کتاب‌های رسمی را ندارد.",
    icon: BookOpenCheck,
  },
  {
    title: "راهنمایی به‌جای جواب آماده",
    body: "معلم هوشمند سؤال می‌پرسد و قدم‌به‌قدم جلو می‌برد تا دانش‌آموز خودش به پاسخ برسد. این یک کمک آموزشی است، نه جایگزین معلم یا مشاور تحصیلی.",
    icon: Route,
  },
  {
    title: "حریم خصوصی کودک، خط قرمز",
    body: "حداقل داده برای ارائه‌ی خدمت جمع می‌شود؛ داده‌ی کودک فروخته نمی‌شود و متن گفتگو به ولی یا تبلیغ‌کننده داده نمی‌شود. برای افراد زیر ۱۸ سال، رضایت ولی هنگام ساخت حساب تأیید می‌شود.",
    icon: ShieldCheck,
  },
];

export default function AboutRoute() {
  return (
    <div className="mesh-light flex min-h-full flex-1 flex-col">
      <Header />
      <main className="flex-1">
        <section className="px-3 pb-4 pt-4 sm:px-4" aria-labelledby="about-heading">
          <div className="mesh-night relative mx-auto max-w-6xl overflow-hidden rounded-[2rem] px-5 py-12 text-white shadow-[var(--shadow-lift)] sm:rounded-[2.5rem] sm:px-10 sm:py-16">
            <div className="pointer-events-none absolute -end-16 top-0 h-64 w-64 rounded-full bg-accent/20 blur-3xl" />
            <div className="pointer-events-none absolute -start-20 bottom-0 h-56 w-56 rounded-full bg-primary/30 blur-3xl" />
            <div className="relative max-w-2xl">
              <Reveal>
                <p className="text-xs font-semibold text-teal-200">Nowvis · نوویس</p>
                <h1
                  id="about-heading"
                  className="mt-3 text-3xl font-extrabold leading-snug tracking-tight sm:text-4xl"
                >
                  درباره‌ی نوویس
                </h1>
                <p className="mt-4 text-base leading-8 text-white/70 sm:text-lg">
                  Nowvis یک پلتفرم هوشمند آموزشی برای پایه‌های اول تا دوازدهم است؛ معلم خصوصی‌ای که دقیقاً روی کتاب
                  درسی رسمی وزارت آموزش‌وپرورش کار می‌کند، به‌جای جواب آماده راهنمایی مرحله‌ای می‌دهد، و پیشرفت هر
                  دانش‌آموز را برای خودش، ولی، معلم و مدرسه شفاف می‌کند.
                </p>
                <div className="mt-8 flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center">
                  <Link href="/register" className="btn-accent w-full justify-center sm:w-auto">
                    شروع رایگان
                    <ArrowLeft className="h-4 w-4" aria-hidden />
                  </Link>
                  <Link
                    href="/contact"
                    className="inline-flex min-h-12 w-full cursor-pointer items-center justify-center gap-2 rounded-2xl border border-white/20 bg-white/10 px-5 text-sm font-bold text-white backdrop-blur-md transition hover:bg-white/15 sm:w-auto"
                  >
                    تماس با ما
                  </Link>
                </div>
              </Reveal>
            </div>
          </div>
        </section>

        <section className="py-14 sm:py-20" aria-labelledby="about-offerings-heading">
          <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
            <Reveal>
              <h2
                id="about-offerings-heading"
                className="max-w-xl text-3xl font-extrabold leading-snug text-foreground sm:text-4xl"
              >
                ما چه کار می‌کنیم؟
              </h2>
              <p className="mt-4 max-w-2xl text-base leading-8 text-muted-fg sm:text-lg">
                هسته‌ی محصول روی یادگیری واقعی بنا شده و همان داده، برای هر نقش در Nowvis به شکل خودش زنده می‌شود.
              </p>
            </Reveal>

            <Stagger className="mt-12 grid gap-4 md:grid-cols-2" delay={0.08}>
              {offerings.map((item) => {
                const Icon = item.icon;
                return (
                  <StaggerItem key={item.title}>
                    <article className="relative h-full overflow-hidden rounded-3xl border border-border/70 bg-surface p-6 shadow-[0_12px_40px_rgba(5,47,46,0.05)] sm:p-7">
                      <div className="pointer-events-none absolute -end-8 -top-8 h-32 w-32 rounded-full bg-primary/10 blur-2xl" />
                      <div className="relative flex flex-col gap-4 sm:flex-row sm:items-start sm:gap-5">
                        <span className="icon-tile shrink-0">
                          <Icon className="h-5 w-5" strokeWidth={2} aria-hidden />
                        </span>
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
                            <h3 className="text-xl font-bold text-foreground">{item.title}</h3>
                            <span className="text-sm font-semibold text-accent-ink">{item.detail}</span>
                          </div>
                          <p className="mt-3 max-w-2xl text-base leading-8 text-muted-fg">{item.body}</p>
                        </div>
                      </div>
                    </article>
                  </StaggerItem>
                );
              })}
            </Stagger>
          </div>
        </section>

        <section className="py-14 sm:py-20" aria-labelledby="about-roles-heading">
          <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
            <Reveal>
              <h2
                id="about-roles-heading"
                className="max-w-xl text-3xl font-extrabold leading-snug text-foreground sm:text-4xl"
              >
                برای چه کسانی ساخته‌ایم؟
              </h2>
              <p className="mt-4 max-w-2xl text-base leading-8 text-muted-fg sm:text-lg">
                هر نقش همان چیزی را می‌بیند که واقعاً به آن نیاز دارد — بدون شلوغی اضافه.
              </p>
            </Reveal>

            <Stagger className="mt-12 grid gap-4 sm:grid-cols-2 lg:grid-cols-4" delay={0.05}>
              {roles.map((role) => {
                const Icon = role.icon;
                return (
                  <StaggerItem key={role.title}>
                    <article className="group h-full cursor-default rounded-3xl border border-border/70 bg-surface/90 p-5 shadow-[0_10px_40px_rgba(5,47,46,0.06)] transition-shadow duration-300 hover:shadow-[var(--shadow-lift)]">
                      <span
                        className={`icon-tile ${role.tone === "accent" ? "icon-tile-accent" : ""} transition-transform duration-300 group-hover:scale-110`}
                      >
                        <Icon className="h-5 w-5" strokeWidth={2} aria-hidden />
                      </span>
                      <h3 className="mt-5 text-lg font-bold text-foreground">{role.title}</h3>
                      <p className="mt-2 text-sm leading-7 text-muted-fg">{role.body}</p>
                    </article>
                  </StaggerItem>
                );
              })}
            </Stagger>
          </div>
        </section>

        <section className="relative overflow-hidden py-14 sm:py-20" aria-labelledby="about-principles-heading">
          <div className="pointer-events-none absolute inset-0 bg-night" />
          <div className="pointer-events-none absolute inset-0 mesh-night opacity-90" />
          <div className="relative mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
            <Reveal>
              <h2
                id="about-principles-heading"
                className="max-w-xl text-3xl font-extrabold leading-snug text-white sm:text-4xl"
              >
                اصولی که روی آن‌ها ایستاده‌ایم
              </h2>
              <p className="mt-4 max-w-2xl text-base leading-8 text-white/65 sm:text-lg">
                این‌ها شعار تبلیغاتی نیستند؛ در قوانین استفاده و سیاست حریم خصوصی هم به همین شکل تعهد داده شده‌اند.
              </p>
            </Reveal>

            <Stagger className="mt-12 grid gap-5 lg:grid-cols-3" delay={0.1}>
              {principles.map((principle) => {
                const Icon = principle.icon;
                return (
                  <StaggerItem key={principle.title}>
                    <article className="glass-dark relative h-full rounded-3xl p-6">
                      <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-primary/25 text-teal-100">
                        <Icon className="h-5 w-5" strokeWidth={2} aria-hidden />
                      </span>
                      <h3 className="mt-6 text-lg font-bold text-white">{principle.title}</h3>
                      <p className="mt-2 text-sm leading-7 text-white/65">{principle.body}</p>
                    </article>
                  </StaggerItem>
                );
              })}
            </Stagger>

            <Reveal delay={0.1}>
              <p className="mt-10 text-sm leading-8 text-white/65">
                جزئیات کامل در{" "}
                <Link href="/terms" className="font-semibold text-teal-200 hover:underline">
                  قوانین استفاده
                </Link>{" "}
                و{" "}
                <Link href="/privacy" className="font-semibold text-teal-200 hover:underline">
                  حریم خصوصی
                </Link>{" "}
                آمده است. برای هر پرسش دیگری هم در صفحه‌ی{" "}
                <Link href="/contact" className="font-semibold text-teal-200 hover:underline">
                  تماس با ما
                </Link>{" "}
                در دسترسیم.
              </p>
            </Reveal>
          </div>
        </section>

        <div className="pt-14 sm:pt-20">
          <Cta />
        </div>
      </main>
      <Footer />
    </div>
  );
}
