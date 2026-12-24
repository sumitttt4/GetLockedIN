export type TrackingType = "metric" | "milestones" | "percentage";

export type DreamStatus = "active" | "completed" | "paused" | "failed";

export type DreamVisibility = "public" | "private";

export type DreamCategory =
  | "life"
  | "startup"
  | "career"
  | "finance"
  | "fitness"
  | "learning"
  | "creative";

export interface DreamMilestone {
  id: string;
  title: string;
  done: boolean;
  completed_at?: string | null;
}

export interface Profile {
  id: string;
  username: string;
  display_name: string | null;
  bio: string | null;
  location: string | null;
  website: string | null;
  avatar_url: string | null;
  is_public: boolean;
  streak_count?: number;
  created_at?: string | null;
  email?: string;
}

export interface Dream {
  id: string;
  user_id: string;
  title: string;
  description: string | null;
  category: DreamCategory | string;
  tracking_type: TrackingType;
  starting_note: string | null;
  current_note: string | null;
  progress_percent: number;
  milestones: DreamMilestone[];
  target_value: number | null;
  current_value: number;
  unit: string;
  deadline: string | null;
  visibility: DreamVisibility;
  status: DreamStatus;
  is_pinned: boolean;
  created_at: string;
  updated_at: string;
  achieved_at?: string | null;
  likes_count?: number;
  user_has_liked?: boolean;
  updates_count?: number;
}

export interface DreamUpdate {
  id: string;
  goal_id: string;
  user_id: string;
  note: string;
  progress_before: number;
  progress_after: number;
  value_snapshot: number | null;
  proof_url: string | null;
  milestone_completed: string | null;
  created_at: string;
}

export type AgentKey =
  | "claude"
  | "gemini"
  | "chatgpt"
  | "opencode"
  | "cursor"
  | "antigravity"
  | "windsurf"
  | "copilot"
  | "deepseek"
  | "custom";

export interface AgentUsageLog {
  id: string;
  user_id: string;
  goal_id: string | null;
  goal_title?: string | null;
  agent_key: AgentKey | string;
  agent_name: string;
  model: string | null;
  tokens_burned: number;
  input_tokens?: number | null;
  output_tokens?: number | null;
  estimated_cost_usd: number | null;
  note: string | null;
  source: "manual" | "cli" | "api";
  created_at: string;
}

export interface AgentBreakdownItem {
  agent_key: AgentKey;
  agent_name: string;
  tokens: number;
  cost_usd: number;
  sessions: number;
  share_percent: number;
}

export interface AgentUsageSummary {
  total_tokens: number;
  total_cost_usd: number;
  total_sessions: number;
  breakdown: AgentBreakdownItem[];
}

export interface AgentSyncTokenMeta {
  id: string;
  label: string;
  token_prefix: string;
  last_used_at: string | null;
  created_at: string;
}

export interface PublicDreamWithAuthor extends Dream {
  author: {
    id: string;
    username: string;
    display_name: string | null;
    avatar_url: string | null;
    bio?: string | null;
  };
  latest_update?: DreamUpdate | null;
  agent_summary?: AgentUsageSummary | null;
  is_sample?: boolean;
}

export interface ActivityDay {
  date: string; // YYYY-MM-DD
  count: number;
}

export interface StripeSummary {
  isConnected: boolean;
  balance: number;
  currency: string;
  recentCharges: {
    amount: number;
    status: string;
    created: number;
  }[];
  error?: string;
}
