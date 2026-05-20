"use client";

import React, { useState, useEffect, useRef } from "react";
import { db } from "@/lib/firebase";
import { collection, addDoc, query, where, onSnapshot, updateDoc, deleteDoc, doc, orderBy, writeBatch } from "firebase/firestore";
import { useAuth } from "@/context/AuthContext";
import { 
  Trash2, 
  ArrowLeft, 
  ArrowRight, 
  Clock, 
  Download, 
  Upload, 
  Plus, 
  CheckCircle2, 
  Circle,
  KanbanSquare,
  FileSpreadsheet,
  Layers,
  CheckSquare,
  AlertCircle,
  X
} from "lucide-react";
import * as XLSX from "xlsx";

interface SubTask {
  id: string;
  title: string;
  completed: boolean;
}

interface Task {
  id: string;
  title: string;
  description?: string;
  status: "TODO" | "IN_PROGRESS" | "DONE";
  priority: "LOW" | "MEDIUM" | "HIGH";
  subtasks: SubTask[];
  createdAt: any;
  startedAt?: any;
  completedAt?: any;
}

export default function MiniJiraPage() {
  const { user } = useAuth();
  const [tasks, setTasks] = useState<Task[]>([]);
  const fileInputRef = useRef<HTMLInputElement>(null);
  
  // State Form Input Utama
  const [taskTitle, setTaskTitle] = useState("");
  const [taskDesc, setTaskDesc] = useState("");
  const [priority, setPriority] = useState<"LOW" | "MEDIUM" | "HIGH">("MEDIUM");
  const [uploadStatus, setUploadStatus] = useState<string | null>(null);

  // State Input Sub-task per Task ID
  const [newSubtaskTexts, setNewSubtaskTexts] = useState<{ [taskId: string]: string }>({});

  useEffect(() => {
    if (!user || !user.uid) return;

    const q = query(
      collection(db, "tasks"), 
      where("userId", "==", user.uid), 
      orderBy("createdAt", "asc")
    );

    const unsubscribe = onSnapshot(q, (snapshot) => {
      setTasks(snapshot.docs.map(doc => {
        const data = doc.data();
        return {
          id: doc.id,
          ...data,
          subtasks: data.subtasks || [],
          createdAt: data.createdAt?.toDate ? data.createdAt.toDate() : data.createdAt,
          startedAt: data.startedAt?.toDate ? data.startedAt.toDate() : data.startedAt,
          completedAt: data.completedAt?.toDate ? data.completedAt.toDate() : data.completedAt,
        } as Task;
      }));
    }, (error) => {
      console.error("Gagal memuat data Mini Jira:", error);
    });

    return () => unsubscribe();
  }, [user]);

  // Handler Tambah Sub-task ke Dalam Array Tugas Utama
  const handleAddSubtask = async (taskId: string) => {
    const text = newSubtaskTexts[taskId]?.trim();
    if (!text) return;

    const currentTask = tasks.find(t => t.id === taskId);
    if (!currentTask) return;

    const newSub: SubTask = {
      id: crypto.randomUUID(),
      title: text,
      completed: false
    };

    const updatedSubtasks = [...currentTask.subtasks, newSub];

    await updateDoc(doc(db, "tasks", taskId), {
      subtasks: updatedSubtasks
    });

    setNewSubtaskTexts(prev => ({ ...prev, [taskId]: "" }));
  };

  // Handler Toggle Status Checklist Sub-task
  const handleToggleSubtask = async (taskId: string, subtaskId: string) => {
    const currentTask = tasks.find(t => t.id === taskId);
    if (!currentTask) return;

    const updatedSubtasks = currentTask.subtasks.map(sub => {
      if (sub.id === subtaskId) {
        return { ...sub, completed: !sub.completed };
      }
      return sub;
    });

    await updateDoc(doc(db, "tasks", taskId), {
      subtasks: updatedSubtasks
    });
  };

  // Handler Hapus Sub-task individu
  const handleDeleteSubtask = async (taskId: string, subtaskId: string) => {
    const currentTask = tasks.find(t => t.id === taskId);
    if (!currentTask) return;

    const updatedSubtasks = currentTask.subtasks.filter(sub => sub.id !== subtaskId);

    await updateDoc(doc(db, "tasks", taskId), {
      subtasks: updatedSubtasks
    });
  };

  // Handler Excel Template Generator
  const downloadExcelTemplate = () => {
    const templateData = [
      { Title: "Refactor API", Description: "Ganti query ke PostgreSQL", Priority: "HIGH" },
      { Title: "Slicing Landing Page", Description: "Gunakan Tailwind CSS", Priority: "MEDIUM" }
    ];
    const worksheet = XLSX.utils.json_to_sheet(templateData);
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, "Template");
    worksheet["!cols"] = [{ wch: 30 }, { wch: 45 }, { wch: 15 }];
    XLSX.writeFile(workbook, "ProFlow_Jira_Template.xlsx");
  };

  // Handler Bulk Upload Excel
  const handleExcelUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !user) return;

    setUploadStatus("Memproses file...");
    const reader = new FileReader();

    reader.onload = async (evt) => {
      try {
        const bstr = evt.target?.result;
        const workbook = XLSX.read(bstr, { type: "binary" });
        const sheetName = workbook.SheetNames[0];
        const rawData = XLSX.utils.sheet_to_json(workbook.Sheets[sheetName]) as any[];

        if (rawData.length === 0) {
          setUploadStatus("Gagal: File kosong.");
          return;
        }

        const batch = writeBatch(db);
        const tasksCollectionRef = collection(db, "tasks");
        let validRowsCount = 0;

        rawData.forEach((row) => {
          if (row.Title || row.title) {
            const finalTitle = row.Title || row.title;
            const finalDesc = row.Description || row.description || "";
            let finalPriority = (row.Priority || row.priority || "MEDIUM").toUpperCase();
            if (!["LOW", "MEDIUM", "HIGH"].includes(finalPriority)) finalPriority = "MEDIUM";

            const newDocRef = doc(tasksCollectionRef);
            batch.set(newDocRef, {
              userId: user.uid,
              title: finalTitle.toString().trim(),
              description: finalDesc.toString().trim(),
              status: "TODO",
              priority: finalPriority,
              subtasks: [],
              createdAt: new Date(),
            });
            validRowsCount++;
          }
        });

        if (validRowsCount > 0) {
          await batch.commit();
          setUploadStatus(`Sukses mengimpor ${validRowsCount} tugas utama!`);
        } else {
          setUploadStatus("Gagal: Format kolom salah.");
        }
      } catch (err) {
        setUploadStatus("Terjadi kesalahan.");
      } finally {
        if (fileInputRef.current) fileInputRef.current.value = "";
      }
    };
    reader.readAsBinaryString(file);
  };

  const addTask = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!taskTitle.trim() || !user) return;
    
    await addDoc(collection(db, "tasks"), {
      userId: user.uid,
      title: taskTitle.trim(),
      description: taskDesc.trim() || "",
      status: "TODO",
      priority: priority,
      subtasks: [],
      createdAt: new Date(),
    });
    
    setTaskTitle("");
    setTaskDesc("");
    setPriority("MEDIUM");
  };

  const moveTaskForward = async (id: string, currentStatus: "TODO" | "IN_PROGRESS") => {
    const updateData: any = {};
    if (currentStatus === "TODO") {
      updateData.status = "IN_PROGRESS";
      updateData.startedAt = new Date();
    } else if (currentStatus === "IN_PROGRESS") {
      updateData.status = "DONE";
      updateData.completedAt = new Date();
    }
    await updateDoc(doc(db, "tasks", id), updateData);
  };

  const moveTaskBackward = async (id: string, currentStatus: "IN_PROGRESS" | "DONE") => {
    const updateData: any = {};
    if (currentStatus === "IN_PROGRESS") {
      updateData.status = "TODO";
      updateData.startedAt = null; 
    } else if (currentStatus === "DONE") {
      updateData.status = "IN_PROGRESS";
      updateData.completedAt = null;
    }
    await updateDoc(doc(db, "tasks", id), updateData);
  };

  const deleteTask = async (id: string) => {
    await deleteDoc(doc(db, "tasks", id));
  };

  const formatTime = (date: any) => {
    if (!date) return "";
    const d = new Date(date);
    return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) + " - " + d.toLocaleDateString([], { day: 'numeric', month: 'short' });
  };

  const getPriorityBadge = (prio: "LOW" | "MEDIUM" | "HIGH") => {
    switch (prio) {
      case "HIGH": return "bg-rose-50 text-rose-700 border-rose-200/50";
      case "MEDIUM": return "bg-amber-50 text-amber-700 border-amber-200/50";
      case "LOW": return "bg-emerald-50 text-emerald-700 border-emerald-200/50";
    }
  };

  const columns: ("TODO" | "IN_PROGRESS" | "DONE")[] = ["TODO", "IN_PROGRESS", "DONE"];

  return (
    <div className="max-w-7xl mx-auto space-y-6 pb-12 w-full">
      {/* Top Header Panel */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div className="space-y-0.5">
          <h1 className="text-2xl sm:text-3xl font-black text-gray-900 tracking-tight">ProFlow Mini Jira</h1>
          <p className="text-gray-500 text-xs sm:text-sm">Kelola master task, pecah menjadi sub-task kerjaan kecil, dan geser alur statusnya.</p>
        </div>

        <div className="flex flex-wrap items-center gap-2 bg-white p-2.5 rounded-xl border border-gray-200/80 shadow-3xs w-fit">
          <button onClick={downloadExcelTemplate} className="flex items-center gap-1.5 px-3 py-2 bg-emerald-50 border border-emerald-200/60 text-emerald-700 hover:bg-emerald-100/70 transition rounded-lg text-xs font-bold cursor-pointer">
            <Download className="w-3.5 h-3.5" /> Template Excel
          </button>
          <label className="flex items-center gap-1.5 px-3 py-2 bg-brand-light border border-brand-border/40 text-brand hover:bg-brand-light/80 transition rounded-lg text-xs font-bold cursor-pointer">
            <Upload className="w-3.5 h-3.5" /> Impor Massal
            <input ref={fileInputRef} type="file" accept=".xlsx, .xls" onChange={handleExcelUpload} className="hidden" />
          </label>
        </div>
      </div>

      {uploadStatus && (
        <div className="p-3 rounded-xl text-xs font-bold bg-brand-light text-brand border border-brand-border/40 flex justify-between items-center animate-in fade-in">
          <span className="flex items-center gap-1.5"><FileSpreadsheet className="w-4 h-4" /> {uploadStatus}</span>
          <button onClick={() => setUploadStatus(null)} className="p-0.5 bg-white/40 hover:bg-white/70 rounded-md transition cursor-pointer"><X className="w-3.5 h-3.5" /></button>
        </div>
      )}

      {/* Main Container Workflows */}
      <div className="space-y-6">
        {/* Form Input Master Task */}
        <form onSubmit={addTask} className="bg-white p-5 rounded-2xl border border-gray-200/80 shadow-2xs space-y-4 max-w-2xl w-full">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="sm:col-span-2">
              <label className="text-[11px] font-bold text-gray-400 uppercase tracking-wider block mb-1">Nama Task Utama</label>
              <input value={taskTitle} onChange={e => setTaskTitle(e.target.value)} type="text" placeholder="Contoh: Integrasi API Payment Gateways..." className="w-full p-2.5 bg-slate-50 border border-gray-200 rounded-xl text-xs font-semibold text-slate-800 outline-none focus:bg-white focus:border-brand-border transition" required />
            </div>
            <div>
              <label className="text-[11px] font-bold text-gray-400 uppercase tracking-wider block mb-1">Prioritas</label>
              <select value={priority} onChange={e => setPriority(e.target.value as any)} className="w-full p-2.5 bg-slate-50 border border-gray-200 rounded-xl text-xs font-bold text-slate-700 outline-none transition cursor-pointer">
                <option value="LOW">Low</option>
                <option value="MEDIUM">Medium</option>
                <option value="HIGH">High</option>
              </select>
            </div>
          </div>
          <div>
            <label className="text-[11px] font-bold text-gray-400 uppercase tracking-wider block mb-1">Deskripsi Ruang Lingkup (Opsional)</label>
            <textarea value={taskDesc} onChange={e => setTaskDesc(e.target.value)} placeholder="Tulis instruksi atau catatan penunjang fitur di sini..." rows={1} className="w-full p-2.5 bg-slate-50 border border-gray-200 rounded-xl text-xs font-semibold text-slate-800 outline-none focus:bg-white focus:border-brand-border transition resize-none" />
          </div>
          <div className="flex justify-end">
            <button type="submit" className="bg-brand hover:bg-brand-hover text-white px-4 py-2 rounded-xl text-xs font-bold transition shadow-3xs cursor-pointer">
              Buat Isu Utama
            </button>
          </div>
        </form>

        {/* Board Display - Responsive Grid (Desktop: 3 Kolom, Mobile/Tablet: Stacked/Scrollable) */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-5 w-full items-start">
          {columns.map(col => {
            const currentTasks = tasks.filter(t => t.status === col);
            return (
              <div key={col} className="bg-slate-50 border border-gray-200/60 p-4 rounded-2xl min-h-[500px] flex flex-col w-full shadow-3xs">
                <div className="flex justify-between items-center mb-3 border-b border-gray-200/40 pb-2">
                  <h3 className="font-black text-[11px] text-slate-500 uppercase tracking-wider flex items-center gap-1.5">
                    <Layers className="w-3.5 h-3.5 text-slate-400" />
                    {col === "IN_PROGRESS" ? "In Progress" : col}
                  </h3>
                  <span className="text-xs font-extrabold bg-slate-200/80 text-slate-700 px-2 py-0.5 rounded-full">{currentTasks.length}</span>
                </div>

                {/* Task Item Wrapper */}
                <div className="space-y-3.5 flex-1 overflow-y-auto pr-0.5 max-h-[600px]">
                  {currentTasks.map(task => {
                    const completedSubs = task.subtasks.filter(s => s.completed).length;
                    const totalSubs = task.subtasks.length;

                    return (
                      <div key={task.id} className="p-4 bg-white border border-gray-100 rounded-xl shadow-3xs flex flex-col gap-3 group relative hover:border-brand-border transition duration-200">
                        {/* Header Item Card */}
                        <div className="flex justify-between items-center w-full">
                          <span className={`text-[9px] font-black px-2 py-0.5 rounded-md border tracking-wide ${getPriorityBadge(task.priority)}`}>
                            {task.priority}
                          </span>
                          <button onClick={() => deleteTask(task.id)} className="text-gray-300 hover:text-rose-500 transition p-0.5 md:opacity-0 group-hover:opacity-100 cursor-pointer">
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>

                        {/* Title & Description */}
                        <div className="space-y-0.5">
                          <h4 className="text-xs sm:text-sm font-bold text-slate-800 leading-snug">{task.title}</h4>
                          {task.description && <p className="text-[11px] text-slate-400 font-medium leading-relaxed">{task.description}</p>}
                        </div>

                        {/* ================= AREA SUB-TASKS (CHECKLIST) ================= */}
                        <div className="bg-slate-50/80 p-2.5 rounded-xl border border-gray-100 space-y-2 mt-0.5">
                          <div className="flex justify-between items-center text-[10px] font-bold text-slate-500">
                            <span className="flex items-center gap-1"><CheckSquare className="w-3 h-3 text-slate-400" /> Sub-Tasks</span>
                            <span className="text-[9px] bg-slate-200/60 px-1.5 py-0.2 rounded font-black text-slate-600">{completedSubs}/{totalSubs} Selesai</span>
                          </div>

                          {/* Render Subtask List */}
                          {task.subtasks.length > 0 && (
                            <div className="space-y-1 max-h-[140px] overflow-y-auto pr-0.5">
                              {task.subtasks.map(sub => (
                                <div key={sub.id} className="flex items-center justify-between gap-2 bg-white p-1.5 rounded-lg border border-gray-100 text-[11px] shadow-3xs group/sub">
                                  <button onClick={() => handleToggleSubtask(task.id, sub.id)} className="flex items-center gap-2 text-left flex-1 min-w-0 cursor-pointer focus:outline-none">
                                    {sub.completed ? (
                                      <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500 flex-shrink-0" />
                                    ) : (
                                      <Circle className="w-3.5 h-3.5 text-slate-300 hover:text-brand flex-shrink-0" />
                                    )}
                                    <span className={`truncate font-semibold text-slate-700 ${sub.completed ? "line-through text-slate-400" : ""}`}>
                                      {sub.title}
                                    </span>
                                  </button>
                                  <button onClick={() => handleDeleteSubtask(task.id, sub.id)} className="text-gray-300 hover:text-rose-500 md:opacity-0 group-hover/sub:opacity-100 transition p-0.5 cursor-pointer">
                                    <X className="w-3 h-3" />
                                  </button>
                                </div>
                              ))}
                            </div>
                          )}

                          {/* Form Mini Input Subtask */}
                          <div className="flex gap-1 mt-1">
                            <input 
                              type="text" 
                              placeholder="Tambah item kerjaan..." 
                              value={newSubtaskTexts[task.id] || ""}
                              onChange={e => setNewSubtaskTexts(prev => ({ ...prev, [task.id]: e.target.value }))}
                              onKeyDown={e => e.key === 'Enter' && (e.preventDefault(), handleAddSubtask(task.id))}
                              className="flex-1 text-[11px] p-1.5 bg-white border border-gray-200 rounded-lg text-slate-800 outline-none focus:border-brand-border transition"
                            />
                            <button type="button" onClick={() => handleAddSubtask(task.id)} className="p-1.5 bg-white hover:bg-brand hover:text-white border border-gray-200 rounded-lg text-slate-500 transition shadow-3xs cursor-pointer flex items-center justify-center">
                              <Plus className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>

                        {/* Timestamp Tracker Track */}
                        <div className="border-t border-gray-100 pt-2 text-[9px] font-bold text-gray-400 space-y-0.5">
                          <div className="flex items-center gap-1"><Clock className="w-2.5 h-2.5 text-gray-300" /> Created: {formatTime(task.createdAt)}</div>
                          {task.startedAt && <div className="text-brand flex items-center gap-1"><Clock className="w-2.5 h-2.5 opacity-60" /> Started: {formatTime(task.startedAt)}</div>}
                          {task.completedAt && <div className="text-emerald-600 flex items-center gap-1"><Clock className="w-2.5 h-2.5 opacity-60" /> Done: {formatTime(task.completedAt)}</div>}
                        </div>

                        {/* Navigation Buttons */}
                        <div className="flex justify-between items-center border-t border-gray-100/60 pt-2.5 mt-0.5">
                          {task.status !== "TODO" ? (
                            <button onClick={() => moveTaskBackward(task.id, task.status as any)} className="text-[10px] text-gray-400 font-extrabold flex items-center gap-0.5 hover:text-slate-700 transition cursor-pointer">
                              <ArrowLeft className="w-3 h-3" /> Kembali
                            </button>
                          ) : <div />}
                          {task.status !== "DONE" ? (
                            <button onClick={() => moveTaskForward(task.id, task.status as any)} className="text-[10px] text-brand font-black flex items-center gap-0.5 hover:text-brand-hover transition ml-auto cursor-pointer">
                              Maju <ArrowRight className="w-3 h-3" />
                            </button>
                          ) : <div />}
                        </div>
                      </div>
                    );
                  })}
                  
                  {currentTasks.length === 0 && (
                    <div className="text-center py-10 border border-dashed border-gray-200 rounded-2xl text-xs text-gray-400 bg-white/50 font-medium">
                      Belum ada laporan tugas.
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}