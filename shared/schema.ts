import { z } from "zod";

// --- Scrape Job ---
export const scrapeStatusEnum = z.enum([
  "pending",
  "planning",
  "searching",
  "visiting_places",
  "extracting_reviews",
  "generating_script",
  "executing",
  "completed",
  "failed",
]);
export type ScrapeStatus = z.infer<typeof scrapeStatusEnum>;

// Agent log entry
export const agentLogSchema = z.object({
  timestamp: z.string(),
  step: z.string(),
  message: z.string(),
  type: z.enum(["info", "success", "warning", "error", "code", "plan"]),
});
export type AgentLog = z.infer<typeof agentLogSchema>;

// The AI-generated scraping plan
export const scrapingPlanSchema = z.object({
  searchQuery: z.string(),
  dataType: z.enum(["reviews", "listings", "photos", "menus", "contact_info", "custom"]),
  maxPlaces: z.number(),
  maxReviewsPerPlace: z.number(),
  fields: z.array(z.string()),
  steps: z.array(z.string()),
});
export type ScrapingPlan = z.infer<typeof scrapingPlanSchema>;

// A place found in search results
export const placeSchema = z.object({
  name: z.string(),
  rating: z.string().optional(),
  reviewCount: z.string().optional(),
  category: z.string().optional(),
  address: z.string().optional(),
  detailUrl: z.string().optional(),
  image: z.string().optional(),
});
export type Place = z.infer<typeof placeSchema>;

// An individual review
export const reviewSchema = z.object({
  placeName: z.string(),
  reviewerName: z.string(),
  rating: z.string().optional(),
  text: z.string(),
  date: z.string().optional(),
  likesCount: z.string().optional(),
  ownerReply: z.string().optional(),
});
export type Review = z.infer<typeof reviewSchema>;

// Full scrape job
export interface ScrapeJob {
  id: string;
  prompt: string;
  status: ScrapeStatus;
  plan: ScrapingPlan | null;
  logs: AgentLog[];
  places: Place[];
  reviews: Review[];
  generatedScript: string | null;
  totalPlaces: number;
  totalReviews: number;
  createdAt: string;
  completedAt: string | null;
  error: string | null;
}

// Create job request
export const createJobSchema = z.object({
  prompt: z.string().min(1, "Prompt is required"),
  maxPlaces: z.number().min(1).max(20).default(5),
  maxReviewsPerPlace: z.number().min(1).max(50).default(10),
});
export type CreateJobRequest = z.infer<typeof createJobSchema>;
