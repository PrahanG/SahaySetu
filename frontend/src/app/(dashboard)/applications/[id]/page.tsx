"use client";

import { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { api } from "@/lib/api";

type TaskStatus = "todo" | "in_progress" | "done";

interface TrackerTask {
    id: number;
    title: string;
    description?: string;
    status: TaskStatus;
    due_date?: string;
}

export default function ApplicationEditorPage() {
    const { id } = useParams();
    const router = useRouter();

    const [app, setApp] = useState<any>(null);
    const [tasks, setTasks] = useState<TrackerTask[]>([]);
    const [formData, setFormData] = useState({
        project_description: "",
        impact_statement: "",
        problem_statement: "",
        implementation_plan: "",
        budget_justification: "",
    });

    // UI states
    const [isLoading, setIsLoading] = useState(true);
    const [isSaving, setIsSaving] = useState(false);
    const [message, setMessage] = useState({ text: "", type: "" });
    const [newTaskTitle, setNewTaskTitle] = useState("");

    useEffect(() => {
        async function loadData() {
            try {
                const [appData, taskData] = await Promise.all([
                    api.getApplication(id as string),
                    api.getTasks(id as string)
                ]);

                setApp(appData);
                setFormData({
                    project_description: appData.project_description || "",
                    impact_statement: appData.impact_statement || "",
                    problem_statement: appData.problem_statement || "",
                    implementation_plan: appData.implementation_plan || "",
                    budget_justification: appData.budget_justification || "",
                });

                setTasks(taskData);
            } catch (err) {
                console.error(err);
            } finally {
                setIsLoading(false);
            }
        }
        loadData();
    }, [id]);

    const handleSave = async (status: string = "draft") => {
        setIsSaving(true);
        setMessage({ text: "", type: "" });
        try {
            await api.updateApplication(id as string, { ...formData, status });
            setApp({ ...app, status });
            setMessage({ text: status === "submitted" ? "Proposal submitted successfully!" : "Draft saved.", type: "success" });
            if (status === "submitted") {
                setTimeout(() => router.push("/applications"), 2000);
            }
        } catch (err: any) {
            setMessage({ text: err.message || "Failed to save", type: "error" });
        } finally {
            setIsSaving(false);
        }
    };

    const handleCreateTask = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!newTaskTitle.trim()) return;

        try {
            const newTask = await api.createTask({
                application_id: Number(id),
                title: newTaskTitle,
                status: "todo"
            });
            setTasks([...tasks, newTask]);
            setNewTaskTitle("");
        } catch (err) {
            console.error("Failed to create task", err);
        }
    };

    const toggleTaskStatus = async (task: TrackerTask) => {
        const newStatus = task.status === "done" ? "todo" : "done";
        try {
            // Optimistic update
            setTasks(tasks.map(t => t.id === task.id ? { ...t, status: newStatus } : t));
            await api.updateTask(task.id, { status: newStatus });
        } catch (err) {
            // Revert
            setTasks(tasks.map(t => t.id === task.id ? { ...t, status: task.status } : t));
            console.error("Failed to update task", err);
        }
    };

    const deleteTask = async (taskId: number) => {
        try {
            await api.deleteTask(taskId);
            setTasks(tasks.filter(t => t.id !== taskId));
        } catch (err) {
            console.error("Failed to delete task", err);
        }
    }

    if (isLoading) {
        return <div className="space-y-4 animate-pulse"><div className="h-8 bg-slate-200 rounded w-1/4"></div><div className="h-64 bg-slate-200 rounded"></div></div>;
    }

    if (!app) {
        return <div className="text-center py-12"><p className="text-slate-500">Application not found.</p></div>;
    }

    return (
        <div className="flex flex-col xl:flex-row gap-8 animate-in fade-in duration-500 h-full w-full">

            {/* Main Application Editor */}
            <div className="flex-1 space-y-6">
                <div className="flex justify-between items-end">
                    <div>
                        <div className="flex items-center gap-3">
                            <h1 className="text-3xl font-bold tracking-tight text-slate-900">Application Editor</h1>
                            <span className={`px-2.5 py-1 rounded-md text-[11px] font-bold uppercase tracking-wide border ${app.status === 'submitted' || app.status === 'awarded' ? 'bg-emerald-50 text-emerald-700 border-emerald-200' :
                                    'bg-slate-100 text-slate-700 border-slate-200'
                                }`}>
                                {app.status}
                            </span>
                        </div>
                        <p className="text-slate-500 mt-1 line-clamp-1">{app.grant?.title || "Untitled Application"}</p>
                    </div>
                    <div className="flex gap-3">
                        <button
                            onClick={() => handleSave(app.status)}
                            disabled={isSaving || app.status === 'submitted'}
                            className="px-4 py-2 border border-slate-300 bg-white text-slate-700 font-medium text-sm rounded-lg hover:bg-slate-50 shadow-sm disabled:opacity-50 transition-colors"
                        >
                            Save Draft
                        </button>
                        <button
                            onClick={() => handleSave("submitted")}
                            disabled={isSaving || app.status === 'submitted'}
                            className="px-6 py-2 bg-slate-900 hover:bg-slate-800 text-white font-medium text-sm rounded-lg shadow-sm disabled:opacity-50 transition-colors"
                        >
                            Submit
                        </button>
                    </div>
                </div>

                {message.text && (
                    <div className={`p-4 rounded-lg border text-sm font-medium ${message.type === 'success' ? 'bg-emerald-50 border-emerald-200 text-emerald-700' : 'bg-red-50 border-red-200 text-red-700'}`}>
                        {message.text}
                    </div>
                )}

                <div className={`bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden ${app.status === 'submitted' || app.status === 'awarded' ? 'opacity-70 pointer-events-none' : ''}`}>
                    <div className="p-6 space-y-6">
                        {/* Editor Fields */}
                        {[
                            { id: 'problem_statement', label: '1. Problem Statement', rows: 4, placeholder: 'Detailed description of the problem...' },
                            { id: 'project_description', label: '2. Project Description', rows: 5, placeholder: 'Detailed description of the project...' },
                            { id: 'impact_statement', label: '3. Impact Statement', rows: 4, placeholder: '' },
                            { id: 'implementation_plan', label: '4. Implementation Plan & Timeline', rows: 5, placeholder: '' },
                            { id: 'budget_justification', label: '5. Budget Justification', rows: 3, placeholder: '' },
                        ].map(field => (
                            <div key={field.id}>
                                <div className="flex justify-between items-center mb-2">
                                    <label className="block text-sm font-semibold text-slate-800 tracking-tight">{field.label}</label>
                                    <button className="text-xs text-blue-600 hover:text-blue-800 flex items-center gap-1.5 font-medium transition-colors">
                                        <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" /></svg>
                                        Regenerate
                                    </button>
                                </div>
                                <textarea
                                    rows={field.rows}
                                    className="w-full px-4 py-3 rounded-lg border border-slate-300 focus:ring-2 focus:border-blue-500 focus:ring-blue-100 outline-none transition-all placeholder-slate-400 bg-slate-50 focus:bg-white text-sm text-slate-700 leading-relaxed shadow-sm"
                                    placeholder={field.placeholder}
                                    value={formData[field.id as keyof typeof formData]}
                                    onChange={(e) => setFormData({ ...formData, [field.id]: e.target.value })}
                                />
                            </div>
                        ))}
                    </div>
                </div>
            </div>

            {/* Right Sidebar: Task Tracker (Instrumentl Style) */}
            <aside className="w-full xl:w-80 shrink-0 space-y-6">
                <div>
                    <h2 className="text-xl font-bold tracking-tight text-slate-900 border-b border-slate-200 pb-3">Tasks & To-Dos</h2>
                </div>

                {/* Task Form */}
                <form onSubmit={handleCreateTask} className="relative">
                    <input
                        type="text"
                        value={newTaskTitle}
                        onChange={(e) => setNewTaskTitle(e.target.value)}
                        placeholder="Add a new task..."
                        className="w-full pl-4 pr-10 py-2.5 bg-white border border-slate-300 rounded-lg text-sm shadow-sm focus:ring-2 focus:ring-blue-100 focus:border-blue-500 outline-none"
                    />
                    <button
                        type="submit"
                        disabled={!newTaskTitle.trim()}
                        className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-blue-600 disabled:opacity-50 transition-colors"
                    >
                        <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
                        </svg>
                    </button>
                </form>

                {/* Task List */}
                <div className="space-y-3">
                    {tasks.length === 0 ? (
                        <div className="text-center py-8 text-sm text-slate-500 border border-dashed border-slate-300 rounded-xl bg-slate-50">
                            No tasks created yet. <br /> Add tasks to track required documents, reviews, etc.
                        </div>
                    ) : (
                        tasks.map(task => (
                            <div
                                key={task.id}
                                className={`group flex items-start gap-3 p-3 rounded-lg border transition-all ${task.status === 'done' ? 'bg-slate-50 border-slate-200 opacity-75' : 'bg-white border-slate-200 shadow-sm hover:border-blue-300'
                                    }`}
                            >
                                <button
                                    onClick={() => toggleTaskStatus(task)}
                                    className={`mt-0.5 shrink-0 w-5 h-5 rounded-full border flex items-center justify-center transition-colors ${task.status === 'done' ? 'bg-emerald-500 border-emerald-500 text-white' : 'border-slate-300 text-transparent hover:border-blue-500'
                                        }`}
                                >
                                    <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M5 13l4 4L19 7" />
                                    </svg>
                                </button>
                                <div className="flex-1 min-w-0">
                                    <p className={`text-sm font-medium break-words ${task.status === 'done' ? 'text-slate-500 line-through' : 'text-slate-700'}`}>
                                        {task.title}
                                    </p>
                                </div>
                                <button
                                    onClick={() => deleteTask(task.id)}
                                    className="text-slate-300 hover:text-red-500 opacity-0 group-hover:opacity-100 transition-all"
                                    title="Delete Task"
                                >
                                    <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                                    </svg>
                                </button>
                            </div>
                        ))
                    )}
                </div>
            </aside>

        </div>
    );
}
