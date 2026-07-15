'use client';

import React, { useState, useEffect, useRef } from 'react';
import { useRouter } from 'next/navigation';
import Papa from 'papaparse';
import { 
  UserPlus, 
  UploadCloud, 
  Search, 
  Check, 
  X, 
  UserCheck, 
  UserX, 
  Loader2,
  FileSpreadsheet,
  Plus
} from 'lucide-react';

interface Contact {
  id: number;
  name: string;
  phone_number: string;
  opted_in: boolean;
  created_at: string;
}

export default function ContactsPage() {
  const router = useRouter();
  const [contacts, setContacts] = useState<Contact[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [searchQuery, setSearchQuery] = useState<string>('');
  
  // Single contact form states
  const [newName, setNewName] = useState<string>('');
  const [newPhone, setNewPhone] = useState<string>('');
  const [isAdding, setIsAdding] = useState<boolean>(false);
  const [formError, setFormError] = useState<string>('');

  // Bulk CSV import states
  const [csvLoading, setCsvLoading] = useState<boolean>(false);
  const [csvFeedback, setCsvFeedback] = useState<{ success?: string; error?: string } | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Selection states
  const [selectedIds, setSelectedIds] = useState<Set<number>>(new Set());

  const fetchContacts = async () => {
    try {
      setLoading(true);
      const res = await fetch('/api/contacts');
      if (!res.ok) throw new Error('Failed to load contacts.');
      const data = await res.json();
      setContacts(data);
    } catch (err: unknown) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  // Fetch all contacts on mount
  useEffect(() => {
    const timer = setTimeout(() => {
      fetchContacts();
    }, 0);
    
    // Clear any previous selection when starting fresh
    if (typeof window !== 'undefined') {
      window.sessionStorage.removeItem('selected_contact_ids');
    }
    return () => clearTimeout(timer);
  }, []);

  // Add individual contact
  const handleAddContact = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');
    setIsAdding(true);

    try {
      const res = await fetch('/api/contacts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: newName, phone_number: newPhone }),
      });

      const data = await res.json();

      if (!res.ok) {
        throw new Error(data.error || 'Failed to add contact.');
      }

      setNewName('');
      setNewPhone('');
      fetchContacts();
    } catch (err: unknown) {
      const errMsg = err instanceof Error ? err.message : 'Failed to add contact.';
      setFormError(errMsg);
    } finally {
      setIsAdding(false);
    }
  };

  // Toggle opt-in status
  const handleToggleOptIn = async (contact: Contact) => {
    try {
      const res = await fetch('/api/contacts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: contact.name,
          phone_number: contact.phone_number,
          opted_in: !contact.opted_in
        }),
      });

      if (!res.ok) throw new Error('Failed to update status.');
      fetchContacts();
    } catch (err) {
      console.error(err);
    }
  };

  // Bulk CSV parser
  const handleCsvUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setCsvLoading(true);
    setCsvFeedback(null);

    Papa.parse(file, {
      header: true,
      skipEmptyLines: true,
      complete: async (results) => {
        const parsedRows = results.data as Record<string, string>[];
        
        // Map common columns to name and phone_number
        const formatted = parsedRows
          .map((row) => {
            const keys = Object.keys(row);
            const nameKey = keys.find(k => k.toLowerCase().includes('name') || k.toLowerCase() === 'contact');
            const phoneKey = keys.find(k => k.toLowerCase().includes('phone') || k.toLowerCase().includes('number') || k.toLowerCase().includes('mobile'));

            return {
              name: nameKey ? row[nameKey]?.trim() : '',
              phone_number: phoneKey ? row[phoneKey]?.trim() : ''
            };
          })
          .filter(item => item.name && item.phone_number);

        if (formatted.length === 0) {
          setCsvFeedback({ error: 'No valid rows found in CSV. Ensure you have "Name" and "Phone" headers.' });
          setCsvLoading(false);
          return;
        }

        try {
          const res = await fetch('/api/contacts/bulk', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ contacts: formatted })
          });

          const data = await res.json();
          if (!res.ok) throw new Error(data.error || 'Failed to bulk upload contacts.');

          setCsvFeedback({ success: `Successfully imported ${data.count} contacts.` });
          fetchContacts();
        } catch (err: unknown) {
          const errMsg = err instanceof Error ? err.message : 'Unknown CSV upload error';
          setCsvFeedback({ error: errMsg });
        } finally {
          setCsvLoading(false);
          if (fileInputRef.current) fileInputRef.current.value = '';
        }
      },
      error: (err) => {
        setCsvFeedback({ error: `CSV parsing error: ${err.message}` });
        setCsvLoading(false);
      }
    });
  };

  // Select all/none
  const handleSelectAll = (filteredContacts: Contact[]) => {
    if (selectedIds.size === filteredContacts.length) {
      setSelectedIds(new Set());
    } else {
      setSelectedIds(new Set(filteredContacts.map(c => c.id)));
    }
  };

  const handleSelectRow = (id: number) => {
    const updated = new Set(selectedIds);
    if (updated.has(id)) {
      updated.delete(id);
    } else {
      updated.add(id);
    }
    setSelectedIds(updated);
  };

  // Move to campaign composer
  const handleStartCampaign = () => {
    if (selectedIds.size === 0) return;
    
    // Store selected IDs in sessionStorage
    sessionStorage.setItem('selected_contact_ids', JSON.stringify(Array.from(selectedIds)));
    router.push('/campaigns/new');
  };

  // Filter contacts
  const filtered = contacts.filter(c => {
    const query = searchQuery.toLowerCase();
    return c.name.toLowerCase().includes(query) || c.phone_number.includes(query);
  });

  return (
    <div className="min-h-screen bg-zinc-950 text-zinc-100 font-sans p-6 md:p-12">
      <div className="max-w-6xl mx-auto space-y-8">
        
        {/* Header */}
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4 border-b border-zinc-900 pb-6">
          <div>
            <h1 className="text-3xl font-extrabold tracking-tight bg-gradient-to-r from-emerald-400 to-teal-300 bg-clip-text text-transparent">
              Contacts Database
            </h1>
            <p className="text-zinc-400 mt-1">
              Manage client records, import spreadsheets, and prepare target audiences.
            </p>
          </div>
          <div className="flex items-center gap-3">
            <button
              onClick={() => router.push('/')}
              className="px-4 py-2 bg-zinc-900 hover:bg-zinc-800 text-zinc-300 rounded-lg text-sm font-medium border border-zinc-800 transition"
            >
              Dashboard
            </button>
            <button
              disabled={selectedIds.size === 0}
              onClick={handleStartCampaign}
              className="flex items-center gap-2 px-5 py-2.5 bg-gradient-to-r from-emerald-500 to-teal-500 hover:from-emerald-400 hover:to-teal-400 disabled:from-zinc-850 disabled:to-zinc-850 disabled:opacity-40 disabled:cursor-not-allowed text-zinc-950 font-bold rounded-lg text-sm shadow-[0_0_15px_rgba(16,185,129,0.2)] hover:shadow-[0_0_20px_rgba(16,185,129,0.4)] transition duration-200"
            >
              <Plus className="w-4 h-4 stroke-[3px]" />
              Create Campaign for Selected ({selectedIds.size})
            </button>
          </div>
        </div>

        {/* Dual Actions Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          
          {/* Add Contact Card */}
          <div className="bg-zinc-900/50 backdrop-blur-md border border-zinc-900 p-6 rounded-2xl shadow-xl space-y-4">
            <div className="flex items-center gap-3">
              <div className="p-2.5 bg-emerald-500/10 text-emerald-400 rounded-xl">
                <UserPlus className="w-5 h-5" />
              </div>
              <h2 className="text-lg font-bold text-zinc-200">Add New Contact</h2>
            </div>
            
            <form onSubmit={handleAddContact} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-zinc-500 uppercase tracking-wider mb-1.5">Contact Name</label>
                <input
                  type="text"
                  placeholder="e.g. John Doe"
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  className="w-full bg-zinc-950 border border-zinc-800 rounded-xl px-4 py-3 text-sm text-zinc-100 placeholder-zinc-600 focus:outline-none focus:border-emerald-500 transition"
                  required
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-zinc-500 uppercase tracking-wider mb-1.5">WhatsApp Number (with Country Code)</label>
                <input
                  type="text"
                  placeholder="e.g. 919999999999"
                  value={newPhone}
                  onChange={(e) => setNewPhone(e.target.value)}
                  className="w-full bg-zinc-950 border border-zinc-800 rounded-xl px-4 py-3 text-sm text-zinc-100 placeholder-zinc-600 focus:outline-none focus:border-emerald-500 transition"
                  required
                />
              </div>

              {formError && (
                <div className="text-rose-500 text-xs flex items-center gap-1.5">
                  <X className="w-3.5 h-3.5 stroke-[3px]" />
                  <span>{formError}</span>
                </div>
              )}

              <button
                type="submit"
                disabled={isAdding}
                className="w-full flex items-center justify-center gap-2 bg-zinc-800 hover:bg-zinc-700 disabled:bg-zinc-900 disabled:text-zinc-600 text-zinc-200 py-3 rounded-xl text-sm font-bold border border-zinc-700/50 hover:border-zinc-600 transition"
              >
                {isAdding ? (
                  <Loader2 className="w-4 h-4 animate-spin text-emerald-400" />
                ) : (
                  <span>Save Contact</span>
                )}
              </button>
            </form>
          </div>

          {/* CSV File Import Card */}
          <div className="bg-zinc-900/50 backdrop-blur-md border border-zinc-900 p-6 rounded-2xl shadow-xl flex flex-col justify-between space-y-4">
            <div className="space-y-4">
              <div className="flex items-center gap-3">
                <div className="p-2.5 bg-teal-500/10 text-teal-400 rounded-xl">
                  <UploadCloud className="w-5 h-5" />
                </div>
                <h2 className="text-lg font-bold text-zinc-200">Import CSV Spreadsheet</h2>
              </div>
              
              <p className="text-sm text-zinc-400 leading-relaxed">
                Quickly load contacts in bulk. Make sure your file is a `.csv` format and contains header columns mapping to <strong className="text-zinc-200">Name</strong> and <strong className="text-zinc-200">Phone</strong>.
              </p>

              <div 
                onClick={() => fileInputRef.current?.click()}
                className="group border border-dashed border-zinc-800 hover:border-teal-500 bg-zinc-950 hover:bg-teal-500/5 rounded-2xl p-6 text-center cursor-pointer transition flex flex-col items-center justify-center gap-2.5 min-h-[130px]"
              >
                <input
                  type="file"
                  accept=".csv"
                  ref={fileInputRef}
                  onChange={handleCsvUpload}
                  className="hidden"
                />
                {csvLoading ? (
                  <Loader2 className="w-8 h-8 animate-spin text-teal-400" />
                ) : (
                  <>
                    <FileSpreadsheet className="w-8 h-8 text-zinc-600 group-hover:text-teal-400 transition" />
                    <div className="text-sm font-medium text-zinc-400 group-hover:text-zinc-200 transition">
                      Click to choose spreadsheet file
                    </div>
                  </>
                )}
              </div>
            </div>

            {/* CSV Import Feedback */}
            {csvFeedback && (
              <div className={`text-xs p-3 rounded-xl flex items-start gap-2 ${csvFeedback.success ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/10' : 'bg-rose-500/10 text-rose-400 border border-rose-500/10'}`}>
                {csvFeedback.success ? (
                  <Check className="w-4 h-4 shrink-0" />
                ) : (
                  <X className="w-4 h-4 shrink-0" />
                )}
                <span>{csvFeedback.success || csvFeedback.error}</span>
              </div>
            )}
          </div>
        </div>

        {/* Database Search & List Card */}
        <div className="bg-zinc-900/30 border border-zinc-900 rounded-3xl overflow-hidden shadow-2xl">
          
          {/* Table Header / Search */}
          <div className="p-6 border-b border-zinc-900 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
            <h2 className="text-lg font-bold text-zinc-200 flex items-center gap-2">
              <span>All Contacts</span>
              <span className="px-2 py-0.5 bg-zinc-800 text-zinc-400 rounded-full text-xs font-semibold">
                {contacts.length}
              </span>
            </h2>
            <div className="relative max-w-sm w-full">
              <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-zinc-600" />
              <input
                type="text"
                placeholder="Search by name or number..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full bg-zinc-950 border border-zinc-800 rounded-xl pl-10 pr-4 py-2 text-sm text-zinc-100 placeholder-zinc-600 focus:outline-none focus:border-zinc-700 transition"
              />
            </div>
          </div>

          {/* Table */}
          {loading ? (
            <div className="py-20 flex flex-col items-center justify-center gap-3 text-zinc-500">
              <Loader2 className="w-8 h-8 animate-spin text-emerald-400" />
              <span className="text-sm font-medium">Loading database records...</span>
            </div>
          ) : filtered.length === 0 ? (
            <div className="py-20 text-center text-zinc-600">
              <Search className="w-10 h-10 mx-auto opacity-20 mb-3" />
              <div className="text-sm font-medium">No contacts match your query.</div>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-zinc-900 bg-zinc-900/10 text-zinc-500 text-[11px] font-bold uppercase tracking-wider">
                    <th className="py-4 px-6 w-10">
                      <input
                        type="checkbox"
                        checked={selectedIds.size === filtered.length && filtered.length > 0}
                        onChange={() => handleSelectAll(filtered)}
                        className="rounded border-zinc-800 text-emerald-500 focus:ring-emerald-500 bg-zinc-950 w-4 h-4"
                      />
                    </th>
                    <th className="py-4 px-6">Name</th>
                    <th className="py-4 px-6">Phone Number</th>
                    <th className="py-4 px-6 text-center">Opt-in Status</th>
                    <th className="py-4 px-6 text-right">Created</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-900/40">
                  {filtered.map((contact) => {
                    const isSelected = selectedIds.has(contact.id);
                    return (
                      <tr 
                        key={contact.id} 
                        className={`hover:bg-zinc-900/20 transition ${isSelected ? 'bg-emerald-500/5' : ''}`}
                      >
                        <td className="py-4 px-6">
                          <input
                            type="checkbox"
                            checked={isSelected}
                            onChange={() => handleSelectRow(contact.id)}
                            className="rounded border-zinc-800 text-emerald-500 focus:ring-emerald-500 bg-zinc-950 w-4 h-4"
                          />
                        </td>
                        <td className="py-4 px-6 font-semibold text-zinc-200">
                          {contact.name}
                        </td>
                        <td className="py-4 px-6 text-zinc-400 font-mono text-sm">
                          +{contact.phone_number}
                        </td>
                        <td className="py-4 px-6">
                          <div className="flex justify-center">
                            <button
                              onClick={() => handleToggleOptIn(contact)}
                              className={`flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold transition border ${
                                contact.opted_in
                                  ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/10'
                                  : 'bg-rose-500/10 text-rose-400 border-rose-500/10'
                              }`}
                            >
                              {contact.opted_in ? (
                                <>
                                  <UserCheck className="w-3.5 h-3.5" />
                                  <span>Active</span>
                                </>
                              ) : (
                                <>
                                  <UserX className="w-3.5 h-3.5" />
                                  <span>Unsubscribed</span>
                                </>
                              )}
                            </button>
                          </div>
                        </td>
                        <td className="py-4 px-6 text-right text-zinc-500 text-xs">
                          {new Date(contact.created_at).toLocaleDateString(undefined, {
                            month: 'short',
                            day: 'numeric',
                            year: 'numeric'
                          })}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>

      </div>
    </div>
  );
}
