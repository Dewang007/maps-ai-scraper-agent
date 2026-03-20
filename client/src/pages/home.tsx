import { useState, useRef, useEffect, useCallback } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Slider } from "@/components/ui/slider";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { ScrollArea } from "@/components/ui/scroll-area";
import {
  Bot,
  Download,
  Star,
  MapPin,
  Code2,
  Terminal,
  Loader2,
  CheckCircle2,
  XCircle,
  AlertTriangle,
  Info,
  Zap,
  Eye,
  Braces,
  MessageSquare,
  FileCode,
  FileJson2,
  Store,
  Lightbulb,
  Search,
  Copy,
  Check,
} from "lucide-react";
import type {
  AgentLog,
  Place,
  Review,
  ScrapingPlan,
  ScrapeStatus,
} from "@shared/schema";
import { PerplexityAttribution } from "@/components/PerplexityAttribution";

const API_BASE = "__PORT_5000__".startsWith("__") ? "" : "__PORT_5000__";

const STATUS_CONFIG: Record<
  ScrapeStatus,
  { label: string; color: string; icon: any }
> = {
  pending: { label: "Pending", color: "bg-gray-500", icon: Info },
  planning: { label: "AI Planning", color: "bg-violet-500", icon: Lightbulb },
  searching: { label: "Searching Maps", color: "bg-blue-500", icon: Search },
  visiting_places: { label: "Visiting Places", color: "bg-amber-500", icon: Store },
  extracting_reviews: { label: "Extracting Reviews", color: "bg-cyan-500", icon: MessageSquare },
  generating_script: { label: "Generating Script", color: "bg-purple-500", icon: Code2 },
  executing: { label: "Executing", color: "bg-teal-500", icon: Zap },
  completed: { label: "Completed", color: "bg-emerald-500", icon: CheckCircle2 },
  failed: { label: "Failed", color: "bg-red-500", icon: XCircle },
};

function StatusBadge({ status }: { status: ScrapeStatus }) {
  const config = STATUS_CONFIG[status];
  const Icon = config.icon;
  return (
    <Badge variant="outline" className="gap-1.5 font-medium" data-testid={`status-${status}`}>
      <span className={`w-2 h-2 rounded-full ${config.color} inline-block`} />
      <Icon className="w-3 h-3" />
      {config.label}
    </Badge>
  );
}

function LogEntry({ log }: { log: AgentLog }) {
  const iconMap: Record<string, JSX.Element> = {
    info: <Info className="w-3.5 h-3.5 text-blue-400 shrink-0" />,
    success: <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />,
    warning: <AlertTriangle className="w-3.5 h-3.5 text-amber-400 shrink-0" />,
    error: <XCircle className="w-3.5 h-3.5 text-red-400 shrink-0" />,
    code: <Code2 className="w-3.5 h-3.5 text-purple-400 shrink-0" />,
    plan: <Lightbulb className="w-3.5 h-3.5 text-violet-400 shrink-0" />,
  };

  const bgMap: Record<string, string> = {
    info: "border-l-blue-500/50",
    success: "border-l-emerald-500/50",
    warning: "border-l-amber-500/50",
    error: "border-l-red-500/50",
    code: "border-l-purple-500/50",
    plan: "border-l-violet-500/50",
  };

  return (
    <div
      className={`flex items-start gap-2 px-3 py-2 border-l-2 ${bgMap[log.type]} bg-muted/30 rounded-r text-sm font-mono`}
      data-testid={`log-${log.type}`}
    >
      {iconMap[log.type]}
      <div className="min-w-0 flex-1">
        <span className="text-muted-foreground text-xs mr-2">[{log.step}]</span>
        <span className="text-foreground/90">{log.message}</span>
      </div>
      <span className="text-muted-foreground text-xs shrink-0">
        {new Date(log.timestamp).toLocaleTimeString()}
      </span>
    </div>
  );
}

function ReviewsTable({ reviews }: { reviews: Review[] }) {
  if (reviews.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center py-16 text-muted-foreground">
        <MessageSquare className="w-10 h-10 mb-3 opacity-40" />
        <p className="text-sm">No reviews extracted yet</p>
      </div>
    );
  }

  return (
    <div className="overflow-x-auto">
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead className="w-8">#</TableHead>
            <TableHead>Place</TableHead>
            <TableHead>Reviewer</TableHead>
            <TableHead className="w-20">Rating</TableHead>
            <TableHead className="min-w-[300px]">Review</TableHead>
            <TableHead className="w-28">Date</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {reviews.map((r, i) => (
            <TableRow key={i} data-testid={`review-row-${i}`}>
              <TableCell className="text-muted-foreground text-xs">{i + 1}</TableCell>
              <TableCell>
                <span className="font-medium text-sm">{r.placeName}</span>
              </TableCell>
              <TableCell className="text-sm">{r.reviewerName}</TableCell>
              <TableCell>
                {r.rating && (
                  <div className="flex items-center gap-1 text-sm">
                    <Star className="w-3.5 h-3.5 text-amber-400 fill-amber-400" />
                    {r.rating}
                  </div>
                )}
              </TableCell>
              <TableCell>
                <p className="text-sm text-foreground/80 line-clamp-3">{r.text}</p>
                {r.ownerReply && (
                  <div className="mt-1.5 pl-3 border-l-2 border-primary/30">
                    <p className="text-xs text-muted-foreground italic">
                      Owner reply: {r.ownerReply.substring(0, 100)}
                      {r.ownerReply.length > 100 ? "..." : ""}
                    </p>
                  </div>
                )}
              </TableCell>
              <TableCell className="text-xs text-muted-foreground">{r.date}</TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  );
}

function PlacesGrid({ places }: { places: Place[] }) {
  if (places.length === 0) return null;

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 p-4">
      {places.map((p, i) => (
        <div
          key={i}
          className="flex items-center gap-3 p-3 rounded-lg bg-muted/30 border border-border/50"
          data-testid={`place-card-${i}`}
        >
          {p.image && (
            <img src={p.image} alt={p.name} className="w-10 h-10 rounded object-cover shrink-0" />
          )}
          <div className="min-w-0 flex-1">
            <p className="text-sm font-medium truncate">{p.name}</p>
            <div className="flex items-center gap-2 text-xs text-muted-foreground">
              {p.rating && (
                <span className="flex items-center gap-0.5">
                  <Star className="w-3 h-3 text-amber-400 fill-amber-400" /> {p.rating}
                </span>
              )}
              {p.reviewCount && <span>({p.reviewCount} reviews)</span>}
              {p.category && (
                <Badge variant="secondary" className="text-xs py-0 px-1.5 h-4">
                  {p.category}
                </Badge>
              )}
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}

function PlanDisplay({ plan }: { plan: ScrapingPlan }) {
  return (
    <div className="p-4 space-y-3">
      <div className="grid grid-cols-2 gap-3">
        <div className="p-3 rounded-lg bg-muted/30">
          <p className="text-xs text-muted-foreground mb-1">Search Query</p>
          <p className="text-sm font-medium">{plan.searchQuery}</p>
        </div>
        <div className="p-3 rounded-lg bg-muted/30">
          <p className="text-xs text-muted-foreground mb-1">Data Type</p>
          <p className="text-sm font-medium capitalize">{plan.dataType}</p>
        </div>
        <div className="p-3 rounded-lg bg-muted/30">
          <p className="text-xs text-muted-foreground mb-1">Max Places</p>
          <p className="text-sm font-medium">{plan.maxPlaces}</p>
        </div>
        <div className="p-3 rounded-lg bg-muted/30">
          <p className="text-xs text-muted-foreground mb-1">Reviews/Place</p>
          <p className="text-sm font-medium">{plan.maxReviewsPerPlace}</p>
        </div>
      </div>
      <div>
        <p className="text-xs text-muted-foreground mb-2">Extraction Fields</p>
        <div className="flex flex-wrap gap-1.5">
          {plan.fields.map((f) => (
            <Badge key={f} variant="secondary" className="text-xs">
              {f}
            </Badge>
          ))}
        </div>
      </div>
      <div>
        <p className="text-xs text-muted-foreground mb-2">Execution Steps</p>
        <ol className="space-y-1">
          {plan.steps.map((s, i) => (
            <li key={i} className="text-sm flex items-start gap-2">
              <span className="text-xs text-primary font-mono mt-0.5">{i + 1}.</span>
              <span className="text-foreground/80">{s}</span>
            </li>
          ))}
        </ol>
      </div>
    </div>
  );
}

function CopyButton({ text, label = "Copy" }: { text: string; label?: string }) {
  const [copied, setCopied] = useState(false);
  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Fallback for environments where clipboard API is blocked
      const ta = document.createElement("textarea");
      ta.value = text;
      ta.style.position = "fixed";
      ta.style.left = "-9999px";
      document.body.appendChild(ta);
      ta.select();
      document.execCommand("copy");
      document.body.removeChild(ta);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  };
  return (
    <Button variant="outline" size="sm" onClick={handleCopy} className="gap-1.5" data-testid="button-copy">
      {copied ? <Check className="w-3.5 h-3.5 text-emerald-500" /> : <Copy className="w-3.5 h-3.5" />}
      {copied ? "Copied" : label}
    </Button>
  );
}

function buildJsonExport(plan: ScrapingPlan | null, places: Place[], reviews: Review[]) {
  return JSON.stringify(
    {
      plan: plan || undefined,
      totalPlaces: places.length,
      totalReviews: reviews.length,
      places: places.map((p) => ({
        name: p.name,
        rating: p.rating,
        reviewCount: p.reviewCount,
        category: p.category,
        detailUrl: p.detailUrl,
        image: p.image,
      })),
      reviews: reviews.map((r) => ({
        placeName: r.placeName,
        reviewerName: r.reviewerName,
        rating: r.rating,
        text: r.text,
        date: r.date,
        likesCount: r.likesCount,
        ownerReply: r.ownerReply,
      })),
    },
    null,
    2
  );
}

export default function Home() {
  const [prompt, setPrompt] = useState("");
  const [maxPlaces, setMaxPlaces] = useState(5);
  const [maxReviews, setMaxReviews] = useState(10);
  const [activeJobId, setActiveJobId] = useState<string | null>(null);
  const [logs, setLogs] = useState<AgentLog[]>([]);
  const [reviews, setReviews] = useState<Review[]>([]);
  const [places, setPlaces] = useState<Place[]>([]);
  const [plan, setPlan] = useState<ScrapingPlan | null>(null);
  const [generatedScript, setGeneratedScript] = useState<string | null>(null);
  const [status, setStatus] = useState<ScrapeStatus | null>(null);
  const [activeTab, setActiveTab] = useState("logs");
  const logsEndRef = useRef<HTMLDivElement>(null);
  const eventSourceRef = useRef<EventSource | null>(null);

  useEffect(() => {
    logsEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [logs]);

  const connectSSE = useCallback((jobId: string) => {
    if (eventSourceRef.current) eventSourceRef.current.close();

    const es = new EventSource(`${API_BASE}/api/jobs/${jobId}/stream`);
    eventSourceRef.current = es;

    es.onmessage = (event) => {
      try {
        const parsed = JSON.parse(event.data);
        if (parsed.type === "log") {
          setLogs((prev) => [...prev, parsed.data]);
        } else if (parsed.type === "status") {
          setStatus(parsed.data.status);
        } else if (parsed.type === "complete") {
          setStatus(parsed.data.status);
          if (parsed.data.reviews) setReviews(parsed.data.reviews);
          if (parsed.data.places) setPlaces(parsed.data.places);
          if (parsed.data.plan) setPlan(parsed.data.plan);
          if (parsed.data.generatedScript) setGeneratedScript(parsed.data.generatedScript);
          if (parsed.data.reviews?.length > 0) setActiveTab("reviews");
          es.close();
          queryClient.invalidateQueries({ queryKey: ["/api/jobs"] });
        }
      } catch {}
    };

    es.onerror = () => es.close();
  }, []);

  useEffect(() => {
    return () => { eventSourceRef.current?.close(); };
  }, []);

  const startJobMutation = useMutation({
    mutationFn: async () => {
      const res = await apiRequest("POST", "/api/jobs", {
        prompt,
        maxPlaces,
        maxReviewsPerPlace: maxReviews,
      });
      return res.json();
    },
    onSuccess: (data: { id: string }) => {
      setActiveJobId(data.id);
      setLogs([]);
      setReviews([]);
      setPlaces([]);
      setPlan(null);
      setGeneratedScript(null);
      setStatus("pending");
      setActiveTab("logs");
      connectSSE(data.id);
    },
  });

  const { data: jobHistory } = useQuery<any[]>({
    queryKey: ["/api/jobs"],
    refetchInterval: 10000,
  });

  const isRunning = status !== null && status !== "completed" && status !== "failed";

  const handleExportCSV = () => {
    if (activeJobId) window.open(`${API_BASE}/api/jobs/${activeJobId}/export`, "_blank");
  };

  const handleExportScript = () => {
    if (activeJobId) window.open(`${API_BASE}/api/jobs/${activeJobId}/script`, "_blank");
  };

  const handleExportJSON = () => {
    if (activeJobId) window.open(`${API_BASE}/api/jobs/${activeJobId}/json`, "_blank");
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (prompt.trim() && !isRunning) startJobMutation.mutate();
  };

  const pipelineSteps: ScrapeStatus[] = [
    "planning",
    "searching",
    "visiting_places",
    "extracting_reviews",
    "generating_script",
    "completed",
  ];

  const currentStepIndex = status ? pipelineSteps.indexOf(status) : -1;

  return (
    <div className="min-h-screen bg-background">
      <header className="border-b border-border bg-card/50">
        <div className="max-w-7xl mx-auto px-4 py-4 flex items-center gap-3">
          <div className="w-9 h-9 rounded-lg bg-primary flex items-center justify-center">
            <Bot className="w-5 h-5 text-primary-foreground" />
          </div>
          <div>
            <h1 className="text-base font-semibold tracking-tight">Maps Scraper Agent</h1>
            <p className="text-xs text-muted-foreground">
              Tell the AI what to extract from Google Maps
            </p>
          </div>
          <div className="ml-auto flex items-center gap-2">
            {reviews.length > 0 && (
              <Badge variant="secondary" className="gap-1">
                <MessageSquare className="w-3 h-3" />
                {reviews.length} reviews
              </Badge>
            )}
            {places.length > 0 && (
              <Badge variant="secondary" className="gap-1">
                <MapPin className="w-3 h-3" />
                {places.length} places
              </Badge>
            )}
            {status && <StatusBadge status={status} />}
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 py-6 space-y-5">
        {/* Prompt Input */}
        <Card className="p-5">
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="flex gap-3">
              <div className="relative flex-1">
                <Bot className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                <Input
                  data-testid="input-prompt"
                  placeholder='e.g. "Cafe Reviews in Surat" or "Restaurant ratings in Mumbai with owner replies"'
                  value={prompt}
                  onChange={(e) => setPrompt(e.target.value)}
                  className="pl-9 h-10"
                  disabled={isRunning}
                />
              </div>
              <Button
                data-testid="button-start"
                type="submit"
                disabled={!prompt.trim() || isRunning}
                className="h-10 px-5 gap-2"
              >
                {isRunning ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Zap className="w-4 h-4" />
                )}
                {isRunning ? "Running..." : "Run Agent"}
              </Button>
            </div>

            <div className="flex items-center gap-6 flex-wrap">
              <div className="flex items-center gap-3">
                <label className="text-sm text-muted-foreground shrink-0">Places:</label>
                <Slider
                  min={1}
                  max={15}
                  step={1}
                  value={[maxPlaces]}
                  onValueChange={([v]) => setMaxPlaces(v)}
                  className="w-[140px]"
                  disabled={isRunning}
                />
                <span className="text-sm font-mono text-muted-foreground w-6">{maxPlaces}</span>
              </div>
              <div className="flex items-center gap-3">
                <label className="text-sm text-muted-foreground shrink-0">Reviews/place:</label>
                <Slider
                  min={3}
                  max={50}
                  step={1}
                  value={[maxReviews]}
                  onValueChange={([v]) => setMaxReviews(v)}
                  className="w-[140px]"
                  disabled={isRunning}
                />
                <span className="text-sm font-mono text-muted-foreground w-6">{maxReviews}</span>
              </div>
            </div>
          </form>
        </Card>

        {/* Pipeline Stepper */}
        {status && (
          <div className="flex items-center gap-1 overflow-x-auto pb-1">
            {pipelineSteps.map((step, idx) => {
              const config = STATUS_CONFIG[step];
              const Icon = config.icon;
              const isCurrent = status === step;
              const isPast = currentStepIndex > idx;
              const isFailed = status === "failed";

              return (
                <div key={step} className="flex items-center">
                  <div
                    className={`flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-medium transition-all ${
                      isCurrent
                        ? "bg-primary/10 text-primary ring-1 ring-primary/30"
                        : isPast
                          ? "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400"
                          : isFailed
                            ? "bg-muted text-muted-foreground/50"
                            : "bg-muted text-muted-foreground/50"
                    }`}
                  >
                    {isCurrent && !isFailed ? (
                      <Loader2 className="w-3 h-3 animate-spin" />
                    ) : isPast ? (
                      <CheckCircle2 className="w-3 h-3" />
                    ) : (
                      <Icon className="w-3 h-3" />
                    )}
                    {config.label}
                  </div>
                  {idx < pipelineSteps.length - 1 && (
                    <div className={`w-5 h-px mx-0.5 ${isPast ? "bg-emerald-500/40" : "bg-border"}`} />
                  )}
                </div>
              );
            })}
          </div>
        )}

        {/* Main Content Area */}
        {(status || logs.length > 0) && (
          <Tabs value={activeTab} onValueChange={setActiveTab}>
            <div className="flex items-center justify-between flex-wrap gap-2">
              <TabsList>
                <TabsTrigger value="logs" className="gap-1.5" data-testid="tab-logs">
                  <Terminal className="w-3.5 h-3.5" />
                  Agent Logs
                  {logs.length > 0 && (
                    <Badge variant="secondary" className="ml-1 text-xs h-5 px-1.5">
                      {logs.length}
                    </Badge>
                  )}
                </TabsTrigger>
                <TabsTrigger value="reviews" className="gap-1.5" data-testid="tab-reviews">
                  <MessageSquare className="w-3.5 h-3.5" />
                  Reviews
                  {reviews.length > 0 && (
                    <Badge variant="secondary" className="ml-1 text-xs h-5 px-1.5">
                      {reviews.length}
                    </Badge>
                  )}
                </TabsTrigger>
                <TabsTrigger value="places" className="gap-1.5" data-testid="tab-places">
                  <MapPin className="w-3.5 h-3.5" />
                  Places
                  {places.length > 0 && (
                    <Badge variant="secondary" className="ml-1 text-xs h-5 px-1.5">
                      {places.length}
                    </Badge>
                  )}
                </TabsTrigger>
                <TabsTrigger value="plan" className="gap-1.5" data-testid="tab-plan">
                  <Lightbulb className="w-3.5 h-3.5" />
                  AI Plan
                </TabsTrigger>
                <TabsTrigger value="script" className="gap-1.5" data-testid="tab-script">
                  <Braces className="w-3.5 h-3.5" />
                  Script
                </TabsTrigger>
                <TabsTrigger value="json" className="gap-1.5" data-testid="tab-json">
                  <FileJson2 className="w-3.5 h-3.5" />
                  JSON
                </TabsTrigger>
              </TabsList>

              <div className="flex gap-2">
                {reviews.length > 0 && (
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={handleExportCSV}
                    className="gap-1.5"
                    data-testid="button-export-csv"
                  >
                    <Download className="w-3.5 h-3.5" />
                    Export CSV
                  </Button>
                )}
                {generatedScript && (
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={handleExportScript}
                    className="gap-1.5"
                    data-testid="button-export-script"
                  >
                    <FileCode className="w-3.5 h-3.5" />
                    Download Script
                  </Button>
                )}
                {(reviews.length > 0 || places.length > 0) && (
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={handleExportJSON}
                    className="gap-1.5"
                    data-testid="button-export-json"
                  >
                    <FileJson2 className="w-3.5 h-3.5" />
                    Download JSON
                  </Button>
                )}
              </div>
            </div>

            {/* Logs Tab */}
            <TabsContent value="logs" className="mt-3">
              <Card className="overflow-hidden">
                <div className="bg-muted/30 px-4 py-2.5 border-b border-border flex items-center gap-2">
                  <Terminal className="w-4 h-4 text-muted-foreground" />
                  <span className="text-xs font-medium text-muted-foreground uppercase tracking-wider">
                    Agent Pipeline
                  </span>
                  {isRunning && <Loader2 className="w-3 h-3 animate-spin text-primary ml-auto" />}
                </div>
                <ScrollArea className="h-[420px]">
                  <div className="p-3 space-y-1">
                    {logs.length === 0 ? (
                      <div className="flex flex-col items-center justify-center py-16 text-muted-foreground">
                        <Bot className="w-10 h-10 mb-3 opacity-40" />
                        <p className="text-sm">Agent will start logging here...</p>
                      </div>
                    ) : (
                      logs.map((l, i) => <LogEntry key={i} log={l} />)
                    )}
                    <div ref={logsEndRef} />
                  </div>
                </ScrollArea>
              </Card>
            </TabsContent>

            {/* Reviews Tab */}
            <TabsContent value="reviews" className="mt-3">
              <Card className="overflow-hidden">
                <div className="bg-muted/30 px-4 py-2.5 border-b border-border flex items-center gap-2">
                  <MessageSquare className="w-4 h-4 text-muted-foreground" />
                  <span className="text-xs font-medium text-muted-foreground uppercase tracking-wider">
                    Extracted Reviews
                  </span>
                  <span className="text-xs text-muted-foreground ml-auto">
                    {reviews.length} reviews from {places.length} places
                  </span>
                </div>
                <ScrollArea className="h-[450px]">
                  <ReviewsTable reviews={reviews} />
                </ScrollArea>
              </Card>
            </TabsContent>

            {/* Places Tab */}
            <TabsContent value="places" className="mt-3">
              <Card className="overflow-hidden">
                <div className="bg-muted/30 px-4 py-2.5 border-b border-border flex items-center gap-2">
                  <MapPin className="w-4 h-4 text-muted-foreground" />
                  <span className="text-xs font-medium text-muted-foreground uppercase tracking-wider">
                    Discovered Places
                  </span>
                  <span className="text-xs text-muted-foreground ml-auto">
                    {places.length} places found
                  </span>
                </div>
                {places.length > 0 ? (
                  <PlacesGrid places={places} />
                ) : (
                  <div className="flex flex-col items-center justify-center py-16 text-muted-foreground">
                    <Store className="w-10 h-10 mb-3 opacity-40" />
                    <p className="text-sm">Places will appear after search</p>
                  </div>
                )}
              </Card>
            </TabsContent>

            {/* AI Plan Tab */}
            <TabsContent value="plan" className="mt-3">
              <Card className="overflow-hidden">
                <div className="bg-muted/30 px-4 py-2.5 border-b border-border flex items-center gap-2">
                  <Lightbulb className="w-4 h-4 text-muted-foreground" />
                  <span className="text-xs font-medium text-muted-foreground uppercase tracking-wider">
                    AI-Generated Scraping Plan
                  </span>
                </div>
                {plan ? (
                  <PlanDisplay plan={plan} />
                ) : (
                  <div className="flex flex-col items-center justify-center py-16 text-muted-foreground">
                    <Eye className="w-10 h-10 mb-3 opacity-40" />
                    <p className="text-sm">Plan will appear after AI analyzes your prompt</p>
                  </div>
                )}
              </Card>
            </TabsContent>

            {/* Script Tab */}
            <TabsContent value="script" className="mt-3">
              <Card className="overflow-hidden">
                <div className="bg-muted/30 px-4 py-2.5 border-b border-border flex items-center gap-2">
                  <Braces className="w-4 h-4 text-muted-foreground" />
                  <span className="text-xs font-medium text-muted-foreground uppercase tracking-wider">
                    Reusable Scraper Script
                  </span>
                  {generatedScript && (
                    <div className="ml-auto flex gap-2">
                      <CopyButton text={generatedScript} label="Copy Script" />
                    </div>
                  )}
                </div>
                <ScrollArea className="h-[420px]">
                  <div className="p-4">
                    {generatedScript ? (
                      <pre className="text-xs font-mono text-foreground/80 whitespace-pre-wrap leading-relaxed">
                        {generatedScript}
                      </pre>
                    ) : (
                      <div className="flex flex-col items-center justify-center py-16 text-muted-foreground">
                        <Code2 className="w-10 h-10 mb-3 opacity-40" />
                        <p className="text-sm">Script will be generated after extraction</p>
                      </div>
                    )}
                  </div>
                </ScrollArea>
              </Card>
            </TabsContent>

            {/* JSON Tab */}
            <TabsContent value="json" className="mt-3">
              <Card className="overflow-hidden">
                <div className="bg-muted/30 px-4 py-2.5 border-b border-border flex items-center gap-2">
                  <FileJson2 className="w-4 h-4 text-muted-foreground" />
                  <span className="text-xs font-medium text-muted-foreground uppercase tracking-wider">
                    Scraped Data (JSON)
                  </span>
                  {(reviews.length > 0 || places.length > 0) && (
                    <div className="ml-auto flex gap-2">
                      <CopyButton text={buildJsonExport(plan, places, reviews)} label="Copy JSON" />
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={handleExportJSON}
                        className="gap-1.5"
                        data-testid="button-json-download"
                      >
                        <Download className="w-3.5 h-3.5" />
                        Download
                      </Button>
                    </div>
                  )}
                </div>
                <ScrollArea className="h-[480px]">
                  <div className="p-4">
                    {reviews.length > 0 || places.length > 0 ? (
                      <pre className="text-xs font-mono text-foreground/80 whitespace-pre-wrap leading-relaxed">
                        {buildJsonExport(plan, places, reviews)}
                      </pre>
                    ) : (
                      <div className="flex flex-col items-center justify-center py-16 text-muted-foreground">
                        <FileJson2 className="w-10 h-10 mb-3 opacity-40" />
                        <p className="text-sm">JSON data will appear after scraping completes</p>
                      </div>
                    )}
                  </div>
                </ScrollArea>
              </Card>
            </TabsContent>
          </Tabs>
        )}

        {/* Job History */}
        {jobHistory && jobHistory.length > 0 && (
          <Card className="overflow-hidden">
            <div className="bg-muted/30 px-4 py-2.5 border-b border-border">
              <span className="text-xs font-medium text-muted-foreground uppercase tracking-wider">
                Recent Jobs
              </span>
            </div>
            <div className="divide-y divide-border">
              {jobHistory.slice(0, 5).map((job: any) => (
                <button
                  key={job.id}
                  className="w-full flex items-center gap-3 px-4 py-3 text-left hover:bg-muted/30 transition-colors"
                  onClick={() => {
                    setActiveJobId(job.id);
                    apiRequest("GET", `/api/jobs/${job.id}`).then(async (res) => {
                      const full = await res.json();
                      setLogs(full.logs);
                      setReviews(full.reviews);
                      setPlaces(full.places);
                      setPlan(full.plan);
                      setGeneratedScript(full.generatedScript);
                      setStatus(full.status);
                      setActiveTab(full.reviews?.length > 0 ? "reviews" : "logs");
                    });
                  }}
                  data-testid={`job-history-${job.id}`}
                >
                  <Bot className="w-4 h-4 text-muted-foreground shrink-0" />
                  <span className="text-sm font-medium flex-1 truncate">{job.prompt}</span>
                  <span className="text-xs text-muted-foreground">
                    {job.totalReviews} reviews · {job.totalPlaces} places
                  </span>
                  <StatusBadge status={job.status} />
                </button>
              ))}
            </div>
          </Card>
        )}

        {/* Empty State */}
        {!status && logs.length === 0 && (
          <div className="flex flex-col items-center justify-center py-20">
            <div className="w-16 h-16 rounded-2xl bg-primary/10 flex items-center justify-center mb-5">
              <Bot className="w-8 h-8 text-primary" />
            </div>
            <h2 className="text-lg font-semibold mb-2">Prompt-Driven Scraper Agent</h2>
            <p className="text-sm text-muted-foreground text-center max-w-lg mb-8">
              Describe what data you want from Google Maps in plain English. The AI agent
              will plan the workflow, search for places, visit each one, extract reviews,
              and generate a reusable script.
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 max-w-2xl w-full mb-8">
              {[
                "Cafe Reviews in Surat",
                "Best hotel ratings in Mumbai",
                "Restaurant reviews in Delhi with owner replies",
              ].map((example) => (
                <button
                  key={example}
                  onClick={() => setPrompt(example)}
                  className="text-left p-3 rounded-lg border border-border/50 bg-muted/20 hover:bg-muted/40 transition-colors"
                  data-testid={`example-${example.slice(0, 10)}`}
                >
                  <p className="text-xs text-muted-foreground mb-1">Try this:</p>
                  <p className="text-sm font-medium">{example}</p>
                </button>
              ))}
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-5 gap-3 max-w-3xl w-full">
              {[
                { icon: Lightbulb, title: "Plan", desc: "AI interprets your prompt" },
                { icon: Search, title: "Search", desc: "Finds places on Maps" },
                { icon: Store, title: "Visit", desc: "Opens each place page" },
                { icon: MessageSquare, title: "Extract", desc: "Collects all reviews" },
                { icon: Code2, title: "Script", desc: "Generates reusable code" },
              ].map((step, i) => (
                <div
                  key={i}
                  className="flex flex-col items-center text-center p-3 rounded-lg bg-muted/30"
                >
                  <step.icon className="w-5 h-5 text-primary mb-1.5" />
                  <span className="text-sm font-medium">{step.title}</span>
                  <span className="text-xs text-muted-foreground">{step.desc}</span>
                </div>
              ))}
            </div>
          </div>
        )}
      </main>

      <footer className="border-t border-border mt-12 py-4">
        <div className="max-w-7xl mx-auto px-4">
          <PerplexityAttribution />
        </div>
      </footer>
    </div>
  );
}
