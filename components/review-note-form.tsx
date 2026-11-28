"use client";

import { CheckCircle2, Loader2, NotebookPen } from "lucide-react";
import { useState, type FormEvent } from "react";
import { saveReviewNote } from "@/app/actions";
import type { PeriodType } from "@/lib/period";
import { formatPeriodLabel } from "@/lib/period";

type InitialNote = {
  whatWorked: string | null;
  mistakes: string | null;
  nextGoals: string | null;
};

export function ReviewNoteForm({
  periodType,
  periodKey,
  initial,
}: {
  periodType: PeriodType;
  periodKey: string;
  initial?: InitialNote | null;
}) {
  const [whatWorked, setWhatWorked] = useState(initial?.whatWorked ?? "");
  const [mistakes, setMistakes] = useState(initial?.mistakes ?? "");
  const [nextGoals, setNextGoals] = useState(initial?.nextGoals ?? "");
  const [pending, setPending] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPending(true);
    setMessage("");
    setError("");
    try {
      const result = await saveReviewNote({
        periodType,
        periodKey,
        whatWorked,
        mistakes,
        nextGoals,
      });
      if (!result.ok) setError(result.error);
      else setMessage("Catatan evaluasi berhasil disimpan.");
    } catch {
      setError("Gagal menyimpan catatan. Silakan coba lagi.");
    } finally {
      setPending(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="card p-5 sm:p-6">
      <div className="mb-5 flex items-center gap-2">
        <span
          className="flex h-9 w-9 items-center justify-center rounded-xl"
          style={{ background: "var(--accent-soft)", color: "var(--accent)" }}
        >
          <NotebookPen size={17} />
        </span>
        <div>
          <h3 className="section-title">Jurnal Evaluasi</h3>
          <p className="muted text-[11px]">{formatPeriodLabel(periodType, periodKey)}</p>
        </div>
      </div>

      <div className="space-y-4">
        {[
          {
            label: "Apa yang berjalan baik?",
            placeholder: "Contoh: Disiplin menunggu konfirmasi breakout pada NVDA dan AAPL.",
            value: whatWorked,
            set: setWhatWorked,
          },
          {
            label: "Kesalahan utama periode ini",
            placeholder: "Contoh: Terlalu lama menahan META setelah stop loss tertembus.",
            value: mistakes,
            set: setMistakes,
          },
          {
            label: "Target periode berikutnya",
            placeholder: "Contoh: Maksimal 2 trade per hari, tekuk R:R minimal 1:2.",
            value: nextGoals,
            set: setNextGoals,
          },
        ].map((field) => (
          <div key={field.label}>
            <label className="label">{field.label}</label>
            <textarea
              className="input min-h-[92px] resize-y"
              placeholder={field.placeholder}
              value={field.value}
              onChange={(e) => field.set(e.target.value)}
              maxLength={5000}
            />
          </div>
        ))}
      </div>

      {message && (
        <div className="mt-4 flex items-center gap-2 text-xs font-semibold text-emerald-400">
          <CheckCircle2 size={14} /> {message}
        </div>
      )}
      {error && <div className="mt-4 text-xs font-semibold text-rose-400">{error}</div>}

      <div className="mt-5 flex justify-end">
        <button type="submit" className="btn btn-primary" disabled={pending}>
          {pending ? <Loader2 size={16} className="animate-spin" /> : null}
          {pending ? "Menyimpan…" : "Simpan Catatan"}
        </button>
      </div>
    </form>
  );
}
