export interface Recording {
  id?: number;
  user_id: string;
  date: string;
  slot_id: number;
  start_timestamp: number;
  end_timestamp: number;
  amplitudes_json: string;
  longitude: number;
  latitude: number;
  duration: number;
  percentage: number;
  created_at: string;
  updated_at: string;
  thumbnail?: string;
  activityType?: string;
}

export interface RecordingStats {
  totalRecordings: number;
  totalDuration: number;
  averageDuration: number;
  recordingsByType: Record<string, number>;
  recordingsBySlot: Record<string, number>;
}

export interface DailySummary {
  date: string;
  count: number;
  totalDuration: number;
}

export interface Analytics {
  daily: {
    date: string;
    stats: RecordingStats;
    recordings: Recording[];
  };
  weekly: {
    startDate: string;
    endDate: string;
    stats: RecordingStats;
    dailySummary: DailySummary[];
    totalCount: number;
  };
  monthly: {
    startDate: string;
    endDate: string;
    stats: RecordingStats;
    totalCount: number;
  };
}

export interface PaginationInfo {
  total: number;
  limit: number;
  offset: number;
}

export const slots = ['Fajr', 'Dhuhr', 'Asr', 'Maghrib', 'Isha'];