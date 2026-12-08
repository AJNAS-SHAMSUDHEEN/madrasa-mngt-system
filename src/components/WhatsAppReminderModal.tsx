"use client";

import { useState } from "react";
import { AlertTriangle, ExternalLink, MessageCircle, X } from "lucide-react";
import { FeeRecordDoc } from "@/lib/fee-service";
import {
  buildWhatsAppClickToChatUrl,
  buildWhatsAppReminderMessage,
  formatWhatsAppNumber,
} from "@/lib/fee-logic";

interface WhatsAppReminderModalProps {
  record: FeeRecordDoc;
  institutionName: string;
  onClose: () => void;
}

export default function WhatsAppReminderModal({
  record,
  institutionName,
  onClose,
}: WhatsAppReminderModalProps) {
  const [language, setLanguage] = useState<"en" | "ml">("en");
  const [message, setMessage] = useState(() =>
    buildWhatsAppReminderMessage({
      studentName: record.studentName,
      className: record.className,
      feePeriod: `${record.planName} (${record.feePeriod})`,
      totalFee: record.totalPayable,
      amountPaid: record.paidAmount,
      balance: record.balanceAmount,
      dueDate: record.dueDate,
      institutionName,
      language: "en",
    })
  );

  const formattedPhone = formatWhatsAppNumber(record.guardianPhone);
  const waUrl = buildWhatsAppClickToChatUrl(record.guardianPhone, message);

  function switchLanguage(nextLang: "en" | "ml") {
    setLanguage(nextLang);
    setMessage(
      buildWhatsAppReminderMessage({
        studentName: record.studentName,
        className: record.className,
        feePeriod: `${record.planName} (${record.feePeriod})`,
        totalFee: record.totalPayable,
        amountPaid: record.paidAmount,
        balance: record.balanceAmount,
        dueDate: record.dueDate,
        institutionName,
        language: nextLang,
      })
    );
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
      <div className="w-full max-w-lg rounded-2xl bg-white p-6 shadow-xl border border-slate-200 space-y-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2 font-bold text-slate-900">
            <MessageCircle className="h-5 w-5 text-emerald-600" />
            WhatsApp Fee Reminder
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="rounded-xl bg-slate-50 border border-slate-200 p-3 text-xs space-y-1">
          <div>
            <strong>Student:</strong> {record.studentName} ({record.rollNumber})
          </div>
          <div>
            <strong>Guardian:</strong> {record.guardianName || "—"} •{" "}
            <strong>Number:</strong> {record.guardianPhone || "Missing"}
          </div>
          <div>
            <strong>Outstanding Balance:</strong>{" "}
            <span className="font-bold text-red-700">
              ₹{record.balanceAmount.toLocaleString("en-IN")}
            </span>
          </div>
        </div>

        {!formattedPhone ? (
          <div className="rounded-xl border border-red-200 bg-red-50 p-3.5 flex items-start gap-2.5 text-xs text-red-800">
            <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" />
            <div>
              <strong>Missing or invalid WhatsApp number.</strong> Please update the
              guardian&apos;s phone number in the student profile before sending a reminder.
            </div>
          </div>
        ) : (
          <>
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-600">
                Template Language
              </span>
              <div className="flex gap-1.5">
                <button
                  type="button"
                  onClick={() => switchLanguage("en")}
                  className={`rounded-lg px-3 py-1 text-xs font-semibold cursor-pointer ${
                    language === "en"
                      ? "bg-brand-primary text-white"
                      : "bg-slate-100 text-slate-700"
                  }`}
                >
                  English
                </button>
                <button
                  type="button"
                  onClick={() => switchLanguage("ml")}
                  className={`rounded-lg px-3 py-1 text-xs font-semibold cursor-pointer ${
                    language === "ml"
                      ? "bg-brand-primary text-white"
                      : "bg-slate-100 text-slate-700"
                  }`}
                >
                  മലയാളം
                </button>
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Review &amp; Edit Message (Manual Send)
              </label>
              <textarea
                rows={8}
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                className="w-full rounded-xl border border-slate-300 p-3 text-xs leading-relaxed text-slate-800 focus:border-brand-primary focus:outline-none"
              />
            </div>

            <p className="text-[11px] text-slate-500">
              Clicking below opens WhatsApp (+{formattedPhone}) so you can review and send
              manually.
            </p>
          </>
        )}

        <div className="flex justify-end gap-2 pt-1">
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl border border-slate-300 px-4 py-2 text-xs font-semibold text-slate-700 cursor-pointer"
          >
            Close
          </button>
          {waUrl && (
            <a
              href={waUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 rounded-xl bg-brand-primary px-4 py-2 text-xs font-semibold text-white hover:bg-brand-primary-hover transition"
            >
              <ExternalLink className="h-3.5 w-3.5" />
              Open WhatsApp
            </a>
          )}
        </div>
      </div>
    </div>
  );
}
