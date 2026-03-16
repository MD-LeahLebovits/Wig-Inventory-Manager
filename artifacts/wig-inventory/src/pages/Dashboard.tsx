import React from "react";
import { Package, DollarSign, TrendingUp, Tags, Loader2 } from "lucide-react";
import { useGetDashboardStats } from "@workspace/api-client-react";
import { formatCurrency } from "@/lib/utils";
import { Layout } from "@/components/Layout";
import { 
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
  PieChart, Pie, Cell, Legend
} from "recharts";

function StatCard({ title, value, icon: Icon, description, trend }: any) {
  return (
    <div className="bg-[hsl(260,18%,12%)] rounded-2xl p-6 border border-white/10 shadow-lg shadow-black/40 hover:shadow-xl hover:-translate-y-0.5 transition-all duration-300">
      <div className="flex items-center justify-between mb-4">
        <h3 className="text-sm font-medium text-white/50">{title}</h3>
        <div className="p-2.5 bg-white/5 rounded-xl">
          <Icon className="w-5 h-5 text-primary" />
        </div>
      </div>
      <div>
        <div className="text-3xl font-display font-bold text-white/90">{value}</div>
        {description && (
          <div className="mt-1 text-sm font-medium text-white/50 flex items-center gap-1">
            {trend === 'up' && <TrendingUp className="w-3 h-3 text-emerald-500" />}
            {description}
          </div>
        )}
      </div>
    </div>
  );
}

export default function Dashboard() {
  const { data: stats, isLoading, error } = useGetDashboardStats();

  if (isLoading) {
    return (
      <Layout>
        <div className="flex items-center justify-center h-64">
          <Loader2 className="w-8 h-8 animate-spin text-primary" />
        </div>
      </Layout>
    );
  }

  if (error || !stats) {
    return (
      <Layout>
        <div className="p-6 bg-red-900/40 text-red-300 rounded-xl border border-red-800/50">
          Failed to load dashboard stats.
        </div>
      </Layout>
    );
  }

  const pieData = [
    { name: "Available", value: stats.availableWigs, color: "#10b981" },
    { name: "Assigned", value: stats.assignedWigs, color: "#3b82f6" },
    { name: "Sold", value: stats.soldWigs, color: "#8b5cf6" },
    { name: "Returned", value: stats.returnedWigs, color: "#f59e0b" },
  ];

  const barData = [
    { name: "Revenue", value: stats.totalRevenue },
    { name: "Cost", value: stats.totalCost },
    { name: "Profit", value: stats.totalProfit },
  ];

  return (
    <Layout>
      <div className="mb-8">
        <h1 className="text-2xl font-display font-bold text-white/90">Overview</h1>
        <p className="text-white/50 mt-1">Track your inventory health and sales performance.</p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6 mb-8">
        <StatCard 
          title="Total Profit" 
          value={formatCurrency(stats.totalProfit)} 
          icon={TrendingUp}
          trend="up"
          description="Net margin"
        />
        <StatCard 
          title="Total Revenue" 
          value={formatCurrency(stats.totalRevenue)} 
          icon={DollarSign}
        />
        <StatCard 
          title="Inventory Cost" 
          value={formatCurrency(stats.totalCost)} 
          icon={Package}
        />
        <StatCard 
          title="Total Wigs" 
          value={stats.totalWigs} 
          icon={Tags}
          description={`${stats.availableWigs} available`}
        />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Inventory Status Chart */}
        <div className="bg-[hsl(260,18%,12%)] rounded-2xl p-6 border border-white/10 shadow-lg shadow-black/40">
          <h3 className="text-lg font-display font-bold text-white/90 mb-6">Inventory Status</h3>
          <div className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={pieData}
                  cx="50%"
                  cy="50%"
                  innerRadius={70}
                  outerRadius={100}
                  paddingAngle={5}
                  dataKey="value"
                  stroke="none"
                >
                  {pieData.map((entry, index) => (
                    <Cell key={`cell-${index}`} fill={entry.color} />
                  ))}
                </Pie>
                <Tooltip 
                  contentStyle={{ borderRadius: '12px', border: '1px solid rgba(255,255,255,0.1)', background: 'hsl(260, 18%, 12%)', color: '#e8e0f5', boxShadow: '0 10px 15px -3px rgb(0 0 0 / 0.4)' }}
                  itemStyle={{ color: '#e8e0f5' }}
                />
                <Legend iconType="circle" wrapperStyle={{ fontSize: '14px', paddingTop: '20px', color: 'rgba(255,255,255,0.7)' }} />
              </PieChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Financials Chart */}
        <div className="bg-[hsl(260,18%,12%)] rounded-2xl p-6 border border-white/10 shadow-lg shadow-black/40">
          <h3 className="text-lg font-display font-bold text-white/90 mb-6">Financial Overview</h3>
          <div className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={barData} margin={{ top: 20, right: 30, left: 20, bottom: 5 }}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="rgba(255,255,255,0.1)" />
                <XAxis 
                  dataKey="name" 
                  axisLine={false} 
                  tickLine={false} 
                  tick={{ fill: 'rgba(255,255,255,0.5)', fontSize: 14 }}
                  dy={10}
                />
                <YAxis 
                  axisLine={false} 
                  tickLine={false} 
                  tick={{ fill: 'rgba(255,255,255,0.5)', fontSize: 14 }}
                  tickFormatter={(val) => `$${val}`}
                />
                <Tooltip 
                  cursor={{ fill: 'rgba(255,255,255,0.05)' }}
                  contentStyle={{ borderRadius: '12px', border: '1px solid rgba(255,255,255,0.1)', background: 'hsl(260, 18%, 12%)', color: '#e8e0f5', boxShadow: '0 10px 15px -3px rgb(0 0 0 / 0.4)' }}
                  itemStyle={{ color: '#e8e0f5' }}
                  formatter={(val: number) => formatCurrency(val)}
                />
                <Bar 
                  dataKey="value" 
                  fill="#3b82f6" 
                  radius={[6, 6, 0, 0]} 
                  barSize={50}
                >
                  {barData.map((entry, index) => (
                    <Cell key={`cell-${index}`} fill={entry.name === 'Profit' ? '#10b981' : entry.name === 'Cost' ? '#f43f5e' : '#3b82f6'} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>
    </Layout>
  );
}
