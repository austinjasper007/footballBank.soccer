import { countries } from "@/data/countries&code";

export const scoutingOrganizationTypes = [
  "Professional club",
  "Academy",
  "Semi-professional club",
  "Football agency",
  "Federation",
  "Other football organization",
];

export const scoutingServiceTypes = [
  "Individual player recruitment",
  "Multi-player shortlist",
  "Live match scouting",
  "Video and performance analysis",
  "Player monitoring and follow-up",
  "Recruitment strategy and market mapping",
];

export const scoutingAgeRanges = [
  "Under 16",
  "16–18",
  "19–21",
  "22–24",
  "25–27",
  "28 and over",
  "No age preference",
];

export const scoutingPositions = [
  "Goalkeeper",
  "Centre-back",
  "Full-back",
  "Wing-back",
  "Defensive midfielder",
  "Central midfielder",
  "Attacking midfielder",
  "Winger",
  "Forward",
  "Striker",
  "Any position",
];

export const scoutingNationalities = [
  "No nationality preference",
  ...countries.map((country) => country.name),
];

export const scoutingPlayingLevels = [
  "Academy / youth",
  "Reserve / development",
  "Semi-professional",
  "Professional",
  "Top-flight / elite",
  "No level preference",
];

export const scoutingCompetitionTypes = [
  "Domestic league",
  "Domestic cup",
  "Continental competition",
  "International competition",
  "Any competition",
];

export const scoutingBudgetRanges = [
  "Not set yet",
  "Free transfer / loan",
  "Under $50,000",
  "$50,000–$250,000",
  "$250,000–$1 million",
  "$1 million–$5 million",
  "Over $5 million",
  "Prefer to discuss privately",
];

export const scoutingTimelines = [
  "Immediately",
  "Within 1 month",
  "Within 1–3 months",
  "Next transfer window",
  "Within 6–12 months",
  "Ongoing / no fixed date",
];

export const scoutingFootPreferences = [
  "Right",
  "Left",
  "Either foot",
];

export const scoutingRequestStatuses = [
  "NEW",
  "REVIEWING",
  "SHORTLISTED",
  "COMPLETED",
  "DECLINED",
];

const selectFields = {
  organizationType: scoutingOrganizationTypes,
  serviceType: scoutingServiceTypes,
  ageRange: scoutingAgeRanges,
  position: scoutingPositions,
  nationality: scoutingNationalities,
  playingLevel: scoutingPlayingLevels,
  competitionType: scoutingCompetitionTypes,
  budgetRange: scoutingBudgetRanges,
  timeline: scoutingTimelines,
  preferredFoot: scoutingFootPreferences,
};

const textLimits = {
  organizationName: 160,
  organizationCountry: 100,
  contactName: 120,
  email: 320,
  phone: 40,
  extraDescription: 3000,
};

export function validateScoutingRequest(input) {
  const errors = {};
  const data = {};

  for (const [field, maxLength] of Object.entries(textLimits)) {
    const value = input[field];
    if (typeof value !== "string") {
      if (field !== "extraDescription") errors[field] = "This field is required.";
      data[field] = "";
      continue;
    }

    data[field] = value.trim();
    if (field !== "extraDescription" && !data[field]) {
      errors[field] = "This field is required.";
    } else if (data[field].length > maxLength) {
      errors[field] = `Must be ${maxLength} characters or fewer.`;
    }
  }

  if (data.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(data.email)) {
    errors.email = "Enter a valid email address.";
  }

  if (
    data.organizationCountry &&
    !countries.some((country) => country.name === data.organizationCountry)
  ) {
    errors.organizationCountry = "Choose a country from the list.";
  }

  for (const [field, options] of Object.entries(selectFields)) {
    const value = input[field];
    if (typeof value !== "string" || !options.includes(value)) {
      errors[field] = "Choose an option from the list.";
    } else {
      data[field] = value;
    }
  }

  return Object.keys(errors).length ? { errors } : { data };
}
