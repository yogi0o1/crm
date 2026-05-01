import React, { useEffect, useState } from "react";
import { Plus, Trash2 } from "lucide-react";
import Layout from "../components/Layout";
import api from "../lib/api";
import { formatApiErrorDetail, formatDate, initials } from "../lib/format";
import { Button } from "../components/ui/button";
import { Input } from "../components/ui/input";
import { Label } from "../components/ui/label";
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
import { useAuth } from "../context/AuthContext";
import { toast } from "sonner";

const empty = { name: "", email: "", password: "", role: "sales" };

const roleColor = {
  admin: "bg-foreground text-background",
  sales: "bg-primary text-primary-foreground",
  support: "bg-[hsl(var(--success))] text-background",
};

export default function Users() {
  const { user: me } = useAuth();
  const [users, setUsers] = useState([]);
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState(empty);
  const [saving, setSaving] = useState(false);

  const load = async () => {
    const { data } = await api.get("/users");
    setUsers(data || []);
  };
  useEffect(() => { load(); }, []);

  const save = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      await api.post("/users", { ...form, email: form.email.trim().toLowerCase() });
      toast.success("Team member added");
      setOpen(false);
      setForm(empty);
      load();
    } catch (err) {
      toast.error(formatApiErrorDetail(err?.response?.data?.detail) || err.message);
    } finally {
      setSaving(false);
    }
  };

  const remove = async (u) => {
    if (!window.confirm(`Remove ${u.name}?`)) return;
    try {
      await api.delete(`/users/${u.id}`);
      toast.success("Removed");
      load();
    } catch (err) {
      toast.error(formatApiErrorDetail(err?.response?.data?.detail) || err.message);
    }
  };

  return (
    <Layout
      title="Team"
      subtitle={`${users.length} member${users.length === 1 ? "" : "s"}`}
      actions={
        <Button onClick={() => { setForm(empty); setOpen(true); }} className="rounded-none" data-testid="add-user-button">
          <Plus className="h-4 w-4 mr-1" /> Invite member
        </Button>
      }
    >
      <div className="border border-border bg-card overflow-hidden" data-testid="users-table">
        <table className="w-full text-sm">
          <thead className="border-b border-border bg-muted/50">
            <tr className="text-left">
              <th className="px-4 py-3 overline">Member</th>
              <th className="px-4 py-3 overline hidden md:table-cell">Email</th>
              <th className="px-4 py-3 overline">Role</th>
              <th className="px-4 py-3 overline hidden md:table-cell">Joined</th>
              <th className="px-4 py-3"></th>
            </tr>
          </thead>
          <tbody>
            {users.map((u) => (
              <tr key={u.id} className="border-b border-border hover:bg-accent/40" data-testid={`user-row-${u.id}`}>
                <td className="px-4 py-3">
                  <div className="flex items-center gap-3">
                    <div className="h-8 w-8 bg-foreground text-background flex items-center justify-center font-display text-xs font-semibold">
                      {initials(u.name)}
                    </div>
                    <span className="font-medium">{u.name}</span>
                    {u.id === me.id && <span className="overline">you</span>}
                  </div>
                </td>
                <td className="px-4 py-3 hidden md:table-cell text-muted-foreground">{u.email}</td>
                <td className="px-4 py-3">
                  <span className={`inline-flex items-center px-2 py-0.5 text-xs font-medium ${roleColor[u.role] || ""}`}>
                    {u.role}
                  </span>
                </td>
                <td className="px-4 py-3 hidden md:table-cell text-muted-foreground text-xs">{formatDate(u.created_at)}</td>
                <td className="px-4 py-3 text-right">
                  {u.id !== me.id && (
                    <button onClick={() => remove(u)} className="p-1.5 text-muted-foreground hover:text-destructive" data-testid={`delete-user-${u.id}`}>
                      <Trash2 className="h-4 w-4" />
                    </button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="rounded-none max-w-md" data-testid="user-dialog">
          <DialogHeader>
            <DialogTitle className="font-display">Invite team member</DialogTitle>
          </DialogHeader>
          <form onSubmit={save} className="space-y-3">
            <div className="space-y-1.5">
              <Label>Name</Label>
              <Input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} required className="rounded-none" data-testid="user-name-input" />
            </div>
            <div className="space-y-1.5">
              <Label>Email</Label>
              <Input type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} required className="rounded-none" data-testid="user-email-input" />
            </div>
            <div className="space-y-1.5">
              <Label>Temporary password</Label>
              <Input type="text" minLength={6} value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} required className="rounded-none" data-testid="user-password-input" />
            </div>
            <div className="space-y-1.5">
              <Label>Role</Label>
              <Select value={form.role} onValueChange={(v) => setForm({ ...form, role: v })}>
                <SelectTrigger className="rounded-none" data-testid="user-role-select"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="sales">Sales Agent</SelectItem>
                  <SelectItem value="support">Support Agent</SelectItem>
                  <SelectItem value="admin">Admin</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setOpen(false)} className="rounded-none">Cancel</Button>
              <Button type="submit" disabled={saving} className="rounded-none" data-testid="user-save-button">
                {saving ? "Saving…" : "Add member"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </Layout>
  );
}
