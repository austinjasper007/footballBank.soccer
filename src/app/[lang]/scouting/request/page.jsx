import ScoutRequestForm from "@/components/scouting/ScoutRequestForm";
import { countries } from "@/data/countries&code";
import { generateMetadata as generateSEOMetadata } from "@/lib/seo";
import { getDictionary } from "@/lib/dictionaries";

export async function generateMetadata({ params }) {
  const { lang } = await params;
  const dict = await getDictionary(lang);
  const seo = dict.scouting.seo;
  return generateSEOMetadata({
    title: seo.formTitle,
    description: seo.formDescription,
    keywords: seo.keywords,
    url: `/${lang}/scouting/request`,
    locale: lang,
  });
}

export default async function ScoutingRequestPage({ params }) {
  const { lang } = await params;
  const dict = await getDictionary(lang);
  const content = dict.scouting.form;
  const countryNames = new Intl.DisplayNames([lang], { type: "region" });
  const countryOptions = countries.map((country) => {
    const translatedName = countryNames.of(country.code);
    return {
      value: country.name,
      label: !translatedName || translatedName === country.code
        ? country.name
        : translatedName,
    };
  });

  return (
    <main className="relative isolate overflow-hidden bg-primary-navy px-4 pb-10 text-primary-text sm:px-6 sm:pb-14 lg:px-8">
      <div
        className="pointer-events-none absolute inset-x-0 top-0 -z-10 h-[34rem] opacity-80"
        style={{
          background:
            "radial-gradient(ellipse at 82% 8%, rgba(37,99,235,.28), transparent 42%), linear-gradient(180deg, #0b1220 0%, #111d33 100%)",
        }}
        aria-hidden="true"
      />
      <div className="mx-auto max-w-7xl">
        <div className="mb-8 max-w-3xl py-10 sm:py-14">
          <p className="eyebrow">{content.eyebrow}</p>
          <h1 className="mt-5 font-heading text-3xl leading-tight text-white uppercase sm:text-4xl">
            {content.title}
          </h1>
          <p className="mt-4 max-w-2xl text-base leading-7 text-slate-200 sm:text-lg sm:leading-8">
            {content.intro}
          </p>
        </div>
        <section aria-label={content.title}>
          <ScoutRequestForm
            lang={lang}
            translations={content}
            countryOptions={countryOptions}
          />
        </section>
      </div>
    </main>
  );
}
