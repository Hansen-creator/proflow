"use client";

import React, { useState, useEffect } from "react";
import { db } from "@/lib/firebase";
import { collection, addDoc, query, where, onSnapshot, orderBy, deleteDoc, doc, setDoc } from "firebase/firestore";
import { useAuth } from "@/context/AuthContext";
import { 
  Trash2, 
  Search, 
  Wallet, 
  Receipt, 
  Download, 
  Eye, 
  Plus, 
  Target, 
  AlertTriangle, 
  FileText,
  TrendingUp,
  TrendingDown,
  History,
  X,
  CreditCard,
  CheckCircle,
  FileCheck
} from "lucide-react";

// Konfigurasi Worker PDFJS secara dinamis agar kompatibel dengan Next.js (Turbopack)
import * as pdfjsLib from "pdfjs-dist";
pdfjsLib.GlobalWorkerOptions.workerSrc = `//unpkg.com/pdfjs-dist@${pdfjsLib.version}/build/pdf.worker.min.mjs`;

interface Expense {
  id: string;
  title: string;
  amount: number;
  type: "income" | "expense";
  paymentMethod: string;
  receiptImage?: string | null;
  createdAt: any;
}

interface BudgetSettings {
  monthlyLimit: number;
  savingsTarget: number;
}

export default function ExpenseTrackerPage() {
  const { user } = useAuth();
  const [expenses, setExpenses] = useState<Expense[]>([]);
  
  // State Input Form Transaksi
  const [title, setTitle] = useState("");
  const [amount, setAmount] = useState("");
  const [type, setType] = useState<"income" | "expense">("expense");
  const [paymentMethod, setPaymentMethod] = useState("Cash");
  const [receiptBase64, setReceiptBase64] = useState<string | null>(null);

  // State Budget & Target Tabungan
  const [monthlyLimit, setMonthlyLimit] = useState<string>("2000000");
  const [savingsTarget, setSavingsTarget] = useState<string>("5000000");
  const [isEditingBudget, setIsEditingBudget] = useState(false);

  // State Filter & Search
  const [searchQuery, setSearchQuery] = useState("");
  const [filterType, setFilterType] = useState<"all" | "income" | "expense">("all");
  const [filterMethod, setFilterMethod] = useState("all");

  // State Modal Preview Gambar & Status Konversi PDF
  const [previewImage, setPreviewImage] = useState<string | null>(null);
  const [conversionStatus, setConversionStatus] = useState<string | null>(null);

  useEffect(() => {
    if (!user || !user.uid) return;

    const qExpenses = query(
      collection(db, "expenses"),
      where("userId", "==", user.uid),
      orderBy("createdAt", "desc")
    );
    const unsubExpenses = onSnapshot(qExpenses, (snapshot) => {
      setExpenses(snapshot.docs.map(doc => {
        const data = doc.data();
        return {
          id: doc.id,
          ...data,
          createdAt: data.createdAt?.toDate ? data.createdAt.toDate() : data.createdAt
        } as Expense;
      }));
    });

    const unsubBudget = onSnapshot(doc(db, "budget_settings", user.uid), (docSnap) => {
      if (docSnap.exists()) {
        const data = docSnap.data() as BudgetSettings;
        setMonthlyLimit(data.monthlyLimit.toString());
        setSavingsTarget(data.savingsTarget.toString());
      }
    });

    return () => {
      unsubExpenses();
      unsubBudget();
    };
  }, [user]);

  // ================= LOGIKA UTAMA KONVERSI PDF KE JPG =================
  const processPdfToJpg = async (file: File) => {
    setConversionStatus("Mengonversi berkas PDF...");
    try {
      const arrayBuffer = await file.arrayBuffer();
      const loadingTask = pdfjsLib.getDocument({ data: arrayBuffer });
      const pdf = await loadingTask.promise;
      const page = await pdf.getPage(1);
      
      const scale = 1.5; 
      const viewport = page.getViewport({ scale });

      const canvas = document.createElement("canvas");
      const context = canvas.getContext("2d");
      
      if (!context) throw new Error("Gagal menginisialisasi konteks kanvas.");

      canvas.height = viewport.height;
      canvas.width = viewport.width;

      // RESOLUSI ERROR: Menambahkan parameter canvas referensi eksplisit
      const renderContext = {
        canvasContext: context as any,
        viewport: viewport,
        canvas: canvas,
      };
      await page.render(renderContext).promise;

      const jpegBase64 = canvas.toDataURL("image/jpeg", 0.85);
      
      setReceiptBase64(jpegBase64);
      setConversionStatus("Konversi PDF Berhasil");
    } catch (error) {
      console.error("Gagal mengonversi PDF:", error);
      setConversionStatus("Gagal membaca dokumen PDF");
    }
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setConversionStatus(null);

    if (file.type === "application/pdf" || file.name.endsWith(".pdf")) {
      await processPdfToJpg(file);
    } else {
      const reader = new FileReader();
      reader.onloadend = () => {
        setReceiptBase64(reader.result as string);
        setConversionStatus("Gambar Berhasil Dimuat");
      };
      reader.readAsDataURL(file);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !amount || !user) return;

    try {
      await addDoc(collection(db, "expenses"), {
        userId: user.uid,
        title: title.trim(),
        amount: Number(amount),
        type,
        paymentMethod,
        receiptImage: receiptBase64 || null,
        createdAt: new Date(),
      });

      setTitle("");
      setAmount("");
      setPaymentMethod("Cash");
      setReceiptBase64(null);
      setConversionStatus(null);
    } catch (error) {
      console.error("Gagal menambah transaksi:", error);
    }
  };

  const handleSaveBudgetSettings = async () => {
    if (!user) return;
    await setDoc(doc(db, "budget_settings", user.uid), {
      monthlyLimit: Number(monthlyLimit),
      savingsTarget: Number(savingsTarget)
    });
    setIsEditingBudget(false);
  };

  const handleDeleteExpense = async (id: string) => {
    await deleteDoc(doc(db, "expenses", id));
  };

  const formatDateTime = (date: any) => {
    if (!date) return "";
    const d = new Date(date);
    return d.toLocaleDateString("id-ID", { day: "numeric", month: "short", year: "numeric" }) + " - " + d.toLocaleTimeString("id-ID", { hour: "2-digit", minute: "2-digit" });
  };

  const totalIncome = expenses.filter(e => e.type === "income").reduce((acc, curr) => acc + curr.amount, 0);
  const totalExpense = expenses.filter(e => e.type === "expense").reduce((acc, curr) => acc + curr.amount, 0);
  const netSavings = totalIncome - totalExpense;

  const budgetProgress = (totalExpense / Number(monthlyLimit)) * 100;
  const savingsProgress = (netSavings / Number(savingsTarget)) * 100;

  const filteredExpenses = expenses.filter((item) => {
    const matchesSearch = item.title.toLowerCase().includes(searchQuery.toLowerCase());
    const matchesType = filterType === "all" || item.type === filterType;
    const matchesMethod = filterMethod === "all" || item.paymentMethod === filterMethod;
    return matchesSearch && matchesType && matchesMethod;
  });

  return (
    <div className="max-w-7xl mx-auto space-y-6 pb-12 w-full">
      
      {/* Header Panel */}
      <div className="space-y-0.5">
        <h1 className="text-2xl sm:text-3xl font-black text-gray-900 tracking-tight">ProFlow Expense Tracker</h1>
        <p className="text-gray-500 text-xs sm:text-sm">Mendukung unggahan invoice berformat Gambar maupun PDF dengan sistem konversi otomatis.</p>
      </div>

      {/* ================= BARIS 1: KARTU INDIKATOR FINANSIAL ================= */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-5 w-full">
        
        {/* Ringkasan Saldo */}
        <div className="bg-white p-5 rounded-2xl border border-gray-200/80 shadow-2xs space-y-3.5 flex flex-col justify-between">
          <h3 className="font-bold text-xs text-gray-400 uppercase tracking-wider flex items-center gap-1.5">
            <CreditCard className="w-4 h-4 text-brand" /> Neraca Transaksi
          </h3>
          <div className="grid grid-cols-2 gap-2.5">
            <div className="p-3 bg-emerald-50/60 border border-emerald-100/50 rounded-xl">
              <span className="text-[10px] font-extrabold text-emerald-600 block uppercase tracking-wide">Pemasukan</span>
              <span className="text-sm sm:text-base font-black text-emerald-700">Rp {totalIncome.toLocaleString()}</span>
            </div>
            <div className="p-3 bg-rose-50/60 border border-rose-100/50 rounded-xl">
              <span className="text-[10px] font-extrabold text-rose-600 block uppercase tracking-wide">Pengeluaran</span>
              <span className="text-sm sm:text-base font-black text-rose-700">Rp {totalExpense.toLocaleString()}</span>
            </div>
          </div>
          <div className="p-3 bg-brand-light border border-brand-border/40 rounded-xl flex justify-between items-center">
            <div>
              <span className="text-[10px] font-extrabold text-brand block uppercase tracking-wide">Tabungan Bersih</span>
              <span className="text-base font-black text-brand">Rp {netSavings.toLocaleString()}</span>
            </div>
          </div>
        </div>

        {/* Limit Bulanan */}
        <div className="bg-white p-5 rounded-2xl border border-gray-200/80 shadow-2xs flex flex-col justify-between">
          <div className="space-y-2.5">
            <div className="flex justify-between items-center">
              <h3 className="font-bold text-xs text-gray-400 uppercase tracking-wider flex items-center gap-1.5">
                <Wallet className="w-4 h-4 text-brand" /> Limit Anggaran Bulanan
              </h3>
              {!isEditingBudget && (
                <button onClick={() => setIsEditingBudget(true)} className="text-xs font-bold text-brand hover:underline cursor-pointer">
                  Ubah
                </button>
              )}
            </div>
            
            {isEditingBudget ? (
              <input type="number" value={monthlyLimit} onChange={e => setMonthlyLimit(e.target.value)} className="w-full p-2 bg-slate-50 border border-gray-200 rounded-lg text-xs font-bold text-slate-800 outline-none focus:border-brand-border transition" />
            ) : (
              <div className="flex justify-between items-end">
                <span className="text-lg font-black text-slate-800">Rp {totalExpense.toLocaleString()}</span>
                <span className="text-xs font-bold text-slate-400">Kuota: Rp {Number(monthlyLimit).toLocaleString()}</span>
              </div>
            )}
          </div>

          <div className="space-y-2 mt-4">
            <div className="w-full bg-slate-100 rounded-full h-2 overflow-hidden">
              <div className={`h-full rounded-full transition-all duration-500 ${budgetProgress > 90 ? "bg-rose-500" : "bg-brand"}`} style={{ width: `${Math.min(budgetProgress, 100)}%` }} />
            </div>
            {budgetProgress > 100 && (
              <div className="p-2 bg-rose-50 border border-rose-100 text-rose-700 text-[10px] font-bold rounded-xl flex items-center gap-1.5 animate-in fade-in">
                <AlertTriangle className="w-3.5 h-3.5" /> Batas pengeluaran terlampaui (Over-budget)
              </div>
            )}
          </div>
        </div>

        {/* Target Tabungan */}
        <div className="bg-white p-5 rounded-2xl border border-gray-200/80 shadow-2xs flex flex-col justify-between">
          <div className="space-y-2.5">
            <h3 className="font-bold text-xs text-gray-400 uppercase tracking-wider flex items-center gap-1.5">
              <Target className="w-4 h-4 text-brand" /> Target Capaian Tabungan
            </h3>
            
            {isEditingBudget ? (
              <div className="space-y-2">
                <input type="number" value={savingsTarget} onChange={e => setSavingsTarget(e.target.value)} className="w-full p-2 bg-slate-50 border border-gray-200 rounded-lg text-xs font-bold text-slate-800 outline-none" />
                <button onClick={handleSaveBudgetSettings} className="w-full bg-brand hover:bg-brand-hover text-white py-1.5 rounded-lg text-xs font-bold transition cursor-pointer shadow-3xs">
                  Simpan Konfigurasi
                </button>
              </div>
            ) : (
              <div className="flex justify-between items-end">
                <span className="text-lg font-black text-slate-800">Rp {Math.max(netSavings, 0).toLocaleString()}</span>
                <span className="text-xs font-bold text-slate-400">Target: Rp {Number(savingsTarget).toLocaleString()}</span>
              </div>
            )}
          </div>

          {!isEditingBudget && (
            <div className="w-full bg-slate-100 rounded-full h-2 mt-4 overflow-hidden">
              <div className="h-full rounded-full bg-emerald-500 transition-all duration-500" style={{ width: `${Math.min(Math.max(savingsProgress, 0), 100)}%` }} />
            </div>
          )}
        </div>
      </div>

      {/* ================= BARIS 2: FORM INPUT & TABEL RIWAYAT TRANSAKSI ================= */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start w-full">
        
        {/* Form Tambah Transaksi */}
        <form onSubmit={handleSubmit} className="bg-white p-5 rounded-2xl border border-gray-200/80 shadow-2xs space-y-4 w-full">
          <h3 className="font-bold text-sm text-gray-900 border-b border-slate-100 pb-2.5 flex items-center gap-1.5">
            <Plus className="w-4 h-4 text-brand" /> Catat Transaksi Baru
          </h3>
          
          <div>
            <label className="text-[11px] font-bold text-gray-400 uppercase tracking-wider block mb-1">Deskripsi / Judul</label>
            <input type="text" value={title} onChange={e => setTitle(e.target.value)} className="w-full p-2.5 bg-slate-50 border border-gray-200 rounded-xl text-xs font-semibold text-slate-800 outline-none focus:bg-white focus:border-brand-border transition" placeholder="Pajak Cloud Server Hosting" required />
          </div>
          
          <div>
            <label className="text-[11px] font-bold text-gray-400 uppercase tracking-wider block mb-1">Jumlah Anggaran (Rp)</label>
            <input type="number" value={amount} onChange={e => setAmount(e.target.value)} className="w-full p-2.5 bg-slate-50 border border-gray-200 rounded-xl text-xs font-bold text-slate-800 outline-none focus:bg-white focus:border-brand-border transition" placeholder="150000" required />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-[11px] font-bold text-gray-400 uppercase tracking-wider block mb-1">Tipe</label>
              <select value={type} onChange={e => setType(e.target.value as any)} className="w-full p-2.5 bg-slate-50 border border-gray-200 rounded-xl text-xs font-bold text-slate-700 outline-none transition cursor-pointer">
                <option value="expense">Pengeluaran</option>
                <option value="income">Pemasukan</option>
              </select>
            </div>
            <div>
              <label className="text-[11px] font-bold text-gray-400 uppercase tracking-wider block mb-1">Metode</label>
              <select value={paymentMethod} onChange={e => setPaymentMethod(e.target.value)} className="w-full p-2.5 bg-slate-50 border border-gray-200 rounded-xl text-xs font-bold text-slate-700 outline-none transition cursor-pointer">
                <option value="Cash">Cash</option>
                <option value="Debit">Debit</option>
                <option value="Credit Card">Credit Card</option>
                <option value="E-Wallet">E-Wallet</option>
              </select>
            </div>
          </div>

          {/* Upload Slip Pembayaran */}
          <div className="border-t border-slate-100 pt-3.5 space-y-1.5">
            <label className="text-[11px] font-bold text-gray-400 uppercase tracking-wider block">Bukti Nota Transaksi</label>
            {receiptBase64 ? (
              <div className="p-3 bg-slate-50 border border-gray-100 rounded-xl flex items-center justify-between text-xs animate-in fade-in">
                <span className="font-bold text-emerald-600 flex items-center gap-1.5 truncate max-w-[170px]">
                  <FileCheck className="w-4 h-4" /> Lampiran Siap
                </span>
                <button type="button" onClick={() => { setReceiptBase64(null); setConversionStatus(null); }} className="text-rose-500 font-extrabold hover:underline cursor-pointer">
                  Hapus
                </button>
              </div>
            ) : (
              <label className="w-full flex flex-col items-center justify-center gap-1 p-3 border border-dashed border-gray-200 rounded-xl text-xs text-gray-500 hover:bg-slate-50/80 cursor-pointer bg-slate-50/40 transition duration-200">
                <div className="flex items-center gap-1.5 font-bold text-slate-700">
                  <Receipt className="w-4 h-4 text-gray-400" />
                  <span>Pilih Dokumen Slip</span>
                </div>
                <span className="text-[10px] text-gray-400 font-medium">Mendukung ekstensi .pdf, .png, .jpg</span>
                <input type="file" accept="image/*, application/pdf" onChange={handleFileChange} className="hidden" />
              </label>
            )}
            {conversionStatus && (
              <p className="text-[10px] text-brand font-bold mt-1 pl-0.5">{conversionStatus}</p>
            )}
          </div>

          <button type="submit" className="w-full bg-brand hover:bg-brand-hover text-white py-2.5 rounded-xl text-xs font-bold transition shadow-3xs flex items-center justify-center gap-1 cursor-pointer">
            <Plus className="w-4 h-4" /> Catat Transaksi
          </button>
        </form>

        {/* Log History Data Riwayat */}
        <div className="lg:col-span-2 bg-white p-5 rounded-2xl border border-gray-200/80 shadow-2xs space-y-4 w-full">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-gray-100 pb-3.5">
            <h2 className="font-bold text-gray-800 text-sm flex items-center gap-1.5">
              <History className="w-4 h-4 text-brand" /> Riwayat Keuangan
            </h2>
            
            {/* Filter Transaksi */}
            <div className="flex flex-wrap items-center gap-1.5">
              <select value={filterType} onChange={e => setFilterType(e.target.value as any)} className="p-1.5 bg-slate-50 border border-gray-200 rounded-lg text-[11px] font-bold text-slate-700 outline-none cursor-pointer">
                <option value="all">Semua Tipe</option>
                <option value="expense">Pengeluaran</option>
                <option value="income">Pemasukan</option>
              </select>
              <select value={filterMethod} onChange={e => setFilterMethod(e.target.value)} className="p-1.5 bg-slate-50 border border-gray-200 rounded-lg text-[11px] font-bold text-slate-700 outline-none cursor-pointer">
                <option value="all">Semua Metode</option>
                <option value="Cash">Cash</option>
                <option value="Debit">Debit</option>
                <option value="Credit Card">Credit Card</option>
                <option value="E-Wallet">E-Wallet</option>
              </select>
            </div>
          </div>

          {/* Bar Pencarian */}
          <div className="relative w-full">
            <Search className="w-3.5 h-3.5 text-gray-400 absolute left-3 top-2.5" />
            <input type="text" placeholder="Cari transaksi berdasarkan nama deskripsi..." value={searchQuery} onChange={e => setSearchQuery(e.target.value)} className="w-full pl-9 pr-4 py-2 bg-slate-50 border border-gray-200 rounded-xl text-xs font-semibold text-slate-800 outline-none focus:bg-white focus:border-brand-border transition" />
          </div>

          {/* List Item Hasil Query */}
          <div className="space-y-2.5 max-h-[420px] overflow-y-auto pr-1">
            {filteredExpenses.length === 0 ? (
              <p className="text-xs text-gray-400 py-10 text-center italic border border-dashed rounded-xl bg-slate-50/20">Tidak menemukan rekam riwayat transaksi keuangan.</p>
            ) : (
              filteredExpenses.map((item) => (
                <div key={item.id} className={`flex justify-between items-center p-3 bg-white border border-gray-100 border-l-4 ${item.type === 'expense' ? 'border-l-rose-500' : 'border-l-emerald-500'} rounded-xl hover:bg-slate-50/50 transition group shadow-3xs`}>
                  <div className="space-y-0.5 min-w-0 flex-1 pr-3">
                    <p className="font-bold text-xs sm:text-sm text-slate-800 truncate">{item.title}</p>
                    <div className="flex items-center gap-2 text-[10px] text-gray-400 font-bold">
                      <span className="text-slate-500 bg-slate-100 px-1.5 py-0.2 rounded-md">{item.paymentMethod}</span>
                      <span>{formatDateTime(item.createdAt)}</span>
                    </div>
                  </div>

                  <div className="flex items-center gap-3 flex-shrink-0">
                    {item.receiptImage && (
                      <div className="flex items-center gap-1 bg-white border border-gray-100 p-0.5 rounded-lg shadow-3xs">
                        <button type="button" onClick={() => setPreviewImage(item.receiptImage!)} className="p-1 text-brand hover:bg-brand-light rounded-md transition cursor-pointer" title="Pratinjau Nota"><Eye className="w-3.5 h-3.5" /></button>
                        <a href={item.receiptImage} download={`ProFlow_Nota_${item.id}.jpg`} className="p-1 text-emerald-600 hover:bg-emerald-50 rounded-md transition" title="Unduh Nota"><Download className="w-3.5 h-3.5" /></a>
                      </div>
                    )}
                    <p className={`font-black text-xs sm:text-sm ${item.type === 'expense' ? 'text-rose-600' : 'text-emerald-600'}`}>
                      {item.type === 'expense' ? '-' : '+'} Rp {item.amount.toLocaleString()}
                    </p>
                    <button type="button" onClick={() => handleDeleteExpense(item.id)} className="text-gray-300 hover:text-rose-500 transition p-1 md:opacity-0 group-hover:opacity-100 cursor-pointer"><Trash2 className="w-3.5 h-3.5" /></button>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>

      {/* ================= LIGHTBOX MODAL OVERLAY PREVIEW NOTA ================= */}
      {previewImage && (
        <div className="fixed inset-0 bg-black/60 z-50 flex items-center justify-center p-4 backdrop-blur-xs animate-in fade-in duration-200">
          <div className="bg-white p-4 rounded-2xl max-w-md w-full max-h-[80vh] flex flex-col justify-between border border-gray-100 shadow-2xl">
            <div className="flex justify-between items-center border-b border-gray-100 pb-2 mb-3">
              <h4 className="font-bold text-xs sm:text-sm text-gray-800 flex items-center gap-1.5">
                <FileText className="w-4 h-4 text-brand" /> Lampiran Bukti Pembayaran
              </h4>
              <button type="button" onClick={() => setPreviewImage(null)} className="p-1 bg-slate-50 hover:bg-slate-100 text-slate-500 rounded-lg cursor-pointer transition">
                <X className="w-4 h-4" />
              </button>
            </div>
            
            <div className="flex-1 overflow-auto bg-slate-50/50 rounded-xl p-2 flex justify-center items-center border border-gray-100">
              <img src={previewImage} alt="Nota Transaksi" className="max-w-full max-h-[50vh] object-contain rounded-lg border shadow-3xs" />
            </div>
            
            <div className="mt-3.5 flex justify-end">
              <a href={previewImage} download="ProFlow_Invoice_Export.jpg" className="w-full sm:w-auto bg-brand hover:bg-brand-hover text-white text-xs font-bold px-4 py-2.5 rounded-xl flex items-center justify-center gap-1.5 shadow-3xs">
                <Download className="w-3.5 h-3.5" /> Unduh Berkas JPG
              </a>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}