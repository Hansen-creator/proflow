"use client";

import { useAuth } from "@/context/AuthContext";
import { useState, useEffect } from "react";
import { db } from "@/lib/firebase";
import { collection, query, where, onSnapshot, doc } from "firebase/firestore";
import { 
  TrendingDown, 
  TrendingUp, 
  FileText, 
  KanbanSquare, 
  CheckSquare, 
  Clock, 
  Target, 
  AlertCircle, 
  ArrowRight,
  PlusCircle,
  Calendar,
  Wallet,
  Activity,
  Compass
} from "lucide-react";
import Link from "next/link";

interface BudgetSettings {
  monthlyLimit: number;
  savingsTarget: number;
}

interface TodoItem {
  id: string;
  task: string;
  completed: boolean;
  dateStr: string;
  dueTime?: string;
  priority: "LOW" | "MEDIUM" | "HIGH";
}

export default function BerandaPage() {
  const { user } = useAuth();
  
  // Keuangan States
  const [expenseCount, setExpenseCount] = useState(0);
  const [totalIncome, setTotalIncome] = useState(0);
  const [totalExpense, setTotalExpense] = useState(0);
  const [monthlyLimit, setMonthlyLimit] = useState(2000000);
  const [savingsTarget, setSavingsTarget] = useState(5000000);

  // Notes State
  const [notesCount, setNotesCount] = useState(0);

  // Mini Jira Kanban States
  const [tasksCount, setTasksCount] = useState(0);
  const [todoTasksCount, setTodoTasksCount] = useState(0);
  const [inProgressTasksCount, setInProgressTasksCount] = useState(0);

  // To-Do List States
  const [todayTodos, setTodayTodos] = useState<TodoItem[]>([]);

  useEffect(() => {
    if (!user || !user.uid) return;

    // 1. DATA TRANSAKSI & ANGGARAN (EXPENSE TRACKER)
    const qExpenses = query(collection(db, "expenses"), where("userId", "==", user.uid));
    const unsubExpenses = onSnapshot(qExpenses, (snapshot) => {
      let income = 0;
      let expense = 0;
      snapshot.docs.forEach(doc => {
        const data = doc.data();
        if (data.type === "expense") expense += data.amount;
        if (data.type === "income") income += data.amount;
      });
      setTotalIncome(income);
      setTotalExpense(expense);
      setExpenseCount(snapshot.size);
    }, (error) => console.error("Expenses error:", error));

    // Ambil Limit Budget & Target Tabungan Bulanan
    const unsubBudget = onSnapshot(doc(db, "budget_settings", user.uid), (docSnap) => {
      if (docSnap.exists()) {
        const data = docSnap.data() as BudgetSettings;
        setMonthlyLimit(data.monthlyLimit || 2000000);
        setSavingsTarget(data.savingsTarget || 5000000);
      }
    });

    // 2. DATA NOTES
    const qNotes = query(collection(db, "notes"), where("userId", "==", user.uid));
    const unsubNotes = onSnapshot(qNotes, (snapshot) => {
      setNotesCount(snapshot.size);
    }, (error) => console.error("Notes error:", error));

    // 3. DATA MINI JIRA KANBAN TASKS
    const qTasks = query(collection(db, "tasks"), where("userId", "==", user.uid));
    const unsubTasks = onSnapshot(qTasks, (snapshot) => {
      let active = 0;
      let todoCount = 0;
      let inProgressCount = 0;
      
      snapshot.docs.forEach(doc => {
        const status = doc.data().status;
        if (status !== "DONE") active++;
        if (status === "TODO") todoCount++;
        if (status === "IN_PROGRESS") inProgressCount++;
      });
      
      setTasksCount(active);
      setTodoTasksCount(todoCount);
      setInProgressTasksCount(inProgressCount);
    }, (error) => console.error("Tasks error:", error));

    // 4. DATA AGENDA TO-DO LIST HARI INI
    const now = new Date();
    const todayStr = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;

    const qTodos = query(
      collection(db, "todos"), 
      where("userId", "==", user.uid),
      where("dateStr", "==", todayStr)
    );
    const unsubTodos = onSnapshot(qTodos, (snapshot) => {
      const items = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as TodoItem));
      items.sort((a, b) => (a.dueTime || "23:59").localeCompare(b.dueTime || "23:59"));
      setTodayTodos(items);
    }, (error) => console.error("Todos error:", error));

    return () => {
      unsubExpenses();
      unsubBudget();
      unsubNotes();
      unsubTasks();
      unsubTodos();
    };
  }, [user]);

  if (!user) {
    return (
      <div className="flex items-center justify-center min-h-[50vh]">
        <p className="text-sm text-gray-500 animate-pulse">Memuat keselarasan data ProFlow...</p>
      </div>
    );
  }

  // Kalkulasi Finansial Dashboard
  const netSavings = totalIncome - totalExpense;
  const budgetProgress = (totalExpense / monthlyLimit) * 100;
  const savingsProgress = (netSavings / savingsTarget) * 100;
  
  // Kalkulasi Persentase To-Do Selesai Hari Ini
  const totalTodayTodos = todayTodos.length;
  const completedTodayTodos = todayTodos.filter(t => t.completed).length;
  const todoProgress = totalTodayTodos > 0 ? (completedTodayTodos / totalTodayTodos) * 100 : 0;

  return (
    <div className="max-w-7xl mx-auto space-y-6 sm:space-y-8 pb-20 md:pb-10 w-full">
      
      {/* ================= BIILAH WELCOME BANNER UTAMA ================= */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between border-b border-gray-200/60 pb-5 gap-4">
        <div className="space-y-0.5">
          <h1 className="text-2xl sm:text-3xl font-black text-gray-900 tracking-tight">Selamat Datang, {user.displayName}</h1>
          <p className="text-gray-500 text-xs sm:text-sm">Pantauan ekosistem produktivitas dan finansial Anda dalam satu ruang kendali.</p>
        </div>
        <div className="text-xs font-bold text-slate-500 bg-white border border-gray-200 px-3.5 py-2 rounded-xl w-fit shadow-2xs flex items-center gap-2">
          <Calendar className="w-4 h-4 text-brand" />
          <span>{new Date().toLocaleDateString("id-ID", { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}</span>
        </div>
      </div>

      {/* ================= BARIS 1: METRIK CORE UTAMA (GRID RESPONSIF) ================= */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-5">
        
        {/* Tabungan Bersih */}
        <div className="p-5 bg-white rounded-2xl border border-gray-200/80 shadow-2xs space-y-3.5">
          <div className="flex justify-between items-center">
            <span className="text-[11px] font-bold text-gray-400 uppercase tracking-wider">Tabungan Bersih</span>
            <div className={`p-2 rounded-xl ${netSavings >= 0 ? "bg-emerald-50 text-emerald-600" : "bg-rose-50 text-rose-600"}`}>
              {netSavings >= 0 ? <TrendingUp className="w-4 h-4" /> : <TrendingDown className="w-4 h-4" />}
            </div>
          </div>
          <div>
            <p className="text-xl sm:text-2xl font-black text-gray-900">Rp {netSavings.toLocaleString()}</p>
            <p className="text-[10px] sm:text-[11px] text-gray-400 mt-0.5 font-medium">{expenseCount} riwayat transaksi aktif</p>
          </div>
        </div>

        {/* Mini Jira */}
        <div className="p-5 bg-white rounded-2xl border border-gray-200/80 shadow-2xs space-y-3.5">
          <div className="flex justify-between items-center">
            <span className="text-[11px] font-bold text-gray-400 uppercase tracking-wider">Mini Jira Active</span>
            <div className="p-2 bg-blue-50 text-blue-600 rounded-xl">
              <KanbanSquare className="w-4 h-4" />
            </div>
          </div>
          <div>
            <p className="text-xl sm:text-2xl font-black text-gray-900">{tasksCount} Isu Aktif</p>
            <p className="text-[10px] sm:text-[11px] text-gray-400 mt-0.5 font-medium">{todoTasksCount} TODO · {inProgressTasksCount} IN_PROGRESS</p>
          </div>
        </div>

        {/* Agenda Hari Ini */}
        <div className="p-5 bg-white rounded-2xl border border-gray-200/80 shadow-2xs space-y-3.5">
          <div className="flex justify-between items-center">
            <span className="text-[11px] font-bold text-gray-400 uppercase tracking-wider">Agenda Hari Ini</span>
            <div className="p-2 bg-purple-50 text-purple-600 rounded-xl">
              <CheckSquare className="w-4 h-4" />
            </div>
          </div>
          <div>
            <p className="text-xl sm:text-2xl font-black text-gray-900">{completedTodayTodos}/{totalTodayTodos} Selesai</p>
            <div className="w-full bg-slate-100 rounded-full h-1.5 mt-2.5 overflow-hidden">
              <div className="bg-purple-600 h-full rounded-full transition-all duration-500" style={{ width: `${todoProgress}%` }} />
            </div>
          </div>
        </div>

        {/* Notes Count */}
        <div className="p-5 bg-white rounded-2xl border border-gray-200/80 shadow-2xs space-y-3.5">
          <div className="flex justify-between items-center">
            <span className="text-[11px] font-bold text-gray-400 uppercase tracking-wider">Catatan Cepat</span>
            <div className="p-2 bg-amber-50 text-amber-600 rounded-xl">
              <FileText className="w-4 h-4" />
            </div>
          </div>
          <div>
            <p className="text-xl sm:text-2xl font-black text-gray-900">{notesCount} Lembar</p>
            <p className="text-[10px] sm:text-[11px] text-gray-400 mt-0.5 font-medium">Berisi ide teks & coretan sketsa</p>
          </div>
        </div>

      </div>

      {/* ================= BARIS 2: ANALISIS MANDIRI FINANSIAL & AGENDA HARIAN ================= */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5 sm:gap-6 items-start">
        
        {/* KOLOM KIRI & TENGAH (FLUID DI DESKTOP, STACKED DI MOBILE) */}
        <div className="lg:col-span-2 space-y-5 sm:space-y-6 w-full">
          
          {/* Tracker Finansial Progress */}
          <div className="bg-white p-5 sm:p-6 rounded-2xl border border-gray-200/80 shadow-2xs space-y-5">
            <h3 className="font-bold text-xs sm:text-sm text-gray-900 flex items-center gap-2 tracking-tight">
              <Activity className="w-4 h-4 text-brand" /> Evaluasi Batas & Target Finansial
            </h3>
            
            <div className="space-y-4">
              {/* Progress Limit Bulanan */}
              <div className="space-y-1.5">
                <div className="flex flex-col sm:flex-row sm:justify-between text-xs font-semibold gap-0.5">
                  <span className="text-gray-400">Ambang Batas Pengeluaran Bulanan</span>
                  <span className="text-gray-700 font-bold">Rp {totalExpense.toLocaleString()} / Rp {monthlyLimit.toLocaleString()}</span>
                </div>
                <div className="w-full bg-slate-100 rounded-full h-2 overflow-hidden">
                  <div 
                    className={`h-full rounded-full transition-all duration-500 ${budgetProgress > 90 ? "bg-rose-500" : "bg-brand"}`}
                    style={{ width: `${Math.min(budgetProgress, 100)}%` }}
                  />
                </div>
                {budgetProgress > 100 && (
                  <p className="text-[10px] text-rose-600 font-extrabold flex items-center gap-1 mt-1">
                    <AlertCircle className="w-3.5 h-3.5" /> Peringatan: Anggaran pengeluaran bulanan terlampaui!
                  </p>
                )}
              </div>

              {/* Progress Target Tabungan */}
              <div className="space-y-1.5">
                <div className="flex flex-col sm:flex-row sm:justify-between text-xs font-semibold gap-0.5">
                  <span className="text-gray-400">Pencapaian Target Tabungan Mandiri</span>
                  <span className="text-gray-700 font-bold">Rp {Math.max(netSavings, 0).toLocaleString()} / Rp {savingsTarget.toLocaleString()}</span>
                </div>
                <div className="w-full bg-slate-100 rounded-full h-2 overflow-hidden">
                  <div 
                    className="h-full rounded-full bg-emerald-500 transition-all duration-500"
                    style={{ width: `${Math.min(Math.max(savingsProgress, 0), 100)}%` }}
                  />
                </div>
              </div>
            </div>
          </div>

          {/* Akses Cepat Jalan Pintas */}
          <div className="bg-white p-5 sm:p-6 rounded-2xl border border-gray-200/80 shadow-2xs space-y-4">
            <h3 className="font-bold text-xs sm:text-sm text-gray-900 flex items-center gap-1.5">
              <Compass className="w-4 h-4 text-brand" /> Akses Navigasi Cepat
            </h3>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 w-full">
              <Link href="/dashboard/to-do-list" className="p-3 bg-slate-50/50 border border-gray-100 rounded-xl hover:border-brand-border text-center transition group flex flex-col justify-center items-center">
                <CheckSquare className="w-5 h-5 text-purple-500 mb-1 group-hover:scale-105 transition duration-200" />
                <span className="text-[11px] font-bold text-gray-700 block">Buka Kalender</span>
              </Link>
              <Link href="/dashboard/expense-tracker" className="p-3 bg-slate-50/50 border border-gray-100 rounded-xl hover:border-brand-border text-center transition group flex flex-col justify-center items-center">
                <Wallet className="w-5 h-5 text-emerald-500 mb-1 group-hover:scale-105 transition duration-200" />
                <span className="text-[11px] font-bold text-gray-700 block">Catat Dompet</span>
              </Link>
              <Link href="/dashboard/mini-jira" className="p-3 bg-slate-50/50 border border-gray-100 rounded-xl hover:border-brand-border text-center transition group flex flex-col justify-center items-center">
                <KanbanSquare className="w-5 h-5 text-brand mb-1 group-hover:scale-105 transition duration-200" />
                <span className="text-[11px] font-bold text-gray-700 block">Papan Kanban</span>
              </Link>
              <Link href="/dashboard/notes" className="p-3 bg-slate-50/50 border border-gray-100 rounded-xl hover:border-brand-border text-center transition group flex flex-col justify-center items-center">
                <PlusCircle className="w-5 h-5 text-amber-500 mb-1 group-hover:scale-105 transition duration-200" />
                <span className="text-[11px] font-bold text-gray-700 block">Tambah Ide</span>
              </Link>
            </div>
          </div>

        </div>

        {/* KOLOM KANAN: JADWAL KEGIATAN TO-DO HARI INI */}
        <div className="bg-white p-5 sm:p-6 rounded-2xl border border-gray-200/80 shadow-2xs flex flex-col justify-between min-h-[350px] w-full">
          <div className="space-y-4">
            <div className="flex justify-between items-center border-b border-gray-100 pb-2.5">
              <h3 className="font-bold text-xs sm:text-sm text-gray-900 flex items-center gap-1.5">
                <Clock className="w-4 h-4 text-purple-500" /> Rencana Hari Ini
              </h3>
              <Link href="/dashboard/to-do-list" className="text-[11px] text-brand hover:underline flex items-center gap-0.5 font-bold">
                Kelola <ArrowRight className="w-3 h-3" />
              </Link>
            </div>

            {/* List Tugas Kecil Hari Ini */}
            <div className="space-y-2 max-h-[280px] overflow-y-auto pr-1">
              {todayTodos.length === 0 ? (
                <div className="text-center py-14 text-gray-400 space-y-0.5">
                  <p className="text-xs font-semibold">Tidak ada agenda untuk hari ini.</p>
                  <p className="text-[10px] text-gray-300">Santai sejenak atau susun jadwal baru.</p>
                </div>
              ) : (
                todayTodos.map((todo) => (
                  <div 
                    key={todo.id} 
                    className={`p-2.5 rounded-xl border flex items-center justify-between text-[11px] sm:text-xs gap-3 transition ${
                      todo.completed ? "bg-slate-50/80 border-slate-100/60 opacity-60" : "bg-white border-gray-100 shadow-2xs"
                    }`}
                  >
                    <div className="flex items-center gap-2 min-w-0 flex-1">
                      <span className={`w-1 h-6 rounded-full flex-shrink-0 ${
                        todo.priority === "HIGH" ? "bg-rose-500" : todo.priority === "MEDIUM" ? "bg-amber-500" : "bg-emerald-500"
                      }`} />
                      <div className="min-w-0 flex-1">
                        <p className={`font-bold text-slate-800 truncate ${todo.completed ? "line-through text-gray-400" : ""}`}>
                          {todo.task}
                        </p>
                        {todo.dueTime && (
                          <span className="text-[9px] sm:text-[10px] text-brand font-bold bg-brand-light px-1 rounded mt-0.5 inline-block">
                            {todo.dueTime}
                          </span>
                        )}
                      </div>
                    </div>
                    <div className="flex-shrink-0">
                      {todo.completed ? (
                        <span className="text-[9px] text-emerald-600 font-extrabold bg-emerald-50 px-1.5 py-0.5 rounded-md">Done</span>
                      ) : (
                        <span className="text-[9px] text-brand font-extrabold bg-brand-light px-1.5 py-0.5 rounded-md">Aktif</span>
                      )}
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>

          {/* Persentase Target Bawah */}
          {totalTodayTodos > 0 && (
            <div className="border-t border-gray-100 border-dashed pt-3 mt-4 flex items-center justify-between text-[11px] text-gray-400 font-medium">
              <span className="flex items-center gap-1"><Target className="w-3.5 h-3.5 text-emerald-500" /> Rasio Fokus Terpenuhi</span>
              <span className="font-extrabold text-slate-800">{Math.round(todoProgress)}%</span>
            </div>
          )}

        </div>

      </div>

    </div>
  );
}