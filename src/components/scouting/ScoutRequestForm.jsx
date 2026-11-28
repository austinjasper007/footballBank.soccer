"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import {
  scoutingAgeRanges,
  scoutingBudgetRanges,
  scoutingCompetitionTypes,
  scoutingFootPreferences,
  scoutingNationalities,
  scoutingOrganizationTypes,
  scoutingPlayingLevels,
  scoutingPositions,
  scoutingServiceTypes,
  scoutingTimelines,
} from "@/lib/scoutingOptions";
import { Button } from "@/components/ui/button";

function SelectField({ name, label, hint, required = true, options, chooseOption }) {
  return (
    <label className="block text-sm font-semibold leading-5 text-primary-text" htmlFor={name}>
      {label}{required ? " *" : ""}
      {hint && <span className="mt-1 block text-xs font-normal leading-5 text-slate-600">{hint}</span>}
      <select
        id={name}
        name={name}
        required={required}
        defaultValue=""
        className="mt-2 w-full rounded-md border border-slate-300 bg-white px-3 py-3 text-base font-normal text-primary-text shadow-sm"
      >
        <option value="" disabled>{chooseOption}</option>
        {options.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
    </label>
  );
}

function TextField({ name, label, type = "text", hint, required = true, maxLength }) {
  return (
    <label className="block text-sm font-semibold leading-5 text-primary-text" htmlFor={name}>
      {label}{required ? " *" : ""}
      {hint && <span className="mt-1 block text-xs font-normal leading-5 text-slate-600">{hint}</span>}
      <input
        id={name}
        name={name}
        type={type}
        required={required}
        maxLength={maxLength}
        autoComplete={
          name === "email"
            ? "email"
            : name === "phone"
              ? "tel"
              : name === "organizationName"
                ? "organization"
                : name === "contactName"
                  ? "name"
                  : "off"
        }
        className="mt-2 w-full rounded-md border border-slate-300 bg-white px-3 py-3 text-base font-normal text-primary-text shadow-sm"
      />
    </label>
  );
}

const fieldClass = "border border-slate-400/60 border-l-4 border-l-primary-action bg-[#e6edf5] p-5 shadow-sm sm:p-7";

function optionsWithLabels(values, labels) {
  return values.map((value, index) => ({
    value,
    label: labels[index] || value,
  }));
}

export default function ScoutRequestForm({ lang, translations, countryOptions }) {
  const [submitting, setSubmitting] = useState(false);
  const [result, setResult] = useState(null);
  const nationalityOptions = [
    { value: scoutingNationalities[0], label: translations.noNationalityPreference },
    ...countryOptions,
  ];

  async function handleSubmit(event) {
    event.preventDefault();
    setSubmitting(true);
    setResult(null);

    const formData = new FormData(event.currentTarget);
    const payload = Object.fromEntries(formData.entries());
    try {
      const response = await fetch("/api/scouting-requests", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await response.json();
      if (!response.ok) {
        throw new Error(translations.submissionError);
      }
      setResult(data);
    } catch (error) {
      setResult({ error: error.message || translations.submissionError });
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_18rem] lg:items-start">
      <form onSubmit={handleSubmit} className="space-y-5">
        {result?.success && (
          <div className="border border-emerald-200 bg-emerald-50 p-5 shadow-sm" role="status">
            <p className="text-sm font-semibold text-primary-text">{translations.successTitle}</p>
            <p className="mt-1 text-sm leading-6 text-slate-700">
              {translations.reference}: <span className="font-mono">{result.requestId}</span>. {translations.successMessage}
            </p>
            {!result.notificationSent && (
              <p className="mt-2 text-sm leading-6 text-accent-red">
                {translations.notificationWarning}
              </p>
            )}
          </div>
        )}
        {result?.error && (
          <p className="border border-red-200 bg-red-50 p-4 text-sm leading-6 text-red-800" role="alert">
            {result.error}
          </p>
        )}

        <fieldset className={fieldClass}>
          <legend className="bg-[#e6edf5] px-3 py-1 font-heading text-xl leading-tight text-primary-text uppercase sm:text-2xl">{translations.organizationSection}</legend>
          <p className="mb-5 mt-2 text-sm leading-6 text-slate-600">
            {translations.organizationIntro}
          </p>
          <div className="grid gap-5 md:grid-cols-2">
            <TextField name="organizationName" label={translations.organizationName} maxLength={160} />
            <SelectField name="organizationType" label={translations.organizationType} options={optionsWithLabels(scoutingOrganizationTypes, translations.options.organizationTypes)} chooseOption={translations.chooseOption} />
            <SelectField
              name="organizationCountry"
              label={translations.organizationCountry}
              options={countryOptions}
              chooseOption={translations.chooseOption}
            />
            <TextField name="contactName" label={translations.contactName} maxLength={120} />
            <TextField name="email" label={translations.email} type="email" maxLength={320} />
            <TextField name="phone" label={translations.phone} type="tel" maxLength={40} />
          </div>
        </fieldset>

        <fieldset className={fieldClass}>
          <legend className="bg-[#e6edf5] px-3 py-1 font-heading text-xl leading-tight text-primary-text uppercase sm:text-2xl">{translations.profileSection}</legend>
          <p className="mb-5 mt-2 text-sm leading-6 text-slate-600">
            {translations.profileIntro}
          </p>
          <div className="grid gap-5 md:grid-cols-2">
            <SelectField
              name="serviceType"
              label={translations.serviceType}
              options={optionsWithLabels(scoutingServiceTypes, translations.options.serviceTypes)}
              hint={translations.serviceHint}
              chooseOption={translations.chooseOption}
            />
            <SelectField name="ageRange" label={translations.ageRange} options={optionsWithLabels(scoutingAgeRanges, translations.options.ageRanges)} chooseOption={translations.chooseOption} />
            <SelectField
              name="position"
              label={translations.position}
              options={optionsWithLabels(scoutingPositions, translations.options.positions)}
              hint={translations.positionHint}
              chooseOption={translations.chooseOption}
            />
            <SelectField
              name="nationality"
              label={translations.nationality}
              options={nationalityOptions}
              hint={translations.nationalityHint}
              chooseOption={translations.chooseOption}
            />
            <SelectField name="playingLevel" label={translations.playingLevel} options={optionsWithLabels(scoutingPlayingLevels, translations.options.playingLevels)} chooseOption={translations.chooseOption} />
            <SelectField name="competitionType" label={translations.competitionType} options={optionsWithLabels(scoutingCompetitionTypes, translations.options.competitionTypes)} chooseOption={translations.chooseOption} />
            <SelectField name="preferredFoot" label={translations.preferredFoot} options={optionsWithLabels(scoutingFootPreferences, translations.options.footPreferences)} chooseOption={translations.chooseOption} />
          </div>
        </fieldset>

        <fieldset className={fieldClass}>
          <legend className="bg-[#e6edf5] px-3 py-1 font-heading text-xl leading-tight text-primary-text uppercase sm:text-2xl">{translations.parametersSection}</legend>
          <p className="mb-5 mt-2 text-sm leading-6 text-slate-600">
            {translations.parametersIntro}
          </p>
          <div className="grid gap-5 md:grid-cols-2">
            <SelectField
              name="budgetRange"
              label={translations.budgetRange}
              options={optionsWithLabels(scoutingBudgetRanges, translations.options.budgetRanges)}
              hint={translations.budgetHint}
              chooseOption={translations.chooseOption}
            />
            <SelectField
              name="timeline"
              label={translations.timeline}
              options={optionsWithLabels(scoutingTimelines, translations.options.timelines)}
              chooseOption={translations.chooseOption}
            />
          </div>
          <label className="mt-5 block text-sm font-semibold leading-5 text-primary-text" htmlFor="extraDescription">
            {translations.extraDescription}
            <span className="mt-1 block text-xs font-normal leading-5 text-slate-600">
              {translations.extraDescriptionHint}
            </span>
            <textarea
              id="extraDescription"
              name="extraDescription"
              maxLength={3000}
              rows={6}
              className="mt-2 w-full resize-y rounded-md border border-slate-300 bg-white px-3 py-3 text-base font-normal leading-7 text-primary-text shadow-sm"
              placeholder={translations.extraDescriptionPlaceholder}
            />
            <span className="mt-1 block text-right text-xs font-normal text-slate-600">{translations.descriptionLimit}</span>
          </label>
        </fieldset>

        <div className="sr-only" aria-hidden="true">
          <label htmlFor="website">Leave this field empty</label>
          <input id="website" name="website" type="text" tabIndex={-1} autoComplete="off" />
        </div>
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <p className="max-w-xl text-sm leading-6 text-slate-200">
            {translations.privacyNote}
          </p>
          <Button type="submit" variant="action" size="lg" disabled={submitting}>
            {submitting ? translations.sending : translations.submit} <ArrowUpRight />
          </Button>
        </div>
      </form>

      <aside className="border border-white/15 bg-secondary-bg p-6 text-primary-text-inverse shadow-lg lg:sticky lg:top-28">
        <p className="text-sm font-bold uppercase tracking-[0.16em] text-primary-accent">
          {translations.nextTitle}
        </p>
        <ol className="mt-5 space-y-5">
          {translations.nextSteps.map((step, index) => (
            <li key={step.title} className="border-t border-white/25 pt-4">
              <span className="font-heading text-sm text-primary-accent">{String(index + 1).padStart(2, "0")}</span>
              <h2 className="mt-1 font-heading text-xl uppercase">{step.title}</h2>
              <p className="mt-1 text-sm leading-6 text-white/85">{step.copy}</p>
            </li>
          ))}
        </ol>
        <Link
          href={`/${lang}/scouting`}
          className="mt-6 inline-flex items-center gap-2 text-sm font-semibold text-primary-accent hover:underline"
        >
          {translations.learnMore} <ArrowUpRight className="size-4" />
        </Link>
      </aside>
    </div>
  );
}
