import Link from "next/link";
import { Button } from "./ui/button";

export function Navbar() {
    return (
        <nav className="sticky top-0 z-50 w-full border-b border-slate-200 bg-white shadow-sm">
            <div className="flex h-16 items-center justify-between px-6 md:px-12">
                <div className="flex items-center gap-2">
                    <Link href="/" className="flex items-center space-x-2">
                        <span className="text-xl font-bold tracking-tight text-slate-900">
                            SahaySetu
                        </span>
                    </Link>
                </div>
                <div className="flex items-center gap-4">
                    <Button variant="outline" size="sm">
                        Sign Out
                    </Button>
                </div>
            </div>
        </nav>
    );
}
