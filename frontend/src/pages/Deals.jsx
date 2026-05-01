import React, { useEffect, useState } from "react";
import { Plus, Trash2, Pencil } from "lucide-react";
import Layout from "../components/Layout";
import api from "../lib/api";
import { formatApiErrorDetail, formatCurrency } from "../lib/format";
import { Button } from "../components/ui/button";
import { Input } from "../components/ui/input";
import { Label } from "../components/ui/label";
import { Textarea } from "../components/ui/textarea";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "../components/ui/dialog";
import {
  Select,
  SelectTrigger,
  SelectValue,
  SelectContent,
  SelectItem,
} from "../components/ui/select";
import { toast } from "sonner";

const STAGES = ["Initiated", "Negotiation", "Won", "Lost"];
const STAGE_COLOR = {
  Initiated: "border-l-primary",
  Negotiation: "border-l-[hsl(var(--warning))]",
  Won: "border-l-[hsl(var(--success))]",
  Lost: "border-l-[hsl(var(--destructive))]",
};

const empty = { title: "", customer_id: null, value: 0, stage: "Initiated", assigned_to: null, notes: "" };

export default function Deals() {
  const [items, setItems] = useState([]);
  const [customers, setCustomers] = useState([]);
  const [users, setUsers] = useState([]);
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState(empty);
  const [editing, setEditing] = useState(null);
  const [saving, setSaving] = useState(false);

  const load = async () => {
    const [d, c, u] = await Promise.all([
      api.get("/deals"),
      api.get("/customers", { params: { limit: 200 } }),
      api.get("/users"),
    ]);
    setItems(d.data.items || []);
    setCustomers(c.data.items || []);
    setUsers(u.data || []);
  };
  useEffect(() => { load(); }, []);

  const customerMap = customers.reduce((a, c) => { a[c.id] = c; return a; }, {});
  const userMap = users.reduce((a, u) => { a[u.id] = u; return a; }, {});

  const openNew = () => { setEditing(null); setForm(empty); setOpen(true); };
  const openEdit = (d) => {
    setEditing(d);
    setForm({
      title: d.title, customer_id: d.customer_id || null,
      value: d.value || 0, stage: d.stage,
      assigned_to: d.assigned_to || null, notes: d.notes || "",
    });
    setOpen(true);
  };

  const save = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const payload = {
        ...form,
        value: Number(form.value) || 0,
        customer_id: form.customer_id || null,
        assigned_to: form.assigned_to || null,
      };
      if (editing) await api.put(`/deals/${editing.id}`, payload);
      else await api.post("/deals", payload);
      toast.success(editing ? "Deal updated" : "Deal added");
      setOpen(false);
      load();
    } catch (err) {
      toast.error(formatApiErrorDetail(err?.response?.data?.detail) || err.message);
    } finally {
      setSaving(false);
    }
  };

  const moveStage = async (deal, newStage) => {
    try {
      await api.put(`/deals/${deal.id}`, { stage: newStage });
      toast.success(`${deal.title} → ${newStage}`);
      load();
    } catch (err) {
      toast.error(formatApiErrorDetail(err?.response?.data?.detail) || err.message);
    }
  };

  const remove = async (id) => {
    if (!window.confirm("Delete this deal?")) return;
    try {
      await api.delete(`/deals/${id}`);
      toast.success("Deal removed");
      load();
    } catch (err) {
      toast.error(formatApiErrorDetail(err?.response?.data?.detail) || err.message);
    }
  };

  const totals = STAGES.reduce((acc, s) => {
    const arr = items.filter((d) => d.stage === s);
    acc[s] = { count: arr.length, value: arr.reduce((sum, d) => sum + Number(d.value || 0), 0) };
    return acc;
  }, {});

  return (
    <Layout
      title="Sales Pipeline"
      subtitle={`${items.length} deal${items.length === 1 ? "" : "s"} in motion`}
      actions={
        <Button onClick={openNew} className="rounded-none" data-testid="add-deal-button">
          <Plus className="h-4 w-4 mr-1" /> New deal
        </Button>
      }
    >
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3" data-testid="deals-board">
        {STAGES.map((stage) => {
          const arr = items.filter((d) => d.stage === stage);
          return (
            <div key={stage} className="border border-border bg-card flex flex-col" data-testid={`deals-column-${stage}`}>
              <div className={`px-4 py-3 border-b border-border border-l-2 ${STAGE_COLOR[stage]}`}>
                <div className="flex items-center justify-between">
                  <span className="overline">{stage}</span>
                  <span className="text-xs font-mono text-muted-foreground">{totals[stage].count}</span>
                </div>
                <div className="text-lg font-display font-semibold mt-1">{formatCurrency(totals[stage].value)}</div>
              </div>
              <div className="flex-1 p-2 space-y-2 min-h-[120px] max-h-[68vh] overflow-y-auto scrollbar-thin">
                {arr.length === 0 && <div className="text-xs text-muted-foreground text-center py-6">No deals</div>}
                {arr.map((d) => (
                  <div key={d.id} className="border border-border p-3 bg-background hover:border-foreground/40" data-testid={`deal-card-${d.id}`}>
                    <div className="flex justify-between gap-2">
                      <div className="font-medium text-sm leading-tight flex-1">{d.title}</div>
                      <div className="flex gap-0.5">
                        <button onClick={() => openEdit(d)} className="p-1 text-muted-foreground hover:text-foreground"><Pencil className="h-3.5 w-3.5" /></button>
                        <button onClick={() => remove(d.id)} className="p-1 text-muted-foreground hover:text-destructive"><Trash2 className="h-3.5 w-3.5" /></button>
                      </div>
                    </div>
                    <div className="text-lg font-display font-semibold mt-2">{formatCurrency(d.value)}</div>
                    {d.customer_id && customerMap[d.customer_id] && (
                      <div className="text-xs text-muted-foreground mt-1">{customerMap[d.customer_id].company || customerMap[d.customer_id].name}</div>
                    )}
                    {d.assigned_to && userMap[d.assigned_to] && (
                      <div className="overline mt-2">{userMap[d.assigned_to].name}</div>
                    )}
                    <div className="mt-3 pt-2 border-t border-border">
                      <Select value={d.stage} onValueChange={(v) => moveStage(d, v)}>
                        <SelectTrigger className="h-7 text-xs rounded-none" data-testid={`deal-stage-select-${d.id}`}><SelectValue /></SelectTrigger>
                        <SelectContent>{STAGES.map((s) => <SelectItem key={s} value={s}>{s}</SelectItem>)}</SelectContent>
                      </Select>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          );
        })}
      </div>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="rounded-none max-w-lg" data-testid="deal-dialog">
          <DialogHeader>
            <DialogTitle className="font-display">{editing ? "Edit deal" : "New deal"}</DialogTitle>
          </DialogHeader>
          <form onSubmit={save} className="space-y-3">
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5 col-span-2">
                <Label>Title</Label>
                <Input value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} required className="rounded-none" data-testid="deal-title-input" />
              </div>
              <div className="space-y-1.5">
                <Label>Value (USD)</Label>
                <Input type="number" min="0" step="100" value={form.value} onChange={(e) => setForm({ ...form, value: e.target.value })} className="rounded-none" data-testid="deal-value-input" />
              </div>
              <div className="space-y-1.5">
                <Label>Stage</Label>
                <Select value={form.stage} onValueChange={(v) => setForm({ ...form, stage: v })}>
                  <SelectTrigger className="rounded-none"><SelectValue /></SelectTrigger>
                  <SelectContent>{STAGES.map((s) => <SelectItem key={s} value={s}>{s}</SelectItem>)}</SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label>Customer</Label>
                <Select value={form.customer_id || "_none"} onValueChange={(v) => setForm({ ...form, customer_id: v === "_none" ? null : v })}>
                  <SelectTrigger className="rounded-none"><SelectValue placeholder="None" /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="_none">None</SelectItem>
                    {customers.map((c) => <SelectItem key={c.id} value={c.id}>{c.name} · {c.company}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label>Assign to</Label>
                <Select value={form.assigned_to || "_none"} onValueChange={(v) => setForm({ ...form, assigned_to: v === "_none" ? null : v })}>
                  <SelectTrigger className="rounded-none"><SelectValue placeholder="Unassigned" /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="_none">Unassigned</SelectItem>
                    {users.map((u) => <SelectItem key={u.id} value={u.id}>{u.name} · {u.role}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5 col-span-2">
                <Label>Notes</Label>
                <Textarea rows={2} value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} className="rounded-none" />
              </div>
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setOpen(false)} className="rounded-none">Cancel</Button>
              <Button type="submit" disabled={saving} className="rounded-none" data-testid="deal-save-button">
                {saving ? "Saving…" : editing ? "Save" : "Create deal"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </Layout>
  );
}
