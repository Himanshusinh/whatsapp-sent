'use client';

import React, { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { 
  Users, 
  Send, 
  MessageSquare, 
  Database, 
  ChevronRight, 
  Loader2, 
  CheckCircle, 
  AlertCircle,
  PlusCircle,
  Percent,
  Play
} from 'lucide-react';

interface CampaignStats {
  id: number;
  name: string;
  template_name: string;
  body_text: string;
  created_at: string;
  total_messages: string | number;
  sent_count: string | number;
  delivered_count: string | number;
  read_count: string | number;
  failed_count: string | number;
}

interface ContactData {
  opted_in: boolean;
}

export default function DashboardPage() {
  const router = useRouter();
  const [campaigns, setCampaigns] = useState<CampaignStats[]>([]);
  const [totalContacts, setTotalContacts] = useState<number>(0);
  const [optedInContacts, setOptedInContacts] = useState<number>(0);
  
  // Database status states
  const [dbChecking, setDbChecking] = useState<boolean>(false);
  const [dbStatus, setDbStatus] = useState<{ success?: boolean; message?: string; error?: string } | null>(null);
  const [loadingStats, setLoadingStats] = useState<boolean>(true);

  const triggerDbCheck = async (silent = false) => {
    if (!silent) setDbChecking(true);
    try {
      const res = await fetch('/api/db-init');
      const data = await res.json();
      if (res.ok && data.success) {
        setDbStatus({ success: true, message: 'Database Connected & Migrated.' });
      } else {
        setDbStatus({ success: false, error: data.error || 'Connection failed.' });
      }
    } catch (err: unknown) {
      const errMsg = err instanceof Error ? err.message : 'Network error.';
      setDbStatus({ success: false, error: errMsg });
    } finally {
      if (!silent) setDbChecking(false);
    }
  };

  const fetchDashboardStats = async () => {
    try {
      setLoadingStats(true);
      
      // Fetch contacts to aggregate counts
      const contactsRes = await fetch('/api/contacts');
      if (contactsRes.ok) {
        const contacts = (await contactsRes.json()) as ContactData[];
        setTotalContacts(contacts.length);
        setOptedInContacts(contacts.filter((c) => c.opted_in).length);
      }

      // Fetch campaigns with stats
      const campaignsRes = await fetch('/api/campaigns');
      if (campaignsRes.ok) {
        const data = await campaignsRes.json();
        setCampaigns(data);
      }
    } catch (e) {
      console.error('Failed to load stats:', e);
    } finally {
      setLoadingStats(false);
    }
  };

  useEffect(() => {
    const timer = setTimeout(() => {
      // Run DB initialization silently check on mount
      triggerDbCheck(true);
      fetchDashboardStats();
    }, 0);
    return () => clearTimeout(timer);
  }, []);

  // Aggregations
  const totalSentBroadcasts = campaigns.length;
  const optInPercent = totalContacts > 0 ? Math.round((optedInContacts / totalContacts) * 100) : 0;

  return (
    <div className="min-h-screen bg-zinc-950 text-zinc-100 font-sans p-6 md:p-12 relative overflow-hidden">
      
      {/* Background visual elements */}
      <div className="absolute top-[-20%] left-[-10%] w-[500px] h-[500px] bg-emerald-500/5 rounded-full blur-[100px] pointer-events-none" />
      <div className="absolute bottom-[-10%] right-[-10%] w-[500px] h-[500px] bg-teal-500/5 rounded-full blur-[100px] pointer-events-none" />

      <div className="max-w-6xl mx-auto space-y-8 relative z-10">
        
        {/* Header / Brand */}
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4 border-b border-zinc-900 pb-6">
          <div className="flex items-center gap-3">
            <div className="p-3 bg-gradient-to-tr from-emerald-500 to-teal-400 text-zinc-950 rounded-2xl shadow-[0_0_15px_rgba(16,185,129,0.3)]">
              <MessageSquare className="w-6 h-6 stroke-[2.5px]" />
            </div>
            <div>
              <h1 className="text-2xl font-black tracking-tight text-zinc-100">
                WhatsApp Broadcast
              </h1>
              <span className="text-[10px] text-zinc-550 font-bold uppercase tracking-widest">
                Meta Cloud API Console
              </span>
            </div>
          </div>

          {/* DB Init Checker */}
          <div className="flex items-center gap-3 self-start md:self-auto">
            {dbStatus && (
              <div className={`text-xs flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl border ${
                dbStatus.success 
                  ? 'bg-emerald-500/5 text-emerald-400 border-emerald-500/10' 
                  : 'bg-rose-500/5 text-rose-400 border-rose-500/10'
              }`}>
                {dbStatus.success ? (
                  <CheckCircle className="w-3.5 h-3.5" />
                ) : (
                  <AlertCircle className="w-3.5 h-3.5" />
                )}
                <span className="font-semibold text-[10.5px]">{dbStatus.message || dbStatus.error}</span>
              </div>
            )}
            
            <button
              onClick={() => triggerDbCheck(false)}
              disabled={dbChecking}
              className="flex items-center gap-1.5 px-3 py-1.5 bg-zinc-900 hover:bg-zinc-800 disabled:opacity-40 text-zinc-300 rounded-xl text-xs font-semibold border border-zinc-800 transition"
            >
              {dbChecking ? (
                <Loader2 className="w-3 h-3 animate-spin text-emerald-400" />
              ) : (
                <Database className="w-3.5 h-3.5 text-zinc-550" />
              )}
              Run DB Check
            </button>
          </div>
        </div>

        {/* Dashboard Stats */}
        {loadingStats ? (
          <div className="h-32 bg-zinc-900/10 border border-zinc-900/40 rounded-3xl flex items-center justify-center gap-2 text-zinc-500">
            <Loader2 className="w-6 h-6 animate-spin text-emerald-400" />
            <span className="text-sm font-medium">Aggregating engine metrics...</span>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-6">
            
            {/* Stat Card 1 */}
            <div className="bg-zinc-900/40 backdrop-blur-md border border-zinc-900 p-6 rounded-3xl shadow-xl flex items-center justify-between">
              <div className="space-y-1">
                <span className="text-xs font-bold text-zinc-500 uppercase tracking-widest">Total Contact Pool</span>
                <h3 className="text-3xl font-black text-zinc-200">{totalContacts}</h3>
              </div>
              <div className="p-3.5 bg-zinc-950 border border-zinc-850 text-zinc-400 rounded-2xl">
                <Users className="w-6 h-6" />
              </div>
            </div>

            {/* Stat Card 2 */}
            <div className="bg-zinc-900/40 backdrop-blur-md border border-zinc-900 p-6 rounded-3xl shadow-xl flex items-center justify-between">
              <div className="space-y-1">
                <span className="text-xs font-bold text-zinc-500 uppercase tracking-widest">Active Subscriptions</span>
                <h3 className="text-3xl font-black text-emerald-400">
                  {optedInContacts} 
                  <span className="text-xs text-zinc-500 font-semibold ml-1.5">({optInPercent}%)</span>
                </h3>
              </div>
              <div className="p-3.5 bg-emerald-500/10 text-emerald-400 rounded-2xl border border-emerald-500/5">
                <Percent className="w-6 h-6" />
              </div>
            </div>

            {/* Stat Card 3 */}
            <div className="bg-zinc-900/40 backdrop-blur-md border border-zinc-900 p-6 rounded-3xl shadow-xl flex items-center justify-between">
              <div className="space-y-1">
                <span className="text-xs font-bold text-zinc-500 uppercase tracking-widest">Campaigns Sent</span>
                <h3 className="text-3xl font-black text-teal-400">{totalSentBroadcasts}</h3>
              </div>
              <div className="p-3.5 bg-teal-500/10 text-teal-400 rounded-2xl border border-teal-500/5">
                <Send className="w-6 h-6" />
              </div>
            </div>

          </div>
        )}

        {/* Quick Actions Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          
          {/* Action 1 */}
          <div 
            onClick={() => router.push('/contacts')}
            className="group bg-zinc-900/20 hover:bg-zinc-900/40 border border-zinc-900 hover:border-zinc-800 p-6 rounded-3xl shadow-lg cursor-pointer transition flex items-center justify-between"
          >
            <div className="flex items-center gap-4">
              <div className="p-4 bg-zinc-950 border border-zinc-850 group-hover:border-zinc-700 text-emerald-400 rounded-2xl transition">
                <Users className="w-6 h-6" />
              </div>
              <div>
                <h3 className="font-bold text-zinc-200 group-hover:text-emerald-400 transition">Manage Contacts List</h3>
                <p className="text-xs text-zinc-500 mt-0.5">Upload CSVs, review opt-ins, and filter targets.</p>
              </div>
            </div>
            <ChevronRight className="w-5 h-5 text-zinc-750 group-hover:text-zinc-400 group-hover:translate-x-1 transition duration-200" />
          </div>

          {/* Action 2 */}
          <div 
            onClick={() => router.push('/campaigns/new')}
            className="group bg-zinc-900/20 hover:bg-zinc-900/40 border border-zinc-900 hover:border-zinc-800 p-6 rounded-3xl shadow-lg cursor-pointer transition flex items-center justify-between"
          >
            <div className="flex items-center gap-4">
              <div className="p-4 bg-zinc-950 border border-zinc-850 group-hover:border-zinc-700 text-teal-400 rounded-2xl transition">
                <PlusCircle className="w-6 h-6" />
              </div>
              <div>
                <h3 className="font-bold text-zinc-200 group-hover:text-teal-400 transition">Compose New Broadcast</h3>
                <p className="text-xs text-zinc-500 mt-0.5">Upload visual media and personalize templates.</p>
              </div>
            </div>
            <ChevronRight className="w-5 h-5 text-zinc-750 group-hover:text-zinc-400 group-hover:translate-x-1 transition duration-200" />
          </div>

        </div>

        {/* Recent Campaigns Section */}
        <div className="bg-zinc-900/30 border border-zinc-900 rounded-3xl overflow-hidden shadow-2xl">
          <div className="p-6 border-b border-zinc-900 bg-zinc-900/10 flex items-center justify-between">
            <h3 className="text-sm font-bold text-zinc-300">Recent Broadcast Campaigns</h3>
            <span className="text-[10px] font-bold text-zinc-550 uppercase tracking-widest">Status Log Database</span>
          </div>

          {loadingStats ? (
            <div className="py-20 flex flex-col items-center justify-center gap-2 text-zinc-500">
              <Loader2 className="w-6 h-6 animate-spin text-emerald-500" />
              <span className="text-xs">Loading historical logs...</span>
            </div>
          ) : campaigns.length === 0 ? (
            <div className="py-24 text-center text-zinc-650">
              <Send className="w-12 h-12 mx-auto opacity-10 mb-3" />
              <div className="text-sm font-medium">No campaigns created yet.</div>
              <button
                onClick={() => router.push('/campaigns/new')}
                className="mt-4 inline-flex items-center gap-1.5 px-4 py-2 bg-zinc-900 hover:bg-zinc-800 text-zinc-350 rounded-xl text-xs font-semibold border border-zinc-800 transition"
              >
                Create Your First Campaign
              </button>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-zinc-900 bg-zinc-900/10 text-zinc-550 text-[10px] font-bold uppercase tracking-wider">
                    <th className="py-4 px-6">Campaign Info</th>
                    <th className="py-4 px-6">Meta Template</th>
                    <th className="py-4 px-6 text-center">Audience Size</th>
                    <th className="py-4 px-6">Transmission Stats (Read / Delivered / Failed)</th>
                    <th className="py-4 px-6 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-900/40 text-xs">
                  {campaigns.map((c) => {
                    const totalMsgs = Number(c.total_messages) || 0;
                    const readCount = Number(c.read_count) || 0;
                    const delCount = Number(c.delivered_count) || 0;
                    const failCount = Number(c.failed_count) || 0;
                    
                    const completed = readCount + delCount + failCount;
                    const progressPercent = totalMsgs > 0 ? Math.round((completed / totalMsgs) * 100) : 0;

                    return (
                      <tr key={c.id} className="hover:bg-zinc-900/10 transition">
                        <td className="py-4 px-6">
                          <div className="font-bold text-zinc-200">{c.name}</div>
                          <div className="text-[10px] text-zinc-550 mt-0.5">
                            {new Date(c.created_at).toLocaleString(undefined, {
                              month: 'short',
                              day: 'numeric',
                              year: 'numeric',
                              hour: 'numeric',
                              minute: '2-digit'
                            })}
                          </div>
                        </td>
                        <td className="py-4 px-6 text-zinc-400 font-mono text-[10.5px]">
                          {c.template_name}
                        </td>
                        <td className="py-4 px-6 text-center font-bold text-zinc-300">
                          {totalMsgs}
                        </td>
                        <td className="py-4 px-6 space-y-2 max-w-[280px]">
                          {totalMsgs === 0 ? (
                            <span className="text-zinc-600 italic text-[10.5px]">Message list empty (Unsent)</span>
                          ) : (
                            <>
                              {/* Numbers */}
                              <div className="flex items-center gap-2.5 text-[10px] font-bold">
                                <span className="text-emerald-400">{readCount} Read</span>
                                <span className="text-zinc-500">•</span>
                                <span className="text-emerald-500">{delCount} Del</span>
                                <span className="text-zinc-500">•</span>
                                <span className="text-rose-500">{failCount} Fail</span>
                              </div>
                              {/* Mini progress bar */}
                              <div className="w-full bg-zinc-950 h-1.5 rounded-full overflow-hidden border border-zinc-900/60 p-0.5">
                                <div 
                                  className="bg-emerald-500 h-full rounded-full transition-all"
                                  style={{ width: `${progressPercent}%` }}
                                />
                              </div>
                            </>
                          )}
                        </td>
                        <td className="py-4 px-6 text-right">
                          {totalMsgs > 0 ? (
                            <button
                              onClick={() => router.push(`/campaigns/${c.id}/status`)}
                              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 bg-zinc-900 hover:bg-zinc-800 text-emerald-400 hover:text-emerald-300 rounded-xl font-bold border border-zinc-800 hover:border-zinc-700/60 transition"
                            >
                              <Play className="w-3 h-3 text-emerald-400 fill-emerald-400" />
                              <span>Monitor</span>
                            </button>
                          ) : (
                            <button
                              onClick={() => {
                                // Store empty selection to review
                                if (typeof window !== 'undefined') {
                                  window.sessionStorage.removeItem('selected_contact_ids');
                                }
                                router.push(`/campaigns/${c.id}/review`);
                              }}
                              className="inline-flex items-center gap-1 px-3.5 py-1.5 bg-zinc-900 hover:bg-zinc-850 text-zinc-400 hover:text-zinc-200 rounded-xl font-bold border border-zinc-800 transition"
                            >
                              <span>Configure Send</span>
                            </button>
                          )}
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
