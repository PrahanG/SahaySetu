"use client";

import { useEffect, useState } from "react";
import { api } from "@/lib/api";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { ChartContainer, ChartTooltip, ChartTooltipContent } from "@/components/ui/chart";
import { Bar, BarChart, CartesianGrid, XAxis } from "recharts";
import { ArrowRight, CheckCircle2, FileText, Search, TrendingUp } from "lucide-react";
import Link from "next/link";
import { Button, buttonVariants } from "@/components/ui/button";

// Helper to generate the last 6 months
function getLast6Months() {
  const months = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
  const result = [];
  const d = new Date();
  d.setDate(1); // Set to first of month to avoid overflow issues

  for (let i = 5; i >= 0; i--) {
    const pastDate = new Date(d.getTime());
    pastDate.setMonth(d.getMonth() - i);
    result.push({
      monthName: months[pastDate.getMonth()],
      monthNum: pastDate.getMonth(), // 0-11
      year: pastDate.getFullYear(),
      grants: 0,
      drafts: 0,
      submitted: 0
    });
  }
  return result;
}

const chartConfig = {
  grants: {
    label: "Discovered",
    color: "hsl(var(--chart-1))",
  },
  drafts: {
    label: "Drafts",
    color: "hsl(var(--chart-2))",
  },
  submitted: {
    label: "Submitted",
    color: "hsl(var(--chart-3))",
  },
};

export default function DashboardPage() {
  const [stats, setStats] = useState({
    discovered: 0, drafts: 0, submitted: 0,
    discoveredDiff: 0, draftsDiff: 0, submittedDiff: 0
  });

  const [chartDataState, setChartDataState] = useState<any[]>([]);
  const [needsProfileUpdate, setNeedsProfileUpdate] = useState(false);
  const [unreadGrants, setUnreadGrants] = useState(0);

  useEffect(() => {
    async function loadData() {
      try {
        const [grants, apps] = await Promise.all([
          api.getGrants().catch(() => []),
          api.getApplications().catch(() => [])
        ]);
        const org = await api.getOrganization().catch(() => null);

        // 1. Compute Stats
        const currentMonth = new Date().getMonth();
        const currentYear = new Date().getFullYear();

        const isCurrentMonth = (dateStr: string) => {
          const d = new Date(dateStr);
          return d.getMonth() === currentMonth && d.getFullYear() === currentYear;
        };

        const isLastMonth = (dateStr: string) => {
          const d = new Date(dateStr);
          const lastMonthDate = new Date();
          lastMonthDate.setMonth(currentMonth - 1);
          return d.getMonth() === lastMonthDate.getMonth() && d.getFullYear() === lastMonthDate.getFullYear();
        };

        // Current totals
        const totalDiscovered = grants.length;
        const totalDrafts = apps.filter((a: any) => a.status === 'drafting').length;
        const totalSubmitted = apps.filter((a: any) => a.status === 'submitted' || a.status === 'review').length;

        // Diffs calculation
        const discoveredThisMonth = grants.filter((g: any) => isCurrentMonth(g.created_at)).length;
        const discoveredLastMonth = grants.filter((g: any) => isLastMonth(g.created_at)).length;

        const draftsThisMonth = apps.filter((a: any) => a.status === 'drafting' && isCurrentMonth(a.created_at)).length;
        const draftsLastMonth = apps.filter((a: any) => a.status === 'drafting' && isLastMonth(a.created_at)).length;

        const submittedThisMonth = apps.filter((a: any) => (a.status === 'submitted' || a.status === 'review') && isCurrentMonth(a.created_at)).length;
        const submittedLastMonth = apps.filter((a: any) => (a.status === 'submitted' || a.status === 'review') && isLastMonth(a.created_at)).length;

        setStats({
          discovered: totalDiscovered,
          drafts: totalDrafts,
          submitted: totalSubmitted,
          discoveredDiff: discoveredThisMonth - discoveredLastMonth,
          draftsDiff: draftsThisMonth - draftsLastMonth,
          submittedDiff: submittedThisMonth - submittedLastMonth,
        });

        // 2. Compute Chart Data
        const buckets = getLast6Months();

        grants.forEach((g: any) => {
          if (!g.created_at) return;
          const d = new Date(g.created_at);
          const bucket = buckets.find(b => b.monthNum === d.getMonth() && b.year === d.getFullYear());
          if (bucket) bucket.grants++;
        });

        apps.forEach((a: any) => {
          if (!a.created_at) return;
          const d = new Date(a.created_at);
          const bucket = buckets.find(b => b.monthNum === d.getMonth() && b.year === d.getFullYear());
          if (bucket) {
            if (a.status === 'drafting') bucket.drafts++;
            if (a.status === 'submitted' || a.status === 'review') bucket.submitted++;
          }
        });

        // Transform back for Recharts mapping easily over "month" instead of "monthName"
        setChartDataState(buckets.map(b => ({
          month: b.monthName,
          grants: b.grants,
          drafts: b.drafts,
          submitted: b.submitted
        })));

        // 3. Drive Recommended Actions
        setUnreadGrants(grants.length - apps.length); // Super rudimentary "unread" metric

        if (org && (!org.mission || !org.team_information || !org.past_projects)) {
          setNeedsProfileUpdate(true);
        } else if (!org) {
          setNeedsProfileUpdate(true);
        } else {
          setNeedsProfileUpdate(false);
        }

      } catch (err) {
        console.error("Failed to load dashboard data.", err);
      }
    }
    loadData();
  }, []);

  return (
    <div className="space-y-8 animate-in fade-in duration-500">
      <div>
        <h1 className="text-3xl font-bold tracking-tight text-slate-900">Dashboard</h1>
        <p className="text-slate-500 mt-2 text-lg">Welcome back! Here&apos;s an overview of your grant pipeline and activity.</p>
      </div>

      {/* Stats Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium text-slate-500">
              Discovered Grants
            </CardTitle>
            <Search className="h-4 w-4 text-blue-600" />
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-bold">{stats.discovered}</div>
            <p className="text-xs text-slate-500 mt-1">
              {stats.discoveredDiff >= 0 ? "+" : ""}{stats.discoveredDiff} from last month
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium text-slate-500">
              Draft Proposals
            </CardTitle>
            <FileText className="h-4 w-4 text-amber-600" />
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-bold">{stats.drafts}</div>
            <p className="text-xs text-slate-500 mt-1">
              {stats.draftsDiff >= 0 ? "+" : ""}{stats.draftsDiff} from last month
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium text-slate-500">
              Submitted Applications
            </CardTitle>
            <CheckCircle2 className="h-4 w-4 text-emerald-600" />
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-bold">{stats.submitted}</div>
            <p className="text-xs text-slate-500 mt-1">
              {stats.submittedDiff >= 0 ? "+" : ""}{stats.submittedDiff} from last month
            </p>
          </CardContent>
        </Card>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Analytics Chart */}
        <Card className="lg:col-span-2 shadow-sm">
          <CardHeader>
            <CardTitle>Pipeline Analytics</CardTitle>
            <CardDescription>Grant discovery and application trends over the last 6 months.</CardDescription>
          </CardHeader>
          <CardContent>
            <ChartContainer config={chartConfig} className="h-[200px] w-full mt-4">
              <BarChart accessibilityLayer data={chartDataState} margin={{ top: 20, right: 20, left: 0, bottom: 0 }}>
                <CartesianGrid vertical={false} />
                <XAxis
                  dataKey="month"
                  tickLine={false}
                  tickMargin={10}
                  axisLine={false}
                  tickFormatter={(value) => value.slice(0, 3)}
                />
                <ChartTooltip content={<ChartTooltipContent />} />
                <Bar dataKey="grants" fill="var(--color-grants)" radius={4} />
                <Bar dataKey="drafts" fill="var(--color-drafts)" radius={4} />
                <Bar dataKey="submitted" fill="var(--color-submitted)" radius={4} />
              </BarChart>
            </ChartContainer>
          </CardContent>
        </Card>

        {/* Recommended Actions */}
        <Card className="shadow-sm">
          <CardHeader>
            <CardTitle>Recommended Actions</CardTitle>
            <CardDescription>Next steps to improve your success rate.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-6">

            {needsProfileUpdate && (
              <div className="flex flex-col gap-2">
                <div className="flex items-center gap-2">
                  <div className="h-8 w-8 rounded-full bg-blue-100 flex items-center justify-center text-blue-600 font-semibold text-sm">
                    !
                  </div>
                  <h4 className="font-medium text-sm text-slate-900">Complete Organization Profile</h4>
                </div>
                <p className="text-sm text-slate-500 ml-10">You are missing core data (Mission/Team/History) which limits AI capabilities.</p>
                <div className="ml-10 mt-1">
                  <Link href="/profile" className={buttonVariants({ variant: "outline", size: "sm" })}>Complete Profile <ArrowRight className="ml-2 h-4 w-4" /></Link>
                </div>
              </div>
            )}

            {stats.drafts > 0 && (
              <div className="flex flex-col gap-2">
                <div className="flex items-center gap-2">
                  <div className="h-8 w-8 rounded-full bg-amber-100 flex items-center justify-center text-amber-600 font-semibold text-sm">
                    <FileText className="w-4 h-4" />
                  </div>
                  <h4 className="font-medium text-sm text-slate-900">Finish Draft Proposals</h4>
                </div>
                <p className="text-sm text-slate-500 ml-10">You have {stats.drafts} active drafts. Ensure they are submitted before deadlines.</p>
                <div className="ml-10 mt-1">
                  <Link href="/applications" className={buttonVariants({ variant: "outline", size: "sm" })}>Review Apps <ArrowRight className="ml-2 h-4 w-4" /></Link>
                </div>
              </div>
            )}

            <div className="flex flex-col gap-2">
              <div className="flex items-center gap-2">
                <div className="h-8 w-8 rounded-full bg-slate-100 flex items-center justify-center text-slate-600 font-semibold text-sm">
                  <Search className="w-4 h-4" />
                </div>
                <h4 className="font-medium text-sm text-slate-900">Discover New Matches</h4>
              </div>
              <p className="text-sm text-slate-500 ml-10">Run discovery to match new live opportunities against your organizational profile.</p>
              <div className="ml-10 mt-1">
                <Link href="/grants" className={buttonVariants({ variant: "outline", size: "sm" })}>Find Grants <ArrowRight className="ml-2 h-4 w-4" /></Link>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
