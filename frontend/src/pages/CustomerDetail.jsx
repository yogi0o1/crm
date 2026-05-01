import React, { useEffect, useState } from "react";
import { useParams, Link } from "react-router-dom";
import { ArrowLeft, Mail, Phone, Building2 } from "lucide-react";
import Layout from "../components/Layout";
import api from "../lib/api";
import { formatDateTime, initials } from "../lib/format";

export default function CustomerDetail() {
  const { id } = useParams();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    (async () => {
      try {
        const { data } = await api.get(`/customers/${id}`);
        setData(data);
      } finally {
        setLoading(false);
      }
    })();
  }, [id]);

  if (loading) return <Layout title="Customer"><div className="overline">Loading…</div></Layout>;
  if (!data) return <Layout title="Not found"><div>Customer not found.</div></Layout>;

  const c = data.customer;

  return (
    <Layout
      title={c.name}
      subtitle={c.company || c.email}
      actions={
        <Link to="/customers" className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground" data-testid="back-to-customers">
          <ArrowLeft className="h-4 w-4" /> Back
        </Link>
      }
    >
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6" data-testid="customer-detail-root">
        <div className="lg:col-span-1 space-y-4">
          <div className="border border-border bg-card p-6">
            <div className="flex items-center gap-4">
              <div className="h-14 w-14 bg-foreground text-background flex items-center justify-center font-display text-xl font-semibold">
                {initials(c.name)}
              </div>
              <div>
                <div className="font-display text-xl font-semibold">{c.name}</div>
                <div className="overline mt-1">{c.status}</div>
              </div>
            </div>
            <div className="mt-6 space-y-3 text-sm">
              <div className="flex items-center gap-2 text-muted-foreground">
                <Mail className="h-4 w-4" />
                <span className="text-foreground">{c.email || "—"}</span>
              </div>
              <div className="flex items-center gap-2 text-muted-foreground">
                <Phone className="h-4 w-4" />
                <span className="text-foreground font-mono text-xs">{c.phone || "—"}</span>
              </div>
              <div className="flex items-center gap-2 text-muted-foreground">
                <Building2 className="h-4 w-4" />
                <span className="text-foreground">{c.company || "—"}</span>
              </div>
            </div>
          </div>

          {c.notes && (
            <div className="border border-border bg-card p-6">
              <div className="overline mb-3">Notes</div>
              <p className="text-sm whitespace-pre-wrap leading-relaxed">{c.notes}</p>
            </div>
          )}
        </div>

        <div className="lg:col-span-2 border border-border bg-card p-6">
          <div className="overline mb-6">Activity timeline</div>
          {data.activities.length === 0 && <div className="text-sm text-muted-foreground">No activity yet.</div>}
          <ol className="relative border-l border-border ml-2">
            {data.activities.map((a) => (
              <li key={a.id} className="ml-6 mb-6" data-testid={`activity-${a.id}`}>
                <span className="absolute -left-[5px] mt-1 h-2.5 w-2.5 bg-foreground" />
                <div className="text-sm">
                  <span className="font-medium">{a.actor_name}</span>{" "}
                  <span className="text-muted-foreground">{a.action}</span>{" "}
                  <span className="font-medium">{a.target_name}</span>
                </div>
                <div className="overline mt-1">{formatDateTime(a.created_at)}</div>
              </li>
            ))}
          </ol>
        </div>
      </div>
    </Layout>
  );
}
