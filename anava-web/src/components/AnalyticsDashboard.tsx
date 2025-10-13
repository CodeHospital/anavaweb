import { useState, useEffect } from 'react';
import { format } from 'date-fns';
import { Analytics } from '@/types';
import { recordingsApi } from '@/lib/api';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import {
  BarChart,
  Bar,
  LineChart,
  Line,
  PieChart,
  Pie,
  Cell,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer
} from 'recharts';
import {
  TrendingUp,
  Clock,
  Calendar,
  Activity,
  Loader2,
  FileAudio,
  BarChart3
} from 'lucide-react';

interface AnalyticsDashboardProps {
  model: string;
}

const COLORS = ['#3b82f6', '#10b981', '#f59e0b', '#ef4444', '#8b5cf6', '#ec4899'];

export function AnalyticsDashboard({ model }: AnalyticsDashboardProps) {
  const [analytics, setAnalytics] = useState<Analytics | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    fetchAnalytics();
  }, [model]);

  const fetchAnalytics = async () => {
    setIsLoading(true);
    setError(null);
    try {
      const response = await recordingsApi.getModelAnalytics(model);
      if (response.success) {
        setAnalytics(response.analytics);
      }
    } catch (err) {
      setError('Failed to fetch analytics');
      console.error('Error fetching analytics:', err);
    } finally {
      setIsLoading(false);
    }
  };

  const formatDuration = (seconds: number) => {
    const hours = Math.floor(seconds / 3600);
    const minutes = Math.floor((seconds % 3600) / 60);
    const secs = seconds % 60;
    
    if (hours > 0) {
      return `${hours}h ${minutes}m`;
    }
    return `${minutes}m ${secs}s`;
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-12">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  if (error) {
    return (
      <Card>
        <CardContent className="text-center py-12">
          <p className="text-destructive">{error}</p>
        </CardContent>
      </Card>
    );
  }

  if (!analytics) {
    return (
      <Card>
        <CardContent className="text-center py-12">
          <FileAudio className="h-12 w-12 mx-auto text-muted-foreground mb-4" />
          <p className="text-muted-foreground">No analytics data available</p>
        </CardContent>
      </Card>
    );
  }

  // Prepare chart data
  const dailySummaryData = analytics.weekly.dailySummary.map(day => ({
    date: format(new Date(day.date), 'MMM d'),
    recordings: day.count,
    duration: Math.floor(day.totalDuration / 60) // Convert to minutes
  }));

  const activityTypeData = Object.entries(analytics.monthly.stats.recordingsByType).map(([type, count]) => ({
    name: type,
    value: count
  }));

  const slotData = Object.entries(analytics.monthly.stats.recordingsBySlot).map(([slotId, count]) => {
    const slotNames = ['Fajr', 'Morning', 'Afternoon', 'Evening', 'Night', 'Late Night'];
    return {
      name: slotNames[parseInt(slotId)] || `Slot ${slotId}`,
      value: count
    };
  });

  return (
    <div className="space-y-6">
      {/* Summary Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Today's Recordings</CardTitle>
            <Calendar className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{analytics.daily.stats.totalRecordings}</div>
            <p className="text-xs text-muted-foreground">
              {formatDuration(analytics.daily.stats.totalDuration)} total duration
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Last 7 Days</CardTitle>
            <TrendingUp className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{analytics.weekly.stats.totalRecordings}</div>
            <p className="text-xs text-muted-foreground">
              Avg {formatDuration(analytics.weekly.stats.averageDuration)} per recording
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Last 30 Days</CardTitle>
            <BarChart3 className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{analytics.monthly.stats.totalRecordings}</div>
            <p className="text-xs text-muted-foreground">
              {formatDuration(analytics.monthly.stats.totalDuration)} total duration
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Daily Trend Chart */}
      <Card>
        <CardHeader>
          <CardTitle>Daily Activity (Last 7 Days)</CardTitle>
          <CardDescription>Number of recordings and total duration per day</CardDescription>
        </CardHeader>
        <CardContent>
          <ResponsiveContainer width="100%" height={300}>
            <LineChart data={dailySummaryData}>
              <CartesianGrid strokeDasharray="3 3" />
              <XAxis dataKey="date" />
              <YAxis yAxisId="left" />
              <YAxis yAxisId="right" orientation="right" />
              <Tooltip />
              <Legend />
              <Line 
                yAxisId="left"
                type="monotone" 
                dataKey="recordings" 
                stroke="#3b82f6" 
                strokeWidth={2}
                name="Recordings"
              />
              <Line 
                yAxisId="right"
                type="monotone" 
                dataKey="duration" 
                stroke="#10b981" 
                strokeWidth={2}
                name="Duration (min)"
              />
            </LineChart>
          </ResponsiveContainer>
        </CardContent>
      </Card>

      {/* Activity Distribution Charts */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <Card>
          <CardHeader>
            <CardTitle>Activity Types (Last 30 Days)</CardTitle>
            <CardDescription>Distribution of recordings by activity type</CardDescription>
          </CardHeader>
          <CardContent>
            {activityTypeData.length > 0 ? (
              <ResponsiveContainer width="100%" height={300}>
                <PieChart>
                  <Pie
                    data={activityTypeData}
                    cx="50%"
                    cy="50%"
                    labelLine={false}
                    label={({ name, percent }) => `${name} (${(percent * 100).toFixed(0)}%)`}
                    outerRadius={80}
                    fill="#8884d8"
                    dataKey="value"
                  >
                    {activityTypeData.map((item, index) => (
                      <Cell key={`cell-${item.name}-${index}`} fill={COLORS[index % COLORS.length]} />
                    ))}
                  </Pie>
                  <Tooltip />
                </PieChart>
              </ResponsiveContainer>
            ) : (
              <div className="text-center py-8">
                <Activity className="h-8 w-8 mx-auto text-muted-foreground mb-2" />
                <p className="text-sm text-muted-foreground">No activity data available</p>
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Time Slots (Last 30 Days)</CardTitle>
            <CardDescription>Distribution of recordings by time slot</CardDescription>
          </CardHeader>
          <CardContent>
            {slotData.length > 0 ? (
              <ResponsiveContainer width="100%" height={300}>
                <BarChart data={slotData}>
                  <CartesianGrid strokeDasharray="3 3" />
                  <XAxis dataKey="name" />
                  <YAxis />
                  <Tooltip />
                  <Bar dataKey="value" fill="#3b82f6">
                    {slotData.map((slot, index) => (
                      <Cell key={`cell-${slot.name}-${index}`} fill={COLORS[index % COLORS.length]} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            ) : (
              <div className="text-center py-8">
                <Clock className="h-8 w-8 mx-auto text-muted-foreground mb-2" />
                <p className="text-sm text-muted-foreground">No slot data available</p>
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Detailed Stats */}
      <Card>
        <CardHeader>
          <CardTitle>Detailed Statistics</CardTitle>
          <CardDescription>Comprehensive breakdown of recording metrics</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            <div className="space-y-1">
              <p className="text-sm text-muted-foreground">Avg Daily</p>
              <p className="text-xl font-semibold">
                {Math.floor(analytics.weekly.stats.totalRecordings / 7)}
              </p>
            </div>
            <div className="space-y-1">
              <p className="text-sm text-muted-foreground">Avg Duration</p>
              <p className="text-xl font-semibold">
                {formatDuration(analytics.monthly.stats.averageDuration)}
              </p>
            </div>
            <div className="space-y-1">
              <p className="text-sm text-muted-foreground">Total Time (30d)</p>
              <p className="text-xl font-semibold">
                {formatDuration(analytics.monthly.stats.totalDuration)}
              </p>
            </div>
            <div className="space-y-1">
              <p className="text-sm text-muted-foreground">Most Active</p>
              <p className="text-xl font-semibold">
                {Object.entries(analytics.monthly.stats.recordingsByType)
                  .sort(([,a], [,b]) => b - a)[0]?.[0] || 'N/A'}
              </p>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
