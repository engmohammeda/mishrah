import {
  boolean,
  integer,
  jsonb,
  pgTable,
  serial,
  text,
  timestamp,
} from "drizzle-orm/pg-core";

/**
 * Every row represents a job listing parsed from Haraj (live verification or verified seed).
 * Separates advertiser location from actual workplace location extracted from the ad text.
 */
export const opportunities = pgTable("opportunities", {
  id: serial("id").primaryKey(),
  harajId: text("haraj_id").notNull().unique(),
  url: text("url").notNull(),
  title: text("title").notNull(),
  description: text("description").notNull().default(""),
  author: text("author"),
  employer: text("employer"),
  city: text("city").notNull().default("الرياض"),
  district: text("district"),
  region: text("region").notNull().default("غير محددة"),
  advertiserCity: text("advertiser_city"),
  advertiserDistrict: text("advertiser_district"),
  advertiserRegion: text("advertiser_region"),
  workCity: text("work_city"),
  workCities: jsonb("work_cities").$type<string[]>().notNull().default([]),
  workDistrict: text("work_district"),
  locationSource: text("location_source").notNull().default("unknown"),
  locationEvidence: text("location_evidence"),
  locationConflict: boolean("location_conflict").notNull().default(false),
  publishedMapUrl: text("published_map_url"),
  category: text("category").notNull().default("other"),
  offerType: text("offer_type"),
  employmentType: text("employment_type"),
  experienceLevel: text("experience_level"),
  qualification: text("qualification"),
  genderPolicy: text("gender_policy").notNull().default("any"),
  shiftType: text("shift_type"),
  tags: jsonb("tags").$type<string[]>().notNull().default([]),
  hiringEvidence: text("hiring_evidence"),
  classificationConfidence: integer("classification_confidence").notNull().default(0),
  classificationVersion: integer("classification_version").notNull().default(0),
  contentKey: text("content_key"),
  duplicateOf: integer("duplicate_of"),
  verificationSource: text("verification_source").notNull().default("legacy-unverified"),
  publishedRaw: text("published_raw"),
  postedHoursAgo: integer("posted_hours_ago"),
  observedAt: timestamp("observed_at", { withTimezone: true }).notNull().defaultNow(),
  activityAt: timestamp("activity_at", { withTimezone: true }),
  publishedAt: timestamp("published_at", { withTimezone: true }),
  sourceUpdatedAt: timestamp("source_updated_at", { withTimezone: true }),
  timeKind: text("time_kind").notNull().default("relative"),
  saved: boolean("saved").notNull().default(false),
  applicationStage: text("application_stage").notNull().default("none"),
  interviewAt: timestamp("interview_at", { withTimezone: true }),
  openedAt: timestamp("opened_at", { withTimezone: true }),
  pageOpened: boolean("page_opened").notNull().default(false),
  httpStatus: integer("http_status"),
  active: boolean("active").notNull().default(true),
  sourceQuery: text("source_query").notNull().default(""),
  status: text("status").notNull().default("review"),
  exclusionKind: text("exclusion_kind"),
  exclusionReason: text("exclusion_reason"),
  redFlags: jsonb("red_flags").$type<string[]>().notNull().default([]),
  salaryText: text("salary_text"),
  salarySar: integer("salary_sar"),
  salaryMaxSar: integer("salary_max_sar"),
  schedule: text("schedule"),
  requirements: text("requirements"),
  computerSkills: text("computer_skills"),
  contactMethod: text("contact_method"),
  contactValue: text("contact_value"),
  residentsStatus: text("residents_status").notNull().default("unknown"),
  drivingStatus: text("driving_status").notNull().default("unclear"),
  stabilityNote: text("stability_note"),
  whyFits: text("why_fits"),
  toConfirm: text("to_confirm"),
  scoreStability: integer("score_stability").notNull().default(0),
  scoreSpeed: integer("score_speed").notNull().default(0),
  scoreFit: integer("score_fit").notNull().default(0),
  scoreFreshness: integer("score_freshness").notNull().default(0),
  scoreClarity: integer("score_clarity").notNull().default(0),
  scoreResidents: integer("score_residents").notNull().default(0),
  scoreDeduction: integer("score_deduction").notNull().default(0),
  deductionNote: text("deduction_note"),
  score: integer("score").notNull().default(0),
  notes: text("notes"),
  contactedAt: timestamp("contacted_at", { withTimezone: true }),
  firstSeenAt: timestamp("first_seen_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
});

/** Search matrix: structured Arabic job keyword groups executed term by term. */
export const scanTerms = pgTable("scan_terms", {
  id: serial("id").primaryKey(),
  groupNo: integer("group_no").notNull(),
  term: text("term").notNull().unique(),
  executed: boolean("executed").notNull().default(false),
  lastRunAt: timestamp("last_run_at", { withTimezone: true }),
  examined: integer("examined").notNull().default(0),
  kept: integer("kept").notNull().default(0),
  excluded: integer("excluded").notNull().default(0),
  note: text("note"),
});

/** Audit trail for every live Haraj scan attempt (success or failure). */
export const scanRuns = pgTable("scan_runs", {
  id: serial("id").primaryKey(),
  classificationVersion: integer("classification_version").notNull().default(0),
  term: text("term").notNull(),
  groupNo: integer("group_no").notNull().default(0),
  startedAt: timestamp("started_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
  finishedAt: timestamp("finished_at", { withTimezone: true }),
  durationMs: integer("duration_ms"),
  examined: integer("examined").notNull().default(0),
  opened: integer("opened").notNull().default(0),
  kept: integer("kept").notNull().default(0),
  excluded: integer("excluded").notNull().default(0),
  error: text("error"),
});

/** Saved search presets & instant Haraj search shortcuts for the job seeker. */
export const savedSearches = pgTable("saved_searches", {
  id: serial("id").primaryKey(),
  name: text("name").notNull(),
  query: text("query").notNull().default(""),
  harajTerm: text("haraj_term"),
  filters: jsonb("filters").$type<Record<string, unknown>>().notNull().default({}),
  lastRunAt: timestamp("last_run_at", { withTimezone: true }),
  lastMatchCount: integer("last_match_count").notNull().default(0),
  pinned: boolean("pinned").notNull().default(true),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

/** Personal job-seeker profile — filled manually without hidden assumptions. */
export const profiles = pgTable("profiles", {
  id: integer("id").primaryKey().default(1),
  fullName: text("full_name"),
  jobTitleTarget: text("job_title_target"),
  nationality: text("nationality"),
  preferredCity: text("preferred_city"),
  district: text("district"),
  iqamaTransferable: text("iqama_transferable").default("unknown"),
  yearsExperience: integer("years_experience"),
  experienceNote: text("experience_note"),
  englishLevel: text("english_level"),
  excelLevel: text("excel_level"),
  skills: jsonb("skills").$type<string[]>().notNull().default([]),
  preferredCategories: jsonb("preferred_categories").$type<string[]>().notNull().default([]),
  selectedRegions: jsonb("selected_regions").$type<string[]>().notNull().default([]),
  hideDriving: boolean("hide_driving").notNull().default(false),
  searchPreferences: jsonb("search_preferences").$type<Record<string, unknown>>().notNull().default({}),
  acceptRetail: boolean("accept_retail").notNull().default(true),
  acceptRestaurant: boolean("accept_restaurant").notNull().default(true),
  salaryTarget: integer("salary_target"),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

/** Shared expiring lease and transparent record of actual source refreshes. */
export const liveSync = pgTable("live_sync", {
  id: integer("id").primaryKey().default(1),
  state: text("state").notNull().default("idle"),
  leaseToken: text("lease_token"),
  leaseUntil: timestamp("lease_until", { withTimezone: true }),
  nextAllowedAt: timestamp("next_allowed_at", { withTimezone: true }),
  lastStartedAt: timestamp("last_started_at", { withTimezone: true }),
  lastSuccessAt: timestamp("last_success_at", { withTimezone: true }),
  lastFinishedAt: timestamp("last_finished_at", { withTimezone: true }),
  lastError: text("last_error"),
  sourceCursor: integer("source_cursor").notNull().default(0),
  lastAdded: integer("last_added").notNull().default(0),
  lastExamined: integer("last_examined").notNull().default(0),
  sourcesChecked: integer("sources_checked").notNull().default(0),
});

export type Opportunity = typeof opportunities.$inferSelect;
export type NewOpportunity = typeof opportunities.$inferInsert;
export type ScanTerm = typeof scanTerms.$inferSelect;
export type ScanRun = typeof scanRuns.$inferSelect;
export type SavedSearch = typeof savedSearches.$inferSelect;
export type Profile = typeof profiles.$inferSelect;
