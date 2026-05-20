"use client";

import React, { useState, useEffect } from "react";
import { useAuth } from "@/context/AuthContext";
import { db } from "@/lib/firebase";
import { collection, query, where, onSnapshot } from "firebase/firestore";
import { Palette, BarChart3, CheckCircle2, Bookmark, Receipt, Layers, Sparkles, Lock, Scale, FileCheck, Info } from "lucide-react";

interface StatCount {
  todos: { total: number; completed: number };
  notes: number;
  expenses: number;
  jira: number;
}

export default function ProfilePage() {
  const { user } = useAuth();
  const [activeTheme, setActiveTheme] = useState<string>("blue");
  const [hasReadLicense, setHasReadLicense] = useState<boolean>(false);
  const [stats, setStats] = useState<StatCount>({
    todos: { total: 0, completed: 0 },
    notes: 0,
    expenses: 0,
    jira: 0,
  });

  const activeThemes = [
    { id: "blue", name: "🏠 Default Sky Blue", color: "bg-sky-500" },
    { id: "tosca", name: "🌲 Forest Emerald Tosca", color: "bg-teal-600" },
    { id: "pink", name: "🌸 Anime Sakura Pink", color: "bg-rose-400" },
  ];

  const comingSoonThemes = [
    { name: "🌌 Cyber Space Neon", color: "from-purple-600 to-indigo-950" },
    { name: "🍁 Autumn Jurnal", color: "from-orange-400 to-red-800" },
  ];

  useEffect(() => {
    if (typeof window !== "undefined") {
      const savedTheme = localStorage.getItem("proflow-theme") || "blue";
      setActiveTheme(savedTheme);
      
      const licenseStatus = localStorage.getItem("proflow-license-agreed") === "true";
      setHasReadLicense(licenseStatus);
    }
  }, []);

  const handleThemeChange = (themeId: string) => {
    setActiveTheme(themeId);
    localStorage.setItem("proflow-theme", themeId);
    document.documentElement.setAttribute("data-theme", themeId);
  };

  const handleAcceptLicense = () => {
    setHasReadLicense(true);
    localStorage.setItem("proflow-license-agreed", "true");
  };

  useEffect(() => {
    if (!user || !user.uid) return;

    const qTodos = query(collection(db, "todos"), where("userId", "==", user.uid));
    const unsubTodos = onSnapshot(qTodos, (snap) => {
      const total = snap.size;
      const completed = snap.docs.filter(d => d.data().completed).length;
      setStats(prev => ({ ...prev, todos: { total, completed } }));
    });

    const qNotes = query(collection(db, "notes"), where("userId", "==", user.uid));
    const unsubNotes = onSnapshot(qNotes, (snap) => {
      setStats(prev => ({ ...prev, notes: snap.size }));
    });

    const qExpenses = query(collection(db, "expenses"), where("userId", "==", user.uid));
    const unsubExpenses = onSnapshot(qExpenses, (snap) => {
      setStats(prev => ({ ...prev, expenses: snap.size }));
    });

    const qJira = query(collection(db, "tasks"), where("userId", "==", user.uid));
    const unsubJira = onSnapshot(qJira, (snap) => {
      setStats(prev => ({ ...prev, jira: snap.size }));
    });

    return () => {
      unsubTodos();
      unsubNotes();
      unsubExpenses();
      unsubJira();
    };
  }, [user]);

  if (!user) return <p className="text-sm text-gray-500 animate-pulse">Memuat profil pengguna...</p>;
  const todoRatio = stats.todos.total > 0 ? Math.round((stats.todos.completed / stats.todos.total) * 100) : 0;

  // Helper Generator Render Avatar Akun Google Mail
  const renderProfileAvatar = () => {
    if (user.photoURL) {
      return (
        <img 
          src={user.photoURL} 
          alt="Avatar Gmail" 
          referrerPolicy="no-referrer"
          className="w-16 h-16 sm:w-20 sm:h-20 rounded-full border-4 border-brand-light shadow-md object-cover relative z-10 transition duration-300"
        />
      );
    }
    // Lingkaran fallback inisial nama depan jika avatar cloud kosong
    const fallbackLetter = user.displayName ? user.displayName.charAt(0).toUpperCase() : "U";
    return (
      <div className="w-16 h-16 sm:w-20 sm:h-20 rounded-full bg-brand flex items-center justify-center border-4 border-brand-light shadow-md text-white text-xl sm:text-2xl font-black relative z-10">
        {fallbackLetter}
      </div>
    );
  };

  return (
    <div className="max-w-7xl mx-auto grid grid-cols-1 lg:grid-cols-3 gap-6 items-start pb-12 w-full">
      
      {/* ================= PANEL KIRI & TENGAH: PROFIL, STATISTIK, & LISENSI ================= */}
      <div className="lg:col-span-2 space-y-6 w-full">
        
        {/* Identitas Pengguna Terintegrasi Foto Gmail */}
        <div className="bg-white p-5 sm:p-6 rounded-2xl border border-gray-200/80 shadow-xs flex flex-col sm:flex-row items-center gap-4 relative overflow-hidden">
          {renderProfileAvatar()}
          <div className="text-center sm:text-left space-y-0.5 flex-1 relative z-10">
            <div className="flex flex-wrap justify-center sm:justify-start items-center gap-1.5">
              <h2 className="text-xl font-black text-gray-800 tracking-tight">{user.displayName}</h2>
            </div>
            <p className="text-xs text-gray-500 font-medium">{user.email}</p>
          </div>
        </div>

        {/* Ringkasan Aktivitas Perangkat Grid */}
        <div className="bg-white p-5 rounded-2xl border border-gray-200/80 shadow-xs space-y-4">
          <h3 className="font-bold text-xs sm:text-sm text-gray-800 flex items-center gap-1.5">
            <BarChart3 className="w-4 h-4 text-brand" /> Ringkasan Aktivitas ProFlow
          </h3>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div className="p-3.5 bg-slate-50/60 border border-gray-100 rounded-xl space-y-0.5">
              <CheckCircle2 className="w-4 h-4 text-purple-500" />
              <span className="text-[9px] font-bold text-gray-400 block uppercase tracking-wider">To-Do List</span>
              <span className="text-base font-black text-gray-800">{stats.todos.completed}/{stats.todos.total}</span>
              <div className="text-[9px] text-purple-600 font-bold bg-purple-50 px-1 rounded w-fit">{todoRatio}%</div>
            </div>
            <div className="p-3.5 bg-slate-50/60 border border-gray-100 rounded-xl space-y-0.5"><Layers className="w-4 h-4 text-blue-500" /><span className="text-[9px] font-bold text-gray-400 block uppercase tracking-wider">Mini Jira</span><span className="text-base font-black text-gray-800">{stats.jira} Tasks</span></div>
            <div className="p-3.5 bg-slate-50/60 border border-gray-100 rounded-xl space-y-0.5"><Receipt className="w-4 h-4 text-green-500" /><span className="text-[9px] font-bold text-gray-400 block uppercase tracking-wider">Keuangan</span><span className="text-base font-black text-gray-800">{stats.expenses} Log</span></div>
            <div className="p-3.5 bg-slate-50/60 border border-gray-100 rounded-xl space-y-0.5"><Bookmark className="w-4 h-4 text-amber-500" /><span className="text-[9px] font-bold text-gray-400 block uppercase tracking-wider">Notes</span><span className="text-base font-black text-gray-800">{stats.notes} Lembar</span></div>
          </div>
        </div>

        {/* Perjanjian Lisensi Pengguna Akhir (EULA) */}
        <div className="bg-white p-5 rounded-2xl border border-gray-200/80 shadow-xs space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b pb-3">
            <h3 className="font-bold text-xs sm:text-sm text-gray-800 flex items-center gap-1.5">
              <Scale className="w-4 h-4 text-brand" /> Perjanjian Lisensi Pengguna Akhir (EULA)
            </h3>
            <span className={`text-[9px] px-2 py-0.5 rounded-full font-bold w-fit ${hasReadLicense ? "bg-green-50 text-green-600 border border-green-200" : "bg-amber-50 text-amber-600 border border-amber-200"}`}>
              {hasReadLicense ? "✓ Sudah Disetujui" : "⚠️ Butuh Konfirmasi"}
            </span>
          </div>

          <div className="w-full h-48 overflow-y-auto border border-gray-100 bg-slate-50/50 rounded-xl p-3 text-[11px] text-slate-500 space-y-3 leading-relaxed pr-2">
            <p className="font-bold text-slate-700 text-xs">Ketentuan Penggunaan Platform Aplikasi ProFlow v1.0</p>
            <p>Selamat datang di ProFlow. Dengan mengakses, mengaktifkan tema, menyimpan catatan, mengoperasikan modul Mini Jira Kanban, atau merekam log data finansial pada aplikasi ini, Anda menyatakan setuju dan terikat secara hukum pada ketentuan lisensi perangkat lunak di bawah ini:</p>
            
            <div className="space-y-1.5 pl-1.5">
              <p className="font-bold text-slate-700">1. Hak Kekayaan Intelektual & Kepemilikan Data</p>
              <p>Seluruh arsitektur kode sumber (source code), desain interface, elemen grafis animasi kartun di bilah navigasi, serta maskot digital dilindungi di bawah hukum hak cipta platform. Pengguna dilarang menduplikasi atau mengomersialkan aset navigasi di luar jaringan ekosistem ProFlow tanpa izin tertulis developer.</p>
              
              <p className="font-bold text-slate-700">2. Penyimpanan Sinkronisasi Cloud</p>
              <p>ProFlow memanfaatkan database Google Firebase Firestore untuk menyimpan catatan tugas secara terenkripsi dan real-time. Anda bertanggung jawab penuh atas kerahasiaan akun Google Authentication Anda yang terikat pada perangkat fisik ini.</p>
              
              <p className="font-bold text-slate-700">3. Batasan Tanggung Jawab (Disclaimer)</p>
              <p>Sistem alarm dan polling due time yang tersemat mengandalkan Web Audio Synthesizer internal browser. Developer tidak bertanggung jawab atas kegagalan sistem pengingat yang disebabkan oleh pemblokiran Autoplay Policy atau mode penghemat daya baterai dari sistem operasi bawaan gawai Anda.</p>
            </div>
            
            <p className="text-[10px] text-slate-400 border-t pt-2 border-dashed">Terakhir Diperbarui: Rabu, 20 Mei 2026. ProFlow Legal System Department.</p>
          </div>

          {!hasReadLicense ? (
            <div className="bg-amber-50/40 p-3 rounded-xl border border-amber-100 flex flex-col sm:flex-row items-center justify-between gap-3 animate-in fade-in duration-200">
              <p className="text-[11px] text-amber-800 font-medium text-center sm:text-left">
                Harap konfirmasi bahwa Anda telah membaca dan menyetujui seluruh regulasi lisensi di atas untuk kelancaran sinkronisasi.
              </p>
              <button 
                onClick={handleAcceptLicense}
                className="w-full sm:w-auto bg-brand hover:bg-brand-hover text-white text-xs font-black px-4 py-2.5 rounded-lg flex items-center justify-center gap-1.5 cursor-pointer shadow-xs whitespace-nowrap"
              >
                <FileCheck className="w-3.5 h-3.5" /> Setuju & Aktifkan Platform
              </button>
            </div>
          ) : (
            <p className="text-[10px] text-emerald-600 font-bold flex items-center gap-1.5 bg-emerald-50/50 p-2.5 rounded-xl border border-emerald-100/40">
              <Info className="w-3.5 h-3.5 flex-shrink-0" /> Perangkat ini telah memverifikasi dokumen lisensi ProFlow secara legal.
            </p>
          )}
        </div>
      </div>

      {/* ================= PANEL KANAN: KUSTOMISASI TEMA SELEKTOR ================= */}
      <div className="bg-white p-5 rounded-2xl border border-gray-200/80 shadow-xs space-y-5 w-full">
        <div>
          <h3 className="font-bold text-xs sm:text-sm text-gray-800 flex items-center gap-1.5">
            <Palette className="w-4 h-4 text-brand" /> Tema Kartun Animasi
          </h3>
          <p className="text-[11px] text-gray-400 mt-0.5">Ubah atmosfer dashboard secara instan dengan perpindahan warna dan ornamen ilustrasi realtime.</p>
        </div>

        <div className="space-y-2">
          <span className="text-[9px] font-extrabold text-slate-400 tracking-wider uppercase block">Pilihan Tersedia</span>
          {activeThemes.map((t) => {
            const isSelected = activeTheme === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => handleThemeChange(t.id)}
                className={`w-full p-3 border rounded-xl flex items-center justify-between transition text-left cursor-pointer group ${isSelected ? "border-brand bg-brand-light/30 ring-1 ring-brand/20" : "border-gray-200 bg-white hover:border-gray-400"}`}
              >
                <div className="flex items-center gap-2.5">
                  <span className={`w-3.5 h-3.5 rounded-full ${t.color} border`} />
                  <span className={`text-xs font-bold ${isSelected ? "text-gray-900" : "text-gray-600"}`}>{t.name}</span>
                </div>
                <div className={`w-3.5 h-3.5 rounded-full border flex items-center justify-center ${isSelected ? "border-brand bg-brand" : "border-gray-300"}`}>
                  {isSelected && <span className="w-1.5 h-1.5 bg-white rounded-full" />}
                </div>
              </button>
            );
          })}
        </div>

        <div className="space-y-2 pt-2 border-t border-dashed">
          <span className="text-[9px] font-extrabold text-amber-600 tracking-wider uppercase block">🔒 Next Update Expansion</span>
          {comingSoonThemes.map((t, idx) => (
            <div key={idx} className="w-full p-2.5 border border-gray-100 bg-gray-50/60 rounded-xl flex items-center justify-between opacity-50 cursor-not-allowed select-none">
              <div className="flex items-center gap-2.5">
                <span className={`w-3.5 h-3.5 rounded-full bg-gradient-to-r ${t.color} border`} />
                <span className="text-xs font-bold text-gray-400 italic">{t.name}</span>
              </div>
              <Lock className="w-3.5 h-3.5 text-gray-400" />
            </div>
          ))}
        </div>
      </div>

    </div>
  );
}