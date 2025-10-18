import { useState, useEffect } from 'react';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { RecordingsList } from '@/components/RecordingsList';
import { AnalyticsDashboard } from '@/components/AnalyticsDashboard';
import { recordingsApi } from '@/lib/api';
import { Mic, BarChart3, Calendar, User } from 'lucide-react';

function App() {
  const [models, setModels] = useState<string[]>([]);
  const [selectedModel, setSelectedModel] = useState<string>(() => {
    const params = new URLSearchParams(window.location.search);
    return params.get('model') || '';
  });
  const [healthStatus, setHealthStatus] = useState<string>('checking...');

  useEffect(() => {
    // Check API health on mount
    checkApiHealth();
    fetchModels();
  }, []);

  useEffect(() => {
    if (!selectedModel) return;
    const url = new URL(window.location.href);
    url.searchParams.set('model', selectedModel);
    window.history.replaceState({}, '', url.toString());
  }, [selectedModel]);

  const checkApiHealth = async () => {
    try {
      const result = await recordingsApi.healthCheck();
      setHealthStatus(result.success ? 'connected' : 'error');
    } catch (error) {
      setHealthStatus('disconnected');
      console.error('API health check failed:', error);
    }
  };

  const fetchModels = async () => {
    try {
      const result = await recordingsApi.getModels();
      if (result.success) {
        setModels(result.models);
        const params = new URLSearchParams(window.location.search);
        const urlModel = params.get('model') || '';
        if (urlModel && result.models.includes(urlModel)) {
          setSelectedModel(urlModel);
        } else if (!selectedModel || !result.models.includes(selectedModel)) {
          if (result.models.length > 0) {
            setSelectedModel(result.models[0]);
          }
        }
      }
    } catch (error) {
      console.error('Failed to fetch models:', error);
    }
  };

  return (
    <div className="min-h-screen bg-background">
      {/* Header */}
      <header className="border-b">
        <div className="container mx-auto px-4 py-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center space-x-2">
              <Mic className="h-6 w-6 text-primary" />
              <h1 className="text-2xl font-bold">Anava Recordings Dashboard</h1>
            </div>
            <div className="flex items-center space-x-4">
              <div className="flex items-center space-x-2">
                <User className="h-4 w-4 text-muted-foreground" />
                <Select value={selectedModel} onValueChange={setSelectedModel}>
                  <SelectTrigger className="w-[180px]">
                    <SelectValue placeholder="Select a model" />
                  </SelectTrigger>
                  <SelectContent>
                    {models.map((m) => (
                      <SelectItem key={m} value={m}>
                        {m}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="flex items-center space-x-2">
                <div className={`h-2 w-2 rounded-full ${
                  healthStatus === 'connected' ? 'bg-green-500' : 
                  healthStatus === 'disconnected' ? 'bg-red-500' : 'bg-yellow-500'
                }`} />
                <span className="text-sm text-muted-foreground">
                  API {healthStatus}
                </span>
              </div>
            </div>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="container mx-auto px-4 py-8">
        <Tabs defaultValue="recordings" className="w-full">
          <TabsList className="grid w-full max-w-md grid-cols-2">
            <TabsTrigger value="recordings" className="flex items-center space-x-2">
              <Calendar className="h-4 w-4" />
              <span>Recordings</span>
            </TabsTrigger>
            <TabsTrigger value="analytics" className="flex items-center space-x-2">
              <BarChart3 className="h-4 w-4" />
              <span>Analytics</span>
            </TabsTrigger>
          </TabsList>

          <TabsContent value="recordings" className="mt-6">
            <Card>
              <CardHeader>
                <CardTitle>All Recordings</CardTitle>
                <CardDescription>
                  View and manage recordings grouped by day
                </CardDescription>
              </CardHeader>
              <CardContent>
                {selectedModel && <RecordingsList model={selectedModel} />}
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="analytics" className="mt-6">
            {selectedModel && <AnalyticsDashboard model={selectedModel} />}
          </TabsContent>
        </Tabs>
      </main>
    </div>
  );
}

export default App;
