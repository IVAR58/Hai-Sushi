"use client";

import { motion, AnimatePresence, useReducedMotion } from "motion/react";
import { createContext, useContext, type ReactNode } from "react";
import { CheckCircle, LoaderCircle } from "lucide-react";

export type ReceiptPrinterStage = "processing" | "printing" | "complete";
export type ReceiptFeedMotion = "smooth" | "stepped";

interface ReceiptContextValue {
  stage: ReceiptPrinterStage;
  reducedMotion: boolean;
}

const ReceiptContext = createContext<ReceiptContextValue | null>(null);

function useReceipt() {
  const context = useContext(ReceiptContext);
  if (!context) {
    throw new Error("ReceiptPrinter components must be inside Root");
  }
  return context;
}

function Root({
  stage,
  children,
}: {
  stage: ReceiptPrinterStage;
  children: ReactNode;
}) {
  const shouldReduceMotion = useReducedMotion();

  return (
    <ReceiptContext.Provider
      value={{
        stage,
        reducedMotion: Boolean(shouldReduceMotion),
      }}
    >
      <div className="w-full max-w-md mx-auto">{children}</div>
    </ReceiptContext.Provider>
  );
}

function Machine({ children }: { children: ReactNode }) {
  return (
    <div className="relative z-10 rounded-2xl border border-[#444] bg-gradient-to-b from-[#353535] to-[#171717] p-4 shadow-2xl">
      {children}
    </div>
  );
}

function Header({ children }: { children: ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-3 pb-4">
      {children}
    </div>
  );
}

function Screen({ children }: { children: ReactNode }) {
  return (
    <div className="rounded-lg border border-black/40 bg-[#E8E8E3] p-4 text-[#202020] shadow-inner">
      {children}
    </div>
  );
}

function Status() {
  const { stage } = useReceipt();

  return (
    <div className="flex items-center gap-2 border-t border-black/10 pt-3 text-xs font-semibold">
      {stage === "complete" ? (
        <>
          <CheckCircle className="h-4 w-4 text-green-700" />
          <span className="text-green-800">Impression terminée</span>
        </>
      ) : (
        <>
          <LoaderCircle className="h-4 w-4 animate-spin text-[#D92826]" />
          <span>
            {stage === "processing"
              ? "Préparation de votre reçu..."
              : "Impression en cours..."}
          </span>
        </>
      )}
    </div>
  );
}

function Output({ children }: { children: ReactNode }) {
  const { stage, reducedMotion } = useReceipt();

  return (
    <div className="relative mx-auto -mt-1 w-[88%] overflow-hidden">
      <AnimatePresence>
        <motion.div
          initial={{ y: -35, opacity: 0 }}
          animate={{
            y: stage === "processing" ? -35 : 0,
            opacity: stage === "processing" ? 0 : 1,
          }}
          transition={{
            duration: reducedMotion ? 0 : 1.2,
            ease: "easeOut",
          }}
          className="relative"
        >
          {children}
        </motion.div>
      </AnimatePresence>
    </div>
  );
}

function Paper({ children }: { children: ReactNode }) {
  return (
    <div className="relative min-h-40 bg-[#FFFDF5] px-5 py-6 text-[#242424] shadow-lg">
      <div
        className="absolute inset-x-0 top-0 h-2 opacity-20"
        style={{
          backgroundImage: "radial-gradient(circle, #777 1px, transparent 1px)",
          backgroundSize: "5px 5px",
        }}
      />
      <div className="relative">{children}</div>
      <div className="mt-5 border-t border-dashed border-gray-400 pt-3 text-center text-[9px] tracking-[0.2em] text-gray-500">
        HAI SUSHI • ALGER
      </div>
    </div>
  );
}

const ReceiptPrinter = {
  Root,
  Machine,
  Header,
  Screen,
  Status,
  Output,
  Paper,
};

export { ReceiptPrinter };
