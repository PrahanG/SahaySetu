"use client";

import { useEffect, useState } from "react";
import { api } from "@/lib/api";

export default function ProfilePage() {
    const [formData, setFormData] = useState({
        name: "",
        mission: "",
        location: "",
        sector: "",
        team_information: "",
        past_projects: "",
    });
    const [isLoading, setIsLoading] = useState(true);
    const [isSaving, setIsSaving] = useState(false);
    const [message, setMessage] = useState({ text: "", type: "" });

    useEffect(() => {
        async function loadData() {
            try {
                const org = await api.getOrganization();
                if (org) {
                    setFormData({
                        name: org.name || "",
                        mission: org.mission || "",
                        location: org.location || "",
                        sector: org.sector || "",
                        team_information: org.team_information || "",
                        past_projects: org.past_projects || "",
                    });
                }
            } catch (err) {
                // Maybe no org yet
            } finally {
                setIsLoading(false);
            }
        }
        loadData();
    }, []);

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setIsSaving(true);
        setMessage({ text: "", type: "" });

        try {
            await api.updateOrganization(formData);
            setMessage({ text: "Profile updated successfully. Your AI assistants are now using this data.", type: "success" });
        } catch (err: any) {
            setMessage({ text: err.message || "Failed to update profile", type: "error" });
        } finally {
            setIsSaving(false);
        }
    };

    if (isLoading) {
        return <div className="animate-pulse space-y-4">
            <div className="h-8 bg-slate-200 rounded w-1/4"></div>
            <div className="h-64 bg-slate-200 rounded"></div>
        </div>;
    }

    return (
        <div className="space-y-6 animate-in fade-in duration-500">
            <div>
                <h1 className="text-3xl font-bold tracking-tight text-slate-900">Organization Profile</h1>
                <p className="text-slate-500 mt-1">
                    This knowledge base powers your AI grant writer. The more detail you provide, the better your proposals will be.
                </p>
            </div>

            {message.text && (
                <div className={`p-4 rounded-lg border ${message.type === 'success' ? 'bg-emerald-50 border-emerald-200 text-emerald-700' : 'bg-red-50 border-red-200 text-red-700'}`}>
                    {message.text}
                </div>
            )}

            <form onSubmit={handleSubmit} className="bg-white rounded-xl border border-slate-200 overflow-hidden shadow-sm">
                <div className="p-6 md:p-8 space-y-6">
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                        <div className="md:col-span-2">
                            <label className="block text-sm font-medium text-slate-700 mb-1">Organization Name *</label>
                            <input
                                type="text"
                                required
                                className="w-full px-4 py-2 rounded-lg border border-slate-300 focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none transition-all"
                                value={formData.name}
                                onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                            />
                        </div>

                        <div>
                            <label className="block text-sm font-medium text-slate-700 mb-1">Sector / Industry</label>
                            <input
                                type="text"
                                placeholder="e.g. Healthcare, Education, Climate Tech"
                                className="w-full px-4 py-2 rounded-lg border border-slate-300 focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none transition-all"
                                value={formData.sector}
                                onChange={(e) => setFormData({ ...formData, sector: e.target.value })}
                            />
                        </div>

                        <div>
                            <label className="block text-sm font-medium text-slate-700 mb-1">Location</label>
                            <input
                                type="text"
                                placeholder="City, State, Country"
                                className="w-full px-4 py-2 rounded-lg border border-slate-300 focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none transition-all"
                                value={formData.location}
                                onChange={(e) => setFormData({ ...formData, location: e.target.value })}
                            />
                        </div>

                        <div className="md:col-span-2">
                            <label className="block text-sm font-medium text-slate-700 mb-1">Mission Statement</label>
                            <textarea
                                rows={4}
                                className="w-full px-4 py-2 rounded-lg border border-slate-300 focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none transition-all resize-none"
                                placeholder="What is your organization's core mission?"
                                value={formData.mission}
                                onChange={(e) => setFormData({ ...formData, mission: e.target.value })}
                            />
                        </div>

                        <div className="md:col-span-2">
                            <label className="block text-sm font-medium text-slate-700 mb-1">Team Information & Bios</label>
                            <textarea
                                rows={4}
                                className="w-full px-4 py-2 rounded-lg border border-slate-300 focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none transition-all resize-none"
                                placeholder="Describe key team members, their roles, and expertise."
                                value={formData.team_information}
                                onChange={(e) => setFormData({ ...formData, team_information: e.target.value })}
                            />
                        </div>

                        <div className="md:col-span-2">
                            <label className="block text-sm font-medium text-slate-700 mb-1">Past Projects & Impact</label>
                            <textarea
                                rows={5}
                                className="w-full px-4 py-2 rounded-lg border border-slate-300 focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none transition-all resize-none"
                                placeholder="Detail past successes, metrics, and case studies."
                                value={formData.past_projects}
                                onChange={(e) => setFormData({ ...formData, past_projects: e.target.value })}
                            />
                        </div>
                    </div>
                </div>

                <div className="bg-slate-50 border-t border-slate-200 p-6 flex justify-end">
                    <button
                        type="submit"
                        disabled={isSaving}
                        className="py-2.5 px-6 bg-blue-600 hover:bg-blue-700 text-white rounded-lg font-medium shadow-sm transition-all focus:ring-2 focus:ring-offset-2 focus:ring-blue-500 disabled:opacity-70 flex items-center gap-2"
                    >
                        {isSaving ? "Saving Knowledge Base..." : "Save to Knowledge Base"}
                    </button>
                </div>
            </form>
        </div>
    );
}
