"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { api } from "@/lib/api";

type ApplicationStatus = "researching" | "drafting" | "review" | "submitted" | "awarded" | "rejected";

interface Application {
    id: number;
    status: ApplicationStatus | string;
    created_at: string;
    grant?: { title: string, deadline?: string };
}

export default function ApplicationsTrackerPage() {
    const [applications, setApplications] = useState<Application[]>([]);
    const [isLoading, setIsLoading] = useState(true);

    const COLUMNS: { id: ApplicationStatus, label: string, color: string }[] = [
        { id: "researching", label: "Researching", color: "bg-slate-100" },
        { id: "drafting", label: "Drafting", color: "bg-blue-50" },
        { id: "review", label: "In Review", color: "bg-indigo-50" },
        { id: "submitted", label: "Submitted", color: "bg-amber-50" },
        { id: "awarded", label: "Awarded", color: "bg-emerald-50" },
    ];

    useEffect(() => {
        loadApps();
    }, []);

    async function loadApps() {
        try {
            const data = await api.getApplications();
            // Map legacy 'draft' to 'drafting'
            const mapped = data.map((a: any) => ({
                ...a,
                status: a.status === 'draft' ? 'drafting' : a.status
            }));
            setApplications(mapped);
        } catch (err) {
            setApplications([]);
        } finally {
            setIsLoading(false);
        }
    }

    const handleDragStart = (e: React.DragEvent, appId: number) => {
        e.dataTransfer.setData("applicationId", appId.toString());
    };

    const handleDragOver = (e: React.DragEvent) => {
        e.preventDefault(); // necessary to allow dropping
    };

    const handleDrop = async (e: React.DragEvent, newStatus: ApplicationStatus) => {
        e.preventDefault();
        const appId = parseInt(e.dataTransfer.getData("applicationId"));
        if (!appId) return;

        // Optimistic UI update
        const originalApps = [...applications];
        setApplications(apps => apps.map(app =>
            app.id === appId ? { ...app, status: newStatus } : app
        ));

        try {
            // Send update to backend
            await api.updateApplication(appId, { status: newStatus });
        } catch (error) {
            console.error("Failed to update status", error);
            // Revert on failure
            setApplications(originalApps);
            alert("Failed to update application status.");
        }
    };

    if (isLoading) {
        return (
            <div className="space-y-4 animate-pulse">
                <div className="h-8 bg-slate-200 rounded w-1/4"></div>
                <div className="flex gap-4">
                    {[1, 2, 3, 4].map(i => <div key={i} className="flex-1 h-96 bg-slate-100 rounded-xl"></div>)}
                </div>
            </div>
        );
    }

    return (
        <div className="h-full flex flex-col space-y-6 animate-in fade-in duration-500">
            <div className="flex items-center justify-between">
                <div>
                    <h1 className="text-3xl font-bold tracking-tight text-slate-900">Application Tracker</h1>
                    <p className="text-slate-500 mt-1">Drag and drop applications across stages to manage your grant pipeline.</p>
                </div>
                <Link
                    href="/grants"
                    className="bg-slate-900 hover:bg-slate-800 text-white px-5 py-2.5 rounded-lg text-sm font-medium shadow-sm transition-colors"
                >
                    Find New Grants
                </Link>
            </div>

            {/* Kanban Board Container */}
            <div className="flex-1 flex gap-6 overflow-x-auto pb-4">
                {COLUMNS.map(column => {
                    const columnApps = applications.filter(a => a.status === column.id);

                    return (
                        <div
                            key={column.id}
                            className={`flex flex-col flex-shrink-0 w-80 rounded-xl p-4 border border-slate-200 ${column.color}`}
                            onDragOver={handleDragOver}
                            onDrop={(e) => handleDrop(e, column.id)}
                        >
                            <div className="flex items-center justify-between mb-4">
                                <h3 className="font-semibold text-slate-800 tracking-tight">{column.label}</h3>
                                <div className="text-xs font-bold text-slate-500 bg-white shadow-sm px-2 py-0.5 rounded-md border border-slate-200">
                                    {columnApps.length}
                                </div>
                            </div>

                            <div className="flex flex-col gap-3 min-h-[50px]">
                                {columnApps.map(app => (
                                    <div
                                        key={app.id}
                                        draggable
                                        onDragStart={(e) => handleDragStart(e, app.id)}
                                        className="bg-white p-4 rounded-lg shadow-sm border border-slate-200 hover:border-blue-400 hover:shadow-md cursor-grab active:cursor-grabbing transition-all group"
                                    >
                                        <div className="flex justify-between items-start mb-2">
                                            <span className="text-xs font-medium text-slate-400 uppercase tracking-wider">APP-{app.id}</span>
                                            <Link
                                                href={`/applications/${app.id}`}
                                                className="text-slate-400 hover:text-blue-600 transition-colors opacity-0 group-hover:opacity-100"
                                                title="Open Application"
                                            >
                                                <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 6H6a2 2 0 00-2 2v10a2 2 0 002 2h10a2 2 0 002-2v-4M14 4h6m0 0v6m0-6L10 14" /></svg>
                                            </Link>
                                        </div>
                                        <h4 className="font-semibold text-slate-900 leading-snug mb-3">
                                            {app.grant?.title || "Untitled Application"}
                                        </h4>
                                        <div className="flex items-center justify-between text-xs text-slate-500">
                                            <span className="flex items-center gap-1">
                                                <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" /></svg>
                                                {app.grant?.deadline ? new Date(app.grant.deadline).toLocaleDateString(undefined, { month: 'short', day: 'numeric' }) : 'Rolling'}
                                            </span>
                                            {column.id === 'drafting' && (
                                                <span className="flex items-center gap-1 text-slate-400">
                                                    <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" /></svg>
                                                </span>
                                            )}
                                        </div>
                                    </div>
                                ))}
                                {columnApps.length === 0 && (
                                    <div className="flex-1 rounded-lg border-2 border-dashed border-slate-300 bg-slate-50/50 flex flex-col items-center justify-center p-6 text-center text-slate-400 min-h-[100px]">
                                        <p className="text-xs font-medium">Drop here</p>
                                    </div>
                                )}
                            </div>
                        </div>
                    );
                })}
            </div>

        </div>
    );
}
