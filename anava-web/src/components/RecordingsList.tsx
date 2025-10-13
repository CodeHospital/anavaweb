import { useState, useEffect } from 'react';
import { format, parseISO } from 'date-fns';
import { Recording } from '@/types';
import { recordingsApi } from '@/lib/api';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { 
  Clock, 
  MapPin, 
  Activity, 
  ChevronDown,
  ChevronRight,
  Loader2,
  FileAudio,
  Timer
} from 'lucide-react';

interface RecordingsListProps {
  model: string;
}

export function RecordingsList({ model }: RecordingsListProps) {
  const [groupedRecordings, setGroupedRecordings] = useState<Record<string, Recording[]>>({});
  const [expandedDates, setExpandedDates] = useState<Set<string>>(new Set());
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    fetchRecordings();
  }, [model]);

  const fetchRecordings = async () => {
    setIsLoading(true);
    setError(null);
    try {
      const response = await recordingsApi.getModelRecordings(model);
      if (response.success) {
        setGroupedRecordings(response.groupedByDate || {});
        // Auto-expand today's recordings
        const today = format(new Date(), 'yyyy-MM-dd');
        if (response.groupedByDate && response.groupedByDate[today]) {
          setExpandedDates(new Set([today]));
        }
      }
    } catch (err) {
      setError('Failed to fetch recordings');
      console.error('Error fetching recordings:', err);
    } finally {
      setIsLoading(false);
    }
  };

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
    const slots = ['Fajr', 'Morning', 'Afternoon', 'Evening', 'Night', 'Late Night'];
    return slots[slotId] || `Slot ${slotId}`;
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
      <div className="text-center py-12">
        <p className="text-destructive">{error}</p>
        <Button onClick={fetchRecordings} className="mt-4">
          Retry
        </Button>
      </div>
    );
  }

  const sortedDates = Object.keys(groupedRecordings).sort((a, b) => b.localeCompare(a));

  if (sortedDates.length === 0) {
    return (
      <div className="text-center py-12">
        <FileAudio className="h-12 w-12 mx-auto text-muted-foreground mb-4" />
        <p className="text-muted-foreground">No recordings found for this user</p>
      </div>
    );
  }

  return (
    <div className="space-y-4">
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
                    .sort((a, b) => b.end_timestamp - a.end_timestamp)
                    .map((recording) => (
                      <div
                        key={recording.id}
                        className="flex items-start space-x-4 p-4 rounded-lg bg-secondary/50 hover:bg-secondary/70 transition-colors"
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
    </div>
  );
}
