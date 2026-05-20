"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useAuth } from "@/context/AuthContext";
import { 
  Home, 
  ListTodo, 
  Wallet, 
  FileText, 
  CheckSquare, 
  User, 
  LogOut, 
  Sparkles, 
  Cloud, 
  Heart, 
  Cat, 
  Trees, 
  Leaf,
  WifiOff,
  ShieldAlert,
  ArrowRight
} from "lucide-react";

export default function DashboardLayout({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const { logout, user, loading } = useAuth();
  
  const [navTheme, setNavTheme] = useState("blue");
  const [petMessage, setPetMessage] = useState("Halo Kaka! Neko siap temani produktivitasmu harian~ 🐾");
  const [isOffline, setIsOffline] = useState(false);

  // 1. ENGINE DETEKSI TEMA REALTIME
  useEffect(() => {
    const syncThemeRealtime = () => {
      if (typeof window !== "undefined") {
        const savedTheme = localStorage.getItem("proflow-theme") || "blue";
        setNavTheme(savedTheme);
        document.documentElement.setAttribute("data-theme", savedTheme);
      }
    };
    syncThemeRealtime();
    const fastIntervalTracker = setInterval(syncThemeRealtime, 150);
    return () => clearInterval(fastIntervalTracker);
  }, []);

  // 2. DETEKSI INTERNET TERMINAL DISCONNECT REALTIME
  useEffect(() => {
    const handleOfflineOn = () => setIsOffline(true);
    const handleOnlineOn = () => setIsOffline(false);

    if (typeof window !== "undefined") {
      if (!window.navigator.onLine) {
        setIsOffline(true);
      }
      window.addEventListener("offline", handleOfflineOn);
      window.addEventListener("online", handleOnlineOn);
    }

    return () => {
      if (typeof window !== "undefined") {
        window.removeEventListener("offline", handleOfflineOn);
        window.removeEventListener("online", handleOnlineOn);
      }
    };
  }, []);

  // Handler Aksi Redirect ke Halaman Login Secara Bersih
  const handleRedirectToLogin = async () => {
    try {
      await logout();
      setIsOffline(false);
      router.push("/auth/login");
    } catch (error) {
      console.error("Gagal mengamankan sesi log keluar:", error);
      router.push("/auth/login");
    }
  };

  useEffect(() => {
    if (!loading && !user) router.push("/auth/login");
  }, [user, loading, router]);

  if (loading || !user) return <div className="flex h-screen items-center justify-center bg-gray-50"><p className="text-sm font-medium text-gray-500 animate-pulse">Memasang koneksi aman...</p></div>;

  const menuItems = [
    { name: "Beranda", href: "/dashboard/beranda", icon: Home },
    { name: "To-Do List", href: "/dashboard/to-do-list", icon: ListTodo },
    { name: "Expense", href: "/dashboard/expense-tracker", icon: Wallet },
    { name: "Notes", href: "/dashboard/notes", icon: FileText },
    { name: "Mini Jira", href: "/dashboard/mini-jira", icon: CheckSquare },
    { name: "Profile", href: "/dashboard/profile", icon: User },
  ];

  const renderSidebarCartoonAssets = () => {
    switch (navTheme) {
      case "tosca":
        return (
          <div className="absolute inset-0 pointer-events-none overflow-hidden z-0 opacity-20">
            <Trees className="absolute bottom-6 left-4 w-16 h-16 text-teal-200 animate-cartoon" />
            <Leaf className="absolute top-16 right-10 w-6 h-6 text-emerald-300 animate-leaf" />
            <span className="absolute bottom-40 right-12 text-base animate-cloud">🌲</span>
          </div>
        );
      case "pink":
        return (
          <div className="absolute inset-0 pointer-events-none overflow-hidden z-0 opacity-20">
            <Heart className="absolute bottom-8 right-6 w-14 h-14 text-rose-300 fill-rose-300/20 animate-cartoon" />
            <span className="absolute top-44 left-8 text-sm animate-pulse">🌸</span>
          </div>
        );
      default:
        return (
          <div className="absolute inset-0 pointer-events-none overflow-hidden z-0 opacity-25">
            <Cloud className="absolute top-12 right-6 w-10 h-10 text-sky-300 animate-cloud" />
            <span className="absolute bottom-12 left-8 text-xl animate-cartoon">🚀</span>
          </div>
        );
    }
  };

  // Helper Generator Avatar Inisial jika photoURL Gmail Kosong
  const renderUserAvatar = () => {
    if (user.photoURL) {
      return (
        <img 
          src={user.photoURL} 
          alt="Profile Google" 
          referrerPolicy="no-referrer"
          className="w-9 h-9 rounded-full object-cover border-2 border-white/20 shadow-sm transition duration-300 group-hover:scale-105"
        />
      );
    }
    // Jika tidak ada foto, buat lingkaran inisial nama pintar
    const initialName = user.displayName ? user.displayName.charAt(0).toUpperCase() : "U";
    return (
      <div className="w-9 h-9 rounded-full bg-brand flex items-center justify-center border-2 border-white/20 text-white text-xs font-black shadow-sm group-hover:scale-105 transition duration-300">
        {initialName}
      </div>
    );
  };

  return (
    <div className="flex h-screen w-screen overflow-hidden relative">
      
      {/* SIDEBAR UTAMA DESKTOP */}
      <aside 
        style={{ background: "var(--nav-gradient, #0f172a)" }}
        className="hidden md:flex w-64 text-white flex-col justify-between p-4 flex-shrink-0 border-r border-black/10 shadow-2xl relative"
      >
        {renderSidebarCartoonAssets()}

        <div className="relative z-10 w-full">
          <div className="text-2xl font-black px-4 py-5 border-b border-white/10 tracking-tight text-brand flex items-center gap-2">
            <Sparkles className="w-5 h-5 text-brand animate-spin" style={{ animationDuration: '4s' }} /> ProFlow
          </div>

          {navTheme === "pink" && (
            <div className="mx-2 mt-4 mb-3 bg-white/15 backdrop-blur-md p-2.5 rounded-xl border border-white/20 flex items-center gap-2.5 animate-glow-box pointer-events-auto">
              <button 
                type="button" 
                onClick={() => {
                  const phrases = [
                    "Meow! ProFlow siap bantu kamu! 🐱",
                    "Ayo selesaikan To-Do List hari ini!",
                    "Catat transaksimu biar gak defisit, ya!",
                    "Elus Neko lagi nyyaaa~ ❤️"
                  ];
                  setPetMessage(phrases[Math.floor(Math.random() * phrases.length)]);
                }}
                className="p-1.5 bg-rose-50 hover:bg-rose-600 rounded-lg text-white animate-bounce cursor-pointer flex-shrink-0 shadow-sm"
              >
                <Cat className="w-4 h-4" />
              </button>
              <p className="text-[10px] text-rose-100 font-extrabold leading-tight break-words flex-1 overflow-hidden">
                {petMessage}
              </p>
            </div>
          )}
          
          <nav className={`space-y-1 ${navTheme === "pink" ? "mt-2" : "mt-6"}`}>
            {menuItems.map((item) => {
              const Icon = item.icon;
              const isActive = pathname === item.href;
              return (
                <Link 
                  key={item.href} 
                  href={item.href} 
                  className={`flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-bold transition-all duration-200 group ${
                    isActive 
                      ? "bg-brand text-white shadow-lg shadow-brand/30 scale-[1.02]" 
                      : "text-slate-300 hover:bg-white/10 hover:text-white"
                  }`}
                >
                  <Icon className={`w-4 h-4 ${isActive ? "text-white" : "text-slate-400 group-hover:text-white group-hover:scale-110 transition-transform"}`} />
                  {item.name}
                </Link>
              );
            })}
          </nav>
        </div>

        {/* PROFILE CARD INTEGRASI GMAIL (BOTTOM ASIDE) */}
        <div className="border-t border-white/10 pt-4 flex flex-col gap-3 relative z-10 w-full group">
          <div className="flex items-center gap-2.5 px-2">
            {renderUserAvatar()}
            <div className="truncate flex-1 min-w-0">
              <p className="text-xs font-black truncate text-white tracking-tight">{user.displayName}</p>
              <p className="text-[10px] text-slate-400 truncate font-medium">{user.email}</p>
            </div>
          </div>
          <button onClick={logout} className="flex items-center gap-2.5 px-4 py-2 w-full rounded-xl text-xs font-bold text-red-400 hover:bg-red-500/10 transition text-left cursor-pointer"><LogOut className="w-4 h-4" /> Logout</button>
        </div>
      </aside>

      {/* MOBILE BOTTOM BAR */}
      <nav 
        style={{ background: "var(--nav-gradient, #0f172a)" }}
        className="md:hidden fixed bottom-3 left-3 right-3 h-16 rounded-2xl border border-white/10 shadow-2xl z-50 flex items-center justify-around px-2"
      >
        {menuItems.map((item) => {
          const Icon = item.icon;
          const isActive = pathname === item.href;
          return (
            <Link 
              key={item.href} 
              href={item.href} 
              className={`flex flex-col items-center justify-center p-2 rounded-xl transition-all duration-200 relative ${
                isActive ? "text-brand scale-110 -translate-y-1 font-bold" : "text-slate-400"
              }`}
            >
              {isActive && <span className="absolute top-0 w-1 h-1 bg-brand rounded-full animate-ping" />}
              <Icon className={`w-5 h-5 ${isActive ? "text-brand" : "text-slate-400"}`} />
              <span className="text-[9px] mt-0.5 tracking-tight truncate max-w-[50px]">{item.name}</span>
            </Link>
          );
        })}
      </nav>

      {/* MAIN CONTENT AREA */}
      <main className="flex-1 overflow-y-auto p-4 sm:p-6 md:p-8 pb-24 md:pb-8 relative z-0">
        {children}
      </main>

      {/* ================= MODAL ALERT LIGHTBOX DISCONNECT INTERNET ================= */}
      {isOffline && (
        <div className="fixed inset-0 bg-slate-950/70 backdrop-blur-md z-[9999] flex items-center justify-center p-4 animate-in fade-in duration-200">
          <div className="bg-white p-6 rounded-3xl max-w-sm w-full border border-slate-100 shadow-2xl text-center space-y-5 animate-modal-pop">
            
            <div className="w-14 h-14 bg-rose-50 border border-rose-100 rounded-2xl flex items-center justify-center mx-auto text-rose-500 shadow-3xs animate-bounce">
              <WifiOff className="w-6 h-6" />
            </div>

            <div className="space-y-1.5">
              <h4 className="font-black text-base text-slate-900 tracking-tight flex items-center justify-center gap-1.5">
                <ShieldAlert className="w-4 h-4 text-rose-500" /> Koneksi Internet Terputus!
              </h4>
              <p className="text-xs text-slate-500 font-medium leading-relaxed px-1">
                Sistem mendeteksi gawai Anda kehilangan sinyal jaringan. Untuk mencegah kerusakan sinkronisasi data cloud Firebase, sesi kerja ini akan diamankan.
              </p>
            </div>

            <button
              type="button"
              onClick={handleRedirectToLogin}
              className="w-full bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold py-3 rounded-xl flex items-center justify-center gap-1.5 shadow-md active:scale-98 transition duration-150 cursor-pointer"
            >
              Kembali ke Login <ArrowRight className="w-3.5 h-3.5" />
            </button>

          </div>
        </div>
      )}

    </div>
  );
}