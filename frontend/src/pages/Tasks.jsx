import React, { useEffect, useState } from "react";
import { Plus, Trash2, Check, Clock, AlertCircle } from "lucide-react";
import Layout from "../components/Layout";
import api from "../lib/api";
import { formatApiErrorDetail, formatDate } from "../lib/format";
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
import { Tabs, TabsList, TabsTrigger } from "../components/ui/tabs";
import { toast } from "sonner";

const empty = { title: "", description: "", due_date: "", assigned_to: null, status: "pending" };

function isOverdue(t) {
  if (!t.due_date || t.status === "completed") return false;
  return new Date(t.due_date) < new Date();
}

export default function Tasks() {
  const [items, setItems] = useState([]);
  const [users, setUsers] = useState([]);
  const [tab, setTab] = useState("all");
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState(empty);
  const [saving, setSaving] = useState(false);

  const load = async () => {
    const [t, u] = await Promise.all([
      api.get("/tasks", { params: tab === "all" ? {} : tab === "mine" ? { mine: true } : { status: tab } }),
      api.get("/users"),
    ]);
    setItems(t.data.items || []);
    setUsers(u.data || []);
  };

  useEffect(() => { load(); /* eslint-disable-next-line */ }, [tab]);

  const userMap = users.reduce((a, u) => { a[u.id] = u; return a; }, {});

  const save = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const payload = {
        ...form,
        due_date: form.due_date ? new Date(form.due_date).toISOString() : null,
        assigned_to: form.assigned_to || null,
      };
      await api.post("/tasks", payload);
      toast.success("Task added");
      setOpen(false);
      setForm(empty);
      load();
    } catch (err) {
      toast.error(formatApiErrorDetail(err?.response?.data?.detail) || err.message);
    } finally {
      setSaving(false);
    }
  };

  const toggle = async (t) => {
    try {
      await api.put(`/tasks/${t.id}`, { status: t.status === "completed" ? "pending" : "completed" });
      load();
    } catch (err) {
      toast.error(formatApiErrorDetail(err?.response?.data?.detail) || err.message);
    }
  };

  const remove = async (id) => {
    if (!window.confirm("Delete this task?")) return;
    try {
      await api.delete(`/tasks/${id}`);
      toast.success("Task removed");
      load();
    } catch (err) {
      toast.error(formatApiErrorDetail(err?.response?.data?.detail) || err.message);
    }
  };

  return (
    <Layout
      title="Tasks & Follow-ups"
      subtitle="Stay on top of every commitment."
      actions={
        <Button onClick={() => { setForm(empty); setOpen(true); }} className="rounded-none" data-testid="add-task-button">
          <Plus className="h-4 w-4 mr-1" /> Add task
        </Button>
      }
    >
      <div className="space-y-4" data-testid="tasks-root">
        <Tabs value={tab} onValueChange={setTab}>
          <TabsList className="rounded-none">
            <TabsTrigger value="all" className="rounded-none" data-testid="tasks-tab-all">All</TabsTrigger>
            <TabsTrigger value="pending" className="rounded-none" data-testid="tasks-tab-pending">Pending</TabsTrigger>
            <TabsTrigger value="completed" className="rounded-none" data-testid="tasks-tab-completed">Completed</TabsTrigger>
            <TabsTrigger value="mine" className="rounded-none" data-testid="tasks-tab-mine">Mine</TabsTrigger>
          </TabsList>
        </Tabs>

        <div className="border border-border bg-card divide-y divide-border">
          {items.length === 0 && <div className="px-4 py-12 text-center text-muted-foreground text-sm">No tasks.</div>}
          {items.map((t) => {
            const overdue = isOverdue(t);
            return (
              <div key={t.id} className="px-4 py-3 flex items-start gap-3 hover:bg-accent/40" data-testid={`task-row-${t.id}`}>
                <button
                  onClick={() => toggle(t)}
                  className={`h-5 w-5 mt-0.5 border flex items-center justify-center shrink-0 ${
                    t.status === "completed" ? "bg-foreground border-foreground text-background" : "border-border"
                  }`}
                  data-testid={`task-toggle-${t.id}`}
                >
                  {t.status === "completed" && <Check className="h-3 w-3" />}
                </button>
                <div className="flex-1 min-w-0">
                  <div className={`text-sm font-medium ${t.status === "completed" ? "line-through text-muted-foreground" : ""}`}>
                    {t.title}
                  </div>
                  {t.description && <div className="text-xs text-muted-foreground mt-0.5">{t.description}</div>}
                  <div className="flex flex-wrap items-center gap-3 mt-1.5 text-xs text-muted-foreground">
                    {t.due_date && (
                      <span className={`inline-flex items-center gap-1 ${overdue ? "text-destructive" : ""}`}>
                        {overdue ? <AlertCircle className="h-3 w-3" /> : <Clock className="h-3 w-3" />}
                        {formatDate(t.due_date)}
                      </span>
                    )}
                    {t.assigned_to && userMap[t.assigned_to] && (
                      <span>· {userMap[t.assigned_to].name}</span>
                    )}
                  </div>
                </div>
                <button onClick={() => remove(t.id)} className="p-1.5 text-muted-foreground hover:text-destructive" data-testid={`delete-task-${t.id}`}>
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            );
          })}
        </div>
      </div>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="rounded-none max-w-md" data-testid="task-dialog">
          <DialogHeader>
            <DialogTitle className="font-display">Add task</DialogTitle>
          </DialogHeader>
          <form onSubmit={save} className="space-y-3">
            <div className="space-y-1.5">
              <Label>Title</Label>
              <Input value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} required className="rounded-none" data-testid="task-title-input" />
            </div>
            <div className="space-y-1.5">
              <Label>Description</Label>
              <Textarea rows={2} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} className="rounded-none" />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label>Due date</Label>
                <Input type="date" value={form.due_date} onChange={(e) => setForm({ ...form, due_date: e.target.value })} className="rounded-none" data-testid="task-due-input" />
              </div>
              <div className="space-y-1.5">
                <Label>Assign to</Label>
                <Select value={form.assigned_to || "_none"} onValueChange={(v) => setForm({ ...form, assigned_to: v === "_none" ? null : v })}>
                  <SelectTrigger className="rounded-none"><SelectValue placeholder="Unassigned" /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="_none">Unassigned</SelectItem>
                    {users.map((u) => <SelectItem key={u.id} value={u.id}>{u.name}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setOpen(false)} className="rounded-none">Cancel</Button>
              <Button type="submit" disabled={saving} className="rounded-none" data-testid="task-save-button">
                {saving ? "Saving…" : "Add task"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </Layout>
  );
}
