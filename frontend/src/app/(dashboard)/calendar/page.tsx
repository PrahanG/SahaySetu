"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { api } from "@/lib/api";

interface Application {
    id: number;
    status: string;
    created_at: string;
    grant?: {
        title: string;
        deadline: string | null;
        source_url: string | null;
    };
}

export default function CalendarPage() {
    const [applications, setApplications] = useState<Application[]>([]);
    const [isLoading, setIsLoading] = useState(true);

    useEffect(() => {
        async function loadApps() {
            try {
                const data = await api.getApplications();
                setApplications(data);
            } catch (err) {
                console.error("Failed to fetch applications for calendar", err);
            } finally {
                setIsLoading(false);
            }
        }
        loadApps();
    }, []);

    if (isLoading) {
        return <div className="space-y-4 animate-pulse"><div className="h-8 bg-slate-200 rounded w-1/4"></div><div className="h-64 bg-slate-200 rounded"></div></div>;
    }

    // Filter apps that have a deadline, and sort them chronologically
    const appsWithDeadlines = applications
        .filter(app => app.grant?.deadline)
        .sort((a, b) => new Date(a.grant!.deadline!).getTime() - new Date(b.grant!.deadline!).getTime());

    const appsRolling = applications.filter(app => !app.grant?.deadline);

    return (
        <div className="space-y-8 h-full animate-in fade-in duration-500">
            <div>
                <h1 className="text-3xl font-bold tracking-tight text-slate-900">Deadline Calendar</h1>
                <p className="text-slate-500 mt-1">Track upcoming grant submission deadlines for your active applications.</p>
            </div>

            {applications.length === 0 ? (
                <div className="text-center py-16 bg-white rounded-xl border-2 border-dashed border-slate-200">
                    <div className="w-16 h-16 bg-blue-50 text-blue-500 rounded-full flex items-center justify-center mx-auto mb-4">
                        <svg className="w-8 h-8" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
                        </svg>
                    </div>
                    <h3 className="text-lg font-semibold text-slate-900">No upcoming deadlines</h3>
                    <p className="text-slate-500 mt-1">Start tracking grants to see their deadlines here.</p>
                    <Link href="/grants" className="mt-4 inline-block px-5 py-2.5 bg-blue-600 hover:bg-blue-700 text-white rounded-lg font-medium transition-colors shadow-sm">
                        Find Grants
                    </Link>
                </div>
            ) : (
                <div className="grid gap-8 md:grid-cols-3 items-start">

                    {/* Fixed Deadlines Section */}
                    <div className="md:col-span-2 space-y-4">
                        <h2 className="text-lg font-bold text-slate-800 flex items-center gap-2 border-b border-slate-200 pb-2">
                            <svg className="w-5 h-5 text-slate-400" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" /></svg>
                            Upcoming Firm Deadlines
                        </h2>

                        {appsWithDeadlines.length === 0 ? (
                            <p className="text-slate-500 text-sm italic p-4 bg-slate-50 rounded-lg border border-slate-100">No firm deadlines to display.</p>
                        ) : (
                            <div className="relative border-l-2 border-blue-100 ml-3 md:ml-4 space-y-6 pb-4">
                                {appsWithDeadlines.map((app) => {
                                    const deadlineDate = new Date(app.grant!.deadline!);
                                    const isPast = deadlineDate.getTime() < new Date().getTime();
                                    const isNear = !isPast && (deadlineDate.getTime() - new Date().getTime()) < (14 * 24 * 60 * 60 * 1000); // 14 days

                                    return (
                                        <div key={app.id} className="relative pl-6 sm:pl-8 group">
                                            {/* Timeline Node */}
                                            <div className={`absolute -left-[9px] top-1.5 w-4 h-4 rounded-full border-2 border-white shadow-sm transition-colors ${isPast ? 'bg-slate-300' : isNear ? 'bg-red-500 animate-pulse' : 'bg-blue-500 group-hover:bg-blue-600'
                                                }`}></div>

                                            <div className={`bg-white p-5 rounded-xl border shadow-sm transition-all ${isPast ? 'opacity-60 border-slate-200' : isNear ? 'border-red-200 hover:border-red-300 hover:shadow-md' : 'border-slate-200 hover:border-blue-200 hover:shadow-md'
                                                }`}>
                                                <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
                                                    <div>
                                                        <div className="flex items-center gap-2 mb-1.5">
                                                            <span className={`text-sm font-bold tracking-tight ${isPast ? 'text-slate-500' : isNear ? 'text-red-600' : 'text-blue-700'}`}>
                                                                {deadlineDate.toLocaleDateString(undefined, { weekday: 'short', month: 'long', day: 'numeric', year: 'numeric' })}
                                                            </span>
                                                            {isNear && <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-red-100 text-red-700 uppercase tracking-widest">Urgent</span>}
                                                        </div>
                                                        <h3 className="font-semibold text-slate-900 text-lg leading-tight mb-1">{app.grant?.title}</h3>
                                                        <div className="flex flex-col gap-1 text-xs font-medium text-slate-500 mb-3">
                                                            <span className="uppercase tracking-wider">Status: {app.status}</span>
                                                            <span className="flex items-center gap-1">
                                                                <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" /></svg>
                                                                Started: {new Date(app.created_at).toLocaleDateString(undefined, { month: 'long', day: 'numeric', year: 'numeric' })}
                                                            </span>
                                                        </div>
                                                    </div>

                                                    <Link
                                                        href={`/applications/${app.id}`}
                                                        className="shrink-0 px-4 py-2 bg-slate-50 hover:bg-slate-100 text-slate-700 border border-slate-200 rounded-lg text-sm font-medium transition-colors text-center"
                                                    >
                                                        Review App
                                                    </Link>
                                                </div>
                                            </div>
                                        </div>
                                    );
                                })}
                            </div>
                        )}
                    </div>

                    {/* Rolling Deadlines Sidebar */}
                    <div className="space-y-4">
                        <h2 className="text-lg font-bold text-slate-800 flex items-center gap-2 border-b border-slate-200 pb-2">
                            <svg className="w-5 h-5 text-slate-400" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" /></svg>
                            Rolling / TBD
                        </h2>

                        <div className="bg-slate-50 rounded-xl border border-slate-200 p-4 space-y-3">
                            {appsRolling.length === 0 ? (
                                <p className="text-sm text-slate-500 italic text-center py-2">No rolling grants active.</p>
                            ) : (
                                appsRolling.map(app => (
                                    <div key={app.id} className="bg-white p-3 rounded-lg border border-slate-200 shadow-sm">
                                        <h4 className="font-medium text-sm text-slate-800 line-clamp-2 mb-2">{app.grant?.title}</h4>
                                        <div className="flex justify-between items-center text-xs">
                                            <span className="text-slate-500 font-medium">{app.status.toUpperCase()}</span>
                                            <span className="text-slate-400">Started {new Date(app.created_at).toLocaleDateString()}</span>
                                            <Link href={`/applications/${app.id}`} className="text-blue-600 hover:text-blue-800 font-medium ml-2">Edit</Link>
                                        </div>
                                    </div>
                                ))
                            )}
                        </div>
                    </div>

                </div>
            )}
        </div>
    );
}
