"use client";

import React, { useState, useEffect, useRef } from "react";
import { db } from "@/lib/firebase";
import { collection, addDoc, query, where, onSnapshot, orderBy, deleteDoc, doc } from "firebase/firestore";
import { useAuth } from "@/context/AuthContext";
import { Trash2, Image as ImageIcon, Type, PenTool, Eraser, Plus, FileText, Sparkles, RefreshCw } from "lucide-react";

interface Note {
  id: string;
  content: string;
  image?: string;
  createdAt: any;
}

export default function NotesPage() {
  const { user } = useAuth();
  const [notes, setNotes] = useState<Note[]>([]);
  
  // State Input
  const [newNote, setNewNote] = useState("");
  const [selectedImage, setSelectedImage] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<"text" | "draw">("text");

  // Ref untuk Canvas Coret-coret
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [isDrawing, setIsDrawing] = useState(false);
  const [isEraser, setIsEraser] = useState(false);

  useEffect(() => {
    if (!user || !user.uid) return;
    
    const q = query(
      collection(db, "notes"), 
      where("userId", "==", user.uid),
      orderBy("createdAt", "desc")
    );
    
    return onSnapshot(q, (snapshot) => {
      setNotes(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Note)));
    }, (error) => {
      console.error("Gagal memuat catatan:", error);
    });
  }, [user]);

  // --- LOGIKA CANVAS CORET-CORET ---
  useEffect(() => {
    if (activeTab === "draw" && canvasRef.current) {
      const canvas = canvasRef.current;
      const ctx = canvas.getContext("2d");
      if (ctx) {
        ctx.lineCap = "round";
        ctx.lineJoin = "round";
        ctx.lineWidth = isEraser ? 24 : 4;
        ctx.strokeStyle = isEraser ? "#FFFFFF" : "#1e293b";
      }
    }
  }, [activeTab, isEraser]);

  // Helper mendapatkan posisi koordinat akurat (Desktop & Mobile)
  const getCoordinates = (e: any) => {
    const canvas = canvasRef.current;
    if (!canvas) return { x: 0, y: 0 };
    const rect = canvas.getBoundingClientRect();
    
    // Periksa jika event adalah sentuhan mobile (touch)
    if (e.touches && e.touches.length > 0) {
      return {
        x: e.touches[0].clientX - rect.left,
        y: e.touches[0].clientY - rect.top
      };
    }
    // Event mouse standar desktop
    return {
      x: e.clientX - rect.left,
      y: e.clientY - rect.top
    };
  };

  const startDrawing = (e: React.MouseEvent<HTMLCanvasElement> | React.TouchEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;

    const coords = getCoordinates(e);
    ctx.beginPath();
    ctx.moveTo(coords.x, coords.y);
    setIsDrawing(true);
    
    if (e.cancelable) e.preventDefault();
  };

  const draw = (e: React.MouseEvent<HTMLCanvasElement> | React.TouchEvent<HTMLCanvasElement>) => {
    if (!isDrawing) return;
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;

    const coords = getCoordinates(e);
    ctx.lineTo(coords.x, coords.y);
    ctx.stroke();

    if (e.cancelable) e.preventDefault();
  };

  const stopDrawing = () => {
    setIsDrawing(false);
  };

  const clearCanvas = () => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
  };

  // --- LOGIKA UPLOAD GAMBAR ---
  const handleImageChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onloadend = () => {
      setSelectedImage(reader.result as string);
    };
    reader.readAsDataURL(file);
  };

  // --- SIMPAN CATATAN ---
  const handleSaveNote = async () => {
    if (!newNote.trim() && !selectedImage && activeTab === "text") return;
    if (!user) return;

    let finalImage = selectedImage;

    if (activeTab === "draw" && canvasRef.current) {
      const canvas = canvasRef.current;
      finalImage = canvas.toDataURL("image/png");
    }

    try {
      await addDoc(collection(db, "notes"), {
        userId: user.uid,
        content: newNote.trim(),
        image: finalImage || null,
        createdAt: new Date(),
      });

      setNewNote("");
      setSelectedImage(null);
      clearCanvas();
    } catch (error) {
      console.error("Gagal menyimpan catatan:", error);
    }
  };

  const handleDeleteNote = async (id: string) => {
    try {
      await deleteDoc(doc(db, "notes", id));
    } catch (error) {
      console.error("Gagal menghapus catatan:", error);
    }
  };

  return (
    <div className="max-w-7xl mx-auto space-y-6 pb-12 w-full">
      
      {/* Header Panel */}
      <div className="space-y-0.5">
        <h1 className="text-2xl sm:text-3xl font-black text-gray-900 tracking-tight">ProFlow Advanced Notes</h1>
        <p className="text-gray-500 text-xs sm:text-sm">Tulis ide bebas, lampirkan berkas gambar, atau buat sketsa coretan kanvas secara instan.</p>
      </div>

      {/* Pemilih Tipe Pembuatan Catatan (Tabs) */}
      <div className="flex bg-slate-200/60 p-1 rounded-xl w-fit border border-gray-200/30">
        <button
          type="button"
          onClick={() => setActiveTab("text")}
          className={`flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-bold transition duration-200 cursor-pointer ${
            activeTab === "text" ? "bg-brand text-white shadow-xs" : "text-slate-600 hover:text-slate-900"
          }`}
        >
          <Type className="w-3.5 h-3.5" /> Catatan & Gambar
        </button>
        <button
          type="button"
          onClick={() => setActiveTab("draw")}
          className={`flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-bold transition duration-200 cursor-pointer ${
            activeTab === "draw" ? "bg-brand text-white shadow-xs" : "text-slate-600 hover:text-slate-900"
          }`}
        >
          <PenTool className="w-3.5 h-3.5" /> Papan Sketsa
        </button>
      </div>

      {/* KOTAK KREASI UTAMA */}
      <div className="bg-white border border-gray-200/80 rounded-2xl p-5 shadow-2xs space-y-4 max-w-3xl w-full">
        {activeTab === "text" ? (
          /* Mode Teks Biasa + File Gambar */
          <div className="space-y-3">
            <textarea
              value={newNote}
              onChange={(e) => setNewNote(e.target.value)}
              placeholder="Tulis lembar catatan baru di sini..."
              rows={4}
              className="w-full p-3 bg-slate-50 border border-gray-200 rounded-xl text-xs sm:text-sm font-semibold text-slate-800 outline-none focus:bg-white focus:border-brand-border transition duration-200 resize-y"
            />
            
            {/* Pratinjau Upload Gambar */}
            {selectedImage && (
              <div className="relative w-32 h-32 border border-gray-200 rounded-xl overflow-hidden bg-slate-50 shadow-3xs group animate-in fade-in">
                <img src={selectedImage} alt="Preview" className="w-full h-full object-cover" />
                <button
                  type="button"
                  onClick={() => setSelectedImage(null)}
                  className="absolute top-1 right-1 bg-rose-600 hover:bg-rose-700 text-white p-1 rounded-lg opacity-90 hover:opacity-100 transition shadow cursor-pointer"
                >
                  <Trash2 className="w-3 h-3" />
                </button>
              </div>
            )}

            <div className="flex items-center justify-between border-t border-slate-100 pt-3">
              {/* <label className="flex items-center gap-1.5 px-3 py-2 bg-slate-50 text-slate-700 hover:bg-slate-100 border border-gray-200 rounded-xl text-xs font-bold cursor-pointer transition">
                <ImageIcon className="w-3.5 h-3.5 text-gray-400" /> Sisipkan Gambar
                <input type="file" accept="image/*" onChange={handleImageChange} className="hidden" />
              </label> */}
              
              <button onClick={handleSaveNote} className="bg-brand hover:bg-brand-hover text-white px-4 py-2 rounded-xl text-xs font-bold transition shadow-3xs cursor-pointer flex items-center gap-1">
                <Plus className="w-3.5 h-3.5" /> Simpan Catatan
              </button>
            </div>
          </div>
        ) : (
          /* Mode Canvas Drawing / Coret-coret */
          <div className="space-y-3 w-full">
            <div className="flex gap-1.5 items-center flex-wrap mb-1">
              <button
                type="button"
                onClick={() => setIsEraser(false)}
                className={`px-3 py-1.5 rounded-lg border text-xs font-bold flex items-center gap-1 cursor-pointer transition ${!isEraser ? "bg-slate-800 border-slate-800 text-white shadow-3xs" : "bg-slate-50 border-gray-200 text-slate-600"}`}
              >
                <PenTool className="w-3.5 h-3.5" /> Pensil
              </button>
              <button
                type="button"
                onClick={() => setIsEraser(true)}
                className={`px-3 py-1.5 rounded-lg border text-xs font-bold flex items-center gap-1 cursor-pointer transition ${isEraser ? "bg-slate-800 border-slate-800 text-white shadow-3xs" : "bg-slate-50 border-gray-200 text-slate-600"}`}
              >
                <Eraser className="w-3.5 h-3.5" /> Penghapus
              </button>
              <button
                type="button"
                onClick={clearCanvas}
                className="px-3 py-1.5 rounded-lg border border-rose-100 text-xs font-bold flex items-center gap-1 bg-rose-50 text-rose-600 hover:bg-rose-100 transition ml-auto cursor-pointer"
              >
                <RefreshCw className="w-3.5 h-3.5" /> Reset Papan
              </button>
            </div>

            {/* Canvas Box Pembungkus Konten Sketsa */}
            <div className="border border-gray-200 rounded-xl bg-white overflow-hidden shadow-inner flex justify-center w-full touch-none">
              <canvas
                ref={canvasRef}
                width={700}
                height={350}
                onMouseDown={startDrawing}
                onMouseMove={draw}
                onMouseUp={stopDrawing}
                onMouseLeave={stopDrawing}
                onTouchStart={startDrawing}
                onTouchMove={draw}
                onTouchEnd={stopDrawing}
                className="cursor-crosshair bg-white max-w-full"
              />
            </div>

            <div className="flex justify-end border-t border-slate-100 pt-3">
              <button onClick={handleSaveNote} className="bg-brand hover:bg-brand-hover text-white px-4 py-2 rounded-xl text-xs font-bold transition shadow-3xs cursor-pointer flex items-center gap-1">
                <Plus className="w-3.5 h-3.5" /> Simpan Sketsa Coretan
              </button>
            </div>
          </div>
        )}
      </div>

      {/* GRID LAYOUT MENAMPILKAN NOTES (RESPONSIF KARTU MAJALAH) */}
      <div className="space-y-4 w-full">
        <h2 className="text-[10px] font-black text-gray-400 uppercase tracking-wider flex items-center gap-1">
          <FileText className="w-3 h-3 text-brand" /> Koleksi Arsip Catatan ({notes.length})
        </h2>
        
        {notes.length === 0 ? (
          <p className="text-xs text-gray-400 py-8 text-center italic border border-dashed rounded-2xl bg-slate-50/20 max-w-3xl">Belum ada lembar catatan atau sketsa kreatif yang tersimpan.</p>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4 sm:gap-5">
            {notes.map((note) => (
              <div 
                key={note.id} 
                className="p-4 bg-brand-light/30 border border-brand-border/40 rounded-2xl shadow-3xs flex flex-col justify-between gap-3 group hover:shadow-2xs transition relative min-h-[150px] w-full"
              >
                <div className="space-y-2.5 w-full">
                  {/* Render Dokumen Visual Aset */}
                  {note.image && (
                    <div className="w-full max-h-44 border border-brand-border/20 rounded-xl overflow-hidden bg-white shadow-inner flex justify-center items-center">
                      <img src={note.image} alt="Notes Asset" className="max-w-full max-h-44 object-contain rounded-lg" />
                    </div>
                  )}
                  
                  {/* Render Deskripsi Teks */}
                  {note.content && (
                    <p className="text-xs sm:text-sm text-slate-800 font-bold whitespace-pre-wrap break-words leading-relaxed pr-1">
                      {note.content}
                    </p>
                  )}
                </div>

                {/* Footer Card */}
                <div className="flex justify-between items-center border-t border-brand-border/10 pt-2 w-full mt-auto">
                  <span className="text-[9px] font-extrabold text-brand/40 flex items-center gap-0.5">
                    <Sparkles className="w-2.5 h-2.5" /> ProFlow Note
                  </span>
                  <button
                    onClick={() => handleDeleteNote(note.id)}
                    className="text-slate-400 hover:text-rose-600 transition md:opacity-0 group-hover:opacity-100 p-1 cursor-pointer"
                    title="Hapus Catatan"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

    </div>
  );
}