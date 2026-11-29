import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  generateMetadata as generateSEOMetadata,
  generateStructuredData,
} from "@/lib/seo";
import { getDictionary } from "@/lib/dictionaries";

export async function generateMetadata({ params }) {
  const { lang } = await params;
  const dict = await getDictionary(lang);
  const seo = dict.scouting.seo;
  return generateSEOMetadata({
    title: seo.pageTitle,
    description: seo.pageDescription,
    keywords: seo.keywords,
    url: `/${lang}/scouting`,
    locale: lang,
  });
}

export default async function ScoutingPage({ params }) {
  const { lang } = await params;
  const dict = await getDictionary(lang);
  const content = dict.scouting.page;
  const structuredData = generateStructuredData("service", {
    name: dict.scouting.seo.pageTitle,
    serviceType: dict.scouting.seo.pageTitle,
    description: dict.scouting.seo.pageDescription,
    url: `/${lang}/scouting`,
    locale: lang,
  });

  return (
    <main className="bg-[#f5f7fb] text-primary-text">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(structuredData) }}
      />
      <section className="relative isolate overflow-hidden bg-primary-navy text-primary-text-inverse">
        <div
          className="absolute inset-0 -z-10 bg-cover bg-center"
          style={{
            backgroundImage:
              "linear-gradient(90deg, rgba(11,18,32,.97) 0%, rgba(11,18,32,.92) 48%, rgba(11,18,32,.74) 100%), url('/heroPhotos/Hero-section-bg-darkened.jpg')",
          }}
          aria-hidden="true"
        />
        <div className="mx-auto grid min-h-[500px] max-w-7xl items-center gap-12 px-6 py-16 lg:grid-cols-[1.1fr_.9fr] lg:px-10 lg:py-24">
          <div>
            <p className="eyebrow">{content.eyebrow}</p>
            <h1 className="mt-6 max-w-3xl font-heading text-3xl leading-[1.12] uppercase sm:text-4xl lg:text-4xl">
              {content.title}
            </h1>
            <p className="mt-6 max-w-2xl text-base leading-8 text-white/90 sm:text-lg">
              {content.summary}
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Button variant="action" size="lg" asChild>
                <Link href={`/${lang}/scouting/request`}>
                  {content.requestButton} <ArrowUpRight />
                </Link>
              </Button>
              <a
                href="#how-we-work"
                className="inline-flex min-h-11 items-center border border-white/55 px-5 text-sm font-semibold text-white transition-colors hover:border-primary-accent hover:text-primary-accent"
              >
                {content.processButton}
              </a>
            </div>
          </div>
          <div className="border border-white/30 bg-primary-navy/95 p-6 shadow-xl sm:p-8">
            <p className="text-sm font-bold uppercase tracking-[0.16em] text-primary-accent">
              {content.purposeLabel}
            </p>
            <p className="mt-5 font-heading text-2xl leading-tight uppercase sm:text-3xl">
              {content.purposeHeading}
            </p>
            <p className="mt-5 text-base leading-7 text-white/90">
              {content.purposeCopy}
            </p>
            <div className="mt-7 border-t border-white/20 pt-5">
              <p className="text-sm font-bold uppercase tracking-[0.12em] text-primary-accent">
                {content.frameworkTitle}
              </p>
              <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
                {content.frameworkItems.map((item, index) => (
                  <div
                    key={item.title}
                    className="flex gap-3 border border-white/10 bg-secondary-bg/80 p-3"
                  >
                    <span className="mt-0.5 font-heading text-sm text-primary-accent">
                      0{index + 1}
                    </span>
                    <div className="min-w-0">
                      <h2 className="font-heading text-base uppercase leading-snug">
                        {item.title}
                      </h2>
                      <p className="mt-1 text-sm leading-5 text-white/80">
                        {item.copy}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-7xl px-6 py-16 lg:px-10 lg:py-20">
        <div className="grid gap-10 lg:grid-cols-[.8fr_1.2fr] lg:gap-20">
          <div>
            <p className="eyebrow text-amber-800">{content.mandateLabel}</p>
            <h2 className="mt-5 font-heading text-2xl leading-tight uppercase sm:text-3xl">
              {content.mandateHeading}
            </h2>
          </div>
          <div className="space-y-5 text-base leading-8 text-slate-700">
            {content.mandateParagraphs.map((paragraph) => (
              <p key={paragraph}>{paragraph}</p>
            ))}
          </div>
        </div>
      </section>

      <section className="border-y border-slate-200 bg-white">
        <div className="mx-auto max-w-7xl px-6 py-16 lg:px-10 lg:py-20">
          <p className="eyebrow text-amber-800">{content.servicesLabel}</p>
          <h2 className="mt-5 max-w-3xl font-heading text-2xl leading-tight uppercase sm:text-3xl">
            {content.servicesHeading}
          </h2>
          <div className="mt-10 grid gap-4 md:grid-cols-2">
            {content.services.map((service, index) => (
              <article
                key={service.title}
                className={`border border-slate-300 border-t-4 bg-[#e8eef5] p-6 shadow-sm transition-shadow hover:shadow-md sm:p-8 ${
                  index % 2 === 0 ? "border-t-primary-action" : "border-t-primary-accent"
                }`}
              >
                <span className="font-heading text-sm text-primary-action">
                  {String(index + 1).padStart(2, "0")}
                </span>
                <h3 className="mt-4 font-heading text-xl leading-snug uppercase">
                  {service.title}
                </h3>
                <p className="mt-3 text-base leading-7 text-slate-700">
                  {service.description}
                </p>
              </article>
            ))}
          </div>
        </div>
      </section>

      <section id="how-we-work" className="mx-auto max-w-7xl px-6 py-16 lg:px-10 lg:py-20">
        <div className="grid gap-10 lg:grid-cols-[.7fr_1.3fr] lg:gap-20">
          <div>
            <p className="eyebrow text-amber-800">{content.processLabel}</p>
            <h2 className="mt-5 font-heading text-2xl uppercase sm:text-3xl">
              {content.processHeading}
            </h2>
            <p className="mt-5 text-base leading-8 text-slate-700">
              {content.processIntro}
            </p>
          </div>
          <div>
            {content.steps.map((step, index) => (
              <div
                key={step.title}
                className="grid gap-3 border-t border-divider py-5 sm:grid-cols-[4rem_10rem_1fr] sm:gap-5"
              >
                <span className="font-heading text-sm text-primary-action">
                  0{index + 1}
                </span>
                <h3 className="font-heading text-lg uppercase sm:text-xl">{step.title}</h3>
                <p className="text-base leading-7 text-slate-700">
                  {step.description}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="bg-primary-navy text-primary-text-inverse">
        <div className="mx-auto flex max-w-7xl flex-col gap-8 px-6 py-12 sm:flex-row sm:items-center sm:justify-between lg:px-10">
          <div>
            <p className="eyebrow">{content.ctaEyebrow}</p>
            <h2 className="mt-4 max-w-2xl font-heading text-xl uppercase sm:text-2xl">
              {content.ctaHeading}
            </h2>
            <p className="mt-3 max-w-2xl text-base leading-7 text-white/85">
              {content.ctaDescription}
            </p>
          </div>
          <Button variant="action" size="lg" asChild>
            <Link href={`/${lang}/scouting/request`}>
              {content.ctaButton} <ArrowUpRight />
            </Link>
          </Button>
        </div>
      </section>
    </main>
  );
}
