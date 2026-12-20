import { useState } from "react";
import { Send } from "lucide-react";
import { formatDateTime } from "../utils/formatters.js";

function buildTimelineEvents(incident) {
  const events = [
    {
      id: "evt-open",
      kind: "open",
      author: "ServicePulse Bot",
      time: incident.startedAt,
      message: `Incident opened — ${incident.triggerReason}`,
    },
  ];

  if (incident.acknowledgedAt) {
    events.push({
      id: "evt-ack",
      kind: "acknowledged",
      author: "On-call Engineer",
      time: incident.acknowledgedAt,
      message: "Incident acknowledged and under investigation.",
    });
  }

  (incident.notes || []).forEach((note) => {
    events.push({
      id: note._id || `${note.author}-${note.createdAt}`,
      kind: "note",
      author: note.author,
      time: note.createdAt,
      message: note.message,
    });
  });

  if (incident.resolvedAt) {
    events.push({
      id: "evt-resolved",
      kind: "resolved",
      author: "Resolution",
      time: incident.resolvedAt,
      message: "Incident marked resolved.",
    });
  }

  return events.sort(
    (a, b) => new Date(a.time).getTime() - new Date(b.time).getTime()
  );
}

export default function IncidentNotesTimeline({
  incident,
  submitting = false,
  onAddNote,
}) {
  const [author, setAuthor] = useState("");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  const events = buildTimelineEvents(incident);

  const handleSubmit = async (e) => {
    e.preventDefault();
    const trimmedAuthor = author.trim();
    const trimmedMessage = message.trim();

    if (!trimmedAuthor || !trimmedMessage) {
      setError("Both author name and note message are required.");
      return;
    }

    setError("");
    try {
      await onAddNote({ author: trimmedAuthor, message: trimmedMessage });
      setMessage("");
    } catch (err) {
      setError(err?.message || "Failed to add note.");
    }
  };

  return (
    <div>
      <div className="timeline">
        {events.map((event) => (
          <div key={event.id} className="timeline-item">
            <span className={`timeline-dot ${event.kind}`} />
            <div className="timeline-box">
              <div className="timeline-head">
                <span className="timeline-author">{event.author}</span>
                <span className="timeline-time mono">
                  {formatDateTime(event.time)}
                </span>
              </div>
              <div className="timeline-message">{event.message}</div>
            </div>
          </div>
        ))}
      </div>

      <form className="note-form" onSubmit={handleSubmit}>
        <div style={{ fontSize: 12.5, fontWeight: 600, color: "var(--text-secondary)" }}>
          Append Investigation Note
        </div>

        {error && <span className="field-error">{error}</span>}

        <input
          type="text"
          className="input"
          value={author}
          onChange={(e) => setAuthor(e.target.value)}
          placeholder="Your name (e.g., Jordan Lee)"
          maxLength={60}
          aria-label="Note author"
        />

        <textarea
          className="textarea"
          rows={3}
          value={message}
          onChange={(e) => setMessage(e.target.value)}
          placeholder="Share root cause findings, mitigation steps, or postmortem notes..."
          maxLength={500}
          aria-label="Note message"
        />

        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
          <span className="field-hint">{message.length}/500</span>
          <button
            type="submit"
            className="btn btn-primary btn-sm"
            disabled={submitting}
          >
            <Send size={13} />
            {submitting ? "Posting..." : "Post Note"}
          </button>
        </div>
      </form>
    </div>
  );
}
