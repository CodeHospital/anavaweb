import axios from 'axios';
import { Recording, Analytics } from '@/types';

// Configure the API base URL - use environment variable or default to local
const API_BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:54321/functions/v1';

const api = axios.create({
  baseURL: API_BASE_URL,
  headers: {
    'Content-Type': 'application/json',
  },
});

export const recordingsApi = {
  // Get all recordings with optional filters
  getRecordings: async (params?: {
    userId?: string;
    date?: string;
    startDate?: string;
    endDate?: string;
    limit?: number;
    offset?: number;
  }) => {
    const response = await api.get('/anava/recordings', { params });
    return response.data;
  },

  // Get single recording by ID
  getRecording: async (id: number) => {
    const response = await api.get(`/anava/recordings/${id}`);
    return response.data;
  },

  // Get recordings by user
  getUserRecordings: async (userId: string, params?: {
    date?: string;
    startDate?: string;
    endDate?: string;
    limit?: number;
    offset?: number;
  }) => {
    const response = await api.get(`/anava/recordings/user/${userId}`, { params });
    return response.data;
  },

  // Get analytics for a user
  getUserAnalytics: async (userId: string): Promise<{ success: boolean; analytics: Analytics }> => {
    const response = await api.get(`/anava/recordings/analytics/${userId}`);
    return response.data;
  },

  // Get available models
  getModels: async (): Promise<{ success: boolean; models: string[] }> => {
    try {
      const response = await api.get('/anava/models');
      return response.data;
    } catch {
      const response = await api.get('/anava/recordings', { params: { limit: 200, offset: 0 } });
      const models = Array.from(
        new Set<string>(
          (((response.data?.data as any[]) || [])
            .map((r: any) => String(r?.model || ''))
            .filter((m: string) => !!m))
        )
      ).sort();
      return { success: true, models };
    }
  },

  // Get recordings by model
  getModelRecordings: async (model: string, params?: {
    date?: string;
    startDate?: string;
    endDate?: string;
    limit?: number;
    offset?: number;
  }) => {
    try {
      const response = await api.get(`/anava/recordings/model/${encodeURIComponent(model)}`, { params });
      return response.data;
    } catch {
      const response = await api.get('/anava/recordings', { params: { limit: 1000, offset: 0 } });
      const all: Recording[] = (response.data?.data as Recording[]) || [];
      const filtered = all.filter((r) => (r as any).model === model);
      const groupedByDate = filtered.reduce((acc: Record<string, Recording[]>, r) => {
        const d = r.date;
        if (!acc[d]) acc[d] = [];
        acc[d].push(r);
        return acc;
      }, {} as Record<string, Recording[]>);
      return { success: true, data: filtered, groupedByDate };
    }
  },

  // Get analytics for a model
  getModelAnalytics: async (model: string): Promise<{ success: boolean; analytics: Analytics }> => {
    try {
      const response = await api.get(`/anava/recordings/analytics-by-model/${encodeURIComponent(model)}`);
      return response.data;
    } catch {
      const response = await api.get('/anava/recordings', { params: { limit: 1000, offset: 0 } });
      const all: Recording[] = (response.data?.data as Recording[]) || [];
      const filtered = all.filter((r) => (r as any).model === model);
      const now = new Date();
      const today = now.toISOString().split('T')[0];
      const sevenDaysAgo = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000).toISOString().split('T')[0];
      const thirtyDaysAgo = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000).toISOString().split('T')[0];

      const inRange = (start: string, end: string) =>
        filtered.filter((r) => r.date >= start && r.date <= end);

      const calculateStats = (recs: Recording[]) => {
        if (!recs.length) {
          return {
            totalRecordings: 0,
            totalDuration: 0,
            averageDuration: 0,
            recordingsByType: {} as Record<string, number>,
            recordingsBySlot: {} as Record<string, number>,
          };
        }
        const totalDuration = recs.reduce((sum, r) => sum + (r.duration || 0), 0);
        const recordingsBySlot = recs.reduce((acc: Record<string, number>, r) => {
          const key = String(r.slot_id);
          acc[key] = (acc[key] || 0) + 1;
          return acc;
        }, {} as Record<string, number>);
        return {
          totalRecordings: recs.length,
          totalDuration,
          averageDuration: Math.floor(totalDuration / recs.length),
          recordingsByType: {} as Record<string, number>,
          recordingsBySlot,
        };
      };

      const dailyData = filtered.filter((r) => r.date === today);
      const weeklyData = inRange(sevenDaysAgo, today);
      const monthlyData = inRange(thirtyDaysAgo, today);

      const weeklyByDate = weeklyData.reduce((acc: Record<string, Recording[]>, r) => {
        (acc[r.date] ||= []).push(r);
        return acc;
      }, {} as Record<string, Recording[]>);
      const dailySummary = Object.keys(weeklyByDate)
        .map((d) => ({
          date: d,
          count: weeklyByDate[d].length,
          totalDuration: weeklyByDate[d].reduce((s, r) => s + (r.duration || 0), 0),
        }))
        .sort((a, b) => a.date.localeCompare(b.date));

      return {
        success: true,
        analytics: {
          daily: { date: today, stats: calculateStats(dailyData), recordings: dailyData },
          weekly: {
            startDate: sevenDaysAgo,
            endDate: today,
            stats: calculateStats(weeklyData),
            dailySummary,
            totalCount: weeklyData.length,
          },
          monthly: {
            startDate: thirtyDaysAgo,
            endDate: today,
            stats: calculateStats(monthlyData),
            totalCount: monthlyData.length,
          },
        },
      };
    }
  },

  // Create new recording
  createRecording: async (recording: Recording) => {
    const response = await api.post('/anava/recordings', recording);
    return response.data;
  },

  // Update recording
  updateRecording: async (id: number, updates: Partial<Recording>) => {
    const response = await api.put(`/anava/recordings/${id}`, updates);
    return response.data;
  },

  // Delete recording
  deleteRecording: async (id: number) => {
    const response = await api.delete(`/anava/recordings/${id}`);
    return response.data;
  },

  // Health check
  healthCheck: async () => {
    const response = await api.get('/anava/health');
    return response.data;
  },
};
