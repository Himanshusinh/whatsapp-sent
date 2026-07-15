'use client';

import React, { useState, useEffect, use, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import { 
  ArrowLeft, 
  CheckSquare, 
  Square, 
  Users, 
  Send, 
  Loader2,
  Search,
  CheckCircle,
  AlertCircle,
  Image as ImageIcon
} from 'lucide-react';

interface Contact {
  id: number;
  name: string;
  phone_number: string;
  opted_in: boolean;
}

interface Campaign {
  id: number;
  name: string;
  template_name: string;
  body_text: string;
  image_media_id: string | null;
}

interface ReviewPageProps {
  params: Promise<{ id: string }>;
}

export default function CampaignReviewPage({ params }: ReviewPageProps) {
  const router = useRouter();
  const { id: campaignIdStr } = use(params);
  const campaignId = parseInt(campaignIdStr, 10);

  const [campaign, setCampaign] = useState<Campaign | null>(null);
  const [contacts, setContacts] = useState<Contact[]>([]);
  
  // Selection and search states
  const [selectedIds, setSelectedIds] = useState<Set<number>>(new Set());
  const [searchQuery, setSearchQuery] = useState<string>('');
  
  const [loading, setLoading] = useState<boolean>(true);
  const [sending, setSending] = useState<boolean>(false);
  const [error, setError] = useState<string>('');

  const fetchCampaignAndContacts = useCallback(async () => {
    try {
      setLoading(true);
      
      // 1. Fetch Campaign
      const campaignsRes = await fetch('/api/campaigns');
      if (!campaignsRes.ok) throw new Error('Failed to load campaign.');
      const allCampaigns = (await campaignsRes.json()) as Campaign[];
      const currentCampaign = allCampaigns.find((c: Campaign) => c.id === campaignId);
      
      if (!currentCampaign) {
        throw new Error('Campaign details not found.');
      }
      setCampaign(currentCampaign);

      // 2. Fetch Contacts
      const contactsRes = await fetch('/api/contacts');
      if (!contactsRes.ok) throw new Error('Failed to load contacts.');
      const allContacts: Contact[] = await contactsRes.json();
      
      // Filter out opted-out contacts
      const activeContacts = allContacts.filter(c => c.opted_in);
      setContacts(activeContacts);

      // 3. Resolve selection
      if (typeof window !== 'undefined') {
        const stored = window.sessionStorage.getItem('selected_contact_ids');
        if (stored) {
          try {
            const ids = JSON.parse(stored) as number[];
            if (Array.isArray(ids) && ids.length > 0) {
              // Intersect with active contacts
              const activeIds = new Set(activeContacts.map(c => c.id));
              const validatedIds = ids.filter(id => activeIds.has(id));
              setSelectedIds(new Set(validatedIds));
              setLoading(false);
              return;
            }
          } catch (e) {
            console.error('Failed to parse pre-selected IDs', e);
          }
        }
      }

      // Default: Check all opted-in contacts if no specific selection was passed
      setSelectedIds(new Set(activeContacts.map(c => c.id)));
    } catch (err: unknown) {
      const errMsg = err instanceof Error ? err.message : 'Failed to load details.';
      setError(errMsg);
    } finally {
      setLoading(false);
    }
  }, [campaignId]);

  useEffect(() => {
    const timer = setTimeout(() => {
      fetchCampaignAndContacts();
    }, 0);
    return () => clearTimeout(timer);
  }, [campaignId, fetchCampaignAndContacts]);

  const handleSelectRow = (id: number) => {
    const updated = new Set(selectedIds);
    if (updated.has(id)) {
      updated.delete(id);
    } else {
      updated.add(id);
    }
    setSelectedIds(updated);
  };

  const handleSelectAll = () => {
    const filteredContacts = getFilteredContacts();
    const allFilteredSelected = filteredContacts.every(c => selectedIds.has(c.id));

    const updated = new Set(selectedIds);
    if (allFilteredSelected) {
      // Remove all filtered from selection
      filteredContacts.forEach(c => updated.delete(c.id));
    } else {
      // Add all filtered to selection
      filteredContacts.forEach(c => updated.add(c.id));
    }
    setSelectedIds(updated);
  };

  const handleSendBroadcast = async () => {
    if (selectedIds.size === 0) return;
    
    const confirmSend = window.confirm(
      `Confirm Broadcast:\nAre you sure you want to send this personalized message to ${selectedIds.size} contact(s)?`
    );
    if (!confirmSend) return;

    setError('');
    setSending(true);

    try {
      const res = await fetch(`/api/campaigns/${campaignId}/send`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ contactIds: Array.from(selectedIds) })
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to dispatch campaign.');

      // Clear session selections
      if (typeof window !== 'undefined') {
        window.sessionStorage.removeItem('selected_contact_ids');
      }

      // Redirect to status page
      router.push(`/campaigns/${campaignId}/status`);
    } catch (err: unknown) {
      const errMsg = err instanceof Error ? err.message : 'Failed to dispatch campaign.';
      setError(errMsg);
      setSending(false);
    }
  };

  const getFilteredContacts = () => {
    return contacts.filter(c => {
      const query = searchQuery.toLowerCase();
      return c.name.toLowerCase().includes(query) || c.phone_number.includes(query);
    });
  };

  const filteredContacts = getFilteredContacts();

  if (loading) {
    return (
      <div className="min-h-screen bg-zinc-950 text-zinc-100 flex flex-col items-center justify-center gap-3">
        <Loader2 className="w-8 h-8 animate-spin text-emerald-400" />
        <span className="text-sm text-zinc-500 font-medium">Preparing campaign preview...</span>
      </div>
    );
  }

  if (error && !campaign) {
    return (
      <div className="min-h-screen bg-zinc-950 text-zinc-100 flex flex-col items-center justify-center gap-4">
        <AlertCircle className="w-12 h-12 text-rose-500" />
        <div className="text-lg font-bold text-zinc-300">Something went wrong</div>
        <p className="text-zinc-500 text-sm">{error}</p>
        <button
          onClick={() => router.push('/contacts')}
          className="px-5 py-2.5 bg-zinc-900 border border-zinc-800 text-zinc-300 rounded-xl text-sm transition"
        >
          Return to Contacts
        </button>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-zinc-950 text-zinc-100 font-sans p-6 md:p-12">
      <div className="max-w-6xl mx-auto space-y-8">
        
        {/* Back navigation */}
        <div className="flex items-center justify-between border-b border-zinc-900 pb-5">
          <button
            onClick={() => router.push('/campaigns/new')}
            className="flex items-center gap-2 text-sm text-zinc-400 hover:text-zinc-200 transition"
          >
            <ArrowLeft className="w-4 h-4" />
            Back to Compose
          </button>
          
          <div className="flex items-center gap-1.5 text-xs text-zinc-500 font-medium">
            <span className="text-zinc-400">Compose</span>
            <span className="text-zinc-500">/</span>
            <span className="text-emerald-400 font-bold">Review</span>
            <span className="text-zinc-500">/</span>
            <span>Broadcast</span>
          </div>
        </div>

        {/* Campaign Info */}
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
          <div>
            <h1 className="text-3xl font-extrabold tracking-tight bg-gradient-to-r from-emerald-400 to-teal-300 bg-clip-text text-transparent">
              Review & Send Campaign
            </h1>
            <p className="text-zinc-400 mt-1">
              Verify the message layout and choose target contacts before initiating the broadcast.
            </p>
          </div>
          
          <button
            onClick={handleSendBroadcast}
            disabled={selectedIds.size === 0 || sending}
            className="flex items-center justify-center gap-2 px-6 py-3.5 bg-gradient-to-r from-emerald-400 to-teal-400 hover:from-emerald-300 hover:to-teal-300 disabled:from-zinc-900 disabled:to-zinc-900 disabled:text-zinc-600 disabled:opacity-40 disabled:cursor-not-allowed text-zinc-950 font-extrabold rounded-2xl text-sm shadow-[0_0_20px_rgba(52,211,153,0.3)] transition"
          >
            {sending ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin text-zinc-950" />
                <span>Broadcasting Queue...</span>
              </>
            ) : (
              <>
                <Send className="w-4 h-4 text-zinc-950 stroke-[2.5px]" />
                <span>Send Broadcast to {selectedIds.size} Contact(s)</span>
              </>
            )}
          </button>
        </div>

        {error && (
          <div className="bg-rose-500/10 border border-rose-500/20 text-rose-400 text-xs p-4 rounded-2xl flex items-center gap-2.5">
            <AlertCircle className="w-5 h-5 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {/* Grid: Preview vs Selector */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          
          {/* Smartphone Mockup (lg:col-span-5) */}
          <div className="lg:col-span-5 space-y-4">
            <h3 className="text-xs font-bold text-zinc-500 uppercase tracking-widest px-1">Visual Preview (Personalized)</h3>
            
            {/* Phone Body */}
            <div className="relative border-4 border-zinc-800 bg-zinc-900/40 rounded-[40px] p-3 shadow-2xl overflow-hidden aspect-[9/18] max-w-[340px] mx-auto">
              {/* Speaker notch */}
              <div className="absolute top-0 left-1/2 -translate-x-1/2 bg-zinc-800 h-4 w-28 rounded-b-xl z-20" />
              
              {/* Phone Content Screen */}
              <div className="h-full bg-zinc-950 rounded-[30px] p-4 pt-8 flex flex-col justify-between overflow-y-auto font-sans relative"
                   style={{ backgroundImage: 'radial-gradient(circle at 10% 20%, rgb(4, 30, 20) 0%, rgb(2, 6, 8) 90.1%)' }}>
                
                {/* Chat header */}
                <div className="flex items-center gap-2 pb-3 border-b border-emerald-950/40">
                  <div className="w-7 h-7 bg-emerald-500/25 rounded-full flex items-center justify-center text-[10px] font-bold text-emerald-400">
                    WA
                  </div>
                  <div>
                    <h4 className="text-[11px] font-bold text-zinc-200">WhatsApp Broadcast</h4>
                    <span className="text-[8px] text-emerald-500 font-semibold">Online</span>
                  </div>
                </div>

                {/* Message Bubble container */}
                <div className="flex-1 py-4 flex flex-col justify-start">
                  
                  {/* WhatsApp Message Bubble */}
                  <div className="bg-emerald-900/30 border border-emerald-900/30 text-zinc-200 p-3 rounded-2xl rounded-tl-none max-w-[90%] text-xs shadow-md space-y-2 relative">
                    
                    {/* Header Image if set */}
                    {campaign?.image_media_id && (
                      <div className="w-full aspect-[2/1] bg-emerald-950/80 rounded-lg overflow-hidden flex items-center justify-center border border-emerald-900/25">
                        <span className="text-[10px] text-emerald-400 flex items-center gap-1">
                          <ImageIcon className="w-3.5 h-3.5" />
                          <span>[Header Image]</span>
                        </span>
                      </div>
                    )}

                    {/* Body */}
                    <div className="space-y-1.5 leading-relaxed">
                      <p>
                        Hi <span className="text-emerald-400 font-bold">John Doe</span>,
                      </p>
                      <p className="text-zinc-300">
                        {campaign?.body_text || 'Your promotional campaign body text goes here...'}
                      </p>
                    </div>

                    {/* Footer */}
                    <div className="border-t border-emerald-950/40 pt-1.5 text-[9px] text-zinc-500 font-medium italic">
                      Reply STOP to opt out
                    </div>

                    {/* Bubble tail */}
                    <div className="absolute -left-1 top-0 w-0 h-0 border-t-[8px] border-t-emerald-900/30 border-l-[8px] border-l-transparent" />
                  </div>

                </div>

                {/* Simulated text inputs */}
                <div className="bg-zinc-900/80 rounded-full px-3 py-2 text-[9.5px] text-zinc-600 border border-zinc-800/50 flex items-center justify-between">
                  <span>Type a response...</span>
                  <div className="w-2 h-2 bg-emerald-500 rounded-full animate-pulse" />
                </div>
              </div>
            </div>
          </div>

          {/* Recipient Picker (lg:col-span-7) */}
          <div className="lg:col-span-7 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
              <h3 className="text-xs font-bold text-zinc-500 uppercase tracking-widest px-1">
                Recipient List ({selectedIds.size} / {contacts.length} Selected)
              </h3>
              
              {/* Fuzzy Search */}
              <div className="relative max-w-xs w-full">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-zinc-650" />
                <input
                  type="text"
                  placeholder="Filter recipients..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="w-full bg-zinc-900/50 border border-zinc-850 rounded-xl pl-9 pr-3 py-1.5 text-xs text-zinc-200 placeholder-zinc-600 focus:outline-none focus:border-zinc-700 transition"
                />
              </div>
            </div>

            {/* List Box */}
            <div className="bg-zinc-900/30 border border-zinc-900 rounded-3xl overflow-hidden">
              <div className="p-4 border-b border-zinc-900 bg-zinc-900/10 flex items-center justify-between">
                <button
                  onClick={handleSelectAll}
                  className="flex items-center gap-1.5 text-xs font-bold text-emerald-400 hover:text-emerald-300 transition"
                >
                  {filteredContacts.every(c => selectedIds.has(c.id)) ? (
                    <>
                      <CheckSquare className="w-4 h-4" />
                      <span>Deselect All Filtered</span>
                    </>
                  ) : (
                    <>
                      <Square className="w-4 h-4" />
                      <span>Select All Filtered</span>
                    </>
                  )}
                </button>

                <span className="text-[10.5px] text-zinc-600">
                  Only active, opted-in contacts are available.
                </span>
              </div>

              {filteredContacts.length === 0 ? (
                <div className="py-20 text-center text-zinc-600">
                  <Users className="w-8 h-8 mx-auto opacity-10 mb-2" />
                  <span className="text-xs">No active contacts match filter.</span>
                </div>
              ) : (
                <div className="max-h-[360px] overflow-y-auto divide-y divide-zinc-900/40">
                  {filteredContacts.map((contact) => {
                    const isChecked = selectedIds.has(contact.id);
                    return (
                      <div
                        key={contact.id}
                        onClick={() => handleSelectRow(contact.id)}
                        className={`flex items-center justify-between px-5 py-3.5 cursor-pointer hover:bg-zinc-900/20 transition ${
                          isChecked ? 'bg-emerald-500/5' : ''
                        }`}
                      >
                        <div className="flex items-center gap-3">
                          {isChecked ? (
                            <CheckSquare className="w-4 h-4 text-emerald-500" />
                          ) : (
                            <Square className="w-4 h-4 text-zinc-700 hover:text-zinc-600" />
                          )}
                          <div>
                            <div className="text-xs font-bold text-zinc-200">{contact.name}</div>
                            <div className="text-[10.5px] text-zinc-500 font-mono mt-0.5">+{contact.phone_number}</div>
                          </div>
                        </div>
                        
                        {isChecked && (
                          <span className="text-[10px] font-bold text-emerald-500/90 flex items-center gap-1">
                            <CheckCircle className="w-3 h-3 stroke-[2.5px]" />
                            <span>Queued</span>
                          </span>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>

        </div>

      </div>
    </div>
  );
}
