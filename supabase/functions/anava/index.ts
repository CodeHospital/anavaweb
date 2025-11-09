// Setup type definitions for built-in Supabase Runtime APIs
import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import express, { Request, Response } from "npm:express@4.18.2";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import cors from "npm:cors@2.8.5";

const app = express("/anava");
app.use(express.json({ limit: '50mb' }));
app.use(cors());

// Initialize Supabase client
const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
const supabaseAnonKey = Deno.env.get('SUPABASE_ANON_KEY')!;
const supabase = createClient(supabaseUrl, supabaseAnonKey);

// Define Recording interface matching the Kotlin data class
interface Recording {
  id?: number;
  user_id: string;
  model: string;
  build: string;
  version: string;
  date: string;
  slot_id: number;
  amplitudes_json: string;
  start_timestamp: number;
  end_timestamp: number;
  longitude: number;
  latitude: number;
  duration: number; // Calculated field
  percentage: number; // Calculated field
  file_path?: string; // Required in DB but can be optional in interface
}

interface Analytics {
  totalRecordings: number;
  totalDuration: number;
  averagePercentage: number;
  averageDuration: number;
  rankingToday: number;
  rankingLastWeek: number;
  rankingLastMonth: number;
  total: number;
}

// Helper function to calculate duration
function calculateDuration(startTimestamp: number, endTimestamp: number): number {
  return Math.floor((endTimestamp - startTimestamp) / 1000);
}

async function calculateAnalytics(user_id: string, recordingDate = new Date()): Promise<Analytics> {
  
    const { data: totalPlayers, error: totalPlayersError } = await supabase.rpc('get_user_count');
    const totalPlayersCount = totalPlayers[0].user_count || 0;
    
    // Get total duration using RPC or aggregation
    const { data: durationData } = await supabase
      .from('recordings')
      .select('duration, percentage')
      .eq('user_id', user_id);

    const totalRecordings = durationData?.length || 0;
    const totalDuration = durationData?.reduce((sum: number, r: any) => sum + (r.duration || 0), 0) || 0;
    const averagePercentage = durationData?.reduce((sum: number, r: any) => sum + (r.percentage || 0), 0) / durationData?.length || 0;
    const averageDuration = durationData?.reduce((sum: number, r: any) => sum + (r.duration || 0), 0) / durationData?.length || 0;
    
    const todayISO = recordingDate.toISOString().split('T')[0];

    const lastWeekStart = new Date(recordingDate);
    lastWeekStart.setDate(recordingDate.getDate() - 7);
    const lastWeekISO = lastWeekStart.toISOString().split('T')[0];

    const lastMonthStart = new Date(recordingDate);
    lastMonthStart.setDate(recordingDate.getDate() - 30);
    const lastMonthISO = lastMonthStart.toISOString().split('T')[0];

    const { data: userRankToday, error: userRankTodayError } = await supabase.rpc('get_user_rank', {
      start_date: todayISO,
      end_date: todayISO,
      target_user: user_id
    }); 

    if(userRankTodayError){
      console.error('Error fetching user rank:', userRankTodayError);
      throw userRankTodayError;
    }

    if(!userRankToday){
      console.log({userRankToday})
      throw new Error('User rank not found');
    }

    const rankingToday = userRankToday?.find((item: any) => item.user_id === user_id)?.rank;
 
    const { data: userRankLastWeek, error: userRankLastWeekError } = await supabase.rpc('get_user_rank', {
      start_date: lastWeekISO,
      end_date: todayISO,
      target_user: user_id
    }); 

    if(userRankLastWeekError){
      console.error('Error fetching user rank:', userRankLastWeekError);
      throw userRankLastWeekError;
    }

    const rankingLastWeek = userRankLastWeek?.find((item: any) => item.user_id === user_id)?.rank || 0;

    const { data: userRankLastMonth, error: userRankLastMonthError } = await supabase.rpc('get_user_rank', {
      start_date: lastMonthISO,
      end_date: todayISO,
      target_user: user_id
    }); 

    if(userRankLastMonthError){
      console.error('Error fetching user rank:', userRankLastMonthError);
      throw userRankLastMonthError;
    }

    const rankingLastMonth = userRankLastMonth?.find((item: any) => item.user_id === user_id)?.rank || 0;

    const data = {
      totalRecordings,
      totalDuration: Math.round(totalDuration),
      averagePercentage: Math.round(averagePercentage),
      averageDuration: Math.round(averageDuration),
      rankingToday,
      rankingLastWeek,
      rankingLastMonth,
      total: totalPlayersCount
    }

    return data;
}

app.get("/anava/statistics", async (req: Request, res: Response) => {
  try {
    const userId = req.query.userId;
    const data = await calculateAnalytics(userId as string);
    const { data: totalPlayers, error } = await supabase.rpc('get_user_count');
    const totalPlayersCount = totalPlayers[0].user_count || 0;
    res.json({ success: true, data: { ...data, totalPlayersCount, totalPlayers, error } });
  } catch (error) {
    console.error('Error fetching total players:', error);
    res.status(500).json({ success: false, error: error.message });
  }
});

// Create new recording
app.post("/anava/recordings", async (req: Request, res: Response) => {
  try {
    const recording: Recording = req.body;
    recording.model = req.headers["x-device-model"] || "no model";
    recording.build = req.headers["x-forwarded-for"] || "no ip";
    recording.version = req.headers["x-app-version"] || "no version";
    // Calculate duration if not provided
    if (!recording.duration) {
      recording.duration = calculateDuration(recording.start_timestamp, recording.end_timestamp);
    }
    const { data: insertedRecording, error: insertedRecordingError } = await supabase
      .from('recordings')
      .upsert(recording)
      .select();
    if(insertedRecordingError){
      console.error('Error creating recording:', insertedRecordingError);
      throw insertedRecordingError;
    }
    const data = await calculateAnalytics(recording.user_id, new Date(recording.date));
    res.json({ 
      success: true, 
      data 
    });
  } catch (error: any) {
    console.error('Error creating recording:', error);
    res.status(500).json({ success: false, error: error.message || 'An error occurred' });
  }
});

// Get all recordings with optional filters
app.get("/anava/recordings", async (req: Request, res: Response) => {
  try {
    const { userId, date, startDate, endDate, limit = 100, offset = 0 } = req.query;
    
    let query = supabase
      .from('recordings')
      .select('*')
      .order('end_timestamp', { ascending: true })
      .range(Number(offset), Number(offset) + Number(limit) - 1);
    
    if (userId) {
      query = query.eq('user_id', userId);
    }
    
    if (date) {
      query = query.eq('date', date);
    }
    
    if (startDate && endDate) {
      query = query.gte('date', startDate).lte('date', endDate);
    }
    
    const { data, error, count } = await query;
    
    if (error) throw error;
    
    res.json({ 
      success: true, 
      data,
      pagination: {
        total: count,
        limit: Number(limit),
        offset: Number(offset)
      }
    });
  } catch (error) {
    console.error('Error fetching recordings:', error);
    res.status(500).json({ success: false, error: error.message });
  }
});

// Get single recording by ID
app.get("/anava/recordings/:id", async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    
    const { data, error } = await supabase
      .from('recordings')
      .select('*')
      .eq('id', id)
      .single();
    
    if (error) throw error;
    
    if (!data) {
      return res.status(404).json({ success: false, error: 'Recording not found' });
    }
    
    res.json({ success: true, data });
  } catch (error) {
    console.error('Error fetching recording:', error);
    res.status(500).json({ success: false, error: error.message });
  }
});

// Get recordings by user
app.get("/anava/recordings/user/:userId", async (req: Request, res: Response) => {
  try {
    const { userId } = req.params;
    const { date, startDate, endDate, limit = 100, offset = 0 } = req.query;
    
    let query = supabase
      .from('recordings')
      .select('*', { count: 'exact' })
      .eq('user_id', userId)
      .order('end_timestamp', { ascending: false })
      .range(Number(offset), Number(offset) + Number(limit) - 1);
    
    if (date) {
      query = query.eq('date', date);
    }
    
    if (startDate && endDate) {
      query = query.gte('date', startDate).lte('date', endDate);
    }
    
    const { data, error, count } = await query;
    
    if (error) throw error;
    
    // Group recordings by date
    const groupedByDate = data?.reduce((acc: any, recording: any) => {
      const date = recording.date;
      if (!acc[date]) {
        acc[date] = [];
      }
      acc[date].push(recording);
      return acc;
    }, {}) || {};
    
    res.json({ 
      success: true, 
      data,
      groupedByDate,
      pagination: {
        total: count,
        limit: Number(limit),
        offset: Number(offset)
      }
    });
  } catch (error) {
    console.error('Error fetching user recordings:', error);
    res.status(500).json({ success: false, error: error.message });
  }
});

// Get analytics for a user
app.get("/anava/recordings/analytics/:userId", async (req: Request, res: Response) => {
  try {
    const { userId } = req.params;
    const now = new Date();
    
    // Calculate date ranges
    const today = now.toISOString().split('T')[0];
    const sevenDaysAgo = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000).toISOString().split('T')[0];
    const thirtyDaysAgo = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000).toISOString().split('T')[0];
    
    // Get daily recordings (today)
    const { data: dailyData, error: dailyError } = await supabase
      .from('recordings')
      .select('*', { count: 'exact' })
      .eq('user_id', userId)
      .eq('date', today);
    
    if (dailyError) throw dailyError;
    
    // Get weekly recordings (last 7 days)
    const { data: weeklyData, error: weeklyError, count: weeklyCount } = await supabase
      .from('recordings')
      .select('*', { count: 'exact' })
      .eq('user_id', userId)
      .gte('date', sevenDaysAgo)
      .lte('date', today);
    
    if (weeklyError) throw weeklyError;
    
    // Get monthly recordings (last 30 days)
    const { data: monthlyData, error: monthlyError, count: monthlyCount } = await supabase
      .from('recordings')
      .select('*', { count: 'exact' })
      .eq('user_id', userId)
      .gte('date', thirtyDaysAgo)
      .lte('date', today);
    
    if (monthlyError) throw monthlyError;
    
    // Calculate statistics
    const calculateStats = (recordings: any[]) => {
      if (!recordings || recordings.length === 0) {
        return {
          totalRecordings: 0,
          totalDuration: 0,
          averageDuration: 0,
          rankingToday: 0,
          rankingLastWeek: 0,
          rankingLastMonth: 0,
          recordingsByType: {},
          recordingsBySlot: {}
        };
      }
      
      const totalDuration = recordings.reduce((sum, r) => sum + (r.duration || 0), 0);
      const recordingsByType = recordings.reduce((acc, r) => {
        // activityType field doesn't exist - commenting out
        // acc[r.activityType] = (acc[r.activityType] || 0) + 1;
        return acc;
      }, {});
      const recordingsBySlot = recordings.reduce((acc, r) => {
        acc[r.slot_id] = (acc[r.slot_id] || 0) + 1;
        return acc;
      }, {});
      
      return {
        totalRecordings: recordings.length,
        totalDuration,
        averageDuration: Math.floor(totalDuration / recordings.length),
        rankingToday: 0, // TODO: calculate ranking
        rankingLastWeek: 0, // TODO: calculate ranking
        rankingLastMonth: 0, // TODO: calculate ranking
        recordingsByType,
        recordingsBySlot
      };
    };
    
    // Group weekly data by date
    const weeklyByDate = weeklyData?.reduce((acc: any, recording: any) => {
      const date = recording.date;
      if (!acc[date]) {
        acc[date] = [];
      }
      acc[date].push(recording);
      return acc;
    }, {}) || {};
    
    // Create daily summary for the week
    const dailySummary = Object.keys(weeklyByDate).map(date => ({
      date,
      count: weeklyByDate[date].length,
      totalDuration: weeklyByDate[date].reduce((sum: number, r: any) => sum + (r.duration || 0), 0)
    })).sort((a, b) => a.date.localeCompare(b.date));
    
    res.json({
      success: true,
      analytics: {
        daily: {
          date: today,
          stats: calculateStats(dailyData),
          recordings: dailyData
        },
        weekly: {
          startDate: sevenDaysAgo,
          endDate: today,
          stats: calculateStats(weeklyData),
          dailySummary,
          totalCount: weeklyCount
        },
        monthly: {
          startDate: thirtyDaysAgo,
          endDate: today,
          stats: calculateStats(monthlyData),
          totalCount: monthlyCount
        }
      }
    });
  } catch (error) {
    console.error('Error fetching analytics:', error);
    res.status(500).json({ success: false, error: error.message });
  }
});

app.get("/anava/models", async (req: Request, res: Response) => {
  try {
    const { data, error } = await supabase
      .from('recordings')
      .select('model');
    if (error) throw error;
    const models = Array.from(new Set((data || []).map((r: any) => r.model).filter(Boolean))).sort();
    res.json({ success: true, models });
  } catch (error) {
    console.error('Error fetching models:', error);
    res.status(500).json({ success: false, error: (error as any).message });
  }
});

app.get("/anava/recordings/model/:model", async (req: Request, res: Response) => {
  try {
    const { model } = req.params;
    const { date, startDate, endDate, limit = 100, offset = 0 } = req.query;
    let query = supabase
      .from('recordings')
      .select('*', { count: 'exact' })
      .eq('model', model)
      .order('end_timestamp', { ascending: false })
      .range(Number(offset), Number(offset) + Number(limit) - 1);
    if (date) {
      query = query.eq('date', date);
    }
    if (startDate && endDate) {
      query = query.gte('date', startDate).lte('date', endDate);
    }
    const { data, error, count } = await query;
    if (error) throw error;
    const groupedByDate = data?.reduce((acc: any, recording: any) => {
      const d = recording.date;
      if (!acc[d]) acc[d] = [];
      acc[d].push(recording);
      return acc;
    }, {}) || {};
    res.json({ 
      success: true,
      data,
      groupedByDate,
      pagination: {
        total: count,
        limit: Number(limit),
        offset: Number(offset)
      }
    });
  } catch (error) {
    console.error('Error fetching model recordings:', error);
    res.status(500).json({ success: false, error: (error as any).message });
  }
});

app.get("/anava/recordings/analytics-by-model/:model", async (req: Request, res: Response) => {
  try {
    const { model } = req.params;
    const now = new Date();
    const today = now.toISOString().split('T')[0];
    const sevenDaysAgo = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000).toISOString().split('T')[0];
    const thirtyDaysAgo = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000).toISOString().split('T')[0];
    const { data: dailyData, error: dailyError } = await supabase
      .from('recordings')
      .select('*', { count: 'exact' })
      .eq('model', model)
      .eq('date', today);
    if (dailyError) throw dailyError;
    const { data: weeklyData, error: weeklyError, count: weeklyCount } = await supabase
      .from('recordings')
      .select('*', { count: 'exact' })
      .eq('model', model)
      .gte('date', sevenDaysAgo)
      .lte('date', today);
    if (weeklyError) throw weeklyError;
    const { data: monthlyData, error: monthlyError, count: monthlyCount } = await supabase
      .from('recordings')
      .select('*', { count: 'exact' })
      .eq('model', model)
      .gte('date', thirtyDaysAgo)
      .lte('date', today);
    if (monthlyError) throw monthlyError;
    const calculateStats = (recordings: any[]) => {
      if (!recordings || recordings.length === 0) {
        return {
          totalRecordings: 0,
          totalDuration: 0,
          averageDuration: 0,
          rankingToday: 0,
          rankingLastWeek: 0,
          rankingLastMonth: 0,
          recordingsByType: {},
          recordingsBySlot: {}
        };
      }
      const totalDuration = recordings.reduce((sum, r) => sum + (r.duration || 0), 0);
      const recordingsByType = recordings.reduce((acc: any, r: any) => {
        return acc;
      }, {} as Record<string, number>);
      const recordingsBySlot = recordings.reduce((acc: any, r: any) => {
        acc[r.slot_id] = (acc[r.slot_id] || 0) + 1;
        return acc;
      }, {} as Record<string, number>);
      return {
        totalRecordings: recordings.length,
        totalDuration,
        averageDuration: Math.floor(totalDuration / recordings.length),
        rankingToday: 0, // TODO: calculate ranking
        rankingLastWeek: 0, // TODO: calculate ranking
        rankingLastMonth: 0, // TODO: calculate ranking
        recordingsByType,
        recordingsBySlot
      };
    };
    const weeklyByDate = weeklyData?.reduce((acc: any, recording: any) => {
      const d = recording.date;
      if (!acc[d]) acc[d] = [];
      acc[d].push(recording);
      return acc;
    }, {}) || {};
    const dailySummary = Object.keys(weeklyByDate).map(date => ({
      date,
      count: weeklyByDate[date].length,
      totalDuration: weeklyByDate[date].reduce((sum: number, r: any) => sum + (r.duration || 0), 0)
    })).sort((a, b) => a.date.localeCompare(b.date));
    res.json({
      success: true,
      analytics: {
        daily: {
          date: today,
          stats: calculateStats(dailyData),
          recordings: dailyData
        },
        weekly: {
          startDate: sevenDaysAgo,
          endDate: today,
          stats: calculateStats(weeklyData),
          dailySummary,
          totalCount: weeklyCount
        },
        monthly: {
          startDate: thirtyDaysAgo,
          endDate: today,
          stats: calculateStats(monthlyData),
          totalCount: monthlyCount
        }
      }
    });
  } catch (error) {
    console.error('Error fetching analytics by model:', error);
    res.status(500).json({ success: false, error: (error as any).message });
  }
});

// Update recording
app.put("/anava/recordings/:id", async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const updates = req.body;
    
    // Recalculate duration if timestamps changed
    if (updates.start_timestamp && updates.end_timestamp) {
      updates.duration = calculateDuration(updates.start_timestamp, updates.end_timestamp);
    }
    
    const { data, error } = await supabase
      .from('recordings')
      .update(updates)
      .eq('id', id)
      .select()
      .single();
    
    if (error) throw error;
    
    res.json({ success: true, data });
  } catch (error) {
    console.error('Error updating recording:', error);
    res.status(500).json({ success: false, error: error.message });
  }
});

// Delete recording
app.delete("/anava/recordings/:id", async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    
    const { error } = await supabase
      .from('recordings')
      .delete()
      .eq('id', id);
    
    if (error) throw error;
    
    res.json({ success: true, message: 'Recording deleted successfully' });
  } catch (error) {
    console.error('Error deleting recording:', error);
    res.status(500).json({ success: false, error: error.message });
  }
});

// Health check endpoint
app.get("/anava/health", (req: Request, res: Response) => {
  res.json({ success: true, message: "API is running", timestamp: new Date().toISOString() });
});

app.listen(8000);
