import React, { useEffect, useState } from "react";
import { Plus, Trash2, Pencil } from "lucide-react";
import Layout from "../components/Layout";
import api from "../lib/api";
import { formatApiErrorDetail } from "../lib/format";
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

const STAGES = ["New", "Contacted", "Qualified", "Converted", "Lost"];
const STAGE_COLOR = {
  New: "border-l-primary",
  Contacted: "border-l-[hsl(var(--warning))]",
  Qualified: "border-l-[hsl(var(--chart-5))]",
  Converted: "border-l-[hsl(var(--success))]",
  Lost: "border-l-[hsl(var(--destructive))]",
};

const empty = { name: "", email: "", phone: "", company: "", source: "", stage: "New", assigned_to: null, notes: "" };

export default function Leads() {
  const [items, setItems] = useState([]);
  const [users, setUsers] = useState([]);
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState(empty);
  const [editing, setEditing] = useState(null);
  const [saving, setSaving] = useState(false);

  const load = async () => {
    const [{ data }, { data: usersData }] = await Promise.all([
      api.get("/leads"),
      api.get("/users"),
    ]);
    setItems(data.items || []);
    setUsers(usersData || []);
  };

  useEffect(() => { load(); }, []);

  const userMap = users.reduce((acc, u) => { acc[u.id] = u; return acc; }, {});

  const openNew = () => { setEditing(null); setForm(empty); setOpen(true); };
  const openEdit = (l) => {
    setEditing(l);
    setForm({
      name: l.name || "", email: l.email || "", phone: l.phone || "",
      company: l.company || "", source: l.source || "", stage: l.stage || "New",
      assigned_to: l.assigned_to || null, notes: l.notes || "",
    });
    setOpen(true);
  };

  const save = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const payload = { ...form, email: form.email || undefined, assigned_to: form.assigned_to || null };
      if (editing) {
        await api.put(`/leads/${editing.id}`, payload);
        toast.success("Lead updated");
      } else {
        await api.post("/leads", payload);
        toast.success("Lead added");
      }
      setOpen(false);
      load();
    } catch (err) {
      toast.error(formatApiErrorDetail(err?.response?.data?.detail) || err.message);
    } finally {
      setSaving(false);
    }
  };

  const remove = async (id) => {
    if (!window.confirm("Delete this lead?")) return;
    try {
      await api.delete(`/leads/${id}`);
      toast.success("Lead removed");
      load();
    } catch (err) {
      toast.error(formatApiErrorDetail(err?.response?.data?.detail) || err.message);
    }
  };

  const moveStage = async (lead, newStage) => {
    try {
      await api.put(`/leads/${lead.id}`, { stage: newStage });
      toast.success(`${lead.name} → ${newStage}`);
      load();
    } catch (err) {
      toast.error(formatApiErrorDetail(err?.response?.data?.detail) || err.message);
    }
  };

  return (
    <Layout
      title="Lead Pipeline"
      subtitle="Move leads through the qualification stages."
      actions={
        <Button onClick={openNew} className="rounded-none" data-testid="add-lead-button">
          <Plus className="h-4 w-4 mr-1" /> Add lead
        </Button>
      }
    >
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3" data-testid="leads-board">
        {STAGES.map((stage) => {
          const stageItems = items.filter((i) => i.stage === stage);
          return (
            <div key={stage} className="border border-border bg-card flex flex-col" data-testid={`leads-column-${stage}`}>
              <div className={`px-4 py-3 border-b border-border flex items-center justify-between border-l-2 ${STAGE_COLOR[stage]}`}>
                <span className="overline">{stage}</span>
                <span className="text-xs font-mono text-muted-foreground">{stageItems.length}</span>
              </div>
              <div className="flex-1 p-2 space-y-2 min-h-[120px] max-h-[68vh] overflow-y-auto scrollbar-thin">
                {stageItems.length === 0 && (
                  <div className="text-xs text-muted-foreground text-center py-6">No leads</div>
                )}
                {stageItems.map((l) => (
                  <div key={l.id} className="border border-border p-3 bg-background hover:border-foreground/40 transition-colors" data-testid={`lead-card-${l.id}`}>
                    <div className="flex items-start justify-between gap-2">
                      <div className="font-medium text-sm leading-tight">{l.name}</div>
                      <div className="flex gap-0.5">
                        <button onClick={() => openEdit(l)} className="p-1 text-muted-foreground hover:text-foreground" data-testid={`edit-lead-${l.id}`}>
                          <Pencil className="h-3.5 w-3.5" />
                        </button>
                        <button onClick={() => remove(l.id)} className="p-1 text-muted-foreground hover:text-destructive" data-testid={`delete-lead-${l.id}`}>
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                    <div className="text-xs text-muted-foreground mt-1">{l.company || "—"}</div>
                    {l.source && <div className="overline mt-2">{l.source}</div>}
                    {l.assigned_to && userMap[l.assigned_to] && (
                      <div className="text-xs mt-2 flex items-center gap-1">
                        <span className="h-1.5 w-1.5 bg-foreground" />
                        <span className="text-muted-foreground">{userMap[l.assigned_to].name}</span>
                      </div>
                    )}
                    <div className="mt-3 pt-2 border-t border-border">
                      <Select value={l.stage} onValueChange={(v) => moveStage(l, v)}>
                        <SelectTrigger className="h-7 text-xs rounded-none" data-testid={`lead-stage-select-${l.id}`}>
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          {STAGES.map((s) => <SelectItem key={s} value={s}>{s}</SelectItem>)}
                        </SelectContent>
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
        <DialogContent className="rounded-none max-w-lg" data-testid="lead-dialog">
          <DialogHeader>
            <DialogTitle className="font-display">{editing ? "Edit lead" : "Add lead"}</DialogTitle>
          </DialogHeader>
          <form onSubmit={save} className="space-y-3">
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5 col-span-2">
                <Label>Name</Label>
                <Input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} required className="rounded-none" data-testid="lead-name-input" />
              </div>
              <div className="space-y-1.5">
                <Label>Company</Label>
                <Input value={form.company} onChange={(e) => setForm({ ...form, company: e.target.value })} className="rounded-none" />
              </div>
              <div className="space-y-1.5">
                <Label>Email</Label>
                <Input type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} className="rounded-none" />
              </div>
              <div className="space-y-1.5">
                <Label>Phone</Label>
                <Input value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} className="rounded-none" />
              </div>
              <div className="space-y-1.5">
                <Label>Source</Label>
                <Input value={form.source} onChange={(e) => setForm({ ...form, source: e.target.value })} className="rounded-none" />
              </div>
              <div className="space-y-1.5">
                <Label>Stage</Label>
                <Select value={form.stage} onValueChange={(v) => setForm({ ...form, stage: v })}>
                  <SelectTrigger className="rounded-none"><SelectValue /></SelectTrigger>
                  <SelectContent>{STAGES.map((s) => <SelectItem key={s} value={s}>{s}</SelectItem>)}</SelectContent>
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
              <Button type="submit" disabled={saving} className="rounded-none" data-testid="lead-save-button">
                {saving ? "Saving…" : editing ? "Save" : "Add lead"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </Layout>
  );
}
