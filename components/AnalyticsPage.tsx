import React, { useEffect, useState } from "react";
import {
  Bar,
  BarChart,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis
} from "recharts";
import { getStats } from "../intelligenceService";

interface ExecutivePerformanceRow {
  name: string;
  won: number;
  lost: number;
  active: number;
}

interface LeadStats {
  totalLeads: number;
  wonLeads: number;
  lostLeads: number;
  pipeline: {
    new: number;
    contacted: number;
    qualified: number;
    proposal: number;
  };
  executivePerformance: ExecutivePerformanceRow[];
}

const EMPTY_STATS: LeadStats = {
  totalLeads: 0,
  wonLeads: 0,
  lostLeads: 0,
  pipeline: {
    new: 0,
    contacted: 0,
    qualified: 0,
    proposal: 0
  },
  executivePerformance: []
};

const KPI_CARD_STYLES = [
  "border-white/10 bg-white/5",
  "border-emerald-500/20 bg-emerald-500/10",
  "border-rose-500/20 bg-rose-500/10",
  "border-cyan-500/20 bg-cyan-500/10"
];

const AnalyticsPage: React.FC = () => {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [stats, setStats] = useState<LeadStats>(EMPTY_STATS);

  useEffect(() => {
    const loadStats = async () => {
      const token = localStorage.getItem("token");

      if (!token) {
        setError("Authentication token is missing.");
        setLoading(false);
        return;
      }

      try {
        setLoading(true);
        setError("");

        const data = await getStats(token);

        if (data?.error) {
          throw new Error(data.error);
        }

        if (
          typeof data?.totalLeads !== "number" ||
          typeof data?.wonLeads !== "number" ||
          typeof data?.lostLeads !== "number"
        ) {
          throw new Error(data?.message || "Failed to load analytics data.");
        }

        setStats({
          totalLeads: data.totalLeads,
          wonLeads: data.wonLeads,
          lostLeads: data.lostLeads,
          pipeline: {
            new: data.pipeline?.new || 0,
            contacted: data.pipeline?.contacted || 0,
            qualified: data.pipeline?.qualified || 0,
            proposal: data.pipeline?.proposal || 0
          },
          executivePerformance: Array.isArray(data.executivePerformance)
            ? data.executivePerformance
            : []
        });
      } catch (loadError) {
        const message =
          loadError instanceof Error
            ? loadError.message
            : "Failed to load analytics data.";

        setError(message);
        setStats(EMPTY_STATS);
      } finally {
        setLoading(false);
      }
    };

    loadStats();
  }, []);

  const closedOutcomes = stats.wonLeads + stats.lostLeads;
  const conversionRate = closedOutcomes
    ? Math.round((stats.wonLeads / closedOutcomes) * 100)
    : 0;

  const pieData = [
    { name: "Won", value: stats.wonLeads, color: "#22c55e" },
    { name: "Lost", value: stats.lostLeads, color: "#f43f5e" }
  ];

  const pipelineData = [
    { stage: "New", leads: stats.pipeline.new },
    { stage: "Contacted", leads: stats.pipeline.contacted },
    { stage: "Qualified", leads: stats.pipeline.qualified },
    { stage: "Proposal", leads: stats.pipeline.proposal }
  ];

  const hasAnalyticsData =
    stats.totalLeads > 0 ||
    stats.wonLeads > 0 ||
    stats.lostLeads > 0 ||
    pipelineData.some(item => item.leads > 0) ||
    stats.executivePerformance.length > 0;

  if (loading) {
    return (
      <div className="rounded-3xl border border-white/10 bg-white/5 p-8 text-sm text-slate-400">
        Loading analytics...
      </div>
    );
  }

  if (error) {
    return (
      <div className="rounded-3xl border border-rose-500/20 bg-rose-500/10 p-8 text-sm text-rose-300">
        {error}
      </div>
    );
  }

  if (!hasAnalyticsData) {
    return (
      <div className="rounded-3xl border border-white/10 bg-white/5 p-8 text-sm text-slate-400">
        No analytics data available yet.
      </div>
    );
  }

  const summaryCards = [
    { label: "Total Leads", value: stats.totalLeads },
    { label: "Won Deals", value: stats.wonLeads },
    { label: "Lost Deals", value: stats.lostLeads },
    { label: "Conversion Rate", value: `${conversionRate}%` }
  ];

  return (
    <div className="space-y-8">
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-4">
        {summaryCards.map((card, index) => (
          <div
            key={card.label}
            className={`rounded-3xl border p-6 ${KPI_CARD_STYLES[index]}`}
          >
            <p className="text-xs uppercase tracking-[0.2em] text-slate-400">
              {card.label}
            </p>
            <p className="mt-4 text-4xl font-black text-white">{card.value}</p>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
        <section className="rounded-3xl border border-white/10 bg-white/5 p-6">
          <div className="mb-6">
            <h3 className="text-lg font-bold text-white">Won vs Lost</h3>
            <p className="text-sm text-slate-500">Closed outcome split</p>
          </div>

          <div className="h-80">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={pieData}
                  dataKey="value"
                  nameKey="name"
                  innerRadius={70}
                  outerRadius={110}
                  paddingAngle={4}
                >
                  {pieData.map(entry => (
                    <Cell key={entry.name} fill={entry.color} />
                  ))}
                </Pie>
                <Tooltip
                  contentStyle={{
                    backgroundColor: "#111827",
                    border: "1px solid rgba(255,255,255,0.1)",
                    borderRadius: "16px",
                    color: "#fff"
                  }}
                />
              </PieChart>
            </ResponsiveContainer>
          </div>

          <div className="mt-4 flex gap-6 text-sm text-slate-300">
            {pieData.map(item => (
              <div key={item.name} className="flex items-center gap-2">
                <span
                  className="h-3 w-3 rounded-full"
                  style={{ backgroundColor: item.color }}
                />
                <span>
                  {item.name}: {item.value}
                </span>
              </div>
            ))}
          </div>
        </section>

        <section className="rounded-3xl border border-white/10 bg-white/5 p-6">
          <div className="mb-6">
            <h3 className="text-lg font-bold text-white">Leads by Stage</h3>
            <p className="text-sm text-slate-500">Open pipeline distribution</p>
          </div>

          <div className="h-80">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={pipelineData}>
                <XAxis
                  dataKey="stage"
                  stroke="#94a3b8"
                  tickLine={false}
                  axisLine={false}
                />
                <YAxis
                  stroke="#94a3b8"
                  tickLine={false}
                  axisLine={false}
                  allowDecimals={false}
                />
                <Tooltip
                  cursor={{ fill: "rgba(255,255,255,0.04)" }}
                  contentStyle={{
                    backgroundColor: "#111827",
                    border: "1px solid rgba(255,255,255,0.1)",
                    borderRadius: "16px",
                    color: "#fff"
                  }}
                />
                <Bar dataKey="leads" radius={[12, 12, 0, 0]} fill="#84cc16" />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </section>
      </div>

      <section className="rounded-3xl border border-white/10 bg-white/5 p-6">
        <div className="mb-6">
          <h3 className="text-lg font-bold text-white">Executive Performance</h3>
          <p className="text-sm text-slate-500">Current owner-level lead outcomes</p>
        </div>

        {stats.executivePerformance.length === 0 ? (
          <p className="text-sm text-slate-400">No executive performance data available.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-white/10 text-slate-400">
                <tr>
                  <th className="pb-3">Executive</th>
                  <th className="pb-3">Won</th>
                  <th className="pb-3">Lost</th>
                  <th className="pb-3">Active</th>
                </tr>
              </thead>
              <tbody>
                {stats.executivePerformance.map(row => (
                  <tr key={row.name} className="border-b border-white/5 text-white">
                    <td className="py-3">{row.name}</td>
                    <td className="py-3">{row.won}</td>
                    <td className="py-3">{row.lost}</td>
                    <td className="py-3">{row.active}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
};

export default AnalyticsPage;
