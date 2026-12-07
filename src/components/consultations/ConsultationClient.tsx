"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { MessageSquareHeart, Send } from "lucide-react";

interface ThreadSummary {
  id: string;
  subject: string;
  status: string;
  lastMessageAt: string;
  customer: { id: string; fullName: string };
  therapist: { id: string; slug: string; displayName: string };
  service: { id: string; slug: string; name: string } | null;
  messages: {
    id: string;
    body: string;
    senderId: string;
    createdAt: string;
    sender: { id: string; fullName: string; role: string };
  }[];
}

interface ConsultationClientProps {
  currentUserId: string;
  currentUserRole: string;
  initialThreads: ThreadSummary[];
  prefillTherapist?: { id: string; displayName: string } | null;
  prefillService?: { id: string; name: string } | null;
}

export function ConsultationClient({
  currentUserId,
  currentUserRole,
  initialThreads,
  prefillTherapist,
  prefillService,
}: ConsultationClientProps) {
  const router = useRouter();
  const [threads, setThreads] = useState<ThreadSummary[]>(initialThreads);
  const [selectedId, setSelectedId] = useState<string | null>(
    initialThreads[0]?.id ?? null
  );
  const [replyText, setReplyText] = useState("");
  const [newSubject, setNewSubject] = useState(
    prefillService
      ? `Consultation about ${prefillService.name}`
      : prefillTherapist
        ? `Home beauty consultation with ${prefillTherapist.displayName}`
        : ""
  );
  const [newMessage, setNewMessage] = useState("");
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const selectedThread = threads.find((t) => t.id === selectedId) ?? null;

  async function handleStartConsultation(e: React.FormEvent) {
    e.preventDefault();
    if (!prefillTherapist) return;
    setSending(true);
    setError(null);
    try {
      const res = await fetch("/api/consultations", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          therapistId: prefillTherapist.id,
          serviceId: prefillService?.id,
          subject: newSubject,
          initialMessage: newMessage,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "Unable to start consultation");
        return;
      }

      const created: ThreadSummary = {
        ...data.thread,
        customer: { id: currentUserId, fullName: "You" },
      };
      setThreads((prev) => [created, ...prev]);
      setSelectedId(created.id);
      setNewMessage("");
      router.refresh();
    } finally {
      setSending(false);
    }
  }

  async function handleSendReply(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedThread || !replyText.trim()) return;
    setSending(true);
    setError(null);
    try {
      const res = await fetch(
        `/api/consultations/${selectedThread.id}/messages`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ body: replyText.trim() }),
        }
      );
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "Unable to send message");
        return;
      }

      setThreads((prev) =>
        prev.map((t) =>
          t.id === selectedThread.id
            ? {
                ...t,
                messages: [...t.messages, data.message],
                lastMessageAt: data.message.createdAt,
              }
            : t
        )
      );
      setReplyText("");
    } finally {
      setSending(false);
    }
  }

  return (
    <div className="space-y-6">
      {error && (
        <div
          role="alert"
          className="rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
        >
          {error}
        </div>
      )}

      {prefillTherapist && currentUserRole === "CUSTOMER" && (
        <form
          onSubmit={handleStartConsultation}
          className="rounded-3xl border border-border-strong bg-surface p-6"
        >
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-azure-deep">
            Start Pre-Booking Consultation
          </p>
          <h2 className="mt-1 font-display text-2xl font-semibold text-ink">
            Message {prefillTherapist.displayName}
            {prefillService ? ` about ${prefillService.name}` : ""}
          </h2>
          <div className="mt-4 space-y-3">
            <input
              type="text"
              required
              value={newSubject}
              onChange={(e) => setNewSubject(e.target.value)}
              placeholder="Consultation topic"
              className="w-full rounded-xl border border-border-strong bg-canvas px-4 py-2.5 text-sm text-ink"
            />
            <textarea
              required
              rows={3}
              value={newMessage}
              onChange={(e) => setNewMessage(e.target.value)}
              placeholder="Ask about style references, sensitivities, duration, or home setup..."
              className="w-full rounded-xl border border-border-strong bg-canvas px-4 py-2.5 text-sm text-ink"
            />
            <button
              id="consultation-start-btn"
              type="submit"
              disabled={sending}
              className="kokuro-btn-primary inline-flex items-center gap-2 rounded-full px-6 py-2.5 text-xs font-semibold disabled:opacity-60"
            >
              <Send className="h-3.5 w-3.5" />
              {sending ? "Sending..." : "Start Consultation"}
            </button>
          </div>
        </form>
      )}

      <div className="grid gap-6 lg:grid-cols-12">
        {/* Thread List */}
        <aside className="space-y-2.5 lg:col-span-4">
          <h2 className="text-xs font-semibold uppercase tracking-wider text-ink-muted">
            Conversations ({threads.length})
          </h2>
          {threads.length === 0 ? (
            <div className="rounded-2xl border border-border-soft bg-surface p-6 text-sm text-ink-muted">
              No consultation threads yet. Pick any verified therapist to ask
              questions before booking.
            </div>
          ) : (
            threads.map((thread) => (
              <button
                key={thread.id}
                type="button"
                onClick={() => setSelectedId(thread.id)}
                className={`w-full rounded-2xl border p-4 text-left transition-colors ${
                  selectedId === thread.id
                    ? "border-azure bg-surface-soft"
                    : "border-border-soft bg-surface hover:border-border-strong"
                }`}
              >
                <p className="text-xs font-semibold text-azure-deep">
                  {currentUserRole === "THERAPIST"
                    ? thread.customer.fullName
                    : thread.therapist.displayName}
                </p>
                <p className="mt-0.5 text-sm font-semibold text-ink">
                  {thread.subject}
                </p>
                {thread.service && (
                  <p className="mt-1 text-xs text-ink-muted">
                    {thread.service.name}
                  </p>
                )}
              </button>
            ))
          )}
        </aside>

        {/* Active Message Pane */}
        <section className="flex min-h-[420px] flex-col rounded-3xl border border-border-soft bg-surface p-6 lg:col-span-8">
          {!selectedThread ? (
            <div className="flex flex-1 flex-col items-center justify-center text-center text-ink-muted">
              <MessageSquareHeart className="h-8 w-8 text-teal" />
              <p className="mt-3 text-sm">
                Select a conversation to view consultation messages.
              </p>
            </div>
          ) : (
            <>
              <div className="border-b border-border-soft pb-4">
                <h3 className="font-display text-2xl font-semibold text-ink">
                  {selectedThread.subject}
                </h3>
                <p className="text-xs text-ink-muted">
                  Therapist: {selectedThread.therapist.displayName} · Customer:{" "}
                  {selectedThread.customer.fullName}
                </p>
              </div>

              <div className="my-5 flex-1 space-y-3 overflow-y-auto">
                {selectedThread.messages.map((msg) => {
                  const isMine = msg.senderId === currentUserId;
                  return (
                    <div
                      key={msg.id}
                      className={`flex flex-col ${
                        isMine ? "items-end" : "items-start"
                      }`}
                    >
                      <div
                        className={`max-w-[82%] rounded-2xl px-4 py-3 text-sm ${
                          isMine
                            ? "bg-ink text-white"
                            : "border border-border-soft bg-surface-soft text-ink"
                        }`}
                      >
                        <p className="text-[11px] font-semibold opacity-75">
                          {msg.sender.fullName}
                        </p>
                        <p className="mt-1 leading-relaxed">{msg.body}</p>
                      </div>
                    </div>
                  );
                })}
              </div>

              <form
                onSubmit={handleSendReply}
                className="flex items-center gap-2 border-t border-border-soft pt-4"
              >
                <input
                  id="consultation-reply-input"
                  type="text"
                  required
                  value={replyText}
                  onChange={(e) => setReplyText(e.target.value)}
                  placeholder="Write a reply..."
                  className="flex-1 rounded-full border border-border-strong bg-canvas px-4 py-2.5 text-sm text-ink"
                />
                <button
                  id="consultation-send-btn"
                  type="submit"
                  disabled={sending}
                  className="kokuro-btn-primary inline-flex items-center gap-1.5 rounded-full px-5 py-2.5 text-xs font-semibold disabled:opacity-60"
                >
                  <Send className="h-3.5 w-3.5" />
                  Send
                </button>
              </form>
            </>
          )}
        </section>
      </div>
    </div>
  );
}
