'use client';

import React, { useState, useEffect, use, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import { 
  RefreshCw, 
  Download, 
  CheckCircle2, 
  AlertTriangle, 
  Clock, 
  Eye, 
  Send,
  Loader2,
  TrendingUp
} from 'lucide-react';

interface MessageLog {
  message_id: number;
  wa_message_id: string | null;
  status: 'queued' | 'sent' | 'delivered' | 'read' | 'failed';
  error_message: string | null;
  sent_at: string | null;
  updated_at: string;
  contact_name: string;
  contact_phone: string;
}

interface Campaign {
  id: number;
  name: string;
}

interface StatusPageProps {
  params: Promise<{ id: string }>;
}

export default function CampaignStatusPage({ params }: StatusPageProps) {
  const router = useRouter();
  const { id: campaignIdStr } = use(params);
  const campaignId = parseInt(campaignIdStr, 10);

  const [campaignName, setCampaignName] = useState<string>('');
  const [logs, setLogs] = useState<MessageLog[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [pollingActive, setPollingActive] = useState<boolean>(true);

  const fetchCampaignDetails = useCallback(async () => {
    try {
      const res = await fetch('/api/campaigns');
      if (res.ok) {
        const campaigns = (await res.json()) as Campaign[];
        const camp = campaigns.find((c) => c.id === campaignId);
        if (camp) {
          setCampaignName(camp.name);
        }
      }
    } catch (e) {
      console.error(e);
    }
  }, [campaignId]);

  const fetchLogs = useCallback(async (isPoll = false) => {
    try {
      if (!isPoll) setLoading(true);
      const res = await fetch(`/api/campaigns/${campaignId}/messages`);
      if (!res.ok) throw new Error('Failed to load message logs.');
      const data = await res.json();
      setLogs(data);

      // Stop polling when no messages are left in 'queued' status
      const hasQueued = data.some((log: MessageLog) => log.status === 'queued');
      if (!hasQueued && data.length > 0) {
        setPollingActive(false);
      }
    } catch (e) {
      console.error(e);
    } finally {
      if (!isPoll) setLoading(false);
    }
  }, [campaignId]);

  // Poll intervals
  useEffect(() => {
    const timer = setTimeout(() => {
      fetchCampaignDetails();
      fetchLogs();
    }, 0);

    const interval = setInterval(() => {
      if (pollingActive) {
        fetchLogs(true);
      }
    }, 3000);

    return () => {
      clearTimeout(timer);
      clearInterval(interval);
    };
  }, [campaignId, pollingActive, fetchCampaignDetails, fetchLogs]);

  // CSV Report Generator
  const downloadCsvReport = () => {
    if (logs.length === 0) return;

    const headers = ['Contact Name', 'Phone Number', 'Status', 'WhatsApp Message ID', 'Error Log', 'Sent At', 'Last Updated'];
    const csvRows = [headers.join(',')];

    for (const log of logs) {
      const row = [
        `"${log.contact_name.replace(/"/g, '""')}"`,
        `"+${log.contact_phone}"`,
        `"${log.status.toUpperCase()}"`,
        `"${log.wa_message_id || 'N/A'}"`,
        `"${(log.error_message || '').replace(/"/g, '""')}"`,
        `"${log.sent_at ? new Date(log.sent_at).toLocaleString() : 'N/A'}"`,
        `"${new Date(log.updated_at).toLocaleString()}"`
      ];
      csvRows.push(row.join(','));
    }

    const csvContent = 'data:text/csv;charset=utf-8,' + csvRows.join('\n');
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement('a');
    link.setAttribute('href', encodedUri);
    link.setAttribute('download', `campaign_${campaignId}_delivery_report.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  // Stats calculation
  const total = logs.length;
  const queued = logs.filter(l => l.status === 'queued').length;
  const sent = logs.filter(l => l.status === 'sent').length;
  const delivered = logs.filter(l => l.status === 'delivered').length;
  const read = logs.filter(l => l.status === 'read').length;
  const failed = logs.filter(l => l.status === 'failed').length;

  const completedCount = sent + delivered + read + failed;
  const progressPercent = total > 0 ? Math.round((completedCount / total) * 100) : 0;
  const successRatio = (delivered + read) > 0 ? Math.round(((delivered + read) / completedCount) * 100) : 0;

  if (loading) {
    return (
      <div className="min-h-screen bg-zinc-950 text-zinc-100 flex flex-col items-center justify-center gap-3">
        <Loader2 className="w-8 h-8 animate-spin text-emerald-400" />
        <span className="text-sm text-zinc-500 font-medium">Fetching active broadcast logs...</span>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-zinc-950 text-zinc-100 font-sans p-6 md:p-12">
      <div className="max-w-6xl mx-auto space-y-8">
        
        {/* Top Header */}
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4 border-b border-zinc-900 pb-6">
          <div>
            <div className="flex items-center gap-2 text-xs text-emerald-400 font-bold uppercase tracking-wider mb-1.5">
              <TrendingUp className="w-3.5 h-3.5" />
              <span>Active Broadcast Monitor</span>
            </div>
            <h1 className="text-3xl font-extrabold tracking-tight text-zinc-100">
              {campaignName || `Campaign #${campaignId}`}
            </h1>
            <p className="text-zinc-400 mt-1 flex items-center gap-2">
              <span>Delivery logs updating in real-time.</span>
              {pollingActive ? (
                <span className="flex items-center gap-1.5 text-emerald-400 text-xs font-bold bg-emerald-500/5 px-2 py-0.5 rounded-full border border-emerald-500/10">
                  <RefreshCw className="w-3 h-3 animate-spin" />
                  Polling Active
                </span>
              ) : (
                <span className="text-zinc-500 text-xs bg-zinc-900 px-2 py-0.5 rounded-full border border-zinc-800">
                  Finished
                </span>
              )}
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
              onClick={downloadCsvReport}
              disabled={logs.length === 0}
              className="flex items-center gap-2 px-4 py-2 bg-zinc-800 hover:bg-zinc-700 disabled:opacity-40 disabled:cursor-not-allowed text-zinc-200 rounded-lg text-sm font-medium border border-zinc-700/55 transition"
            >
              <Download className="w-4 h-4" />
              Export CSV Report
            </button>
          </div>
        </div>

        {/* Campaign Metrics Section */}
        <div className="grid grid-cols-2 md:grid-cols-5 gap-4">
          {/* Queued */}
          <div className="bg-zinc-900/40 border border-zinc-900 p-4 rounded-2xl flex flex-col justify-between min-h-[90px]">
            <span className="text-[10px] font-bold text-zinc-500 uppercase tracking-widest flex items-center gap-1.5">
              <Clock className="w-3.5 h-3.5 text-zinc-500" />
              Queued
            </span>
            <span className="text-2xl font-black text-zinc-400 mt-2">{queued}</span>
          </div>

          {/* Sent */}
          <div className="bg-zinc-900/40 border border-zinc-900 p-4 rounded-2xl flex flex-col justify-between min-h-[90px]">
            <span className="text-[10px] font-bold text-zinc-500 uppercase tracking-widest flex items-center gap-1.5">
              <Send className="w-3.5 h-3.5 text-sky-400" />
              Meta Sent
            </span>
            <span className="text-2xl font-black text-sky-400 mt-2">{sent}</span>
          </div>

          {/* Delivered */}
          <div className="bg-zinc-900/40 border border-zinc-900 p-4 rounded-2xl flex flex-col justify-between min-h-[90px]">
            <span className="text-[10px] font-bold text-zinc-500 uppercase tracking-widest flex items-center gap-1.5">
              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
              Delivered
            </span>
            <span className="text-2xl font-black text-emerald-400 mt-2">{delivered}</span>
          </div>

          {/* Read */}
          <div className="bg-emerald-500/5 border border-emerald-500/10 p-4 rounded-2xl flex flex-col justify-between min-h-[90px] shadow-[inset_0_0_10px_rgba(16,185,129,0.03)]">
            <span className="text-[10px] font-bold text-emerald-400 uppercase tracking-widest flex items-center gap-1.5">
              <Eye className="w-3.5 h-3.5 text-emerald-400 animate-pulse" />
              Read (Opened)
            </span>
            <span className="text-2xl font-black text-emerald-300 mt-2 drop-shadow-[0_0_8px_rgba(16,185,129,0.3)]">{read}</span>
          </div>

          {/* Failed */}
          <div className="bg-zinc-900/40 border border-zinc-900 p-4 rounded-2xl flex flex-col justify-between col-span-2 md:col-span-1 min-h-[90px]">
            <span className="text-[10px] font-bold text-zinc-500 uppercase tracking-widest flex items-center gap-1.5">
              <AlertTriangle className="w-3.5 h-3.5 text-rose-500" />
              Failed
            </span>
            <span className="text-2xl font-black text-rose-500 mt-2">{failed}</span>
          </div>
        </div>

        {/* Progress bar */}
        <div className="bg-zinc-900/40 border border-zinc-900 rounded-3xl p-6 space-y-3">
          <div className="flex items-center justify-between text-xs font-bold text-zinc-400 uppercase tracking-wider">
            <span>Transmission Completion Progress</span>
            <span className="text-emerald-400">{progressPercent}%</span>
          </div>
          <div className="w-full bg-zinc-950 h-3.5 rounded-full overflow-hidden border border-zinc-900/80 p-0.5">
            <div 
              className="bg-gradient-to-r from-emerald-500 to-teal-400 h-full rounded-full transition-all duration-500 shadow-[0_0_10px_rgba(16,185,129,0.3)]"
              style={{ width: `${progressPercent}%` }}
            />
          </div>
          <div className="flex items-center justify-between text-[10px] text-zinc-550">
            <span>Sent: {completedCount} / {total} contacts</span>
            {completedCount > 0 && (
              <span>Success Ratio: {successRatio}%</span>
            )}
          </div>
        </div>

        {/* Live Logs grid Table */}
        <div className="bg-zinc-900/30 border border-zinc-900 rounded-3xl overflow-hidden shadow-2xl">
          <div className="p-6 border-b border-zinc-900 bg-zinc-900/10">
            <h3 className="text-sm font-bold text-zinc-300">Recipient Delivery Logs</h3>
          </div>

          {logs.length === 0 ? (
            <div className="py-20 text-center text-zinc-600 flex flex-col items-center gap-2">
              <Loader2 className="w-8 h-8 animate-spin text-emerald-500" />
              <span className="text-sm font-medium">Initializing message streams...</span>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-zinc-900 bg-zinc-900/10 text-zinc-500 text-[10px] font-bold uppercase tracking-wider">
                    <th className="py-4 px-6">Recipient Name</th>
                    <th className="py-4 px-6">Phone Number</th>
                    <th className="py-4 px-6">Delivery Status</th>
                    <th className="py-4 px-6">Dispatched At</th>
                    <th className="py-4 px-6">Meta ID Reference</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-900/40 text-xs">
                  {logs.map((log) => {
                    return (
                      <tr key={log.message_id} className="hover:bg-zinc-900/10 transition">
                        <td className="py-4 px-6 font-semibold text-zinc-200">
                          {log.contact_name}
                        </td>
                        <td className="py-4 px-6 text-zinc-400 font-mono">
                          +{log.contact_phone}
                        </td>
                        <td className="py-4 px-6">
                          <div className="flex items-center gap-2.5">
                            {/* Dynamic Badge */}
                            {log.status === 'queued' && (
                              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 bg-zinc-800 text-zinc-450 border border-zinc-700/30 rounded-full font-bold text-[10px]">
                                <Clock className="w-3 h-3" />
                                Queued
                              </span>
                            )}
                            {log.status === 'sent' && (
                              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 bg-sky-500/10 text-sky-400 border border-sky-500/10 rounded-full font-bold text-[10px]">
                                <Send className="w-3 h-3" />
                                Sent
                              </span>
                            )}
                            {log.status === 'delivered' && (
                              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 bg-emerald-500/10 text-emerald-400 border border-emerald-500/10 rounded-full font-bold text-[10px]">
                                <CheckCircle2 className="w-3 h-3" />
                                Delivered
                              </span>
                            )}
                            {log.status === 'read' && (
                              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 bg-emerald-500/15 text-emerald-300 border border-emerald-500/20 rounded-full font-bold text-[10px] shadow-[0_0_8px_rgba(16,185,129,0.15)] animate-pulse">
                                <Eye className="w-3 h-3" />
                                Read
                              </span>
                            )}
                            {log.status === 'failed' && (
                              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 bg-rose-500/10 text-rose-450 border border-rose-500/15 rounded-full font-bold text-[10px]">
                                <AlertTriangle className="w-3 h-3" />
                                Failed
                              </span>
                            )}

                            {/* Show error explanation */}
                            {log.error_message && (
                              <span className="text-[10px] text-rose-500/80 font-medium max-w-[200px] truncate" title={log.error_message}>
                                ({log.error_message})
                              </span>
                            )}
                          </div>
                        </td>
                        <td className="py-4 px-6 text-zinc-500 font-mono">
                          {log.sent_at ? new Date(log.sent_at).toLocaleTimeString() : 'Pending'}
                        </td>
                        <td className="py-4 px-6 text-zinc-600 font-mono text-[10px] truncate max-w-[120px]" title={log.wa_message_id || ''}>
                          {log.wa_message_id || 'N/A'}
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
