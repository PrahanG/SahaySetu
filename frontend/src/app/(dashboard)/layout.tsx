import Link from "next/link";

export default function DashboardLayout({
    children,
}: Readonly<{
    children: React.ReactNode;
}>) {
    return (
        <div className="flex h-screen overflow-hidden">
            {/* Sidebar */}
            <aside className="w-64 bg-white border-r border-slate-200 hidden md:flex flex-col shadow-sm z-10 h-full">
                <div className="p-6">
                    <h1 className="text-2xl font-bold bg-gradient-to-r from-blue-600 to-indigo-600 bg-clip-text text-transparent">SahaySetu</h1>
                </div>
                <nav className="flex-1 px-4 space-y-1">
                    <Link href="/" className="flex items-center px-4 py-3 text-sm font-medium text-slate-700 hover:bg-blue-50 hover:text-blue-700 rounded-lg transition-colors">Dashboard</Link>
                    <Link href="/grants" className="flex items-center px-4 py-3 text-sm font-medium text-slate-700 hover:bg-blue-50 hover:text-blue-700 rounded-lg transition-colors">Find Grants</Link>
                    <Link href="/applications" className="flex items-center px-4 py-3 text-sm font-medium text-slate-700 hover:bg-blue-50 hover:text-blue-700 rounded-lg transition-colors">Applications</Link>
                    <Link href="/calendar" className="flex items-center px-4 py-3 text-sm font-medium text-slate-700 hover:bg-blue-50 hover:text-blue-700 rounded-lg transition-colors">Calendar</Link>
                    <Link href="/profile" className="flex items-center px-4 py-3 text-sm font-medium text-slate-700 hover:bg-blue-50 hover:text-blue-700 rounded-lg transition-colors">Organization Profile</Link>
                </nav>
                <div className="p-4 border-t border-slate-200">
                    <Link href="/auth" className="flex items-center px-4 py-2 text-sm font-medium text-slate-500 hover:text-slate-900 transition-colors">Sign Out</Link>
                </div>
            </aside>

            {/* Main Content */}
            <main className="flex-1 overflow-y-auto bg-slate-50/50 h-full">
                <div className="px-6 md:px-12 max-w-7xl mx-auto w-full pt-6 pb-8 h-full">
                    {children}
                </div>
            </main>
        </div>
    );
}
