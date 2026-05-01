import React from "react";
import { ArrowUpRight } from "lucide-react";

export default function StatCard({ label, value, delta, icon: Icon, accent = "default", testId }) {
  const accentColors = {
    default: "text-foreground",
    success: "text-[hsl(var(--success))]",
    warning: "text-[hsl(var(--warning))]",
    primary: "text-primary",
    danger: "text-destructive",
  };
  return (
    <div
      className="border border-border bg-card p-5 flex flex-col gap-3 hover:border-foreground/40 transition-colors"
      data-testid={testId}
    >
      <div className="flex items-start justify-between">
        <span className="overline">{label}</span>
        {Icon && <Icon className={`h-4 w-4 ${accentColors[accent] || accentColors.default}`} strokeWidth={1.75} />}
      </div>
      <div className="text-3xl sm:text-4xl font-display font-semibold tracking-tight">{value}</div>
      {delta && (
        <div className="text-xs text-muted-foreground flex items-center gap-1">
          <ArrowUpRight className="h-3 w-3" /> {delta}
        </div>
      )}
    </div>
  );
}
