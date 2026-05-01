import React, { useEffect, useState } from "react";
import { Users, Target, Briefcase, CheckSquare, DollarSign, TrendingUp } from "lucide-react";
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  PieChart,
  Pie,
  Cell,
  Legend,
  LineChart,
  Line,
} from "recharts";
import Layout from "../components/Layout";
import StatCard from "../components/StatCard";
import api from "../lib/api";
import { formatCurrency, formatDateTime } from "../lib/format";

const LEAD_COLORS = {
  New: "hsl(var(--primary))",
  Contacted: "hsl(var(--warning))",
  Qualified: "hsl(var(--chart-5))",
  Converted: "hsl(var(--success))",
  Lost: "hsl(var(--destructive))",
};

export default function Dashboard() {
  const [m, setM] = useState(null);
  const [activities, setActivities] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    (async () => {
      try {
        const [mRes, aRes] = await Promise.all([
          api.get("/dashboard/metrics"),
          api.get("/activities", { params: { limit: 10 } }),
        ]);
        setM(mRes.data);
        setActivities(aRes.data.items || []);
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  return (
    <Layout title="Command Center" subtitle="Live view of pipeline, revenue, and follow-ups.">
      {loading || !m ? (
        <div className="overline">Loading metrics…</div>
      ) : (
        <div className="space-y-8" data-testid="dashboard-root">
          {/* KPI grid */}
          <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <StatCard label="Total customers" value={m.total_customers} icon={Users} testId="kpi-customers" />
            <StatCard label="Active leads" value={m.active_leads} icon={Target} accent="primary" testId="kpi-leads" />
            <StatCard label="Deals won" value={m.deals_won} icon={Briefcase} accent="success" testId="kpi-deals" />
            <StatCard label="Revenue (closed)" value={formatCurrency(m.revenue)} icon={DollarSign} accent="success" testId="kpi-revenue" />
          </section>

          <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <StatCard label="Pending tasks" value={m.pending_tasks} icon={CheckSquare} accent="warning" testId="kpi-tasks" />
            <StatCard label="Open pipeline" value={formatCurrency(m.pipeline_value)} icon={TrendingUp} accent="primary" testId="kpi-pipeline" />
            <div className="border border-border bg-card p-5 sm:col-span-2">
              <div className="overline mb-2">Lead pipeline distribution</div>
              <div className="grid grid-cols-5 gap-2 mt-3">
                {m.leads_pipeline.map((l) => (
                  <div key={l.stage} className="space-y-1.5">
                    <div className="text-2xl font-display font-semibold">{l.count}</div>
                    <div
                      className="h-1 w-full"
                      style={{ background: LEAD_COLORS[l.stage] || "hsl(var(--primary))" }}
                    />
                    <div className="overline text-[10px]">{l.stage}</div>
                  </div>
                ))}
              </div>
            </div>
          </section>

          {/* Charts */}
          <section className="grid grid-cols-1 lg:grid-cols-3 gap-4">
            <div className="border border-border bg-card p-5 lg:col-span-2" data-testid="chart-revenue">
              <div className="flex items-center justify-between mb-4">
                <div>
                  <div className="overline">Revenue · last 6 months</div>
                  <div className="text-xl font-display font-semibold mt-1">{formatCurrency(m.revenue)}</div>
                </div>
              </div>
              <div className="h-64">
                <ResponsiveContainer>
                  <LineChart data={m.revenue_by_month}>
                    <CartesianGrid stroke="hsl(var(--border))" strokeDasharray="3 3" />
                    <XAxis dataKey="label" stroke="hsl(var(--muted-foreground))" fontSize={11} />
                    <YAxis stroke="hsl(var(--muted-foreground))" fontSize={11} tickFormatter={(v) => `$${(v / 1000).toFixed(0)}k`} />
                    <Tooltip
                      contentStyle={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))", borderRadius: 0, fontSize: 12 }}
                      formatter={(v) => formatCurrency(v)}
                    />
                    <Line
                      type="monotone"
                      dataKey="value"
                      stroke="hsl(var(--primary))"
                      strokeWidth={2}
                      dot={{ r: 4, fill: "hsl(var(--primary))" }}
                      activeDot={{ r: 6 }}
                    />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="border border-border bg-card p-5" data-testid="chart-deals">
              <div className="overline mb-4">Deals by stage</div>
              <div className="h-64">
                <ResponsiveContainer>
                  <BarChart data={m.deals_pipeline} layout="vertical">
                    <CartesianGrid stroke="hsl(var(--border))" strokeDasharray="3 3" />
                    <XAxis type="number" stroke="hsl(var(--muted-foreground))" fontSize={11} />
                    <YAxis type="category" dataKey="stage" stroke="hsl(var(--muted-foreground))" fontSize={11} width={75} />
                    <Tooltip
                      contentStyle={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))", borderRadius: 0, fontSize: 12 }}
                    />
                    <Bar dataKey="count" fill="hsl(var(--foreground))" />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          </section>

          <section className="grid grid-cols-1 lg:grid-cols-3 gap-4">
            <div className="border border-border bg-card p-5" data-testid="chart-leads">
              <div className="overline mb-4">Leads by stage</div>
              <div className="h-64">
                <ResponsiveContainer>
                  <PieChart>
                    <Pie
                      data={m.leads_pipeline}
                      dataKey="count"
                      nameKey="stage"
                      cx="50%"
                      cy="50%"
                      outerRadius={80}
                      stroke="hsl(var(--background))"
                      strokeWidth={2}
                    >
                      {m.leads_pipeline.map((entry, idx) => (
                        <Cell key={idx} fill={LEAD_COLORS[entry.stage] || "hsl(var(--primary))"} />
                      ))}
                    </Pie>
                    <Tooltip
                      contentStyle={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))", borderRadius: 0, fontSize: 12 }}
                    />
                    <Legend wrapperStyle={{ fontSize: 11 }} />
                  </PieChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="border border-border bg-card p-5 lg:col-span-2" data-testid="activity-feed">
              <div className="overline mb-4">Recent activity</div>
              <ul className="divide-y divide-border">
                {activities.length === 0 && (
                  <li className="py-3 text-sm text-muted-foreground">No activity yet.</li>
                )}
                {activities.map((a) => (
                  <li key={a.id} className="py-3 flex items-start gap-3 text-sm">
                    <div className="h-2 w-2 mt-2 bg-foreground" />
                    <div className="flex-1">
                      <div>
                        <span className="font-medium">{a.actor_name}</span>{" "}
                        <span className="text-muted-foreground">{a.action}</span>{" "}
                        <span className="text-muted-foreground">{a.target_type}</span>{" "}
                        <span className="font-medium">{a.target_name}</span>
                      </div>
                      <div className="overline mt-0.5">{formatDateTime(a.created_at)}</div>
                    </div>
                  </li>
                ))}
              </ul>
            </div>
          </section>
        </div>
      )}
    </Layout>
  );
}
