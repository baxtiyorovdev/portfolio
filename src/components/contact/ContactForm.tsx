"use client";

import { useState, type ChangeEvent, type FormEvent } from "react";
import { SENT_EVENT } from "@/lib/laptop/config";

type Status = "idle" | "sending" | "success" | "error";

const initialForm = { name: "", email: "", message: "", website: "" };

export function ContactForm() {
  const [form, setForm] = useState(initialForm);
  const [status, setStatus] = useState<Status>("idle");
  const [error, setError] = useState("");

  function update(event: ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) {
    setForm((prev) => ({ ...prev, [event.target.name]: event.target.value }));
  }

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setStatus("sending");
    setError("");

    try {
      const response = await fetch("/api/contact", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      const data = await response.json();

      if (!response.ok || !data.ok) {
        throw new Error(data.error || "Something went wrong.");
      }

      setStatus("success");
      setForm(initialForm);
      window.dispatchEvent(new Event(SENT_EVENT));
    } catch (caught) {
      setStatus("error");
      setError(caught instanceof Error ? caught.message : "Something went wrong.");
    }
  }

  const sending = status === "sending";

  return (
    <form onSubmit={onSubmit} className="form">
      <label>
        Full name
        <input name="name" autoComplete="name" required maxLength={120} value={form.name} onChange={update} />
      </label>
      <label>
        Email address
        <input
          name="email"
          type="email"
          autoComplete="email"
          required
          maxLength={200}
          value={form.email}
          onChange={update}
        />
      </label>
      <label>
        Your message
        <textarea name="message" rows={3} required maxLength={4000} value={form.message} onChange={update} />
      </label>

      {/* Honeypot: hidden from people, catches bots. */}
      <input
        type="text"
        name="website"
        value={form.website}
        onChange={update}
        tabIndex={-1}
        autoComplete="off"
        aria-hidden="true"
        className="trap"
      />

      <button type="submit" className="btn solid" disabled={sending}>
        {sending ? "Sending…" : "Send message"}
      </button>
      <p role="status" className="note">
        {status === "success" && "Message sent. I’ll get back to you soon."}
        {status === "error" && <span className="bad">{error}</span>}
      </p>
    </form>
  );
}
