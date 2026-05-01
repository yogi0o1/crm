import React, { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { Plus, Search, Pencil, Trash2 } from "lucide-react";
import Layout from "../components/Layout";
import api from "../lib/api";
import { formatDate, formatApiErrorDetail } from "../lib/format";
import { Button } from "../components/ui/button";
import { Input } from "../components/ui/input";
import { Label } from "../components/ui/label";
import { Textarea } from "../components/ui/textarea";
import { Badge } from "../components/ui/badge";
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
import {
  AlertDialog,
  AlertDialogContent,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogCancel,
  AlertDialogAction,
} from "../components/ui/alert-dialog";
import { toast } from "sonner";

const STATUSES = ["Lead", "Prospect", "Customer"];
const PAGE = 10;

const statusBadge = (s) => {
  const map = {
    Lead: "bg-[hsl(var(--warning)/0.15)] text-[hsl(var(--warning))]",
    Prospect: "bg-[hsl(var(--primary)/0.12)] text-primary",
    Customer: "bg-[hsl(var(--success)/0.15)] text-[hsl(var(--success))]",
  };
  return map[s] || "";
};

const empty = { name: "", email: "", phone: "", company: "", status: "Lead", notes: "" };

export default function Customers() {
  const [items, setItems] = useState([]);
  const [total, setTotal] = useState(0);
  const [q, setQ] = useState("");
  const [status, setStatus] = useState("all");
  const [page, setPage] = useState(0);
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(empty);
  const [saving, setSaving] = useState(false);
  const [confirm, setConfirm] = useState(null);

  const totalPages = Math.max(1, Math.ceil(total / PAGE));

  const load = async () => {
    const { data } = await api.get("/customers", {
      params: { q: q || undefined, status, skip: page * PAGE, limit: PAGE },
    });
    setItems(data.items || []);
    setTotal(data.total || 0);
  };

  useEffect(() => {
    load();
    // eslint-disable-next-line
  }, [page, status]);

  const search = (e) => {
    e.preventDefault();
    setPage(0);
    load();
  };

  const openNew = () => {
    setEditing(null);
    setForm(empty);
    setOpen(true);
  };
  const openEdit = (c) => {
    setEditing(c);
    setForm({
      name: c.name || "",
      email: c.email || "",
      phone: c.phone || "",
      company: c.company || "",
      status: c.status || "Lead",
      notes: c.notes || "",
    });
    setOpen(true);
  };

  const save = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const payload = { ...form, email: form.email || undefined };
      if (editing) {
        await api.put(`/customers/${editing.id}`, payload);
        toast.success("Customer updated");
      } else {
        await api.post("/customers", payload);
        toast.success("Customer added");
      }
      setOpen(false);
      load();
    } catch (err) {
      toast.error(formatApiErrorDetail(err?.response?.data?.detail) || err.message);
    } finally {
      setSaving(false);
    }
  };

  const del = async () => {
    try {
      await api.delete(`/customers/${confirm.id}`);
      toast.success("Customer removed");
      setConfirm(null);
      load();
    } catch (err) {
      toast.error(formatApiErrorDetail(err?.response?.data?.detail) || err.message);
    }
  };

  return (
    <Layout
      title="Customers"
      subtitle={`${total} record${total === 1 ? "" : "s"} in your book of business`}
      actions={
        <Button onClick={openNew} className="rounded-none" data-testid="add-customer-button">
          <Plus className="h-4 w-4 mr-1" /> Add customer
        </Button>
      }
    >
      <div className="space-y-4">
        <div className="flex flex-col sm:flex-row gap-2">
          <form onSubmit={search} className="flex-1 flex gap-2" data-testid="customer-search-form">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input
                placeholder="Search by name, email, company…"
                value={q}
                onChange={(e) => setQ(e.target.value)}
                className="pl-9 rounded-none"
                data-testid="customer-search-input"
              />
            </div>
            <Button type="submit" variant="outline" className="rounded-none" data-testid="customer-search-button">
              Search
            </Button>
          </form>
          <Select value={status} onValueChange={(v) => { setStatus(v); setPage(0); }}>
            <SelectTrigger className="w-full sm:w-44 rounded-none" data-testid="customer-status-filter">
              <SelectValue placeholder="All statuses" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All statuses</SelectItem>
              {STATUSES.map((s) => (
                <SelectItem key={s} value={s}>{s}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <div className="border border-border bg-card overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm" data-testid="customers-table">
              <thead className="border-b border-border bg-muted/50">
                <tr className="text-left">
                  <th className="px-4 py-3 font-medium overline">Name</th>
                  <th className="px-4 py-3 font-medium overline">Company</th>
                  <th className="px-4 py-3 font-medium overline hidden md:table-cell">Email</th>
                  <th className="px-4 py-3 font-medium overline hidden lg:table-cell">Phone</th>
                  <th className="px-4 py-3 font-medium overline">Status</th>
                  <th className="px-4 py-3 font-medium overline hidden md:table-cell">Created</th>
                  <th className="px-4 py-3"></th>
                </tr>
              </thead>
              <tbody>
                {items.length === 0 && (
                  <tr><td colSpan={7} className="px-4 py-12 text-center text-muted-foreground">No customers found.</td></tr>
                )}
                {items.map((c) => (
                  <tr key={c.id} className="border-b border-border hover:bg-accent/40" data-testid={`customer-row-${c.id}`}>
                    <td className="px-4 py-3">
                      <Link to={`/customers/${c.id}`} className="font-medium hover:underline" data-testid={`customer-name-${c.id}`}>
                        {c.name}
                      </Link>
                    </td>
                    <td className="px-4 py-3">{c.company || "—"}</td>
                    <td className="px-4 py-3 hidden md:table-cell text-muted-foreground">{c.email || "—"}</td>
                    <td className="px-4 py-3 hidden lg:table-cell font-mono text-xs text-muted-foreground">{c.phone || "—"}</td>
                    <td className="px-4 py-3">
                      <span className={`inline-flex items-center px-2 py-0.5 text-xs font-medium ${statusBadge(c.status)}`}>{c.status}</span>
                    </td>
                    <td className="px-4 py-3 hidden md:table-cell text-muted-foreground text-xs">{formatDate(c.created_at)}</td>
                    <td className="px-4 py-3 text-right">
                      <div className="inline-flex gap-1">
                        <button onClick={() => openEdit(c)} className="p-1.5 text-muted-foreground hover:text-foreground" data-testid={`edit-customer-${c.id}`}>
                          <Pencil className="h-4 w-4" />
                        </button>
                        <button onClick={() => setConfirm(c)} className="p-1.5 text-muted-foreground hover:text-destructive" data-testid={`delete-customer-${c.id}`}>
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="flex items-center justify-between px-4 py-3 border-t border-border text-sm" data-testid="customer-pagination">
            <div className="text-muted-foreground text-xs">
              Page {page + 1} of {totalPages}
            </div>
            <div className="flex gap-2">
              <Button variant="outline" size="sm" disabled={page === 0} onClick={() => setPage((p) => p - 1)} className="rounded-none" data-testid="prev-page">
                Prev
              </Button>
              <Button variant="outline" size="sm" disabled={page + 1 >= totalPages} onClick={() => setPage((p) => p + 1)} className="rounded-none" data-testid="next-page">
                Next
              </Button>
            </div>
          </div>
        </div>
      </div>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="rounded-none max-w-lg" data-testid="customer-dialog">
          <DialogHeader>
            <DialogTitle className="font-display">
              {editing ? "Edit customer" : "Add customer"}
            </DialogTitle>
          </DialogHeader>
          <form onSubmit={save} className="space-y-3">
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5 col-span-2">
                <Label>Name</Label>
                <Input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} required className="rounded-none" data-testid="customer-name-input" />
              </div>
              <div className="space-y-1.5">
                <Label>Email</Label>
                <Input type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} className="rounded-none" data-testid="customer-email-input" />
              </div>
              <div className="space-y-1.5">
                <Label>Phone</Label>
                <Input value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} className="rounded-none" data-testid="customer-phone-input" />
              </div>
              <div className="space-y-1.5">
                <Label>Company</Label>
                <Input value={form.company} onChange={(e) => setForm({ ...form, company: e.target.value })} className="rounded-none" data-testid="customer-company-input" />
              </div>
              <div className="space-y-1.5">
                <Label>Status</Label>
                <Select value={form.status} onValueChange={(v) => setForm({ ...form, status: v })}>
                  <SelectTrigger className="rounded-none" data-testid="customer-status-input"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {STATUSES.map((s) => <SelectItem key={s} value={s}>{s}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5 col-span-2">
                <Label>Notes</Label>
                <Textarea rows={3} value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} className="rounded-none" data-testid="customer-notes-input" />
              </div>
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setOpen(false)} className="rounded-none">Cancel</Button>
              <Button type="submit" disabled={saving} className="rounded-none" data-testid="customer-save-button">
                {saving ? "Saving…" : editing ? "Save changes" : "Add customer"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <AlertDialog open={!!confirm} onOpenChange={(v) => !v && setConfirm(null)}>
        <AlertDialogContent className="rounded-none">
          <AlertDialogHeader>
            <AlertDialogTitle>Delete customer?</AlertDialogTitle>
            <AlertDialogDescription>
              {confirm?.name} will be permanently removed.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel className="rounded-none">Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={del} className="rounded-none bg-destructive text-destructive-foreground hover:bg-destructive/90" data-testid="confirm-delete-customer">Delete</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </Layout>
  );
}
