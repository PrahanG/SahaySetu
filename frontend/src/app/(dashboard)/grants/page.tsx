"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { api } from "@/lib/api";

export default function GrantsPage() {
    const router = useRouter();
    const [grants, setGrants] = useState<any[]>([]);
    const [isLoading, setIsLoading] = useState(true);
    const [draftingId, setDraftingId] = useState<number | null>(null);

    // Filter State
    const [searchKeyword, setSearchKeyword] = useState("");
    const [minAmount, setMinAmount] = useState<number | "">("");
    const [maxAmount, setMaxAmount] = useState<number | "">("");
    const [isDiscovering, setIsDiscovering] = useState(false);

    useEffect(() => {
        const timeoutId = setTimeout(async () => {
            setIsLoading(true);
            try {
                const min = minAmount === "" ? 0 : Number(minAmount);
                const max = maxAmount === "" ? 0 : Number(maxAmount);
                const savedGrants = await api.getGrants(min, max);

                // Deduplicate by Firestore document ID
                const seen = new Set<string>();
                const deduped = savedGrants.filter((g: any) => {
                    if (seen.has(g.id)) return false;
                    seen.add(g.id);
                    return true;
                });

                if (searchKeyword.trim() !== "") {
                    const kw = searchKeyword.toLowerCase();
                    const filtered = deduped.filter((g: any) =>
                        g.title.toLowerCase().includes(kw) ||
                        (g.description && g.description.toLowerCase().includes(kw))
                    );
                    setGrants(filtered);
                } else {
                    setGrants(deduped);
                }
            } catch (err) {
                console.error("Failed to fetch matching grants from database.", err);
            } finally {
                setIsLoading(false);
            }
        }, 300); // 300ms debounce

        return () => clearTimeout(timeoutId);
    }, [searchKeyword, minAmount, maxAmount]);

    const handleDraftProposal = async (grantId: number) => {
        setDraftingId(grantId);
        try {
            const app = await api.createApplication({ grant_id: grantId });
            router.push(`/applications/${app.id}`);
        } catch (err) {
            console.error(err);
            alert("Failed to create application draft.");
        } finally {
            setDraftingId(null);
        }
    };

    const handleDiscover = async () => {
        setIsDiscovering(true);
        try {
            const min = minAmount === "" ? 0 : Number(minAmount);
            const max = maxAmount === "" ? 0 : Number(maxAmount);

            const newGrants = await api.discoverGrants(searchKeyword, min, max);

            // Deduplicate by Firestore document ID
            const seen = new Set<string>();
            const deduped = newGrants.filter((g: any) => {
                if (seen.has(g.id)) return false;
                seen.add(g.id);
                return true;
            });
            setGrants(deduped);

            if (newGrants.length > 0) {
                alert(`Discovered ${newGrants.length} highly-relevant grants!`);
            } else {
                alert("No new grants found matching these exact criteria.");
            }
        } catch (err) {
            console.error(err);
            alert("Failed to fetch live grants from API");
        } finally {
            setIsDiscovering(false);
        }
    };

    return (
        <div className="h-full flex flex-col md:flex-row gap-8 animate-in fade-in duration-500 w-full">

            {/* Left Sidebar Filters (Grantable Inspired) */}
            <aside className="w-full md:w-72 shrink-0 space-y-6">
                <div>
                    <h2 className="text-xl font-bold text-slate-900 tracking-tight">Grant Search</h2>
                    <p className="text-sm text-slate-500 mt-1">Discover active opportunities</p>
                </div>

                <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-5 space-y-6">
                    {/* Keyword Filter */}
                    <div className="space-y-2">
                        <label className="text-xs font-semibold text-slate-700 uppercase tracking-wider">Keywords</label>
                        <div className="relative">
                            <svg className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
                            </svg>
                            <input
                                type="text"
                                value={searchKeyword}
                                onChange={(e) => setSearchKeyword(e.target.value)}
                                placeholder="Enter the Keyword"
                                className="w-full pl-9 pr-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-sm focus:bg-white focus:ring-2 focus:ring-blue-500 outline-none transition-colors"
                            />
                        </div>
                    </div>

                    {/* Funding Amount Filter */}
                    <div className="space-y-3">
                        <label className="text-xs font-semibold text-slate-700 uppercase tracking-wider">Estimated Funding</label>
                        <div className="flex items-center gap-2">
                            <div className="relative flex-1">
                                <span className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 text-sm">$</span>
                                <input
                                    type="number"
                                    value={minAmount}
                                    onChange={(e) => setMinAmount(e.target.value ? Number(e.target.value) : "")}
                                    placeholder="Min"
                                    className="w-full pl-7 pr-2 py-2 bg-slate-50 border border-slate-200 rounded-lg text-sm focus:bg-white focus:ring-2 focus:ring-blue-500 outline-none transition-colors"
                                />
                            </div>
                            <span className="text-slate-400">-</span>
                            <div className="relative flex-1">
                                <span className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 text-sm">$</span>
                                <input
                                    type="number"
                                    value={maxAmount}
                                    onChange={(e) => setMaxAmount(e.target.value ? Number(e.target.value) : "")}
                                    placeholder="Max"
                                    className="w-full pl-7 pr-2 py-2 bg-slate-50 border border-slate-200 rounded-lg text-sm focus:bg-white focus:ring-2 focus:ring-blue-500 outline-none transition-colors"
                                />
                            </div>
                        </div>
                    </div>

                    {/* Action Button */}
                    <button
                        onClick={handleDiscover}
                        disabled={isDiscovering || !searchKeyword}
                        className="w-full flex items-center justify-center gap-2 bg-blue-600 hover:bg-blue-700 text-white py-2.5 rounded-lg font-medium text-sm transition-all disabled:opacity-50 disabled:cursor-not-allowed shadow-sm"
                    >
                        {isDiscovering ? (
                            <>
                                <div className="w-4 h-4 border-2 border-white/20 border-t-white rounded-full animate-spin"></div>
                                Running semantic search...
                            </>
                        ) : (
                            "Discover Grants"
                        )}
                    </button>
                </div>

                {/* Status visual filters to mimic Grantable's clean UI checkboxes */}
                <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-5 space-y-4">
                    <label className="text-xs font-semibold text-slate-700 uppercase tracking-wider">Opportunity Types</label>
                    <div className="space-y-2">
                        {["Federal (Grants.gov)", "NSF Awards", "Foundation / Private"].map(type => (
                            <label key={type} className="flex items-center gap-2 group cursor-pointer">
                                <input type="checkbox" defaultChecked className="rounded text-blue-600 focus:ring-blue-500 border-slate-300 w-4 h-4 cursor-pointer" />
                                <span className="text-sm text-slate-600 group-hover:text-slate-900 transition-colors">{type}</span>
                            </label>
                        ))}
                    </div>
                </div>
            </aside>

            {/* Main Content Pane */}
            <main className="flex-1 space-y-6">

                <div className="flex items-center justify-between border-b border-slate-200 pb-4">
                    <h3 className="text-lg font-medium text-slate-800">Showing {grants.length} matches</h3>
                    <div className="flex items-center gap-2 text-sm text-slate-500">
                        <span>Sort by:</span>
                        <select className="bg-transparent font-medium text-slate-900 outline-none cursor-pointer">
                            <option>Relevance (Semantic)</option>
                            <option>Deadline</option>
                            <option>Funding Amount</option>
                        </select>
                    </div>
                </div>

                {isLoading ? (
                    <div className="space-y-4 animate-pulse">
                        {[1, 2, 3].map(i => (
                            <div key={i} className="bg-white border border-slate-200 rounded-xl p-6 h-40"></div>
                        ))}
                    </div>
                ) : grants.length === 0 ? (
                    <div className="text-center py-20 bg-slate-50 rounded-xl border-2 border-dashed border-slate-200">
                        <div className="w-16 h-16 bg-blue-50 text-blue-500 rounded-full flex items-center justify-center mx-auto mb-4">
                            <svg className="w-8 h-8" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M19 11H5m14 0a2 2 0 012 2v6a2 2 0 01-2 2H5a2 2 0 01-2-2v-6a2 2 0 012-2m14 0V9a2 2 0 00-2-2M5 11V9a2 2 0 012-2m0 0V5a2 2 0 012-2h6a2 2 0 012 2v2M7 7h10" />
                            </svg>
                        </div>
                        <h4 className="text-lg font-semibold text-slate-900 mb-1">No grants mapped yet</h4>
                        <p className="text-sm text-slate-500 max-w-md mx-auto">Use the discovery tools on the left to find open opportunities that conceptually match your organization&apos;s mission.</p>
                    </div>
                ) : (
                    <div className="space-y-4">
                        {grants.map((grant) => (
                            <div key={grant.id} className="group bg-white rounded-xl border border-slate-200 p-6 hover:shadow-md hover:border-blue-200 transition-all duration-200">
                                <div className="flex flex-col md:flex-row md:items-start justify-between gap-6">

                                    {/* Grant Details */}
                                    <div className="flex-1 space-y-3">

                                        {/* Tags Row */}
                                        <div className="flex items-center gap-2 flex-wrap">
                                            {grant.match_score > 85 ? (
                                                <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-[11px] font-semibold bg-emerald-50 text-emerald-700 border border-emerald-100 uppercase tracking-wide">
                                                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-500"></span> 95%+ Match
                                                </span>
                                            ) : (
                                                <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-[11px] font-semibold bg-blue-50 text-blue-700 border border-blue-100 uppercase tracking-wide">
                                                    Semantic Match
                                                </span>
                                            )}

                                            {grant.source_url?.includes('nsf.gov') ? (
                                                <span className="inline-flex items-center px-2.5 py-1 rounded-md text-[11px] font-semibold bg-slate-100 text-slate-600 border border-slate-200 uppercase tracking-wide">
                                                    NSF Award
                                                </span>
                                            ) : (
                                                <span className="inline-flex items-center px-2.5 py-1 rounded-md text-[11px] font-semibold bg-slate-100 text-slate-600 border border-slate-200 uppercase tracking-wide">
                                                    Federal Grant
                                                </span>
                                            )}
                                        </div>

                                        {/* Title */}
                                        <div>
                                            <h3 className="text-xl font-bold text-slate-900 leading-tight group-hover:text-blue-700 transition-colors">
                                                {grant.title}
                                            </h3>
                                            <div className="flex items-center gap-4 mt-2 text-sm text-slate-500 flex-wrap">
                                                {grant.amount > 0 ? (
                                                    <span className="flex items-center gap-1.5 font-bold text-emerald-700 bg-emerald-50 border border-emerald-100 px-2.5 py-0.5 rounded-md shadow-sm">
                                                        <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1M21 12a9 9 0 11-18 0 9 9 0 0118 0z" /></svg>
                                                        ${grant.amount.toLocaleString()}
                                                    </span>
                                                ) : (
                                                    <span className="flex items-center gap-1.5 font-medium text-slate-500 bg-slate-100 border border-slate-200 px-2.5 py-0.5 rounded-md shadow-sm">
                                                        <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1M21 12a9 9 0 11-18 0 9 9 0 0118 0z" /></svg>
                                                        Amount TBD
                                                    </span>
                                                )}
                                                {grant.deadline ? (
                                                    <span className="flex items-center gap-1.5 font-medium text-slate-700">
                                                        <svg className="w-4 h-4 text-slate-400" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" /></svg>
                                                        Due {new Date(grant.deadline).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' })}
                                                    </span>
                                                ) : (
                                                    <span className="flex items-center gap-1.5">
                                                        <svg className="w-4 h-4 text-slate-400" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" /></svg>
                                                        Rolling Deadline
                                                    </span>
                                                )}

                                                <span className="flex items-center gap-1.5">
                                                    <svg className="w-4 h-4 text-slate-400" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 13.255A23.931 23.931 0 0112 15c-3.183 0-6.22-.62-9-1.745M16 6V4a2 2 0 00-2-2h-4a2 2 0 00-2 2v2m4 6h.01M5 20h14a2 2 0 002-2V8a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" /></svg>
                                                    View Guidelines
                                                </span>
                                            </div>
                                        </div>

                                        {/* Description */}
                                        <p className="text-sm text-slate-600 leading-relaxed line-clamp-2 pr-4">
                                            {grant.description || "No abstract available for this opportunity."}
                                        </p>
                                    </div>

                                    {/* Action Column */}
                                    <div className="shrink-0 flex md:flex-col md:items-end justify-between items-center w-full md:w-auto mt-4 md:mt-0 pt-4 md:pt-0 border-t md:border-t-0 border-slate-100">
                                        <div className="flex flex-col gap-2 w-full md:w-auto">
                                            <button
                                                onClick={() => router.push(`/grants/${grant.id}`)}
                                                className="w-full md:w-auto px-5 py-2.5 bg-blue-50 hover:bg-blue-100 text-blue-700 font-medium text-sm rounded-lg shadow-sm transition-all flex items-center justify-center gap-2"
                                            >
                                                <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" /></svg>
                                                AI Overview
                                            </button>
                                            <button
                                                onClick={() => handleDraftProposal(grant.id)}
                                                disabled={draftingId === grant.id}
                                                className="w-full md:w-auto px-5 py-2.5 bg-slate-900 hover:bg-slate-800 text-white font-medium text-sm rounded-lg shadow-sm transition-all disabled:opacity-75 flex items-center justify-center gap-2"
                                            >
                                                {draftingId === grant.id ? (
                                                    <>
                                                        <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin"></div>
                                                        Drafting...
                                                    </>
                                                ) : (
                                                    <>
                                                        <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" /></svg>
                                                        Write Proposal
                                                    </>
                                                )}
                                            </button>
                                        </div>

                                        {grant.source_url && (
                                            <a
                                                href={grant.source_url}
                                                target="_blank"
                                                rel="noreferrer"
                                                className="hidden md:flex mt-3 items-center gap-1.5 text-xs font-semibold text-slate-500 hover:text-blue-600 transition-colors uppercase tracking-wider"
                                            >
                                                Source Link
                                                <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 6H6a2 2 0 00-2 2v10a2 2 0 002 2h10a2 2 0 002-2v-4M14 4h6m0 0v6m0-6L10 14" /></svg>
                                            </a>
                                        )}
                                    </div>

                                </div>
                            </div>
                        ))}
                    </div>
                )}
            </main>
        </div>
    );
}
