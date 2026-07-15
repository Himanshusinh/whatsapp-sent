'use client';

import React, { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { 
  Image as ImageIcon, 
  Send, 
  ArrowLeft, 
  Loader2, 
  Info,
  Sparkles,
  Layers,
  ChevronRight,
  X
} from 'lucide-react';

export default function NewCampaignPage() {
  const router = useRouter();
  const [selectedContactCount, setSelectedContactCount] = useState<number | null>(null);
  
  // Form states
  const [name, setName] = useState<string>('');
  const [templateName, setTemplateName] = useState<string>('');
  const [bodyText, setBodyText] = useState<string>('');
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [imagePreview, setImagePreview] = useState<string | null>(null);

  const [loading, setLoading] = useState<boolean>(false);
  const [error, setError] = useState<string>('');

  useEffect(() => {
    // Read pre-selected contact IDs from sessionStorage
    if (typeof window !== 'undefined') {
      const stored = window.sessionStorage.getItem('selected_contact_ids');
      if (stored) {
        try {
          const ids = JSON.parse(stored);
          if (Array.isArray(ids)) {
            const timer = setTimeout(() => {
              setSelectedContactCount(ids.length);
            }, 0);
            return () => clearTimeout(timer);
          }
        } catch (e) {
          console.error('Failed to parse pre-selected contacts', e);
        }
      }
    }
  }, []);

  const handleImageChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      setImageFile(file);
      const reader = new FileReader();
      reader.onloadend = () => {
        setImagePreview(reader.result as string);
      };
      reader.readAsDataURL(file);
    } else {
      setImageFile(null);
      setImagePreview(null);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);

    try {
      const formData = new FormData();
      formData.append('name', name);
      formData.append('templateName', templateName);
      formData.append('bodyText', bodyText);
      if (imageFile) {
        formData.append('image', imageFile);
      }

      const res = await fetch('/api/campaigns', {
        method: 'POST',
        body: formData,
      });

      const data = (await res.json()) as { id: number; error?: string };
      if (!res.ok) throw new Error(data.error || 'Failed to create campaign.');

      // Campaign successfully created, go to review step
      router.push(`/campaigns/${data.id}/review`);
    } catch (err: unknown) {
      const errMsg = err instanceof Error ? err.message : 'Unknown error';
      setError(errMsg);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-zinc-950 text-zinc-100 font-sans p-6 md:p-12">
      <div className="max-w-3xl mx-auto space-y-8">
        
        {/* Back Button / Breadcrumb */}
        <div className="flex items-center justify-between border-b border-zinc-900 pb-5">
          <button
            onClick={() => router.push('/contacts')}
            className="flex items-center gap-2 text-sm text-zinc-400 hover:text-zinc-200 transition"
          >
            <ArrowLeft className="w-4 h-4" />
            Back to Contacts
          </button>
          
          <div className="flex items-center gap-1.5 text-xs text-zinc-500 font-medium">
            <span>Compose</span>
            <ChevronRight className="w-3.5 h-3.5" />
            <span className="text-zinc-300">Review</span>
            <ChevronRight className="w-3.5 h-3.5" />
            <span>Broadcast</span>
          </div>
        </div>

        {/* Heading */}
        <div>
          <h1 className="text-3xl font-extrabold tracking-tight bg-gradient-to-r from-emerald-400 to-teal-300 bg-clip-text text-transparent flex items-center gap-3">
            <Sparkles className="w-8 h-8 text-emerald-400 shrink-0" />
            Compose Broadcast Campaign
          </h1>
          <p className="text-zinc-400 mt-1">
            Specify Meta details and customize text fields to personalize individual messages.
          </p>
        </div>

        {/* Selection Badge Alert */}
        {selectedContactCount !== null ? (
          <div className="bg-emerald-500/10 border border-emerald-500/20 rounded-2xl p-4 flex items-start gap-3">
            <Layers className="w-5 h-5 text-emerald-400 shrink-0 mt-0.5" />
            <div>
              <h4 className="text-sm font-bold text-emerald-400">Target Recipients Locked</h4>
              <p className="text-xs text-emerald-500/80 mt-0.5 leading-relaxed">
                You have pre-selected <strong className="text-zinc-200">{selectedContactCount} contact(s)</strong> from the database to receive this broadcast. You can still modify individual recipients on the next review page before sending.
              </p>
            </div>
          </div>
        ) : (
          <div className="bg-zinc-900/50 border border-zinc-800/60 rounded-2xl p-4 flex items-start gap-3">
            <Info className="w-5 h-5 text-zinc-400 shrink-0 mt-0.5" />
            <div>
              <h4 className="text-sm font-semibold text-zinc-300">No Contacts Pre-Selected</h4>
              <p className="text-xs text-zinc-500 mt-0.5 leading-relaxed">
                No recipients were selected from the database. On the next review page, you will be able to search and pick recipients (all opted-in contacts will be selected by default).
              </p>
            </div>
          </div>
        )}

        {/* Main Composition Form */}
        <form onSubmit={handleSubmit} className="bg-zinc-900/40 border border-zinc-900 p-6 md:p-8 rounded-3xl shadow-2xl space-y-6">
          
          {/* Campaign Name */}
          <div>
            <label className="block text-xs font-bold text-zinc-400 uppercase tracking-widest mb-2">
              Campaign Identifier Name
            </label>
            <input
              type="text"
              placeholder="e.g. Summer Discount Promo 2026"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full bg-zinc-950 border border-zinc-800 rounded-xl px-4 py-3 text-sm text-zinc-100 placeholder-zinc-700 focus:outline-none focus:border-emerald-500 transition"
              required
            />
            <span className="text-[10px] text-zinc-600 mt-1.5 block">
              This name is internal to identify the campaign in your reports.
            </span>
          </div>

          {/* Meta Template Name */}
          <div>
            <label className="block text-xs font-bold text-zinc-400 uppercase tracking-widest mb-2">
              Meta Approved Template Name
            </label>
            <input
              type="text"
              placeholder="e.g. broadcast_offer_v1"
              value={templateName}
              onChange={(e) => setTemplateName(e.target.value)}
              className="w-full bg-zinc-950 border border-zinc-800 rounded-xl px-4 py-3 text-sm text-zinc-100 placeholder-zinc-700 focus:outline-none focus:border-emerald-500 font-mono transition"
              required
            />
            <span className="text-[10px] text-zinc-600 mt-1.5 block">
              Must match exactly with the template name approved in your Meta WhatsApp Manager portal.
            </span>
          </div>

          {/* Template Body Text parameter */}
          <div>
            <label className="block text-xs font-bold text-zinc-400 uppercase tracking-widest mb-2">
              Template Body Content (maps to <code className="text-emerald-400 font-mono font-bold">{"{{2}}"}</code>)
            </label>
            <textarea
              rows={4}
              placeholder="e.g. Use code SUMMER20 at checkout for a 20% discount on all active listings!"
              value={bodyText}
              onChange={(e) => setBodyText(e.target.value)}
              className="w-full bg-zinc-950 border border-zinc-800 rounded-xl px-4 py-3 text-sm text-zinc-100 placeholder-zinc-700 focus:outline-none focus:border-emerald-500 transition leading-relaxed"
              required
            />
            <div className="bg-zinc-950/60 rounded-xl p-3 border border-zinc-900 flex items-start gap-2.5 mt-2">
              <Info className="w-4 h-4 text-emerald-400 mt-0.5 shrink-0" />
              <p className="text-[10.5px] text-zinc-500 leading-normal">
                By default, this tool maps variable <code className="text-zinc-300 font-mono">{"{{1}}"}</code> to the contact&apos;s <strong className="text-zinc-400">Name</strong>. The text you enter above will map to variable <code className="text-zinc-300 font-mono">{"{{2}}"}</code> in the body parameters sent to Meta.
              </p>
            </div>
          </div>

          {/* Image Upload */}
          <div>
            <label className="block text-xs font-bold text-zinc-400 uppercase tracking-widest mb-2">
              Header Image Media (Optional)
            </label>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="border border-dashed border-zinc-800 bg-zinc-950 hover:bg-zinc-900/40 rounded-xl p-4 text-center cursor-pointer transition flex flex-col items-center justify-center gap-2 min-h-[140px]"
                   onClick={() => document.getElementById('image-uploader')?.click()}>
                <input
                  id="image-uploader"
                  type="file"
                  accept="image/*"
                  onChange={handleImageChange}
                  className="hidden"
                />
                <ImageIcon className="w-7 h-7 text-zinc-600" />
                <span className="text-xs text-zinc-400 font-medium">Select Image File</span>
                <span className="text-[10px] text-zinc-600">JPEG, PNG up to 5MB</span>
              </div>
              
              <div className="bg-zinc-950 border border-zinc-900 rounded-xl flex items-center justify-center overflow-hidden min-h-[140px]">
                {imagePreview ? (
                  <div className="relative w-full h-full min-h-[140px] flex items-center justify-center">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={imagePreview} alt="Header Preview" className="max-h-[130px] max-w-full object-contain rounded-lg p-2" />
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setImageFile(null);
                        setImagePreview(null);
                      }}
                      className="absolute top-2 right-2 p-1.5 bg-rose-500/10 hover:bg-rose-500 hover:text-zinc-950 text-rose-500 rounded-lg transition"
                    >
                      <X className="w-3.5 h-3.5 stroke-[3px]" />
                    </button>
                  </div>
                ) : (
                  <span className="text-xs text-zinc-700 italic">No image selected</span>
                )}
              </div>
            </div>
          </div>

          {/* Form Error */}
          {error && (
            <div className="text-rose-500 text-xs flex items-center gap-1.5 bg-rose-500/5 p-3.5 rounded-xl border border-rose-500/10">
              <X className="w-4 h-4 shrink-0 stroke-[3px]" />
              <span>{error}</span>
            </div>
          )}

          {/* Actions */}
          <div className="flex items-center justify-end gap-3 border-t border-zinc-900 pt-6">
            <button
              type="button"
              onClick={() => router.push('/contacts')}
              className="px-5 py-2.5 bg-zinc-900 hover:bg-zinc-800 text-zinc-300 rounded-xl text-sm font-bold border border-zinc-800 transition"
            >
              Cancel
            </button>
            
            <button
              type="submit"
              disabled={loading}
              className="flex items-center gap-2 px-6 py-2.5 bg-gradient-to-r from-emerald-500 to-teal-500 hover:from-emerald-400 hover:to-teal-400 text-zinc-950 font-bold rounded-xl text-sm shadow-[0_0_15px_rgba(16,185,129,0.2)] transition"
            >
              {loading ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin text-zinc-950" />
                  <span>Processing...</span>
                </>
              ) : (
                <>
                  <Send className="w-4 h-4 text-zinc-950 stroke-[2.5px]" />
                  <span>Continue to Review</span>
                </>
              )}
            </button>
          </div>

        </form>

      </div>
    </div>
  );
}
