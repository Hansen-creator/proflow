"use client";

import React, { useState, useEffect, useRef } from "react";
import { db } from "@/lib/firebase";
import { collection, query, where, onSnapshot, updateDoc, deleteDoc, doc, writeBatch } from "firebase/firestore";
import { useAuth } from "@/context/AuthContext";
import { 
  Trash2, 
  CheckCircle, 
  Circle, 
  Plus, 
  ChevronLeft, 
  ChevronRight, 
  Calendar, 
  Clock, 
  RefreshCw, 
  Volume2, 
  VolumeX, 
  ShieldAlert, 
  BellRing,
  CalendarDays,
  ListTodo,
  AlertTriangle
} from "lucide-react";

interface TodoItem {
  id: string;
  task: string;
  completed: boolean;
  dateStr: string;
  dueTime?: string;
  priority: "LOW" | "MEDIUM" | "HIGH";
  recurring: "NONE" | "DAILY" | "WEEKLY";
}

const INDONESIAN_HOLIDAYS: { [dateStr: string]: string } = {
  "2026-01-01": "Tahun Baru 2026 Masehi",
  "2026-01-18": "Isra Mikraj Nabi Muhammad SAW",
  "2026-02-17": "Tahun Baru Imlek 2577 Kongzili",
  "2026-03-19": "Hari Suci Nyepi (Tahun Baru Saka 1948)",
  "2026-03-20": "Wafat Yesus Kristus & Cuti Bersama",
  "2026-03-21": "Hari Raya Idul Fitri 1447 Hijriah (Hari Ke-1)",
  "2026-03-22": "Hari Raya Idul Fitri 1447 Hijriah (Hari Ke-2) & Paskah",
  "2026-05-01": "Hari Buruh Internasional",
  "2026-05-14": "Hari Kenaikan Yesus Kristus",
  "2026-05-22": "Hari Raya Waisak 2570 BE",
  "2026-05-27": "Hari Raya Idul Adha 1447 Hijriah",
  "2026-06-01": "Hari Lahir Pancasila",
  "2026-06-16": "Tahun Baru Islam 1448 Hijriah",
  "2026-08-17": "Hari Proklamasi Kemerdekaan RI Ke-81",
  "2026-08-25": "Maulid Nabi Muhammad SAW",
  "2026-12-25": "Hari Raya Natal",
};

export default function TodoListPage() {
  const { user } = useAuth();
  const [todos, setTodos] = useState<TodoItem[]>([]);
  const [currentDate, setCurrentDate] = useState(new Date());
  const [selectedDateStr, setSelectedDateStr] = useState<string>("");

  // State Form Input
  const [inputTask, setInputTask] = useState("");
  const [dueTime, setDueTime] = useState("");
  const [priority, setPriority] = useState<"LOW" | "MEDIUM" | "HIGH">("MEDIUM");
  const [recurring, setRecurring] = useState<"NONE" | "DAILY" | "WEEKLY">("NONE");

  // State Alarm & Audio
  const [notificationPermission, setNotificationPermission] = useState<string>("default");
  const [isAlarmRinging, setIsAlarmRinging] = useState(false);
  const [ringingTaskName, setRingingTaskName] = useState("");
  
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const synthIntervalRef = useRef<any>(null);
  const triggeredAlarmsRef = useRef<string[]>([]);
  const activeNotificationRef = useRef<Notification | null>(null);

  // 1. Audio & Notification System Initializer
  useEffect(() => {
    if (typeof window !== "undefined") {
      setNotificationPermission(Notification.permission);
      
      const alarmAudio = new Audio("/alarm.mp3");
      alarmAudio.loop = true;
      audioRef.current = alarmAudio;

      const forceUnlockAudio = () => {
        if (audioRef.current) {
          audioRef.current.play()
            .then(() => {
              audioRef.current?.pause();
              audioRef.current!.currentTime = 0;
            })
            .catch(() => {});
        }
        window.removeEventListener("click", forceUnlockAudio);
      };
      window.addEventListener("click", forceUnlockAudio);
      return () => window.removeEventListener("click", forceUnlockAudio);
    }
  }, []);

  const requestDevicePermission = async () => {
    if (typeof window !== "undefined" && "Notification" in window) {
      const permission = await Notification.requestPermission();
      setNotificationPermission(permission);
    }
  };

  // 2. Ambil data To-Do List dari Firestore
  useEffect(() => {
    if (!user || !user.uid) return;

    const q = query(collection(db, "todos"), where("userId", "==", user.uid));
    const unsubscribe = onSnapshot(q, (snapshot) => {
      setTodos(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as TodoItem)));
    });

    const today = new Date();
    const todayStr = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, "0")}-${String(today.getDate()).padStart(2, "0")}`;
    setSelectedDateStr(todayStr);

    return () => unsubscribe();
  }, [user]);

  // 3. Engine Pemantau Waktu Alarm (Diperiksa berkala setiap 4 detik)
  useEffect(() => {
    const timeWatcher = setInterval(() => {
      const now = new Date();
      const todayDateStr = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
      const currentTimeStr = `${String(now.getHours()).padStart(2, "0")}:${String(now.getMinutes()).padStart(2, "0")}`;

      todos.forEach((todo) => {
        if (
          todo.dateStr === todayDateStr &&
          todo.dueTime === currentTimeStr &&
          !todo.completed &&
          !triggeredAlarmsRef.current.includes(todo.id)
        ) {
          executeRingingAlarm(todo);
        }
      });
    }, 4000);

    return () => clearInterval(timeWatcher);
  }, [todos]);

  const executeRingingAlarm = (todo: TodoItem) => {
    triggeredAlarmsRef.current.push(todo.id);
    setIsAlarmRinging(true);
    setRingingTaskName(todo.task);

    if (audioRef.current) {
      const playPromise = audioRef.current.play();
      if (playPromise !== undefined) {
        playPromise
          .then(() => {
            console.log("File alarm.mp3 sukses diputar.");
          })
          .catch((err) => {
            console.warn("Autoplay MP3 dicegah browser, beralih ke Synthesizer Beep...", err);
            startSynthesizerBeep();
          });
      }
    } else {
      startSynthesizerBeep();
    }

    if (typeof window !== "undefined" && Notification.permission === "granted") {
      const notification = new Notification("Alarm ProFlow Aktif!", {
        body: `Waktunya mengerjakan: "${todo.task}"`,
        icon: "/favicon.ico",
        requireInteraction: true
      });

      notification.onclose = () => {
        stopDeviceAlarm();
      };

      notification.onclick = () => {
        window.focus();
        stopDeviceAlarm();
        notification.close();
      };

      activeNotificationRef.current = notification;
    }
  };

  const startSynthesizerBeep = () => {
    if (synthIntervalRef.current) return;

    const playBeep = () => {
      try {
        const AudioContext = window.AudioContext || (window as any).webkitAudioContext;
        if (!AudioContext) return;
        const ctx = new AudioContext();
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();

        osc.type = "sine";
        osc.frequency.setValueAtTime(880, ctx.currentTime);
        gain.gain.setValueAtTime(0.4, ctx.currentTime);

        osc.connect(gain);
        gain.connect(ctx.destination);

        osc.start();
        osc.stop(ctx.currentTime + 0.3);
      } catch (e) {
        console.error("Synthesizer audio terblokir.", e);
      }
    };

    playBeep();
    synthIntervalRef.current = setInterval(playBeep, 1000);
  };

  const stopDeviceAlarm = () => {
    setIsAlarmRinging(false);
    setRingingTaskName("");
    
    if (audioRef.current) {
      try {
        audioRef.current.pause();
        audioRef.current.currentTime = 0;
      } catch (e) {
        console.error("Gagal menjeda objek audio:", e);
      }
    }
    if (synthIntervalRef.current) {
      clearInterval(synthIntervalRef.current);
      synthIntervalRef.current = null;
    }
    if (activeNotificationRef.current) {
      activeNotificationRef.current.onclose = null;
      activeNotificationRef.current.close();
      activeNotificationRef.current = null;
    }
  };

  // --- LOGIKA GRID KALENDER ---
  const year = currentDate.getFullYear();
  const month = currentDate.getMonth();
  const namaBulan = ["Januari", "Februari", "Maret", "April", "Mei", "Juni", "Juli", "Agustus", "September", "Oktober", "November", "Desember"];

  const firstDayOfMonth = new Date(year, month, 1).getDay();
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const blanks = Array(firstDayOfMonth).fill(null);
  const days = Array.from({ length: daysInMonth }, (_, i) => i + 1);
  const totalSlots = [...blanks, ...days];

  // --- HANDLER DATABASE CRUD ---
  const handleAddTodo = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!inputTask.trim() || !user || !selectedDateStr) return;

    try {
      const batch = writeBatch(db);
      const todosCollectionRef = collection(db, "todos");
      const baseDate = new Date(selectedDateStr);

      let iterations = 1;
      if (recurring === "DAILY") iterations = 7;
      if (recurring === "WEEKLY") iterations = 4;

      for (let i = 0; i < iterations; i++) {
        const targetDate = new Date(baseDate);
        if (recurring === "DAILY") targetDate.setDate(baseDate.getDate() + i);
        if (recurring === "WEEKLY") targetDate.setDate(baseDate.getDate() + i * 7);

        const targetDateStr = `${targetDate.getFullYear()}-${String(targetDate.getMonth() + 1).padStart(2, "0")}-${String(targetDate.getDate()).padStart(2, "0")}`;
        
        const newDocRef = doc(todosCollectionRef);
        batch.set(newDocRef, {
          userId: user.uid,
          task: inputTask.trim(),
          completed: false,
          dateStr: targetDateStr,
          dueTime: dueTime || null,
          priority,
          recurring,
          createdAt: new Date(),
        });
      }

      await batch.commit();
      setInputTask("");
      setDueTime("");
      setPriority("MEDIUM");
      setRecurring("NONE");
    } catch (error) {
      console.error("Gagal menyimpan tugas:", error);
    }
  };

  const toggleComplete = async (id: string, currentStatus: boolean) => {
    await updateDoc(doc(db, "todos", id), { completed: !currentStatus });
    if (!currentStatus) stopDeviceAlarm();
  };

  const handleDeleteTodo = async (id: string) => {
    await deleteDoc(doc(db, "todos", id));
  };

  // --- DRAG & DROP ENGINE ---
  const handleDragStart = (e: React.DragEvent, todoId: string) => {
    e.dataTransfer.setData("text/plain", todoId);
    e.dataTransfer.effectAllowed = "move";
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
  };

  const handleDrop = async (e: React.DragEvent, targetDateStr: string) => {
    e.preventDefault();
    const todoId = e.dataTransfer.getData("text/plain");
    if (!todoId) return;

    try {
      await updateDoc(doc(db, "todos", todoId), { dateStr: targetDateStr });
      setSelectedDateStr(targetDateStr);
    } catch (error) {
      console.error(error);
    }
  };

  const filteredTodos = todos.filter(todo => todo.dateStr === selectedDateStr);
  const activeTodos = filteredTodos
    .filter(todo => !todo.completed)
    .sort((a, b) => (a.dueTime || "23:59").localeCompare(b.dueTime || "23:59"));
  const completedTodos = filteredTodos.filter(todo => todo.completed);

  const getPriorityColor = (prio: string, isSelected: boolean) => {
    if (isSelected) return "bg-white/40";
    if (prio === "HIGH") return "bg-rose-500";
    if (prio === "MEDIUM") return "bg-amber-500";
    return "bg-emerald-500";
  };

  return (
    <div className="max-w-7xl mx-auto space-y-6 pb-12 w-full">
      
      {/* HEADER BANNER ALARM BERDERING */}
      {isAlarmRinging && (
        <div className="w-full bg-gradient-to-r from-rose-600 via-red-600 to-rose-600 text-white p-4 rounded-2xl flex flex-col sm:flex-row items-center justify-between shadow-xl ring-4 ring-rose-500/20 animate-pulse transition duration-300 gap-4">
          <div className="flex items-center gap-3">
            <div className="p-2.5 bg-white/10 rounded-xl animate-bounce">
              <BellRing className="w-5 h-5 text-yellow-300" />
            </div>
            <div>
              <p className="text-xs font-extrabold tracking-wider uppercase text-rose-100">Waktu Kegiatan Tiba</p>
              <p className="text-sm font-bold truncate max-w-xl">Tugas: "{ringingTaskName}"</p>
            </div>
          </div>
          <button 
            onClick={stopDeviceAlarm}
            className="w-full sm:w-auto bg-white text-rose-700 hover:bg-slate-50 text-xs font-bold px-5 py-2.5 rounded-xl flex items-center justify-center gap-2 transition transform active:scale-95 shadow-md cursor-pointer"
          >
            <VolumeX className="w-4 h-4" /> Matikan Alarm
          </button>
        </div>
      )}

      {/* BANNER IZIN NOTIFIKASI */}
      {notificationPermission !== "granted" && (
        <div className="w-full bg-amber-50 border border-amber-200 text-amber-900 p-4 rounded-2xl flex flex-col sm:flex-row items-center justify-between gap-3 shadow-2xs">
          <div className="flex items-start gap-2.5 text-xs sm:text-sm">
            <ShieldAlert className="w-4 h-4 text-amber-500 flex-shrink-0 mt-0.5" />
            <div className="space-y-0.5">
              <p className="font-bold">Izin Alarm Perangkat Belum Aktif</p>
              <p className="text-amber-700 text-xs font-medium">Aktifkan izin sistem operasi agar sinyal push notification ProFlow berjalan lancar.</p>
            </div>
          </div>
          <button onClick={requestDevicePermission} className="w-full sm:w-auto bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold px-4 py-2 rounded-xl transition cursor-pointer shadow-3xs">
            Aktifkan Izin Perangkat
          </button>
        </div>
      )}

      {/* Judul Halaman */}
      <div className="space-y-0.5">
        <h1 className="text-2xl sm:text-3xl font-black text-gray-900 tracking-tight">Kalender To-Do List Pro</h1>
        <p className="text-gray-500 text-xs sm:text-sm">Gunakan sistem drop schedule terintegrasi dengan alarm Audio Synthesizer perangkat.</p>
      </div>

      {/* GRID UTAMA (RESPONSIF FLUID MULTI DEVICE) */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start w-full">
        
        {/* ================= PANEL KIRI: MATRIKS KALENDER ================= */}
        <div className="lg:col-span-2 bg-white p-4 sm:p-5 rounded-2xl border border-gray-200/80 shadow-2xs space-y-4 w-full">
          <div className="flex justify-between items-center border-b border-gray-100 pb-3">
            <h2 className="text-sm sm:text-base font-bold text-gray-800 flex items-center gap-2">
              <CalendarDays className="w-4 h-4 text-brand" /> {namaBulan[month]} {year}
            </h2>
            <div className="flex gap-1.5">
              <button onClick={() => setCurrentDate(new Date(year, month - 1, 1))} className="p-1.5 hover:bg-slate-50 active:bg-slate-100 rounded-xl border border-gray-200 text-gray-600 cursor-pointer transition"><ChevronLeft className="w-4 h-4" /></button>
              <button onClick={() => setCurrentDate(new Date(year, month + 1, 1))} className="p-1.5 hover:bg-slate-50 active:bg-slate-100 rounded-xl border border-gray-200 text-gray-600 cursor-pointer transition"><ChevronRight className="w-4 h-4" /></button>
            </div>
          </div>

          {/* Hari dalam Seminggu */}
          <div className="grid grid-cols-7 gap-1 text-center text-[10px] sm:text-xs font-black text-gray-400 py-0.5 uppercase tracking-wider">
            <div className="text-rose-500">Min</div><div>Sen</div><div>Sel</div><div>Rab</div><div>Kam</div><div>Jum</div><div>Sab</div>
          </div>

          {/* Grid Angka Hari */}
          <div className="grid grid-cols-7 gap-1.5 sm:gap-2">
            {totalSlots.map((day, index) => {
              if (day === null) return <div key={`empty-${index}`} className="aspect-square bg-slate-50/20 border border-transparent rounded-xl" />;

              const thisDateStr = `${year}-${String(month + 1).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
              const holidayName = INDONESIAN_HOLIDAYS[thisDateStr];
              const isSunday = index % 7 === 0;
              const dayTodos = todos.filter(t => t.dateStr === thisDateStr);
              const isSelected = selectedDateStr === thisDateStr;

              return (
                <div
                  key={`day-${day}`}
                  onDragOver={handleDragOver}
                  onDrop={(e) => handleDrop(e, thisDateStr)}
                  className={`aspect-square p-1 sm:p-2 rounded-xl border flex flex-col justify-between text-left transition-all relative group cursor-pointer ${
                    isSelected 
                      ? "bg-brand border-brand text-white shadow-md shadow-brand/20" 
                      : "bg-white hover:bg-slate-50 border-gray-100"
                  }`}
                  style={{ minHeight: "65px" }}
                >
                  <button type="button" onClick={() => setSelectedDateStr(thisDateStr)} className="w-full h-full flex flex-col justify-between items-start text-left cursor-pointer focus:outline-none">
                    <span className={`text-xs font-black ${(isSunday || !!holidayName) && !isSelected ? "text-rose-500" : isSelected ? "text-white" : "text-slate-700"}`}>{day}</span>
                    
                    {/* Indikator Titik Prioritas */}
                    {dayTodos.length > 0 && (
                      <div className="flex gap-0.5 sm:gap-1 mt-auto flex-wrap max-w-full">
                        {dayTodos.slice(0, 4).map(t => (
                          <span key={t.id} className={`w-1 sm:w-1.5 h-1 sm:h-1.5 rounded-full ${getPriorityColor(t.priority, isSelected)}`} />
                        ))}
                      </div>
                    )}
                  </button>

                  {/* Popover Keterangan Hari Libur Nasional */}
                  {holidayName && (
                    <div className="absolute bottom-full left-1/2 -translate-x-1/2 mb-1.5 hidden group-hover:block z-20 w-36 bg-slate-900 text-white text-[9px] p-2 rounded-lg text-center leading-tight shadow-xl pointer-events-none border border-slate-800">
                      {holidayName}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>

        {/* ================= PANEL KANAN: FORM INPUT & AGENDA LIST ================= */}
        <div className="bg-white p-4 sm:p-5 rounded-2xl border border-gray-200/80 shadow-2xs space-y-4 w-full">
          <div className="border-b border-gray-100 pb-2.5">
            <h3 className="text-[10px] font-black text-gray-400 uppercase tracking-wider flex items-center gap-1">
              <ListTodo className="w-3 h-3 text-brand" /> Manajer Agenda
            </h3>
            <p className="text-sm font-bold text-gray-800 mt-0.5">
              {selectedDateStr ? `${selectedDateStr.split("-")[2]} ${namaBulan[parseInt(selectedDateStr.split("-")[1]) - 1]} ${selectedDateStr.split("-")[0]}` : ""}
            </p>
          </div>

          {/* Form Create Agenda */}
          <form onSubmit={handleAddTodo} className="space-y-3 bg-slate-50/60 p-3 rounded-xl border border-gray-100">
            <div>
              <input type="text" value={inputTask} onChange={e => setInputTask(e.target.value)} placeholder="Nama kegiatan harian..." className="w-full p-2.5 bg-white border border-gray-200 rounded-lg text-xs font-semibold text-slate-800 outline-none focus:border-brand-border focus:ring-1 focus:ring-brand-light transition" required />
            </div>
            
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="text-[10px] text-gray-400 font-bold block mb-0.5">Due Time</label>
                <input type="time" value={dueTime} onChange={e => setDueTime(e.target.value)} className="w-full p-2 bg-white border border-gray-200 rounded-lg text-xs font-semibold text-slate-800 outline-none transition" />
              </div>
              <div>
                <label className="text-[10px] text-gray-400 font-bold block mb-0.5">Prioritas</label>
                <select value={priority} onChange={e => setPriority(e.target.value as any)} className="w-full p-2 bg-white border border-gray-200 rounded-lg text-xs font-bold text-slate-700 outline-none transition">
                  <option value="LOW">Low</option>
                  <option value="MEDIUM">Medium</option>
                  <option value="HIGH">High</option>
                </select>
              </div>
            </div>

            <div>
              <label className="text-[10px] text-gray-400 font-bold block mb-0.5">Ulangi Rutinitas</label>
              <select value={recurring} onChange={e => setRecurring(e.target.value as any)} className="w-full p-2 bg-white border border-gray-200 rounded-lg text-xs font-bold text-slate-700 outline-none transition">
                <option value="NONE">Tidak Pernah Berulang</option>
                <option value="DAILY">Setiap Hari (Selama 1 Minggu)</option>
                <option value="WEEKLY">Setiap Minggu (Selama 1 Bulan)</option>
              </select>
            </div>

            <button type="submit" className="w-full bg-brand hover:bg-brand-hover text-white py-2.5 rounded-lg text-xs font-bold transition flex items-center justify-center gap-1 shadow-3xs cursor-pointer">
              <Plus className="w-3.5 h-3.5" /> Tambahkan ke Jadwal
            </button>
          </form>

          {/* Wrapper Konten List Agenda */}
          <div className="space-y-4 max-h-[350px] overflow-y-auto pr-1">
            
            {/* Tugas Aktif */}
            <div className="space-y-2">
              <h4 className="text-[10px] font-black text-gray-400 uppercase tracking-wider">Tugas Aktif ({activeTodos.length})</h4>
              {activeTodos.length === 0 ? (
                <p className="text-xs text-gray-400 py-3 italic text-center bg-slate-50/20 border border-dashed rounded-xl">Tidak ada tugas aktif.</p>
              ) : (
                <div className="space-y-2">
                  {activeTodos.map(todo => (
                    <div
                      key={todo.id}
                      draggable
                      onDragStart={(e) => handleDragStart(e, todo.id)}
                      className="flex items-center justify-between p-3 bg-white text-xs border border-gray-100 rounded-xl hover:border-brand-border transition cursor-grab active:cursor-grabbing group shadow-3xs"
                    >
                      <div className="flex items-start gap-2.5 min-w-0 flex-1">
                        <button type="button" onClick={() => toggleComplete(todo.id, todo.completed)} className="mt-0.5 flex-shrink-0 cursor-pointer">
                          <Circle className="w-4 h-4 text-gray-300 hover:text-brand" />
                        </button>
                        <div className="min-w-0 flex-1">
                          <p className="font-bold text-slate-800 break-words pr-2">{todo.task}</p>
                          <div className="flex flex-wrap items-center gap-1.5 mt-1 text-[9px] font-bold">
                            {todo.dueTime && <span className="text-brand bg-brand-light px-1.5 py-0.5 rounded flex items-center gap-0.5"><Clock className="w-2.5 h-2.5" /> {todo.dueTime}</span>}
                            <span className={`px-1.5 py-0.5 rounded text-white ${todo.priority === 'HIGH' ? 'bg-rose-500' : todo.priority === 'MEDIUM' ? 'bg-amber-500' : 'bg-emerald-500'}`}>{todo.priority}</span>
                            {todo.recurring !== "NONE" && <span className="bg-purple-50 text-purple-600 px-1.5 py-0.5 rounded flex items-center gap-0.5"><RefreshCw className="w-2.5 h-2.5" /> {todo.recurring}</span>}
                          </div>
                        </div>
                      </div>
                      <button onClick={() => handleDeleteTodo(todo.id)} className="text-gray-300 hover:text-rose-500 p-0.5 md:opacity-0 group-hover:opacity-100 transition flex-shrink-0 cursor-pointer"><Trash2 className="w-3.5 h-3.5" /></button>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Tugas Selesai */}
            {completedTodos.length > 0 && (
              <div className="space-y-2">
                <h4 className="text-[10px] font-black text-gray-400 uppercase tracking-wider">Selesai ({completedTodos.length})</h4>
                <div className="border border-gray-100 rounded-xl divide-y divide-gray-50 bg-slate-50/30 overflow-hidden opacity-60 shadow-3xs">
                  {completedTodos.map(todo => (
                    <div key={todo.id} className="flex items-center justify-between p-2.5 bg-slate-50/50 text-xs">
                      <button onClick={() => toggleComplete(todo.id, todo.completed)} className="flex items-center gap-2.5 text-left flex-1 min-w-0 cursor-pointer">
                        <CheckCircle className="w-4 h-4 text-emerald-500 flex-shrink-0" />
                        <span className="text-gray-400 line-through truncate font-bold">{todo.task}</span>
                      </button>
                      <button onClick={() => handleDeleteTodo(todo.id)} className="text-gray-400 hover:text-rose-500 p-0.5 flex-shrink-0 cursor-pointer"><Trash2 className="w-3.5 h-3.5" /></button>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>

      </div>
    </div>
  );
}