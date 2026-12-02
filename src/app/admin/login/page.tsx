"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { Lock, AlertCircle, ShieldCheck } from "lucide-react";
import { HaiSushiLogo } from "@/components/HaiSushiLogo";

export default function AdminLoginPage() {
  const router = useRouter();
  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);

    try {
      const res = await fetch("/api/admin/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ identifier, password }),
      });

      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Échec de connexion.");
        setLoading(false);
        return;
      }

      router.push("/admin");
      router.refresh();
    } catch {
      setError("Erreur réseau. Veuillez réessayer.");
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen bg-[#F2F2F0] flex flex-col items-center justify-center p-4">
      <div className="w-full max-w-md bg-white border border-[#DCDCD6] shadow-xl overflow-hidden">
        <div className="bg-[#202020] px-8 py-7 text-white border-b-4 border-[#D92826]">
          <HaiSushiLogo theme="dark" compact />
          <p className="text-[11px] uppercase tracking-[0.2em] text-white/70 mt-4 font-semibold">
            Portail d’Administration Sécurisé
          </p>
        </div>

        <form onSubmit={handleSubmit} className="p-8 space-y-5">
          {error && (
            <div className="p-3.5 bg-red-50 border-l-2 border-[#D92826] text-xs text-[#9E1C1A] flex items-start gap-2">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-[#202020] mb-1.5">
              Identifiant ou E-mail
            </label>
            <input
              type="text"
              required
              autoComplete="username"
              value={identifier}
              onChange={(e) => setIdentifier(e.target.value)}
              placeholder="admin"
              className="w-full h-11 px-3.5 border border-[#CFCFC8] text-sm focus:outline-none focus:border-[#202020]"
            />
          </div>

          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-[#202020] mb-1.5">
              Mot de passe
            </label>
            <input
              type="password"
              required
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••••••"
              className="w-full h-11 px-3.5 border border-[#CFCFC8] text-sm focus:outline-none focus:border-[#202020]"
            />
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full h-12 bg-[#D92826] hover:bg-[#B51E1C] disabled:opacity-60 text-white text-xs font-bold uppercase tracking-[0.16em] flex items-center justify-center gap-2 transition-colors cursor-pointer"
          >
            <Lock className="w-4 h-4" />
            <span>{loading ? "Authentification..." : "Se connecter"}</span>
          </button>

          <div className="pt-3 border-t border-[#ECECE7] flex items-center gap-2 text-[11px] text-[#666661]">
            <ShieldCheck className="w-4 h-4 text-[#D92826] shrink-0" />
            <span>
              Accès restreint au personnel autorisé HAI SUSHI. Sessions chiffrées
              avec expiration automatique.
            </span>
          </div>
        </form>
      </div>
    </div>
  );
}
