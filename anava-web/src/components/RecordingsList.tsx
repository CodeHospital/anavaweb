import { useState, useEffect, useCallback } from 'react';
import { format, parseISO, subDays, startOfWeek } from 'date-fns';
import { Recording, slots } from '@/types';
import { recordingsApi } from '@/lib/api';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { AreaChart, Area, XAxis, YAxis, Tooltip, ResponsiveContainer } from 'recharts';
import {
  Clock,
  Activity,
  ChevronDown,
  ChevronRight,
  Loader2,
  FileAudio,
  Timer,
  ChevronLeft,
  ChevronsLeft,
  ChevronsRight,
  MapPin,
  Download
} from 'lucide-react';

interface RecordingsListProps {
  model: string;
}

type DateRangePreset = 'today' | 'yesterday' | 'this_week' | 'last_week' | 'this_month' | 'last_month' | 'all';

const PAGE_SIZE_OPTIONS = [10, 25, 50, 100];

function getDateRangeForPreset(preset: DateRangePreset): { startDate: string; endDate: string } | null {
  const now = new Date();
  const todayISO = format(now, 'yyyy-MM-dd');

  switch (preset) {
    case 'today':
      return { startDate: todayISO, endDate: todayISO };
    case 'yesterday': {
      const yesterday = format(subDays(now, 1), 'yyyy-MM-dd');
      return { startDate: yesterday, endDate: yesterday };
    }
    case 'this_week': {
      const weekStart = format(startOfWeek(now, { weekStartsOn: 1 }), 'yyyy-MM-dd');
      return { startDate: weekStart, endDate: todayISO };
    }
    case 'last_week': {
      const lastWeekEnd = subDays(startOfWeek(now, { weekStartsOn: 1 }), 1);
      const lastWeekStart = startOfWeek(lastWeekEnd, { weekStartsOn: 1 });
      return { startDate: format(lastWeekStart, 'yyyy-MM-dd'), endDate: format(lastWeekEnd, 'yyyy-MM-dd') };
    }
    case 'this_month': {
      const monthStart = format(new Date(now.getFullYear(), now.getMonth(), 1), 'yyyy-MM-dd');
      return { startDate: monthStart, endDate: todayISO };
    }
    case 'last_month': {
      const lastMonthEnd = subDays(new Date(now.getFullYear(), now.getMonth(), 1), 1);
      const lastMonthStart = new Date(lastMonthEnd.getFullYear(), lastMonthEnd.getMonth(), 1);
      return { startDate: format(lastMonthStart, 'yyyy-MM-dd'), endDate: format(lastMonthEnd, 'yyyy-MM-dd') };
    }
    case 'all':
    default:
      return null;
  }
}

export function RecordingsList({ model }: RecordingsListProps) {
  const [groupedRecordings, setGroupedRecordings] = useState<Record<string, Recording[]>>({});
  const [expandedDates, setExpandedDates] = useState<Set<string>>(new Set());
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [selectedRecording, setSelectedRecording] = useState<Recording | null>(null);

  const [dateRangePreset, setDateRangePreset] = useState<DateRangePreset>('all');
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(25);
  const [totalRecordings, setTotalRecordings] = useState(0);

  const totalPages = Math.max(1, Math.ceil(totalRecordings / pageSize));

  const fetchRecordings = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const dateRange = getDateRangeForPreset(dateRangePreset);
      const offset = (currentPage - 1) * pageSize;

      const response = await recordingsApi.getModelRecordings(model, {
        limit: pageSize,
        offset,
        ...(dateRange ?? {}),
      });

      if (response.success) {
        setGroupedRecordings(response.groupedByDate || {});
        setTotalRecordings(response.pagination?.total ?? response.data?.length ?? 0);

        // Auto-expand today's date if present
        const todayISO = format(new Date(), 'yyyy-MM-dd');
        if (response.groupedByDate && response.groupedByDate[todayISO]) {
          setExpandedDates(new Set([todayISO]));
        }
      }
    } catch (err) {
      setError('Failed to fetch recordings');
      console.error('Error fetching recordings:', err);
    } finally {
      setIsLoading(false);
    }
  }, [model, dateRangePreset, currentPage, pageSize]);

  useEffect(() => {
    setCurrentPage(1);
  }, [model, dateRangePreset, pageSize]);

  useEffect(() => {
    fetchRecordings();
  }, [fetchRecordings]);

  const toggleDateExpansion = (date: string) => {
    const newExpanded = new Set(expandedDates);
    if (newExpanded.has(date)) {
      newExpanded.delete(date);
    } else {
      newExpanded.add(date);
    }
    setExpandedDates(newExpanded);
  };

  const formatDuration = (seconds?: number) => {
    if (!seconds) return '0:00';
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins}:${secs.toString().padStart(2, '0')}`;
  };

  const getSlotName = (slotId: number) => {
    return slots[slotId] || `Slot ${slotId}`;
  };

  const sortedDates = Object.keys(groupedRecordings).sort((a, b) => b.localeCompare(a));

  return (
    <div className="space-y-4">
      {/* Filters bar */}
      <div className="flex flex-wrap items-center gap-3">
        <div className="flex items-center gap-2">
          <span className="text-sm text-muted-foreground whitespace-nowrap">Date range:</span>
          <Select value={dateRangePreset} onValueChange={(value) => setDateRangePreset(value as DateRangePreset)}>
            <SelectTrigger className="w-[160px]">
              <SelectValue placeholder="Select range" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All time</SelectItem>
              <SelectItem value="today">Today</SelectItem>
              <SelectItem value="yesterday">Yesterday</SelectItem>
              <SelectItem value="this_week">This week</SelectItem>
              <SelectItem value="last_week">Last week</SelectItem>
              <SelectItem value="this_month">This month</SelectItem>
              <SelectItem value="last_month">Last month</SelectItem>
            </SelectContent>
          </Select>
        </div>

        <div className="flex items-center gap-2">
          <span className="text-sm text-muted-foreground whitespace-nowrap">Per page:</span>
          <Select value={String(pageSize)} onValueChange={(value) => setPageSize(Number(value))}>
            <SelectTrigger className="w-[80px]">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {PAGE_SIZE_OPTIONS.map((size) => (
                <SelectItem key={size} value={String(size)}>{size}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        {totalRecordings > 0 && (
          <span className="text-sm text-muted-foreground ml-auto">
            {totalRecordings} recording{totalRecordings !== 1 ? 's' : ''} total
          </span>
        )}
      </div>

      {/* Content */}
      {isLoading ? (
        <div className="flex items-center justify-center py-12">
          <Loader2 className="h-8 w-8 animate-spin text-primary" />
        </div>
      ) : error ? (
        <div className="text-center py-12">
          <p className="text-destructive">{error}</p>
          <Button onClick={fetchRecordings} className="mt-4">
            Retry
          </Button>
        </div>
      ) : sortedDates.length === 0 ? (
        <div className="text-center py-12">
          <FileAudio className="h-12 w-12 mx-auto text-muted-foreground mb-4" />
          <p className="text-muted-foreground">No recordings found for this selection</p>
        </div>
      ) : (
        <>
          {sortedDates.map((date) => {
            const dayRecordings = groupedRecordings[date];
            const isExpanded = expandedDates.has(date);
            const totalDuration = dayRecordings.reduce((sum, r) => sum + (r.duration || 0), 0);

            return (
              <Card key={date}>
                <CardHeader
                  className="cursor-pointer"
                  onClick={() => toggleDateExpansion(date)}
                >
                  <div className="flex items-center justify-between">
                    <div className="flex items-center space-x-2">
                      {isExpanded ? (
                        <ChevronDown className="h-5 w-5" />
                      ) : (
                        <ChevronRight className="h-5 w-5" />
                      )}
                      <CardTitle className="text-lg">
                        {format(parseISO(date), 'EEEE, MMMM d, yyyy')}
                      </CardTitle>
                    </div>
                    <div className="flex items-center space-x-4 text-sm text-muted-foreground">
                      <span className="flex items-center space-x-1">
                        <FileAudio className="h-4 w-4" />
                        <span>{dayRecordings.length} recordings</span>
                      </span>
                      <span className="flex items-center space-x-1">
                        <Timer className="h-4 w-4" />
                        <span>{formatDuration(totalDuration)} total</span>
                      </span>
                    </div>
                  </div>
                </CardHeader>

                {isExpanded && (
                  <CardContent>
                    <div className="space-y-3">
                      {dayRecordings
                        .sort((a, b) => a.end_timestamp - b.end_timestamp)
                        .map((recording) => (
                          <div
                            key={recording.id}
                            className="flex items-start space-x-4 p-4 rounded-lg bg-secondary/50 hover:bg-secondary/70 transition-colors cursor-pointer"
                            onClick={() => setSelectedRecording(recording)}
                          >
                            {recording.thumbnail && (
                              <img
                                src={`data:image/jpeg;base64,${recording.thumbnail}`}
                                alt="Recording thumbnail"
                                className="w-16 h-16 rounded-md object-cover"
                              />
                            )}
                            <div className="flex-1 space-y-2">
                              <div className="flex items-center justify-between">
                                <div className="flex items-center space-x-3">
                                  <span className="font-medium">
                                    {getSlotName(recording.slot_id)}
                                  </span>
                                </div>
                                <span className="text-sm text-muted-foreground">
                                  {format(new Date(recording.end_timestamp), 'HH:mm:ss')}
                                </span>
                              </div>

                              <div className="flex items-center space-x-4 text-sm text-muted-foreground">
                                <span className="flex items-center space-x-1">
                                  <Clock className="h-3 w-3" />
                                  <span>{formatDuration(recording.duration)}</span>
                                </span>
                                {recording.percentage && (
                                  <span className="flex items-center space-x-1">
                                    <Activity className="h-3 w-3" />
                                    <span>{recording.percentage}%</span>
                                  </span>
                                )}
                              </div>
                            </div>
                          </div>
                        ))}
                    </div>
                  </CardContent>
                )}
              </Card>
            );
          })}

          {/* Pagination controls */}
          {totalPages > 1 && (
            <div className="flex items-center justify-between pt-2">
              <span className="text-sm text-muted-foreground">
                Page {currentPage} of {totalPages}
              </span>
              <div className="flex items-center gap-1">
                <Button
                  variant="outline"
                  size="icon"
                  onClick={() => setCurrentPage(1)}
                  disabled={currentPage === 1}
                  title="First page"
                >
                  <ChevronsLeft className="h-4 w-4" />
                </Button>
                <Button
                  variant="outline"
                  size="icon"
                  onClick={() => setCurrentPage((prev) => Math.max(1, prev - 1))}
                  disabled={currentPage === 1}
                  title="Previous page"
                >
                  <ChevronLeft className="h-4 w-4" />
                </Button>
                <Button
                  variant="outline"
                  size="icon"
                  onClick={() => setCurrentPage((prev) => Math.min(totalPages, prev + 1))}
                  disabled={currentPage === totalPages}
                  title="Next page"
                >
                  <ChevronRight className="h-4 w-4" />
                </Button>
                <Button
                  variant="outline"
                  size="icon"
                  onClick={() => setCurrentPage(totalPages)}
                  disabled={currentPage === totalPages}
                  title="Last page"
                >
                  <ChevronsRight className="h-4 w-4" />
                </Button>
              </div>
            </div>
          )}
        </>
      )}
      {/* Recording detail modal */}
      <Dialog open={selectedRecording !== null} onOpenChange={(open) => { if (!open) setSelectedRecording(null); }}>
        <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto" aria-describedby={undefined}>
          <DialogHeader>
            <DialogTitle>Recording Details</DialogTitle>
          </DialogHeader>
          {selectedRecording && (() => {
            const amplitudes: number[] = (() => {
              try {
                const parsed = JSON.parse(selectedRecording.amplitudes_json);
                if (!Array.isArray(parsed)) return [];
                // Normalize: handle both plain numbers and {x, y} objects
                return parsed.map((item: unknown) => {
                  if (typeof item === 'number') return item;
                  if (item !== null && typeof item === 'object' && 'y' in item) return Number((item as { y: unknown }).y);
                  return 0;
                });
              } catch { return []; }
            })();
            const amplitudeChartData = amplitudes.map((value, index) => ({ index, value }));

            const handleDownload = () => {
              const blob = new Blob([JSON.stringify(selectedRecording, null, 2)], { type: 'application/json' });
              const url = URL.createObjectURL(blob);
              const anchor = document.createElement('a');
              anchor.href = url;
              anchor.download = `recording-${selectedRecording.id ?? selectedRecording.date}-${selectedRecording.slot_id}.json`;
              anchor.click();
              URL.revokeObjectURL(url);
            };

            const hasLocation = selectedRecording.latitude != null && selectedRecording.longitude != null
              && selectedRecording.latitude !== 0 && selectedRecording.longitude !== 0;

            const osmEmbedUrl = hasLocation
              ? `https://www.openstreetmap.org/export/embed.html?bbox=${selectedRecording.longitude - 0.005},${selectedRecording.latitude - 0.005},${selectedRecording.longitude + 0.005},${selectedRecording.latitude + 0.005}&layer=mapnik&marker=${selectedRecording.latitude},${selectedRecording.longitude}`
              : null;

            return (
              <div className="space-y-5">
                {/* Thumbnail */}
                {selectedRecording.thumbnail && (
                  <img
                    src={`data:image/jpeg;base64,${selectedRecording.thumbnail}`}
                    alt="Recording thumbnail"
                    className="w-full rounded-md object-cover"
                  />
                )}

                {/* Info grid */}
                <div className="grid grid-cols-2 gap-3 text-sm">
                  {selectedRecording.id !== undefined && (
                    <div>
                      <p className="text-muted-foreground">ID</p>
                      <p className="font-medium">{selectedRecording.id}</p>
                    </div>
                  )}
                  <div>
                    <p className="text-muted-foreground">Slot</p>
                    <p className="font-medium">{getSlotName(selectedRecording.slot_id)}</p>
                  </div>
                  <div>
                    <p className="text-muted-foreground">Date</p>
                    <p className="font-medium">{selectedRecording.date}</p>
                  </div>
                  <div>
                    <p className="text-muted-foreground">Duration</p>
                    <p className="font-medium">{formatDuration(selectedRecording.duration)}</p>
                  </div>
                  <div>
                    <p className="text-muted-foreground">Start</p>
                    <p className="font-medium">{format(new Date(selectedRecording.start_timestamp), 'HH:mm:ss')}</p>
                  </div>
                  <div>
                    <p className="text-muted-foreground">End</p>
                    <p className="font-medium">{format(new Date(selectedRecording.end_timestamp), 'HH:mm:ss')}</p>
                  </div>
                  {selectedRecording.percentage !== undefined && (
                    <div>
                      <p className="text-muted-foreground">Activity %</p>
                      <p className="font-medium flex items-center gap-1">
                        <Activity className="h-3 w-3" />
                        {selectedRecording.percentage}%
                      </p>
                    </div>
                  )}
                  {selectedRecording.activityType && (
                    <div>
                      <p className="text-muted-foreground">Activity Type</p>
                      <p className="font-medium">{selectedRecording.activityType}</p>
                    </div>
                  )}
                  <div className="col-span-2">
                    <p className="text-muted-foreground">User ID</p>
                    <p className="font-medium break-all">{selectedRecording.user_id}</p>
                  </div>
                  {selectedRecording.created_at && (
                    <div>
                      <p className="text-muted-foreground">Created At</p>
                      <p className="font-medium">{format(parseISO(selectedRecording.created_at), 'yyyy-MM-dd HH:mm:ss')}</p>
                    </div>
                  )}
                  {selectedRecording.updated_at && (
                    <div>
                      <p className="text-muted-foreground">Updated At</p>
                      <p className="font-medium">{format(parseISO(selectedRecording.updated_at), 'yyyy-MM-dd HH:mm:ss')}</p>
                    </div>
                  )}
                </div>

                {/* Amplitude waveform chart */}
                {amplitudeChartData.length > 0 && (
                  <div>
                    <p className="text-sm text-muted-foreground mb-2">Amplitude Waveform</p>
                    <ResponsiveContainer width="100%" height={120}>
                      <AreaChart data={amplitudeChartData} margin={{ top: 4, right: 4, left: -30, bottom: 0 }}>
                        <XAxis dataKey="index" hide />
                        <YAxis />
                        <Tooltip
                          formatter={(value: number) => [String(value), 'Amplitude']}
                          labelFormatter={(label: number) => `Sample ${label}`}
                        />
                        <Area
                          type="monotone"
                          dataKey="value"
                          stroke="hsl(var(--primary))"
                          fill="hsl(var(--primary) / 0.2)"
                          strokeWidth={1.5}
                          dot={false}
                          isAnimationActive={false}
                        />
                      </AreaChart>
                    </ResponsiveContainer>
                  </div>
                )}

                {/* Map */}
                {osmEmbedUrl && (
                  <div>
                    <p className="text-sm text-muted-foreground mb-2 flex items-center gap-1">
                      <MapPin className="h-3 w-3" />
                      Location ({selectedRecording.latitude}, {selectedRecording.longitude})
                    </p>
                    <iframe
                      src={osmEmbedUrl}
                      className="w-full h-48 rounded-md border"
                      title="Recording location"
                      loading="lazy"
                    />
                  </div>
                )}

                {/* Download */}
                <Button variant="outline" className="w-full" onClick={handleDownload}>
                  <Download className="h-4 w-4 mr-2" />
                  Download JSON
                </Button>
              </div>
            );
          })()}
        </DialogContent>
      </Dialog>
    </div>
  );
}
