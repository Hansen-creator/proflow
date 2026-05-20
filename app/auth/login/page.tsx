"use client";

import { useAuth } from "@/context/AuthContext";
import { useEffect, useRef } from "react";
import { useRouter } from "next/navigation";
import * as THREE from "three";
import { Sparkles, BrainCircuit } from "lucide-react";

export default function LoginPage() {
  const { loginWithGoogle, user, loading } = useAuth();
  const router = useRouter();
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    if (!loading && user) {
      router.push("/dashboard/beranda");
    }
  }, [user, loading, router]);

  // THREE.JS Engine - Elegan & Minimalis (Tidak Mencolok)
  useEffect(() => {
    if (typeof window === "undefined" || !canvasRef.current) return;

    const canvas = canvasRef.current;
    const scene = new THREE.Scene();
    scene.fog = new THREE.FogExp2(0x0f172a, 0.05); // Menyesuaikan warna slate-900 bawaan Tailwind

    const camera = new THREE.PerspectiveCamera(75, canvas.width / canvas.height, 0.1, 1000);
    camera.position.z = 10;

    const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));

    const resizeCanvas = () => {
      if (!canvas.parentElement) return;
      const width = canvas.parentElement.clientWidth;
      const height = canvas.parentElement.clientHeight;
      if (canvas.width !== width || canvas.height !== height) {
        renderer.setSize(width, height, false);
        camera.aspect = width / height;
        camera.updateProjectionMatrix();
      }
    };
    resizeCanvas();
    window.addEventListener('resize', resizeCanvas);

    // Partikel Halus Melayang (Tenang dan Rapi)
    const count = 40;
    const geometry = new THREE.BufferGeometry();
    const positions = new Float32Array(count * 3);

    for (let i = 0; i < count * 3; i += 3) {
      positions[i] = (Math.random() - 0.5) * 15;     // X
      positions[i + 1] = (Math.random() - 0.5) * 10; // Y
      positions[i + 2] = (Math.random() - 0.5) * 10; // Z
    }

    geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));

    // Desain Node Partikel Bulat Kecil Minimalis
    const material = new THREE.PointsMaterial({
      size: 0.08,
      color: 0x38bdf8, // Warna Sky-400 yang lembut
      transparent: true,
      opacity: 0.4,
    });

    const points = new THREE.Points(geometry, material);
    scene.add(points);

    // Pencahayaan Studio Tipis
    const ambientLight = new THREE.AmbientLight(0xffffff, 0.6);
    scene.add(ambientLight);

    // Animasi Pergerakan Lambat (Efek Kalem)
    const clock = new THREE.Clock();
    const animate = () => {
      const elapsedTime = clock.getElapsedTime();

      points.rotation.y = elapsedTime * 0.02;
      points.rotation.x = elapsedTime * 0.01;

      renderer.render(scene, camera);
      requestAnimationFrame(animate);
    };
    animate();

    return () => {
      window.removeEventListener('resize', resizeCanvas);
      scene.clear();
      geometry.dispose();
      material.dispose();
      renderer.dispose();
    };
  }, [loading]);

  if (loading) {
    return (
      <div className="flex h-screen items-center justify-center bg-slate-900 text-white">
        <div className="flex flex-col items-center gap-3">
          <BrainCircuit className="w-10 h-10 text-sky-400 animate-pulse" />
          <p className="text-[11px] font-bold uppercase tracking-widest text-slate-400">Menyiapkan Ruang Kerja...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="relative flex h-screen w-full items-center justify-center bg-slate-900 overflow-hidden">
      
      {/* Background Simpel Canvas Layer */}
      <div className="absolute inset-0 z-0 h-full w-full opacity-70">
        <canvas ref={canvasRef} className="h-full w-full" />
      </div>

      {/* Box Card Login Clean & Minimalis */}
      <div className="relative z-10 w-full max-w-sm mx-4">
        <div className="w-full p-8 bg-slate-900/60 backdrop-blur-xl rounded-2xl text-center border border-slate-800 shadow-xl space-y-6">
          
          {/* Logo Section */}
          <div className="space-y-2.5">
            <div className="space-y-0.5">
              <h1 className="text-2xl font-black tracking-tight text-white">
                Pro<span className="text-sky-400">Flow</span>
              </h1>
              <p className="text-[10px] text-slate-400 font-bold tracking-widest uppercase">Productivity Workspace</p>
            </div>
          </div>

          {/* Deskripsi Kalem */}
          <p className="text-slate-400 text-xs leading-relaxed font-medium px-4">
            Kelola data agenda kegiatan, rekam log keuangan bulanan, dan catat ide penting dalam satu ekosistem yang terintegrasi.
          </p>

          {/* Tombol Login Bersih */}
          <div className="space-y-4 pt-4 border-t border-slate-800">
            <button
              onClick={loginWithGoogle}
              className="w-full flex items-center justify-center gap-2.5 bg-white hover:bg-slate-50 text-slate-950 py-3 px-4 rounded-xl transition duration-150 font-bold text-xs shadow-sm group cursor-pointer"
            >
              <img 
                src="https://www.gstatic.com/firebasejs/ui/2.0.0/images/auth/google.svg" 
                alt="Google" 
                className="w-4 h-4 transition-transform group-hover:scale-105" 
              />
              Masuk dengan Akun Google
            </button>
            <p className="text-[10px] text-slate-500 font-medium leading-relaxed px-4">
              Seluruh enkripsi penyimpanan data terikat aman pada hak akses otentikasi Google Firebase.
            </p>
          </div>

        </div>
      </div>

      {/* Gradasi Lembut untuk Efek Fokus Gelap */}
      <div className="absolute inset-0 z-5 pointer-events-none bg-[radial-gradient(ellipse_at_center,_rgba(15,23,42,0)_20%,_rgba(15,23,42,0.8)_80%)]" />

    </div>
  );
}