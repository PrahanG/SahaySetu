"use client";

import { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { api } from "@/lib/api";

type OverviewData = {
    summary: string;
    eligibility_list: string;
};

export default function GrantOverviewPage() {
    const params = useParams();
    const router = useRouter();
    const id = params.id as string;

    const [grant, setGrant] = useState<any>(null);
    const [overview, setOverview] = useState<OverviewData | null>(null);
    const [isLoading, setIsLoading] = useState(true);
    const [isGenerating, setIsGenerating] = useState(true);

    useEffect(() => {
        if (!id) return;

        async function loadData() {
            try {
                // Fetch the core grant details instantly
                const grantData = await api.getGrant(id);
                setGrant(grantData);
                setIsLoading(false);

                // Fetch the AI overview (which might take a few seconds)
                const overviewData = await api.getGrantOverview(id);
                setOverview(overviewData);
            } catch (err) {
                console.error("Failed to fetch grant data", err);
            } finally {
                setIsGenerating(false);
            }
        }

        loadData();
    }, [id]);

    if (isLoading) {
        return (
            <div className="flex h-full items-center justify-center bg-slate-50">
                <div className="flex flex-col items-center justify-center gap-3">
                    <div className="w-8 h-8 border-4 border-blue-500/20 border-t-blue-500 rounded-full animate-spin"></div>
                    <p className="text-sm font-medium text-slate-500">Loading grant details...</p>
                </div>
            </div>
        );
    }

    if (!grant) {
        return (
            <div className="p-8">
                <button onClick={() => router.back()} className="text-blue-600 hover:text-blue-800 flex items-center gap-2 font-medium mb-6">
                    <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 19l-7-7m0 0l7-7m-7 7h18" /></svg>
                    Back to Discovery
                </button>
                <div className="bg-red-50 text-red-500 p-4 rounded-lg font-medium">Grant not found.</div>
            </div>
        );
    }

    return (
        <div className="flex flex-col h-full bg-slate-50 overflow-hidden">
            {/* Header Area */}
            <header className="bg-white border-b border-slate-200 py-6 px-8 flex-shrink-0">
                <div className="max-w-4xl mx-auto flex flex-col gap-4">
                    <button onClick={() => router.back()} className="text-slate-500 hover:text-slate-800 transition-colors flex items-center gap-1.5 font-medium text-sm w-fit">
                        <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 19l-7-7m0 0l7-7m-7 7h18" /></svg>
                        Back to Discovery
                    </button>
                    <div>
                        <div className="flex items-center gap-2 mb-2">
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
                        <h1 className="text-2xl font-bold text-slate-900 leading-tight">
                            {grant.title}
                        </h1>
                    </div>
                </div>
            </header>

            {/* Content Area */}
            <main className="flex-1 overflow-y-auto p-4 md:p-8">
                <div className="max-w-4xl mx-auto space-y-6">

                    {/* Abstract */}
                    <section className="bg-white rounded-xl border border-slate-200 p-6 shadow-sm">
                        <h2 className="text-sm font-bold text-slate-400 uppercase tracking-wider mb-3">Original Abstract</h2>
                        <p className="text-slate-700 leading-relaxed text-sm">
                            {grant.description || "No description provided."}
                        </p>
                    </section>

                    {/* AI Overview Area */}
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6">

                        {/* Executive Summary */}
                        <section className="bg-gradient-to-br from-blue-50 to-indigo-50 border border-blue-100 rounded-xl p-6 shadow-sm flex flex-col">
                            <div className="flex items-center gap-2 mb-4">
                                <div className="p-1.5 bg-blue-500 rounded-md text-white">
                                    <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 10V3L4 14h7v7l9-11h-7z" /></svg>
                                </div>
                                <h2 className="text-lg font-bold text-slate-900">AI Executive Summary</h2>
                            </div>

                            <div className="flex-1">
                                {isGenerating ? (
                                    <div className="flex items-center gap-3 text-blue-600 h-full">
                                        <div className="w-5 h-5 border-2 border-blue-600/30 border-t-blue-600 rounded-full animate-spin"></div>
                                        <span className="text-sm font-medium">Synthesizing overview...</span>
                                    </div>
                                ) : (
                                    <p className="text-slate-800 leading-relaxed font-medium">
                                        {overview?.summary}
                                    </p>
                                )}
                            </div>
                        </section>

                        {/* Eligibility Checklist */}
                        <section className="bg-white rounded-xl border border-slate-200 p-6 shadow-sm flex flex-col">
                            <div className="flex items-center gap-2 mb-4">
                                <div className="p-1.5 bg-emerald-500 rounded-md text-white">
                                    <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" /></svg>
                                </div>
                                <h2 className="text-lg font-bold text-slate-900">Eligibility Criteria</h2>
                            </div>

                            <div className="flex-1">
                                {isGenerating ? (
                                    <div className="flex items-center gap-3 text-emerald-600 h-full">
                                        <div className="w-5 h-5 border-2 border-emerald-600/30 border-t-emerald-600 rounded-full animate-spin"></div>
                                        <span className="text-sm font-medium">Extracting rules...</span>
                                    </div>
                                ) : (
                                    <div className="prose prose-sm prose-emerald max-w-none text-slate-700">
                                        <div dangerouslySetInnerHTML={{ __html: overview?.eligibility_list.replace(/\n/g, '<br/>') || '' }} />
                                    </div>
                                )}
                            </div>
                        </section>

                    </div>
                </div>
            </main>
        </div>
    );
}
