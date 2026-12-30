import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft, Building2, Mail, Rocket, ShieldCheck, type LucideIcon } from "lucide-react";
import { Footer } from "@/components/landing/Footer";
import { Header } from "@/components/landing/Header";
import { Reveal } from "@/components/landing/Reveal";
import { CONTACT_EMAIL, ContactForm } from "@/components/contact/ContactForm";

export const metadata: Metadata = {
  title: "تماس با ما | Nowvis",
  description:
    "تماس با تیم Nowvis برای پشتیبانی حساب و اشتراک، هماهنگی دموی مدرسه، و پرسش‌های حریم خصوصی و قوانین استفاده.",
};

type Channel = {
  title: string;
  body: string;
  icon: LucideIcon;
  tone: "primary" | "accent";
  href: string;
  hrefLabel: string;
  external?: boolean;
};

const channels: Channel[] = [
  {
    title: "ایمیل پشتیبانی",
    body: "برای پرسش‌های حساب، اشتراک دانش‌آموز و استفاده از خدمت.",
    icon: Mail,
    tone: "primary",
    href: `mailto:${CONTACT_EMAIL}`,
    hrefLabel: CONTACT_EMAIL,
    external: true,
  },
  {
    title: "دموی مدرسه",
    body: "هماهنگی معرفی و فعال‌سازی Nowvis برای مدرسه و مجموعه‌های آموزشی.",
    icon: Building2,
    tone: "accent",
    href: `mailto:${CONTACT_EMAIL}?subject=${encodeURIComponent("دموی مدرسه")}`,
    hrefLabel: "درخواست دموی مدرسه",
    external: true,
  },
  {
    title: "حریم خصوصی و قوانین",
    body: "سیاست حریم خصوصی و قوانین استفاده را اول ببینید؛ شکایت یا پرسش حریم خصوصی را هم از همین کانال بفرستید.",
    icon: ShieldCheck,
    tone: "primary",
    href: "/privacy",
    hrefLabel: "حریم خصوصی و قوانین استفاده",
  },
  {
    title: "هنوز حساب ندارید؟",
    body: "ساخت حساب رایگان و شروع یادگیری در چند دقیقه؛ اشتراک فقط وقتی لازم شد.",
    icon: Rocket,
    tone: "accent",
    href: "/register",
    hrefLabel: "ساخت حساب رایگان",
  },
];

export default function ContactRoute() {
  return (
    <div className="mesh-light flex min-h-full flex-1 flex-col">
      <Header />
      <main className="flex-1">
        <article className="mx-auto max-w-6xl px-4 py-12 sm:px-6 lg:py-16 lg:px-8">
          <Reveal>
            <p className="text-xs font-semibold text-primary-deep">Nowvis · نوویس</p>
            <h1 className="mt-2 text-3xl font-extrabold tracking-tight text-foreground sm:text-4xl">
              تماس با ما
            </h1>
            <p className="mt-3 max-w-2xl text-sm leading-8 text-muted-fg sm:text-base">
              برای پشتیبانی حساب و اشتراک، هماهنگی دموی مدرسه، یا پرسش‌های حریم خصوصی و قوانین — از فرم پیام
              بفرستید یا مستقیم با ایمیل در تماس باشید.
            </p>
          </Reveal>

          <div className="mt-10 grid gap-6 lg:grid-cols-[0.9fr_1.1fr] lg:items-start">
            <Reveal delay={0.05}>
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-1">
                {channels.map((channel) => {
                  const Icon = channel.icon;
                  return (
                    <article
                      key={channel.title}
                      className="rounded-3xl border border-border/70 bg-surface p-5 shadow-[0_10px_36px_rgba(5,47,46,0.05)]"
                    >
                      <span className={`icon-tile ${channel.tone === "accent" ? "icon-tile-accent" : ""}`}>
                        <Icon className="h-5 w-5" strokeWidth={2} aria-hidden />
                      </span>
                      <h2 className="mt-4 text-base font-extrabold text-foreground">{channel.title}</h2>
                      <p className="mt-1.5 text-sm leading-7 text-muted-fg">{channel.body}</p>
                      {channel.external ? (
                        <a
                          href={channel.href}
                          dir={channel.href.includes("@") && !channel.href.includes("subject") ? "ltr" : undefined}
                          className="mt-3 inline-flex min-h-11 items-center gap-1.5 text-sm font-bold text-primary-deep hover:underline"
                        >
                          {channel.hrefLabel}
                          <ArrowLeft className="h-4 w-4 shrink-0 -scale-x-100" aria-hidden />
                        </a>
                      ) : (
                        <Link
                          href={channel.href}
                          className="mt-3 inline-flex min-h-11 items-center gap-1.5 text-sm font-bold text-primary-deep hover:underline"
                        >
                          {channel.hrefLabel}
                          <ArrowLeft className="h-4 w-4 shrink-0 -scale-x-100" aria-hidden />
                        </Link>
                      )}
                    </article>
                  );
                })}
              </div>
            </Reveal>

            <Reveal delay={0.1}>
              <section
                aria-labelledby="contact-form-heading"
                className="rounded-3xl border border-border/70 bg-surface p-6 shadow-[0_12px_40px_rgba(5,47,46,0.05)] sm:p-7"
              >
                <h2 id="contact-form-heading" className="text-xl font-extrabold text-foreground">
                  پیام بفرستید
                </h2>
                <p className="mt-2 text-sm leading-7 text-muted-fg">
                  فرم زیر برنامه‌ی ایمیل شما را با متن آماده باز می‌کند؛ کافی است دکمه‌ی ارسال را در ایمیل بزنید.
                </p>
                <div className="mt-6">
                  <ContactForm />
                </div>
              </section>
            </Reveal>
          </div>

          <p className="mt-12 text-sm text-muted-fg">
            <Link href="/about" className="font-semibold text-primary-deep hover:underline">
              درباره ما
            </Link>
            {" · "}
            <Link href="/terms" className="font-semibold text-primary-deep hover:underline">
              قوانین استفاده
            </Link>
            {" · "}
            <Link href="/privacy" className="font-semibold text-primary-deep hover:underline">
              حریم خصوصی
            </Link>
            {" · "}
            <Link href="/register" className="font-semibold text-primary-deep hover:underline">
              ساخت حساب
            </Link>
          </p>
        </article>
      </main>
      <Footer />
    </div>
  );
}
