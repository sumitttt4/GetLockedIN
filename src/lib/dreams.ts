import type {
  Dream,
  DreamCategory,
  DreamMilestone,
  PublicDreamWithAuthor,
  TrackingType,
} from "./types";

export const DREAM_CATEGORIES: {
  id: DreamCategory;
  label: string;
  color: string;
  bg: string;
}[] = [
  { id: "life", label: "Life", color: "text-amber-800", bg: "bg-amber-50 border-amber-200/80" },
  { id: "startup", label: "Startup", color: "text-emerald-800", bg: "bg-emerald-50 border-emerald-200/80" },
  { id: "career", label: "Career", color: "text-sky-800", bg: "bg-sky-50 border-sky-200/80" },
  { id: "finance", label: "Finance", color: "text-teal-800", bg: "bg-teal-50 border-teal-200/80" },
  { id: "fitness", label: "Fitness", color: "text-rose-800", bg: "bg-rose-50 border-rose-200/80" },
  { id: "learning", label: "Learning", color: "text-indigo-800", bg: "bg-indigo-50 border-indigo-200/80" },
  { id: "creative", label: "Creative", color: "text-orange-800", bg: "bg-orange-50 border-orange-200/80" },
];

export const UNIT_PRESETS = [
  { label: "₹ (INR)", value: "₹" },
  { label: "$ (USD)", value: "$" },
  { label: "€ (EUR)", value: "€" },
  { label: "km", value: "km" },
  { label: "books", value: "books" },
  { label: "users", value: "users" },
  { label: "days", value: "days" },
  { label: "kg", value: "kg" },
  { label: "hours", value: "hours" },
  { label: "projects", value: "projects" },
];

export function getCategoryStyle(category: string | null | undefined) {
  const normalized = (category || "life").toLowerCase();
  const found = DREAM_CATEGORIES.find((c) => c.id === normalized);
  if (found) return found;
  // Map legacy "personal" category cleanly
  if (normalized === "personal") return DREAM_CATEGORIES[0];
  return DREAM_CATEGORIES[0];
}

export function sanitizeUsername(raw: string): string {
  return raw
    .trim()
    .toLowerCase()
    .replace(/^@+/, "")
    .replace(/[^a-z0-9_]/g, "")
    .slice(0, 24);
}

export function computeProgressPercent(params: {
  tracking_type?: TrackingType | string | null;
  current_value?: number | null;
  target_value?: number | null;
  milestones?: DreamMilestone[] | null;
  progress_percent?: number | null;
  status?: string | null;
}): number {
  if (params.status === "completed") return 100;

  const type = params.tracking_type || "metric";

  if (type === "milestones") {
    const list = Array.isArray(params.milestones) ? params.milestones : [];
    if (list.length === 0) return clampPercent(params.progress_percent ?? 0);
    const done = list.filter((m) => m.done).length;
    return clampPercent(Math.round((done / list.length) * 100));
  }

  if (type === "metric") {
    const target = Number(params.target_value ?? 0);
    const current = Number(params.current_value ?? 0);
    if (target > 0) {
      return clampPercent(Math.round((current / target) * 100));
    }
  }

  return clampPercent(params.progress_percent ?? 0);
}

export function clampPercent(val: number): number {
  if (Number.isNaN(val)) return 0;
  return Math.max(0, Math.min(100, Math.round(val)));
}

export function formatMetricValue(value: number | null | undefined, unit: string | null | undefined): string {
  const num = Number(value ?? 0);
  const formatted = new Intl.NumberFormat("en-US", {
    maximumFractionDigits: 2,
  }).format(num);

  const u = (unit || "").trim();
  if (!u) return formatted;

  // Prefix currency symbols
  if (u === "$" || u === "USD") return `$${formatted}`;
  if (u === "₹" || u === "INR") return `₹${formatted}`;
  if (u === "€" || u === "EUR") return `€${formatted}`;
  if (u === "£" || u === "GBP") return `£${formatted}`;

  return `${formatted} ${u}`;
}

export function getDreamProgressSummary(dream: Pick<
  Dream,
  "tracking_type" | "current_value" | "target_value" | "unit" | "milestones" | "progress_percent" | "status"
>): string {
  if (dream.status === "completed") {
    if (dream.tracking_type === "metric" && dream.target_value) {
      return `${formatMetricValue(dream.target_value, dream.unit)} achieved`;
    }
    return "Dream achieved";
  }

  if (dream.tracking_type === "milestones") {
    const list = Array.isArray(dream.milestones) ? dream.milestones : [];
    const done = list.filter((m) => m.done).length;
    if (list.length > 0) {
      return `${done} of ${list.length} milestones completed`;
    }
  }

  if (dream.tracking_type === "metric" && dream.target_value && dream.target_value > 0) {
    return `${formatMetricValue(dream.current_value, dream.unit)} of ${formatMetricValue(dream.target_value, dream.unit)}`;
  }

  return `${dream.progress_percent}% of the way there`;
}

export function getStageLabel(progress: number, status: string): {
  label: string;
  tone: string;
} {
  if (status === "completed" || progress >= 100) {
    return { label: "Achieved", tone: "bg-emerald-100 text-emerald-800 border-emerald-200" };
  }
  if (status === "paused") {
    return { label: "Paused", tone: "bg-stone-100 text-stone-600 border-stone-200" };
  }
  if (progress >= 75) {
    return { label: "Almost There", tone: "bg-teal-50 text-teal-800 border-teal-200" };
  }
  if (progress >= 25) {
    return { label: "Making Progress", tone: "bg-amber-50 text-amber-800 border-amber-200" };
  }
  if (progress > 0) {
    return { label: "Underway", tone: "bg-orange-50 text-orange-800 border-orange-200" };
  }
  return { label: "Just Started", tone: "bg-stone-100 text-stone-700 border-stone-200" };
}

export function formatRelativeTime(dateInput: string | null | undefined): string {
  if (!dateInput) return "Recently";
  const date = new Date(dateInput);
  if (Number.isNaN(date.getTime())) return "Recently";

  const diffMs = Date.now() - date.getTime();
  const diffMins = Math.floor(diffMs / 60000);
  if (diffMins < 1) return "Just now";
  if (diffMins < 60) return `${diffMins}m ago`;

  const diffHours = Math.floor(diffMins / 60);
  if (diffHours < 24) return `${diffHours}h ago`;

  const diffDays = Math.floor(diffHours / 24);
  if (diffDays === 1) return "Yesterday";
  if (diffDays < 30) return `${diffDays}d ago`;

  return date.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: date.getFullYear() !== new Date().getFullYear() ? "numeric" : undefined,
  });
}

export function formatShortDate(dateInput: string | null | undefined): string {
  if (!dateInput) return "";
  const d = new Date(dateInput);
  if (Number.isNaN(d.getTime())) return "";
  return d.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

export function getAvatarUrl(username: string, avatarUrl?: string | null): string {
  if (avatarUrl && avatarUrl.trim().length > 0) return avatarUrl;
  const seed = encodeURIComponent(username || "dreamer");
  return `https://api.dicebear.com/9.x/notionists/svg?seed=${seed}&backgroundColor=f3efe6,e7e5e4,fde68a,d1fae5`;
}

export function normalizeDreamRow(row: any): Dream {
  const milestones: DreamMilestone[] = Array.isArray(row.milestones)
    ? row.milestones
    : [];

  const trackingType: TrackingType =
    row.tracking_type === "milestones" || row.tracking_type === "percentage" || row.tracking_type === "metric"
      ? row.tracking_type
      : row.target_value
      ? "metric"
      : "percentage";

  const progress = computeProgressPercent({
    tracking_type: trackingType,
    current_value: row.current_value,
    target_value: row.target_value,
    milestones,
    progress_percent: row.progress_percent,
    status: row.status,
  });

  return {
    id: row.id,
    user_id: row.user_id,
    title: row.title,
    description: row.description ?? null,
    category: row.category || "life",
    tracking_type: trackingType,
    starting_note: row.starting_note ?? null,
    current_note: row.current_note ?? null,
    progress_percent: progress,
    milestones,
    target_value: row.target_value !== null && row.target_value !== undefined ? Number(row.target_value) : null,
    current_value: Number(row.current_value ?? 0),
    unit: row.unit ?? "",
    deadline: row.deadline ?? null,
    visibility: row.visibility === "private" ? "private" : "public",
    status: row.status || "active",
    is_pinned: Boolean(row.is_pinned),
    created_at: row.created_at,
    updated_at: row.updated_at || row.created_at,
    achieved_at: row.achieved_at ?? null,
    likes_count: Number(row.likes_count ?? 0),
    user_has_liked: Boolean(row.user_has_liked),
    updates_count: Number(row.updates_count ?? 0),
  };
}

/**
 * Sample journeys displayed ONLY as clear illustrative examples when the database
 * has no public dreams yet, so first-time visitors immediately understand the format.
 */
export const SAMPLE_DREAMS: PublicDreamWithAuthor[] = [
  {
    id: "sample-home-parents",
    user_id: "sample-1",
    title: "Save for my parents' retirement home",
    description: "Putting aside freelance & salary savings every single month until we hand them the keys.",
    category: "finance",
    tracking_type: "metric",
    starting_note: "Started at ₹0 right after clearing my education loan.",
    current_note: "Crossed ₹18.5L after landing two Q4 retainers and cutting impulse spends.",
    progress_percent: 37,
    milestones: [],
    target_value: 5000000,
    current_value: 1850000,
    unit: "₹",
    deadline: "2028-12-31",
    visibility: "public",
    status: "active",
    is_pinned: true,
    created_at: "2026-02-14T10:00:00Z",
    updated_at: "2026-12-22T14:00:00Z",
    likes_count: 48,
    updates_count: 14,
    is_sample: true,
    author: {
      id: "sample-1",
      username: "aarav_builds",
      display_name: "Aarav Mehta",
      avatar_url: null,
    },
  },
  {
    id: "sample-first-saas",
    user_id: "sample-2",
    title: "Grow my side project to $3,000/mo",
    description: "Building an invoicing helper for solo designers on evenings and weekends.",
    category: "startup",
    tracking_type: "metric",
    starting_note: "Just a Figma sketch and 0 paying users.",
    current_note: "Onboarded customer #19 this week — Stripe MRR just hit $1,140!",
    progress_percent: 38,
    milestones: [],
    target_value: 3000,
    current_value: 1140,
    unit: "$",
    deadline: "2027-06-30",
    visibility: "public",
    status: "active",
    is_pinned: false,
    created_at: "2026-05-03T08:00:00Z",
    updated_at: "2026-12-23T09:30:00Z",
    likes_count: 34,
    updates_count: 11,
    is_sample: true,
    agent_summary: {
      total_tokens: 18_400_000,
      total_cost_usd: 54,
      total_sessions: 19,
      breakdown: [
        { agent_key: "claude", agent_name: "Claude", tokens: 10_200_000, cost_usd: 36, sessions: 10, share_percent: 55 },
        { agent_key: "gemini", agent_name: "Gemini", tokens: 5_100_000, cost_usd: 11, sessions: 5, share_percent: 28 },
        { agent_key: "opencode", agent_name: "OpenCode", tokens: 3_100_000, cost_usd: 7, sessions: 4, share_percent: 17 },
      ],
    },
    author: {
      id: "sample-2",
      username: "maya_ships",
      display_name: "Maya Lin",
      avatar_url: null,
    },
  },
  {
    id: "sample-half-marathon",
    user_id: "sample-3",
    title: "Run my first half marathon without stopping",
    description: "Going from couch to 21.1 km step by step.",
    category: "fitness",
    tracking_type: "milestones",
    starting_note: "Could barely run 2 km without getting winded.",
    current_note: "Completed my first 15 km Sunday long run in 1h 32m! Legs tired, heart happy.",
    progress_percent: 75,
    milestones: [
      { id: "m1", title: "Run 5 km non-stop", done: true },
      { id: "m2", title: "Complete a 10 km race", done: true },
      { id: "m3", title: "Hit 15 km training run", done: true },
      { id: "m4", title: "Cross the 21.1 km finish line", done: false },
    ],
    target_value: null,
    current_value: 0,
    unit: "",
    deadline: "2027-02-15",
    visibility: "public",
    status: "active",
    is_pinned: false,
    created_at: "2026-07-01T06:00:00Z",
    updated_at: "2026-12-21T07:15:00Z",
    likes_count: 61,
    updates_count: 9,
    is_sample: true,
    author: {
      id: "sample-3",
      username: "rohan_runs",
      display_name: "Rohan Kapoor",
      avatar_url: null,
    },
  },
];
