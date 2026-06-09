import { FormEvent, useEffect, useMemo, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import {
  AlertTriangle,
  ArrowRight,
  BarChart3,
  Bell,
  Boxes,
  CheckCircle2,
  ChevronRight,
  CloudCog,
  Database,
  Eye,
  EyeOff,
  Gauge,
  Home,
  LineChart,
  Loader2,
  LogOut,
  Menu,
  Mic,
  PackageCheck,
  PlugZap,
  Radar,
  Settings,
  ShieldAlert,
  Sparkles,
  TrendingDown,
  TrendingUp,
  UploadCloud,
  User,
  Warehouse,
  X,
} from "lucide-react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Line,
  LineChart as ReLineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { z } from "zod";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { toast } from "@/hooks/use-toast";
import { db } from "@/lib/firebase";
import { collection, doc, setDoc, getDocs, getDoc, query, where, writeBatch } from "firebase/firestore";
import bcrypt from "bcryptjs";

const productSchema = z.object({
  product_name: z.string().trim().min(1, "Product name is required").max(120),
  stock_quantity: z.coerce.number().int().min(0, "Stock cannot be negative"),
  supplier_delay: z.coerce.number().int().min(0, "Delay cannot be negative"),
});

type SupplyItem = {
  id: string;
  user_id: string;
  product_name: string;
  stock_quantity: number;
  supplier_delay: number;
  supplier_status: string;
  risk_level: string;
  risk_type: string;
  risk_probability: number;
  confidence: number;
  time_prediction: string;
  suggested_action: string;
  analyzed_at: string;
  created_at: string;
  updated_at: string;
};
type AuthUser = { id: string; email?: string; company_name?: string };
type Profile = { user_id: string; company_name: string | null; industry: string | null; alerts_enabled: boolean; plan: string; };
type ActivityLog = { id: string; user_id: string; event_type: string; message: string; created_at: string; };
type Page = "landing" | "login" | "dashboard" | "upload" | "analytics" | "settings";

type ProductInput = {
  product_name: string;
  stock_quantity: number;
  supplier_delay: number;
};

type DraftItem = ProductInput & {
  risk_level: string;
  risk_type: string;
  risk_probability: number;
  confidence: number;
  supplier_status: string;
  time_prediction: string;
  suggested_action: string;
};

const navItems = [
  { page: "dashboard" as Page, label: "Dashboard", icon: Gauge, path: "/dashboard" },
  { page: "upload" as Page, label: "Data Upload", icon: UploadCloud, path: "/upload" },
  { page: "analytics" as Page, label: "Analytics", icon: BarChart3, path: "/analytics" },
  { page: "settings" as Page, label: "Settings", icon: Settings, path: "/settings" },
];

const riskColors: Record<string, string> = {
  High: "hsl(var(--danger))",
  Medium: "hsl(var(--warning))",
  Low: "hsl(var(--success))",
};

const now = new Date().toISOString();
const DEMO_ITEMS: SupplyItem[] = [
  { id: "demo-1", user_id: "demo", product_name: "Steel Fasteners", stock_quantity: 18, supplier_delay: 5, supplier_status: "Delayed", risk_level: "High", risk_type: "Stockout + Supplier Delay Risk", risk_probability: 89, confidence: 94, time_prediction: "24 hrs", suggested_action: "Activate alternate supplier and prioritize replenishment immediately.", analyzed_at: now, created_at: now, updated_at: now },
  { id: "demo-2", user_id: "demo", product_name: "Copper Wiring", stock_quantity: 42, supplier_delay: 4, supplier_status: "Delayed", risk_level: "Medium", risk_type: "Supplier Delay Risk", risk_probability: 62, confidence: 87, time_prediction: "48 hrs", suggested_action: "Notify procurement and update delivery promise dates.", analyzed_at: now, created_at: now, updated_at: now },
  { id: "demo-3", user_id: "demo", product_name: "Aluminum Sheets", stock_quantity: 120, supplier_delay: 1, supplier_status: "Normal", risk_level: "Low", risk_type: "Stable Flow", risk_probability: 18, confidence: 92, time_prediction: "Stable", suggested_action: "Continue monitoring demand signals.", analyzed_at: now, created_at: now, updated_at: now },
  { id: "demo-4", user_id: "demo", product_name: "Plastic Resin", stock_quantity: 22, supplier_delay: 3, supplier_status: "Delayed", risk_level: "High", risk_type: "Stockout + Supplier Delay Risk", risk_probability: 84, confidence: 91, time_prediction: "24 hrs", suggested_action: "Activate alternate supplier and prioritize replenishment immediately.", analyzed_at: now, created_at: now, updated_at: now },
  { id: "demo-5", user_id: "demo", product_name: "Rubber Gaskets", stock_quantity: 65, supplier_delay: 2, supplier_status: "Watch", risk_level: "Medium", risk_type: "Supplier Delay Risk", risk_probability: 47, confidence: 85, time_prediction: "48 hrs", suggested_action: "Notify procurement and update delivery promise dates.", analyzed_at: now, created_at: now, updated_at: now },
  { id: "demo-6", user_id: "demo", product_name: "Glass Panels", stock_quantity: 200, supplier_delay: 0, supplier_status: "Normal", risk_level: "Low", risk_type: "Stable Flow", risk_probability: 14, confidence: 96, time_prediction: "Stable", suggested_action: "Continue monitoring demand signals.", analyzed_at: now, created_at: now, updated_at: now },
  { id: "demo-7", user_id: "demo", product_name: "Carbon Fiber", stock_quantity: 8, supplier_delay: 6, supplier_status: "Delayed", risk_level: "High", risk_type: "Stockout + Supplier Delay Risk", risk_probability: 95, confidence: 97, time_prediction: "24 hrs", suggested_action: "Activate alternate supplier and prioritize replenishment immediately.", analyzed_at: now, created_at: now, updated_at: now },
  { id: "demo-8", user_id: "demo", product_name: "LED Components", stock_quantity: 150, supplier_delay: 1, supplier_status: "Normal", risk_level: "Low", risk_type: "Stable Flow", risk_probability: 21, confidence: 89, time_prediction: "Stable", suggested_action: "Continue monitoring demand signals.", analyzed_at: now, created_at: now, updated_at: now },
];
const DEMO_LOGS: ActivityLog[] = [
  { id: "dl-1", user_id: "demo", event_type: "analysis", message: "8 products uploaded and predictions generated.", created_at: now },
  { id: "dl-2", user_id: "demo", event_type: "alert", message: "High risk alert: Carbon Fiber stock critically low.", created_at: now },
  { id: "dl-3", user_id: "demo", event_type: "system", message: "Prediction model refreshed with latest signals.", created_at: now },
  { id: "dl-4", user_id: "demo", event_type: "alert", message: "Supplier delay detected for Steel Fasteners.", created_at: now },
  { id: "dl-5", user_id: "demo", event_type: "system", message: "Dashboard analytics regenerated.", created_at: now },
];

function DemoBanner() {
  return (
    <div className="flex items-center gap-3 rounded-2xl border border-primary/20 bg-primary/5 px-5 py-3 text-sm font-semibold text-primary backdrop-blur">
      <Sparkles className="h-4 w-4 shrink-0" />
      <span>You're viewing <strong>sample data</strong>. Go to <strong>Data Upload</strong> to add your own products and see real predictions.</span>
    </div>
  );
}

function predictRisk(input: ProductInput): DraftItem {
  const stockRisk = input.stock_quantity < 30;
  const delayRisk = input.supplier_delay > 2;
  const pressure = (stockRisk ? 38 : 6) + (delayRisk ? 34 : input.supplier_delay * 8);
  const probability = Math.min(96, Math.max(12, pressure + Math.floor(Math.random() * 13)));
  const high = stockRisk && delayRisk;
  const medium = stockRisk || delayRisk || probability > 45;

  return {
    ...input,
    risk_level: high ? "High" : medium ? "Medium" : "Low",
    risk_type: high
      ? "Stockout + Supplier Delay Risk"
      : stockRisk
        ? "Stockout Risk"
        : delayRisk
          ? "Supplier Delay Risk"
          : "Stable Flow",
    risk_probability: probability,
    confidence: Math.min(98, 78 + Math.floor(Math.random() * 17)),
    supplier_status: delayRisk ? "Delayed" : input.supplier_delay > 0 ? "Watch" : "Normal",
    time_prediction: high ? "24 hrs" : medium ? "48 hrs" : "Stable",
    suggested_action: high
      ? "Activate alternate supplier and prioritize replenishment immediately."
      : stockRisk
        ? "Reorder inventory and rebalance stock from nearby nodes."
        : delayRisk
          ? "Notify procurement and update delivery promise dates."
          : "Continue monitoring demand signals.",
  };
}

function statusBadge(level: string) {
  const base = "inline-flex items-center rounded-full border px-3 py-1 text-xs font-semibold";
  if (level === "High") return `${base} border-status-danger/25 bg-status-danger/10 text-status-danger`;
  if (level === "Medium") return `${base} border-status-warning/30 bg-status-warning/12 text-status-warning`;
  return `${base} border-status-success/25 bg-status-success/10 text-status-success`;
}

function currentPage(pathname: string): Page {
  if (pathname.includes("upload")) return "upload";
  if (pathname.includes("analytics")) return "analytics";
  if (pathname.includes("settings")) return "settings";
  if (pathname.includes("login")) return "login";
  if (pathname.includes("dashboard")) return "dashboard";
  return "landing";
}

function ChainPulseApp() {
  const location = useLocation();
  const navigate = useNavigate();
  const [user, setUser] = useState<AuthUser | null>(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [items, setItems] = useState<SupplyItem[]>([]);
  const [logs, setLogs] = useState<ActivityLog[]>([]);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [loadingData, setLoadingData] = useState(false);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const page = currentPage(location.pathname);

  useEffect(() => {
    const saved = localStorage.getItem("chainpulse_user");
    if (saved) {
      try {
        setUser(JSON.parse(saved));
      } catch (e) {
        localStorage.removeItem("chainpulse_user");
      }
    }
    setAuthLoading(false);
  }, []);

  useEffect(() => {
    if (!authLoading && !user && page !== "landing" && page !== "login") navigate("/login");
    if (!authLoading && user && page === "login") navigate("/dashboard");
  }, [authLoading, navigate, page, user]);

  useEffect(() => {
    if (!user) return;
    void loadData(user.id);
  }, [user]);

  const loadData = async (userId: string) => {
    setLoadingData(true);
    try {
      // Fetch products
      const productsSnap = await getDocs(query(collection(db, "product"), where("user_id", "==", userId)));
      const products = productsSnap.docs.map(d => ({ id: d.id, ...d.data() }));

      // Fetch predictions
      const predsSnap = await getDocs(query(collection(db, "product_prediction"), where("user_id", "==", userId)));
      const predictions = predsSnap.docs.map(d => ({ id: d.id, ...d.data() }));

      // Merge products with their latest prediction
      const merged = products
        .sort((a: any, b: any) => new Date(b.created_at || 0).getTime() - new Date(a.created_at || 0).getTime())
        .map((p: any) => {
          const productPreds = predictions.filter((pr: any) => pr.product_id === p.id);
          const latestPred = productPreds.length > 0
            ? productPreds.sort((a: any, b: any) => new Date(b.analyzed_at || 0).getTime() - new Date(a.analyzed_at || 0).getTime())[0]
            : {};
          return { ...p, ...latestPred };
        });
      setItems(merged as SupplyItem[]);

      // Fetch activity logs
      const logsSnap = await getDocs(query(collection(db, "activity_log"), where("user_id", "==", userId)));
      const sortedLogs = logsSnap.docs
        .map(d => ({ id: d.id, ...d.data() }) as ActivityLog)
        .sort((a, b) => new Date(b.created_at || 0).getTime() - new Date(a.created_at || 0).getTime())
        .slice(0, 8);
      setLogs(sortedLogs);

      // Fetch profile
      const profileSnap = await getDoc(doc(db, "profile", userId));
      if (profileSnap.exists()) {
        setProfile({ user_id: profileSnap.id, ...profileSnap.data() } as Profile);
      } else {
        setProfile(null);
      }
    } catch (error) {
      console.error("[ChainPulse] Error loading data:", error);
    }
    setLoadingData(false);
  };

  const handleLogout = async () => {
    localStorage.removeItem("chainpulse_user");
    setUser(null);
    navigate("/");
  };

  if (authLoading) {
    return <LoadingScreen />;
  }

  if (page === "landing") {
    return <LandingPage user={user} />;
  }

  if (page === "login") {
    return <AuthPage onLogin={setUser} />;
  }

  return (
    <DashboardShell
      user={user}
      page={page}
      sidebarOpen={sidebarOpen}
      setSidebarOpen={setSidebarOpen}
      onLogout={handleLogout}
      onVoiceNavigate={(target) => navigate(target)}
    >
      {page === "dashboard" && <DashboardPage items={items} logs={logs} loading={loadingData} />}
      {page === "upload" && <UploadPage user={user} onAnalyzed={() => { if (user) void loadData(user.id); navigate("/dashboard"); }} />}
      {page === "analytics" && <AnalyticsPage items={items} />}
      {page === "settings" && <SettingsPage profile={profile} user={user} onProfileUpdate={() => user && loadData(user.id)} />}
    </DashboardShell>
  );
}

function LoadingScreen() {
  return (
    <main className="flex min-h-screen items-center justify-center pulse-grid">
      <div className="glass-panel rounded-3xl border border-border p-8 text-center">
        <Loader2 className="mx-auto mb-4 h-10 w-10 animate-spin text-primary" />
        <p className="font-display text-xl font-bold">Calibrating ChainPulse AI</p>
      </div>
    </main>
  );
}

function LandingPage({ user }: { user: AuthUser | null }) {
  return (
    <main className="min-h-screen overflow-hidden pulse-grid">
      <nav className="mx-auto flex max-w-7xl items-center justify-between px-5 py-5">
        <Logo />
        <div className="hidden items-center gap-8 text-sm font-semibold text-muted-foreground md:flex">
          <a href="#home" className="transition-colors hover:text-primary">Home</a>
          <a href="#features" className="transition-colors hover:text-primary">Features</a>
          <Link to={user ? "/dashboard" : "/login"} className="transition-colors hover:text-primary">Login</Link>
        </div>
        <Button variant="hero" asChild>
          <Link to={user ? "/dashboard" : "/login"}>Get Started <ArrowRight /></Link>
        </Button>
      </nav>

      <section id="home" className="relative mx-auto grid min-h-[78vh] max-w-7xl items-center gap-10 px-5 pb-12 pt-8 lg:grid-cols-[1.05fr_0.95fr]">
        <div className="animate-fade-up">
          <div className="mb-5 inline-flex items-center gap-2 rounded-full border border-primary/20 bg-surface/80 px-4 py-2 text-sm font-semibold text-primary shadow-card backdrop-blur">
            <Sparkles className="h-4 w-4" /> Predictive supply chain intelligence
          </div>
          <h1 className="max-w-4xl font-display text-5xl font-black leading-[1.02] text-foreground md:text-7xl">
            Predict Supply Chain Risks Before They Happen
          </h1>
          <p className="mt-6 max-w-2xl text-lg leading-8 text-muted-foreground md:text-xl">
            AI-powered predictive supply chain intelligence that turns stock, supplier delay, and demand signals into live alerts and practical decisions.
          </p>
          <div className="mt-8 flex flex-col gap-3 sm:flex-row">
            <Button size="lg" variant="hero" asChild>
              <Link to={user ? "/dashboard" : "/login"}>Get Started <ChevronRight /></Link>
            </Button>
            <Button size="lg" variant="glass" asChild>
              <a href="#features">Explore Platform</a>
            </Button>
          </div>
        </div>

        <div className="relative">
          <div className="glass-panel rounded-[2rem] border border-border p-5 shadow-glow">
            <div className="mb-5 flex items-center justify-between">
              <div>
                <p className="text-sm font-semibold text-muted-foreground">Risk forecast</p>
                <p className="font-display text-3xl font-black">86% High</p>
              </div>
              <span className="rounded-full bg-status-danger/10 px-3 py-1 text-sm font-bold text-status-danger">24 hrs</span>
            </div>
            <div className="grid gap-4 sm:grid-cols-3">
              {["Supplier", "Warehouse", "Customer"].map((node, index) => (
                <div key={node} className="rounded-2xl border border-border bg-surface/80 p-4 shadow-card">
                  <div className="mb-3 flex h-11 w-11 items-center justify-center rounded-2xl bg-primary/10 text-primary">
                    {index === 0 ? <CloudCog /> : index === 1 ? <Warehouse /> : <PackageCheck />}
                  </div>
                  <p className="font-bold">{node}</p>
                  <p className={index === 0 ? "text-sm font-semibold text-status-danger" : "text-sm font-semibold text-status-success"}>
                    {index === 0 ? "Delayed" : "Normal"}
                  </p>
                </div>
              ))}
            </div>
            <div className="mt-5 rounded-2xl bg-secondary p-4">
              <p className="text-sm font-semibold text-secondary-foreground">Suggested action</p>
              <p className="mt-1 text-sm text-muted-foreground">Activate alternate supplier and rebalance inventory before service levels degrade.</p>
            </div>
          </div>
        </div>
      </section>

      <section id="features" className="mx-auto max-w-7xl px-5 py-14">
        <div className="grid gap-5 md:grid-cols-4">
          {[
            [Radar, "Real-Time Monitoring", "Track live supply chain health across every node."],
            [Sparkles, "AI Predictions", "Simulated forecasts calculate probability and confidence."],
            [ShieldAlert, "Risk Alerts", "Color-coded alerts make decisions immediate."],
            [LineChart, "Analytics Dashboard", "Charts expose stock, delay, and risk trends."],
          ].map(([Icon, title, text]) => (
            <div key={title as string} className="glass-panel rounded-3xl border border-border p-6 transition-transform hover:-translate-y-1">
              <Icon className="mb-5 h-9 w-9 text-primary" />
              <h3 className="font-display text-xl font-bold">{title as string}</h3>
              <p className="mt-3 text-sm leading-6 text-muted-foreground">{text as string}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="mx-auto max-w-7xl px-5 pb-20">
        <div className="rounded-[2rem] border border-border bg-surface p-6 shadow-card md:p-10">
          <h2 className="font-display text-3xl font-black">How ChainPulse AI works</h2>
          <div className="mt-8 grid gap-5 md:grid-cols-3">
            {["Upload Data", "AI Analysis", "Get Alerts"].map((step, index) => (
              <div key={step} className="rounded-3xl bg-surface-soft p-6">
                <span className="mb-5 flex h-10 w-10 items-center justify-center rounded-full bg-primary font-bold text-primary-foreground">{index + 1}</span>
                <p className="font-display text-xl font-bold">{step}</p>
                <p className="mt-2 text-sm text-muted-foreground">{index === 0 ? "CSV or manual product data enters the secure database." : index === 1 ? "Rules simulate prediction logic for stock and supplier risks." : "Dashboard and analytics update with suggested actions."}</p>
              </div>
            ))}
          </div>
        </div>
      </section>
    </main>
  );
}

function AuthPage({ onLogin }: { onLogin: (user: AuthUser) => void }) {
  const navigate = useNavigate();
  const [mode, setMode] = useState<"login" | "signup">("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [companyName, setCompanyName] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);

  const switchMode = () => {
    setMode(mode === "login" ? "signup" : "login");
    setEmail("");
    setPassword("");
    setCompanyName("");
    setShowPassword(false);
  };

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setLoading(true);

    try {
      if (mode === "login") {
        const usersRef = collection(db, "user");
        const q = query(usersRef, where("email", "==", email));
        const querySnapshot = await getDocs(q);
        
        if (querySnapshot.empty) {
          throw new Error("Invalid credentials");
        }
        
        const userDoc = querySnapshot.docs[0];
        const userData = userDoc.data();
        
        const isMatch = bcrypt.compareSync(password, userData.password);
        if (!isMatch) {
          throw new Error("Invalid credentials");
        }
        
        const authUser = { id: userDoc.id, email: userData.email, company_name: userData.company_name };
        localStorage.setItem("chainpulse_user", JSON.stringify(authUser));
        toast({ title: "Welcome back", description: `Accessing ${userData.company_name} workspace.` });
        onLogin(authUser);
      } else {
        const usersRef = collection(db, "user");
        const q = query(usersRef, where("email", "==", email));
        const querySnapshot = await getDocs(q);
        
        if (!querySnapshot.empty) {
          throw new Error("User already exists with this email");
        }
        
        const hashedPassword = bcrypt.hashSync(password, 10);
        const newUserRef = doc(collection(db, "user"));
        
        await setDoc(newUserRef, {
          email,
          password: hashedPassword,
          company_name: companyName,
          created_at: new Date().toISOString()
        });

        await setDoc(doc(db, "profile", newUserRef.id), {
          user_id: newUserRef.id,
          company_name: companyName,
          industry: "",
          alerts_enabled: true,
          plan: "Pro"
        });

        const authUser = { id: newUserRef.id, email, company_name: companyName };
        localStorage.setItem("chainpulse_user", JSON.stringify(authUser));
        toast({ title: "Company registered", description: `${companyName} workspace is ready.` });
        onLogin(authUser);
      }
      navigate("/dashboard");
    } catch (err: any) {
      toast({ title: "Authentication issue", description: err.message });
    } finally {
      setLoading(false);
    }
  };

  return (
    <main className="grid min-h-screen place-items-center px-5 py-10 pulse-grid">
      <div className="w-full max-w-md animate-fade-up">
        <Link to="/" className="mb-8 flex justify-center"><Logo /></Link>
        <form onSubmit={submit} className="glass-panel rounded-[2rem] border border-border p-7">
          <div className="mb-6 text-center">
            <h1 className="font-display text-3xl font-black">{mode === "login" ? "Company Login" : "Register Your Company"}</h1>
            <p className="mt-2 text-sm text-muted-foreground">One account per company — access your isolated supply chain workspace.</p>
          </div>
          {mode === "signup" && <Input className="mb-3" placeholder="Company Name" value={companyName} onChange={(e) => setCompanyName(e.target.value)} required maxLength={120} autoComplete="off" />}
          <Input className="mb-3" type="email" placeholder="Company Email" value={email} onChange={(e) => setEmail(e.target.value)} required maxLength={255} autoComplete="off" />
          <div className="relative mb-5">
            <Input type={showPassword ? "text" : "password"} placeholder="Password" value={password} onChange={(e) => setPassword(e.target.value)} required minLength={6} className="pr-10" autoComplete="new-password" />
            <button type="button" className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground transition-colors" onClick={() => setShowPassword(!showPassword)} aria-label={showPassword ? "Hide password" : "Show password"}>
              {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
            </button>
          </div>
          <Button className="w-full" variant="hero" size="lg" disabled={loading}>
            {loading && <Loader2 className="animate-spin" />}{mode === "login" ? "Login" : "Sign up"}
          </Button>
          <button type="button" className="mt-5 w-full text-sm font-semibold text-primary" onClick={switchMode}>
            {mode === "login" ? "New company? Register here" : "Already registered? Login"}
          </button>
        </form>
      </div>
    </main>
  );
}

function DashboardShell({
  children,
  user,
  page,
  sidebarOpen,
  setSidebarOpen,
  onLogout,
  onVoiceNavigate,
}: {
  user: AuthUser | null;
  page: Page;
  children: React.ReactNode;
  sidebarOpen: boolean;
  setSidebarOpen: (open: boolean) => void;
  onLogout: () => void;
  onVoiceNavigate: (path: string) => void;
}) {
  return (
    <main className="min-h-screen bg-background">
      <aside className={`fixed inset-y-0 left-0 z-40 w-72 border-r border-border bg-surface/95 p-5 shadow-card backdrop-blur transition-transform lg:translate-x-0 ${sidebarOpen ? "translate-x-0" : "-translate-x-full"}`}>
        <div className="flex items-center justify-between">
          <Logo />
          <button className="lg:hidden" onClick={() => setSidebarOpen(false)} aria-label="Close sidebar"><X /></button>
        </div>
        <div className="mt-9 space-y-1.5">
          {navItems.map((item) => (
            <Link
              key={item.page}
              to={item.path}
              onClick={() => setSidebarOpen(false)}
              className={`flex items-center gap-3 rounded-xl px-4 py-3 font-semibold transition-all ${page === item.page ? "hero-gradient text-primary-foreground shadow-card" : "text-muted-foreground hover:bg-secondary hover:text-secondary-foreground"}`}
            >
              <item.icon className="h-5 w-5" />{item.label}
            </Link>
          ))}
        </div>
        <div className="absolute bottom-5 left-5 right-5 rounded-2xl border border-border bg-secondary/80 p-4">
          <p className="font-display font-bold text-secondary-foreground">Pro Plan</p>
          <p className="mt-1 text-sm text-muted-foreground">Predictive alerts and live dashboards enabled.</p>
        </div>
      </aside>

      <section className="lg:pl-72">
        <header className="sticky top-0 z-30 flex items-center justify-between border-b border-border bg-background/88 px-5 py-4 backdrop-blur-xl xl:px-8">
          <div className="flex items-center gap-3">
            <Button variant="glass" size="icon" onClick={() => setSidebarOpen(true)} className="lg:hidden" aria-label="Open sidebar"><Menu /></Button>
            <div>
              <p className="text-sm font-semibold uppercase text-muted-foreground">ChainPulse AI</p>
              <h1 className="font-display text-2xl font-black capitalize">{page}</h1>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <Button variant="glass" size="icon" aria-label="Notifications"><Bell /></Button>
            <div className="hidden items-center gap-3 rounded-full border border-border bg-surface px-3 py-2 shadow-card sm:flex">
              <span className="flex h-8 w-8 items-center justify-center rounded-full bg-secondary text-secondary-foreground"><User className="h-4 w-4" /></span>
              <span className="max-w-[150px] truncate text-sm font-semibold text-muted-foreground">{user?.company_name ?? user?.email ?? "Workspace"}</span>
            </div>
            <Button variant="glass" size="icon" onClick={onLogout} aria-label="Logout"><LogOut /></Button>
          </div>
        </header>
        <div className="px-5 py-6 xl:px-8">{children}</div>
      </section>
      <div className="fixed bottom-5 right-5 z-40">
        <VoiceButton onNavigate={onVoiceNavigate} />
      </div>
    </main>
  );
}

function DashboardPage({ items, logs, loading }: { items: SupplyItem[]; logs: ActivityLog[]; loading: boolean }) {
  const isDemo = !loading && items.length === 0;
  const displayItems = isDemo ? DEMO_ITEMS : items;
  const displayLogs = isDemo ? DEMO_LOGS : logs;
  const highRisk = displayItems.filter((i) => i.risk_level === "High").length;
  const lowStock = displayItems.filter((i) => i.stock_quantity < 30).length;
  const delayed = displayItems.filter((i) => i.supplier_status === "Delayed").length;
  const topRisk = [...displayItems].sort((a, b) => b.risk_probability - a.risk_probability)[0];

  return (
    <div className="space-y-6 animate-fade-up">
      {isDemo && <DemoBanner />}
      <div className="grid gap-4 md:grid-cols-4">
        <SummaryCard icon={Boxes} label="Total Products" value={displayItems.length} trend="↑ 12%" />
        <SummaryCard icon={AlertTriangle} label="Low Stock Items" value={lowStock} tone="warning" trend="↓ 4%" />
        <SummaryCard icon={Bell} label="Active Alerts" value={highRisk + delayed} tone="danger" trend="↑ 8%" />
        <SummaryCard icon={CheckCircle2} label="Supplier Status" value={delayed ? `${delayed} Delayed` : "Normal"} tone={delayed ? "warning" : "success"} trend={delayed ? "↓ 2%" : "↑ 6%"} />
      </div>

      <div className="grid gap-6 xl:grid-cols-[1.15fr_0.85fr]">
        <section className="soft-card rounded-2xl border border-border p-5 card-hover">
          <div className="mb-5 flex items-center justify-between">
            <h2 className="font-display text-2xl font-black">Risk Alerts</h2>
            {loading && <Loader2 className="h-5 w-5 animate-spin text-primary" />}
          </div>
          <div className="space-y-3">
            {displayItems.slice(0, 5).map((item) => (
              <div key={item.id} className={`flex flex-col gap-3 rounded-2xl border border-border bg-surface p-4 shadow-sm md:flex-row md:items-center md:justify-between ${item.risk_level === "High" ? "border-l-4 border-l-status-danger" : item.risk_level === "Medium" ? "border-l-4 border-l-status-warning" : "border-l-4 border-l-status-success"}`}>
                <div className="flex gap-3">
                  <span className={`mt-1 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${item.risk_level === "High" ? "bg-status-danger/10 text-status-danger" : item.risk_level === "Medium" ? "bg-status-warning/10 text-status-warning" : "bg-status-success/10 text-status-success"}`}>{item.risk_level === "High" ? <ShieldAlert className="h-4 w-4" /> : <AlertTriangle className="h-4 w-4" />}</span>
                  <div>
                  <span className={statusBadge(item.risk_level)}>{item.risk_level}</span>
                  <p className="mt-2 font-bold">{item.product_name}</p>
                  <p className="text-sm text-muted-foreground">{item.risk_type} · {item.risk_probability}% probability</p>
                  </div>
                </div>
                <p className="max-w-sm text-sm text-muted-foreground">{item.suggested_action}</p>
              </div>
            ))}
          </div>
        </section>

        <section className="soft-card rounded-2xl border border-border p-5 card-hover">
          <h2 className="font-display text-2xl font-black">Prediction Box</h2>
          <div className="gradient-border mt-5 rounded-2xl p-6 shadow-card">
            <p className="text-sm font-semibold opacity-90">Highest risk product</p>
            <div className="mt-2 flex flex-wrap items-center gap-3">
              <p className="font-display text-3xl font-black">{topRisk?.product_name}</p>
              <span className={statusBadge(topRisk?.risk_level ?? "Low")}>{topRisk?.risk_level} Risk</span>
            </div>
            <div className="mt-5 grid grid-cols-3 gap-3 text-center text-foreground">
              <div><p className="text-2xl font-black">{topRisk?.risk_probability}%</p><p className="text-xs opacity-90">Risk</p></div>
              <div><p className="text-2xl font-black">{topRisk?.time_prediction}</p><p className="text-xs opacity-90">ETA</p></div>
              <div><p className="text-2xl font-black">{topRisk?.confidence}%</p><p className="text-xs opacity-90">Confidence</p></div>
            </div>
          </div>
          <p className="mt-4 rounded-2xl bg-secondary p-4 text-sm text-secondary-foreground">{topRisk?.suggested_action}</p>
        </section>
      </div>

      <DigitalTwin />

      <div className="grid gap-6 xl:grid-cols-[1.2fr_0.8fr]">
        <DataTable items={displayItems} />
        <ActivityFeed logs={displayLogs} />
      </div>
    </div>
  );
}

function SummaryCard({ icon: Icon, label, value, tone = "primary", trend }: { icon: typeof Boxes; label: string; value: string | number; tone?: "primary" | "warning" | "danger" | "success"; trend?: string }) {
  const toneClass = tone === "danger" ? "text-status-danger bg-status-danger/10" : tone === "warning" ? "text-status-warning bg-status-warning/10" : tone === "success" ? "text-status-success bg-status-success/10" : "text-primary bg-primary/10";
  const positive = !trend?.includes("↓");
  return (
    <div className="soft-card card-hover accent-strip rounded-2xl border border-border p-5">
      <div className="mb-5 flex items-start justify-between gap-3">
        <div className={`flex h-12 w-12 items-center justify-center rounded-xl ${toneClass}`}><Icon /></div>
        {trend && <span className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-bold ${positive ? "bg-status-success/10 text-status-success" : "bg-status-danger/10 text-status-danger"}`}>{positive ? <TrendingUp className="h-3.5 w-3.5" /> : <TrendingDown className="h-3.5 w-3.5" />}{trend}</span>}
      </div>
      <p className="text-sm font-semibold text-muted-foreground">{label}</p>
      <p className="mt-1 font-display text-3xl font-black">{value}</p>
    </div>
  );
}

function DigitalTwin() {
  const nodes = [
    [CloudCog, "Supplier", "Delayed", "danger"],
    [Warehouse, "Warehouse", "Normal", "success"],
    [PackageCheck, "Customer", "Normal", "success"],
  ] as const;
  return (
    <section className="soft-card card-hover rounded-2xl border border-border bg-gradient-to-br from-surface via-surface to-secondary/40 p-5">
      <h2 className="font-display text-2xl font-black">Supply Chain Visualization</h2>
      <div className="mt-6 grid items-center gap-4 md:grid-cols-[1fr_auto_1fr_auto_1fr]">
        {nodes.map(([Icon, label, status, tone], index) => (
          <div key={label} className="contents">
            <div className={`rounded-2xl border border-border p-5 text-center shadow-sm ${tone === "danger" ? "bg-status-danger/5" : "bg-status-success/5"}`}>
              <Icon className="mx-auto mb-3 h-10 w-10 text-primary" />
              <p className="font-display text-xl font-bold">{label}</p>
              <p className={tone === "danger" ? "font-bold text-status-danger" : "font-bold text-status-success"}>{status}</p>
            </div>
            {index < nodes.length - 1 && <ArrowRight className="mx-auto hidden text-primary md:block" />}
          </div>
        ))}
      </div>
    </section>
  );
}

function DataTable({ items }: { items: SupplyItem[] }) {
  return (
    <section className="soft-card overflow-hidden rounded-2xl border border-border bg-gradient-to-br from-surface to-secondary/30 p-5 card-hover">
      <h2 className="mb-5 font-display text-2xl font-black">Product Data</h2>
      <div className="overflow-x-auto rounded-xl border border-border">
        <table className="w-full min-w-[620px] text-left text-sm">
          <thead className="bg-muted/60 text-muted-foreground"><tr><th className="px-4 py-3">Product Name</th><th className="px-4">Stock Quantity</th><th className="px-4">Supplier Delay</th><th className="px-4">Risk</th></tr></thead>
          <tbody>
            {items.map((item) => (
              <tr key={item.id} className="border-t border-border odd:bg-surface even:bg-surface-soft/55 transition-colors hover:bg-secondary/60"><td className="px-4 py-4 font-bold">{item.product_name}</td><td className="px-4">{item.stock_quantity}</td><td className="px-4">{item.supplier_delay} days</td><td className="px-4"><span className={statusBadge(item.risk_level)}>{item.risk_level}</span></td></tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}

function ActivityFeed({ logs }: { logs: ActivityLog[] }) {
  const fallback = ["Prediction model refreshed", "Supplier delay signals scanned", "Dashboard analytics generated"];
  return (
    <section className="soft-card rounded-2xl border border-border p-5 card-hover">
      <h2 className="font-display text-2xl font-black">Activity Feed</h2>
      <div className="mt-5 space-y-4">
        {(logs.length ? logs.map((l) => l.message) : fallback).map((message) => (
          <div key={message} className="flex gap-3 rounded-xl bg-surface-soft/70 p-3">
            <span className="mt-1 h-2.5 w-2.5 rounded-full bg-accent" />
            <p className="text-sm text-muted-foreground">{message}</p>
          </div>
        ))}
      </div>
    </section>
  );
}

function UploadPage({ user, onAnalyzed }: { user: AuthUser | null; onAnalyzed: () => void }) {
  const [form, setForm] = useState({ product_name: "", stock_quantity: "", supplier_delay: "" });
  const [preview, setPreview] = useState<DraftItem[]>([]);
  const [saving, setSaving] = useState(false);

  const addManual = (event: FormEvent) => {
    event.preventDefault();
    const parsed = productSchema.safeParse(form);
    if (!parsed.success) {
      toast({ title: "Check your input", description: parsed.error.errors[0]?.message });
      return;
    }
    setPreview((current) => [predictRisk(parsed.data as ProductInput), ...current]);
    setForm({ product_name: "", stock_quantity: "", supplier_delay: "" });
  };

  const uploadCsv = async (file: File | undefined) => {
    if (!file) return;
    const text = await file.text();
    const rows = text.split(/\r?\n/).filter(Boolean).slice(1);
    const parsedRows = rows.map((row) => {
      const [product_name, stock_quantity, supplier_delay] = row.split(",").map((value) => value.trim());
      return productSchema.safeParse({ product_name, stock_quantity, supplier_delay });
    }).filter((row) => row.success).map((row) => predictRisk(row.data as ProductInput));
    setPreview((current) => [...parsedRows, ...current]);
    toast({ title: "CSV parsed", description: `${parsedRows.length} products ready for analysis.` });
  };

  const analyze = async () => {
    if (!user || !preview.length) return;
    setSaving(true);
    
    try {
      const batch = writeBatch(db);
      
      const productsRef = collection(db, "product");
      const predictionsRef = collection(db, "product_prediction");
      
      preview.forEach((item) => {
        const pRef = doc(productsRef); // auto-generate ID
        batch.set(pRef, {
          user_id: user.id,
          product_name: item.product_name,
          stock_quantity: item.stock_quantity,
          supplier_delay: item.supplier_delay,
          supplier_status: item.supplier_status,
          created_at: new Date().toISOString()
        });
        
        const predRef = doc(predictionsRef);
        batch.set(predRef, {
          user_id: user.id,
          product_id: pRef.id,
          risk_level: item.risk_level,
          risk_type: item.risk_type,
          risk_probability: item.risk_probability,
          confidence: item.confidence,
          time_prediction: item.time_prediction,
          suggested_action: item.suggested_action,
          analyzed_at: new Date().toISOString()
        });
      });

      const logRef = doc(collection(db, "activity_log"));
      batch.set(logRef, {
        user_id: user.id,
        event_type: "analysis",
        message: `${preview.length} products uploaded and predictions generated.`,
        created_at: new Date().toISOString()
      });

      await batch.commit();

      toast({ title: "Analysis complete", description: "Dashboard alerts and analytics are updated." });
      setPreview([]);
      onAnalyzed();
    } catch (err: any) {
      toast({ title: "Upload failed", description: err.message });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="grid gap-6 animate-fade-up xl:grid-cols-[0.9fr_1.1fr]">
      <section className="soft-card card-hover rounded-2xl border border-border p-6">
        <h2 className="font-display text-2xl font-black">Input Supply Chain Data</h2>
        <label className="mt-6 flex cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed border-primary/30 bg-primary/5 p-8 text-center transition-all hover:border-primary/50 hover:bg-primary/10">
          <UploadCloud className="mb-3 h-10 w-10 text-primary" />
          <span className="font-bold">Upload CSV file</span>
          <span className="mt-1 text-sm text-muted-foreground">Columns: product_name, stock_quantity, supplier_delay</span>
          <input type="file" accept=".csv" className="sr-only" onChange={(e) => void uploadCsv(e.target.files?.[0])} />
        </label>
        <form onSubmit={addManual} className="mt-6 space-y-3">
          <Input placeholder="Product Name" value={form.product_name} onChange={(e) => setForm({ ...form, product_name: e.target.value })} />
          <Input type="number" placeholder="Stock Quantity" value={form.stock_quantity} onChange={(e) => setForm({ ...form, stock_quantity: e.target.value })} />
          <Input type="number" placeholder="Supplier Delay (days)" value={form.supplier_delay} onChange={(e) => setForm({ ...form, supplier_delay: e.target.value })} />
          <Button type="submit" variant="glass" className="w-full">Add to Preview</Button>
        </form>
      </section>

      <section className="soft-card card-hover rounded-2xl border border-border p-6">
        <div className="flex items-center justify-between gap-4">
          <h2 className="font-display text-2xl font-black">Data Preview</h2>
          <Button variant="hero" onClick={analyze} disabled={!preview.length || saving}>{saving && <Loader2 className="animate-spin" />}Analyze Data</Button>
        </div>
        {preview.length > 0 && <div className="mt-4 flex items-center gap-2 rounded-xl bg-status-success/10 px-4 py-3 text-sm font-semibold text-status-success"><CheckCircle2 className="h-4 w-4" />{preview.length} product{preview.length === 1 ? "" : "s"} ready for analysis</div>}
        <div className="mt-5 overflow-x-auto rounded-xl border border-border">
          <table className="w-full min-w-[680px] text-left text-sm">
            <thead className="bg-muted/60 text-muted-foreground"><tr><th className="px-4 py-3">Product</th><th className="px-4">Stock</th><th className="px-4">Delay</th><th className="px-4">Prediction</th><th className="px-4">Confidence</th></tr></thead>
            <tbody>
              {preview.map((item, index) => (
                <tr key={`${item.product_name}-${index}`} className="border-t border-border odd:bg-surface even:bg-surface-soft/55 transition-colors hover:bg-secondary/60"><td className="px-4 py-4 font-bold">{item.product_name}</td><td className="px-4">{item.stock_quantity}</td><td className="px-4">{item.supplier_delay} days</td><td className="px-4"><span className={statusBadge(item.risk_level)}>{item.risk_level}</span></td><td className="px-4">{item.confidence}%</td></tr>
              ))}
            </tbody>
          </table>
          {!preview.length && <div className="bg-surface p-8 text-center text-muted-foreground">Upload a CSV or add a product manually to preview predictions.</div>}
        </div>
      </section>
    </div>
  );
}

function AnalyticsPage({ items }: { items: SupplyItem[] }) {
  const isDemo = items.length === 0;
  const displayItems = isDemo ? DEMO_ITEMS : items;
  const [filter, setFilter] = useState("");
  const filtered = displayItems.filter((item) => item.product_name.toLowerCase().includes(filter.toLowerCase()));
  const distribution = ["High", "Medium", "Low"].map((level) => ({ name: level, value: filtered.filter((item) => item.risk_level === level).length }));
  const avgRisk = Math.round(filtered.reduce((sum, item) => sum + item.risk_probability, 0) / Math.max(1, filtered.length));

  return (
    <div className="space-y-6 animate-fade-up">
      {isDemo && <DemoBanner />}
      <div className="soft-card rounded-2xl border border-border p-5">
        <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
          <div><h2 className="font-display text-2xl font-black">Visual Insights</h2><p className="text-sm text-muted-foreground">Filter by product and review live prediction patterns.</p></div>
          <Input className="md:max-w-xs" placeholder="Filter by product/date" value={filter} onChange={(e) => setFilter(e.target.value)} />
        </div>
      </div>
      <div className="grid gap-6 xl:grid-cols-3">
        <ChartCard title="Stock Levels">
          <ResponsiveContainer width="100%" height={240}><ReLineChart data={filtered}><CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" /><XAxis dataKey="product_name" tick={{ fontSize: 11 }} /><YAxis /><Tooltip /><Line type="monotone" dataKey="stock_quantity" stroke="hsl(var(--primary))" strokeWidth={3} /></ReLineChart></ResponsiveContainer>
        </ChartCard>
        <ChartCard title="Supplier Delay Trends">
          <ResponsiveContainer width="100%" height={240}><BarChart data={filtered}><CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" /><XAxis dataKey="product_name" tick={{ fontSize: 11 }} /><YAxis /><Tooltip /><Bar dataKey="supplier_delay" fill="hsl(var(--brand-purple))" radius={[8, 8, 0, 0]} /></BarChart></ResponsiveContainer>
        </ChartCard>
        <ChartCard title="Risk Distribution">
          <ResponsiveContainer width="100%" height={240}><PieChart><Tooltip /><Pie data={distribution} dataKey="value" nameKey="name" innerRadius={58} outerRadius={88}>{distribution.map((entry) => <Cell key={entry.name} fill={riskColors[entry.name]} />)}</Pie></PieChart></ResponsiveContainer>
        </ChartCard>
      </div>
      <section className="soft-card card-hover rounded-2xl border border-border p-6">
        <h2 className="font-display text-2xl font-black">Auto-generated Insight</h2>
        <p className="mt-3 text-muted-foreground">ChainPulse AI sees an average risk probability of <strong className="text-foreground">{avgRisk}%</strong>. {avgRisk > 60 ? "Prioritize delayed suppliers and low-stock products in the next 24 hours." : avgRisk > 35 ? "Maintain watch on medium-risk products while procurement validates supplier ETAs." : "Network health is stable; continue monitoring replenishment signals."}</p>
      </section>
    </div>
  );
}

function ChartCard({ title, children }: { title: string; children: React.ReactNode }) {
  return <section className="soft-card card-hover rounded-2xl border border-border p-5"><h3 className="mb-4 font-display text-xl font-bold">{title}</h3>{children}</section>;
}

function SettingsPage({ profile, user, onProfileUpdate }: { profile: Profile | null; user: AuthUser | null; onProfileUpdate: () => void }) {
  const [companyName, setCompanyName] = useState(profile?.company_name ?? "");
  const [industry, setIndustry] = useState(profile?.industry ?? "");
  const [alerts, setAlerts] = useState(profile?.alerts_enabled ?? true);

  useEffect(() => {
    setCompanyName(profile?.company_name ?? "");
    setIndustry(profile?.industry ?? "");
    setAlerts(profile?.alerts_enabled ?? true);
  }, [profile]);

  const save = async () => {
    if (!user) return;
    try {
      await setDoc(doc(db, "profile", user.id), {
        user_id: user.id,
        company_name: companyName,
        industry,
        alerts_enabled: alerts,
        plan: profile?.plan ?? "Pro"
      }, { merge: true });
      toast({ title: "Settings saved", description: "Company workspace settings updated." });
      onProfileUpdate();
    } catch (err: any) {
      toast({ title: "Could not save settings", description: err.message });
    }
  };

  return (
    <div className="grid gap-6 animate-fade-up xl:grid-cols-[1fr_0.9fr]">
      <section className="soft-card card-hover rounded-2xl border border-border p-6">
        <h2 className="font-display text-2xl font-black">Company Profile</h2>
        <div className="mt-5 space-y-3"><Input placeholder="Company Name" value={companyName} onChange={(e) => setCompanyName(e.target.value)} /><Input placeholder="Industry" value={industry} onChange={(e) => setIndustry(e.target.value)} /></div>
        <div className="mt-5 flex items-center justify-between rounded-2xl bg-surface-soft/70 p-4"><div><p className="font-bold">Notification alerts</p><p className="text-sm text-muted-foreground">Receive high-risk prediction alerts.</p></div><Switch checked={alerts} onCheckedChange={setAlerts} /></div>
        <Button className="mt-5" variant="hero" onClick={save}>Save Settings</Button>
      </section>
      <section className="space-y-6">
        <div className="soft-card card-hover rounded-2xl border border-border p-6"><h2 className="font-display text-2xl font-black">Integrations</h2><Integration name="Connect to ERP" icon={Database} user={user} integrationKey="erp" /><Integration name="Connect API" icon={PlugZap} user={user} integrationKey="api" /></div>
        <div className="soft-card card-hover rounded-2xl border border-border p-6"><h2 className="font-display text-2xl font-black">Subscription Plan</h2><div className="mt-5 grid gap-4 sm:grid-cols-2"><div className="rounded-2xl border border-border p-5"><p className="font-bold">Basic</p><p className="text-sm text-muted-foreground">Monitoring only</p></div><div className="rounded-2xl border border-primary bg-primary/10 p-5"><p className="font-bold text-primary">Pro</p><p className="text-sm text-muted-foreground">AI predictions enabled</p></div></div></div>
      </section>
    </div>
  );
}

function Integration({ name, icon: Icon, user, integrationKey }: { name: string; icon: typeof Database; user: AuthUser | null; integrationKey: string }) {
  const [connected, setConnected] = useState(false);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!user) return;
    getDoc(doc(db, "company_integration", `${user.id}_${integrationKey}`)).then((docSnap) => {
      if (docSnap.exists()) {
        setConnected(docSnap.data().status === "connected");
      }
      setLoading(false);
    }).catch(() => setLoading(false));
  }, [user, integrationKey]);

  const toggle = async () => {
    if (!user) return;
    const nextStatus = !connected ? "connected" : "disconnected";
    setConnected(!connected);
    try {
      await setDoc(doc(db, "company_integration", `${user.id}_${integrationKey}`), {
        company_id: user.id,
        integration_name: integrationKey,
        status: nextStatus
      }, { merge: true });
    } catch (err) {
      setConnected(connected); // Revert on failure
    }
  };

  return <div className="mt-4 flex items-center justify-between rounded-2xl bg-surface-soft/70 p-4"><div className="flex items-center gap-3"><Icon className="text-primary" /><div><p className="font-bold">{name}</p><p className={connected ? "text-sm font-semibold text-status-success" : "text-sm text-muted-foreground"}>{connected ? "Connected" : "Not connected"}</p></div></div><Button disabled={loading} variant={connected ? "success" : "glass"} onClick={toggle}>{connected ? "Connected" : "Connect"}</Button></div>;
}

function VoiceButton({ onNavigate }: { onNavigate: (path: string) => void }) {
  const [listening, setListening] = useState(false);

  const start = () => {
    const SpeechRecognition = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (!SpeechRecognition) {
      toast({ title: "Voice unavailable", description: "This browser does not support speech recognition." });
      return;
    }
    const recognition = new SpeechRecognition();
    recognition.lang = "en-US";
    recognition.onstart = () => setListening(true);
    recognition.onend = () => setListening(false);
    recognition.onresult = (event: any) => {
      const command = event.results[0][0].transcript.toLowerCase();
      if (command.includes("show risks") || command.includes("check stock")) onNavigate("/dashboard");
      if (command.includes("analyze data")) onNavigate("/upload");
      toast({ title: "Voice command", description: command });
    };
    recognition.start();
  };

  return <Button variant={listening ? "hero" : "glass"} size="icon" onClick={start} aria-label="Voice command" className={`h-12 w-12 rounded-full shadow-glow ${listening ? "subtle-pulse" : ""}`}><Mic /></Button>;
}

function Logo() {
  return <div className="flex items-center gap-3"><span className="flex h-11 w-11 items-center justify-center rounded-xl hero-gradient text-primary-foreground shadow-glow"><Radar className="h-5 w-5" /></span><span className="font-display text-xl font-black">ChainPulse AI</span></div>;
}

const Index = ChainPulseApp;
export default Index;
