import { useEffect, useState } from "react";
import { Plus, Upload, Users } from "lucide-react";
import EmptyState from "../components/EmptyState";
import PageHeader from "../components/PageHeader";
import { contactsApi } from "../lib/api";
import type { Contact } from "../types";

export default function Contacts() {
  const [contacts, setContacts] = useState<Contact[]>([]);
  const [phone, setPhone] = useState("");
  const [name, setName] = useState("");
  const [pastePhones, setPastePhones] = useState("");
  const [importResult, setImportResult] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const loadContacts = async () => {
    const res = await contactsApi.list();
    setContacts(res.data);
  };

  useEffect(() => {
    loadContacts();
  }, []);

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!phone.trim()) return;
    setLoading(true);
    try {
      await contactsApi.create(phone.trim(), name.trim() || undefined);
      setPhone("");
      setName("");
      loadContacts();
    } catch {
      alert("Invalid or duplicate phone number");
    } finally {
      setLoading(false);
    }
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setLoading(true);
    try {
      const res = await contactsApi.importFile(file);
      setImportResult(`Imported ${res.data.imported}, skipped ${res.data.skipped}`);
      loadContacts();
    } catch {
      alert("Failed to import file");
    } finally {
      setLoading(false);
    }
  };

  const handlePasteImport = async () => {
    const phones = pastePhones
      .split(/[\n,;]+/)
      .map((p) => p.trim())
      .filter(Boolean);
    if (phones.length === 0) return;
    setLoading(true);
    try {
      const res = await contactsApi.importPhones(phones);
      setImportResult(`Imported ${res.data.imported}, skipped ${res.data.skipped}`);
      setPastePhones("");
      loadContacts();
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="page-shell">
      <PageHeader title="Contacts" subtitle="Manage your contact list for campaigns" />

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-3 mb-3">
        <div className="glass-card-solid p-4">
          <h2 className="text-sm font-semibold text-ink mb-3 flex items-center gap-2">
            <Plus className="w-4 h-4 text-brand-600" /> Add Contact
          </h2>
          <form onSubmit={handleAdd} className="space-y-3">
            <input type="text" placeholder="Phone (e.g. 919876543210)" value={phone} onChange={(e) => setPhone(e.target.value)} className="input-field" />
            <input type="text" placeholder="Name (optional)" value={name} onChange={(e) => setName(e.target.value)} className="input-field" />
            <button type="submit" disabled={loading} className="btn-primary w-full">Add Contact</button>
          </form>
        </div>

        <div className="glass-card-solid p-4">
          <h2 className="text-sm font-semibold text-ink mb-3 flex items-center gap-2">
            <Upload className="w-4 h-4 text-brand-600" /> Import CSV/Excel
          </h2>
          <p className="text-[11px] text-ink-subtle mb-2">Columns: phone, name (optional).</p>
          <label className="block w-full border-2 border-dashed border-surface-border rounded-lg p-4 text-center cursor-pointer hover:border-brand-300 hover:bg-brand-50/30 transition-all">
            <Upload className="w-5 h-5 text-ink-faint mx-auto mb-1" />
            <span className="text-xs text-ink-muted">Click to upload .csv or .xlsx</span>
            <input type="file" accept=".csv,.xlsx,.xls" onChange={handleFileUpload} className="hidden" />
          </label>
        </div>

        <div className="glass-card-solid p-4">
          <h2 className="text-sm font-semibold text-ink mb-3">Paste Numbers</h2>
          <textarea
            placeholder="One per line or comma-separated"
            value={pastePhones}
            onChange={(e) => setPastePhones(e.target.value)}
            rows={4}
            className="input-field !text-xs font-mono"
          />
          <button onClick={handlePasteImport} disabled={loading || !pastePhones.trim()} className="btn-secondary w-full mt-3">
            Import Numbers
          </button>
        </div>
      </div>

      {importResult && (
        <div className="mb-3 bg-brand-50 text-brand-800 text-xs p-2.5 rounded-lg border border-brand-100">{importResult}</div>
      )}

      <div className="glass-card-solid overflow-hidden">
        <div className="px-4 py-2.5 border-b border-surface-border/60 flex items-center gap-2">
          <Users className="w-4 h-4 text-brand-600" />
          <h2 className="text-sm font-semibold text-ink">All Contacts ({contacts.length})</h2>
        </div>
        {contacts.length === 0 ? (
          <EmptyState
            icon={Users}
            title="No contacts yet"
            description="Add contacts manually, import a CSV/Excel file, or paste phone numbers to build your list."
            compact
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead className="bg-surface-muted/50">
                <tr>
                  <th className="text-left px-4 py-2 text-[10px] font-medium text-ink-subtle uppercase tracking-wide">Phone</th>
                  <th className="text-left px-4 py-2 text-[10px] font-medium text-ink-subtle uppercase tracking-wide">Name</th>
                  <th className="text-left px-4 py-2 text-[10px] font-medium text-ink-subtle uppercase tracking-wide">Added</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-surface-border/40">
                {contacts.map((c) => (
                  <tr key={c.id} className="hover:bg-surface-muted/30 transition-colors">
                    <td className="px-4 py-2 font-mono text-xs text-ink">{c.phone}</td>
                    <td className="px-4 py-2 text-xs text-ink-muted">{c.name || "—"}</td>
                    <td className="px-4 py-2 text-[11px] text-ink-subtle">{new Date(c.created_at).toLocaleDateString()}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
