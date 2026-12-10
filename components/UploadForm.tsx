"use client";

import type { User, SupabaseClient } from "@supabase/supabase-js";
import { CheckCircle, RotateCcw, Send } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { FormEvent, useEffect, useMemo, useState } from "react";
import { categoryLabels, isCategoryId, type CategoryId } from "@/lib/data";

type Draft = {
  title: string;
  summary: string;
  detail: string;
  category: Exclude<CategoryId, "all">;
  tags: string;
  demoUrl: string;
  coverUrl: string;
  toolStack: string;
};

type SubmitState = "idle" | "loading" | "sent";

type SubmittedWork = {
  id: string;
  title: string;
  category: Exclude<CategoryId, "all">;
  tags: string[];
};

type PreparedSubmission = {
  title: string;
  summary: string;
  detail: string;
  category: Exclude<CategoryId, "all">;
  tags: string[];
  demoUrl: string;
  coverUrl: string | null;
  toolStack: string;
};

const defaultDraft: Draft = {
  title: "",
  summary: "",
  detail: "",
  category: "game",
  tags: "",
  demoUrl: "",
  coverUrl: "",
  toolStack: "Codex",
};

export function UploadForm({
  db: supabase,
  user,
}: {
  db: SupabaseClient;
  user: User;
}) {
  const [draft, setDraft] = useState<Draft>(defaultDraft);
  const [legacy, setLegacy] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const draftKey = "oeeco-upload-draft:" + user.id;
  const requestKey = draftKey + ":request";
  const [message, setMessage] = useState("");
  const [errors, setErrors] = useState<string[]>([]);
  const [submitState, setSubmitState] = useState<SubmitState>("idle");
  const [submittedWork, setSubmittedWork] = useState<SubmittedWork | null>(
    null,
  );

  const tags = useMemo(() => parseTags(draft.tags), [draft.tags]);
  const previewCover = getPreviewCover(draft.coverUrl);

  useEffect(() => {
    try {
      const value = localStorage.getItem(draftKey);
      if (value)
        setDraft({ ...defaultDraft, ...JSON.parse(value), category: "game" });
      setLegacy(Boolean(localStorage.getItem("oeeco-upload-draft")));
    } catch {
      setMessage("The previous draft could not be loaded.");
    } finally {
      setLoaded(true);
    }
  }, [draftKey]);
  useEffect(() => {
    if (loaded) localStorage.setItem(draftKey, JSON.stringify(draft));
  }, [draft, loaded, draftKey]);
  function importDraft() {
    try {
      const value = localStorage.getItem("oeeco-upload-draft");
      if (value) {
        const old = JSON.parse(value);
        if (old.category && old.category !== "game") {
          setMessage(
            "This legacy draft is not a game. Its original copy is preserved.",
          );
          return;
        }
        const imported = { ...defaultDraft, ...old, category: "game" };
        localStorage.setItem(draftKey, JSON.stringify(imported));
        setDraft(imported);
      }
      localStorage.removeItem("oeeco-upload-draft");
      setLegacy(false);
    } catch {
      setMessage(
        "This draft could not be imported. Its original copy is preserved.",
      );
    }
  }
  function updateDraft(key: keyof Draft, value: string) {
    if (submitState === "sent") {
      setSubmitState("idle");
      setSubmittedWork(null);
      setMessage("");
    }

    setDraft((current) => {
      if (key === "category") {
        return {
          ...current,
          category: isCategoryId(value) ? value : current.category,
        };
      }

      return {
        ...current,
        [key]: value,
      };
    });
    setErrors([]);
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    const send =
      ((event.nativeEvent as SubmitEvent).submitter as HTMLButtonElement | null)
        ?.value !== "draft";
    const prepared = prepareSubmission(draft);
    const errors = send
      ? prepared.errors
      : draft.title.trim().length < 2 || draft.summary.trim().length < 2
        ? ["Enter a title and summary to save a draft."]
        : [];
    if (errors.length) {
      setErrors(errors);
      return;
    }
    setSubmitState("loading");
    const creationKey = localStorage.getItem(requestKey) || crypto.randomUUID();
    localStorage.setItem(requestKey, creationKey);
    const { data: id, error } = await supabase.rpc("save_game_version", {
      p_work: null,
      p_creation_key: creationKey,
      p_expected: null,
      p_submit: send,
      p_payload: {
        title: draft.title.trim(),
        summary: draft.summary.trim(),
        description: draft.detail.trim(),
        demo_url: draft.demoUrl.trim(),
        cover_url: draft.coverUrl.trim(),
        tool_stack: draft.toolStack.trim(),
        tags: prepared.data.tags,
      },
    });
    if (error) {
      setMessage(error.message);
      setSubmitState("idle");
      return;
    }
    localStorage.removeItem(requestKey);
    if (!send) {
      localStorage.removeItem(draftKey);
      location.assign("/creator/submissions?submitted=" + id);
      return;
    }
    setSubmittedWork({
      id: id,
      title: prepared.data.title,
      category: prepared.data.category,
      tags: prepared.data.tags,
    });
    setSubmitState("sent");
    setMessage("Work submitted. It is now waiting for review.");
    localStorage.removeItem(draftKey);
    reset(false);
  }

  function reset(clearMessage = true) {
    setDraft(defaultDraft);
    localStorage.removeItem(requestKey);
    setErrors([]);
    localStorage.removeItem(draftKey);
    if (clearMessage) {
      setMessage("");
      setSubmitState("idle");
      setSubmittedWork(null);
    }
  }

  function startAnotherSubmission() {
    reset();
  }

  return (
    <section className="upload-shell surface">
      <div className="form-grid">
        <div>
          <span className="section-kicker">Submit Work</span>
          <h1 className="page-title">Submit to oeeco</h1>
          <p className="upload-help">
            Submit a playable browser game for Owner review.
          </p>
        </div>

        {legacy && (
          <div className="field">
            <p>
              A draft from this browser is available. Import it into{" "}
              {user.email}?
            </p>
            <button
              type="button"
              className="ghost-button"
              onClick={importDraft}
            >
              Import previous draft
            </button>
          </div>
        )}
        {submitState === "sent" && submittedWork ? (
          <div className="submission-success-panel" role="status">
            <div className="submission-success-heading">
              <CheckCircle size={28} aria-hidden="true" />
              <div>
                <span className="section-kicker">Submitted</span>
                <h2>Submission received</h2>
                <p>
                  Your work is now in review. You can track its status from
                  Creator Studio.
                </p>
              </div>
            </div>
            <div className="submission-success-meta">
              <span>{submittedWork.title}</span>
              <span>{categoryLabels[submittedWork.category]}</span>
              <span>{submittedWork.tags.join(", ")}</span>
            </div>
            <div
              className="submission-success-steps"
              aria-label="Submission review steps"
            >
              <span className="submission-success-step is-done">
                <strong>Submitted</strong>
                <small>Saved to your account</small>
              </span>
              <span className="submission-success-step is-current">
                <strong>Admin review</strong>
                <small>Keep the demo URL reachable</small>
              </span>
              <span className="submission-success-step">
                <strong>Decision</strong>
                <small>Published or feedback</small>
              </span>
            </div>
            <div className="submission-success-note">
              <strong>What happens next</strong>
              <p>
                The work is private while it is pending. If review feedback is
                added, it will appear in your account so you can edit the
                submission and send it back to review.
              </p>
            </div>
            <div className="submission-success-actions">
              <Link
                className="solid-button"
                href={`/creator/submissions?submitted=${submittedWork.id}`}
              >
                <CheckCircle size={17} aria-hidden="true" />
                Track in Creator Studio
              </Link>
              <button
                className="ghost-button"
                type="button"
                onClick={startAnotherSubmission}
              >
                <RotateCcw size={17} aria-hidden="true" />
                Submit another
              </button>
            </div>
          </div>
        ) : null}

        <form className="form-grid" onSubmit={submit} noValidate>
          <div className="field">
            <label htmlFor="title">Work title</label>
            <input
              id="title"
              name="title"
              required
              minLength={3}
              maxLength={80}
              value={draft.title}
              onChange={(event) => updateDraft("title", event.target.value)}
              placeholder="Example: Neon Puzzle Run"
            />
            <span className="form-hint">
              {draft.title.trim().length}/80 characters
            </span>
          </div>
          <div className="field">
            <label htmlFor="summary">Short summary</label>
            <input
              id="summary"
              name="summary"
              required
              minLength={20}
              maxLength={160}
              value={draft.summary}
              onChange={(event) => updateDraft("summary", event.target.value)}
              placeholder="Tell viewers why it is worth opening"
            />
            <span className="form-hint">
              {draft.summary.trim().length}/160 characters
            </span>
          </div>
          <div className="field">
            <label htmlFor="demoUrl">Demo URL</label>
            <input
              id="demoUrl"
              name="demoUrl"
              type="url"
              value={draft.demoUrl}
              onChange={(event) => updateDraft("demoUrl", event.target.value)}
              placeholder="https://..."
              required
            />
            <span className="form-hint">
              Use a public, inspectable page. Private links may be rejected.
            </span>
          </div>
          <div className="field">
            <label htmlFor="tags">Tags</label>
            <input
              id="tags"
              name="tags"
              value={draft.tags}
              onChange={(event) => updateDraft("tags", event.target.value)}
              placeholder="Codex, Canvas, Casual"
            />
            <span className="form-hint">
              {tags.length}/8 tags. Separate with commas.
            </span>
          </div>
          <div className="field">
            <label htmlFor="toolStack">Tool stack</label>
            <input
              id="toolStack"
              name="toolStack"
              required
              maxLength={120}
              value={draft.toolStack}
              onChange={(event) => updateDraft("toolStack", event.target.value)}
              placeholder="Codex, Canvas, Supabase"
            />
          </div>
          <div className="field">
            <label htmlFor="coverUrl">Cover image URL</label>
            <input
              id="coverUrl"
              name="coverUrl"
              value={draft.coverUrl}
              onChange={(event) => updateDraft("coverUrl", event.target.value)}
              placeholder="https://... or leave blank"
            />
            <span className="form-hint">
              Optional. If empty, oeeco uses a default review cover.
            </span>
          </div>
          <div className="field">
            <label htmlFor="detail">How to play</label>
            <textarea
              id="detail"
              name="detail"
              required
              minLength={30}
              maxLength={1200}
              value={draft.detail}
              onChange={(event) => updateDraft("detail", event.target.value)}
              placeholder="Describe the controls and how to play."
            />
            <span className="form-hint">
              {draft.detail.trim().length}/1200 characters
            </span>
          </div>
          {errors.length ? (
            <div className="validation-list" role="alert">
              <strong>Before submitting</strong>
              <ul>
                {errors.map((error) => (
                  <li key={error}>{error}</li>
                ))}
              </ul>
            </div>
          ) : null}
          <div className="form-actions">
            <button
              className="ghost-button"
              type="submit"
              value="draft"
              disabled={submitState === "loading"}
            >
              Save draft
            </button>
            <button
              className="solid-button"
              type="submit"
              disabled={submitState === "loading"}
            >
              <Send size={17} aria-hidden="true" />
              {submitState === "loading" ? "Submitting" : "Submit for review"}
            </button>
            <button
              className="ghost-button"
              type="button"
              onClick={() => reset()}
            >
              <RotateCcw size={17} aria-hidden="true" />
              Reset
            </button>
          </div>
          {message ? (
            <div className="toast" role="status">
              {message}
            </div>
          ) : null}
        </form>
      </div>

      <aside className="preview-card">
        <Image
          src={previewCover}
          width={640}
          height={400}
          alt="Submission preview"
        />
        <div>
          <span className="section-kicker">Preview Card</span>
          <h2>{draft.title || "Your work will appear here"}</h2>
          <p>
            {draft.summary ||
              "Cover, title, summary, tags, and a playable link form your oeeco card."}
          </p>
          <div className="submission-checklist">
            <span>{categoryLabels[draft.category]}</span>
            <span>{draft.toolStack.trim() || "Tool stack"}</span>
          </div>
          <div className="tag-row">
            {(tags.length ? tags : ["Codex", "New Work"]).map((tag) => (
              <span className="small-pill" key={tag}>
                {tag}
              </span>
            ))}
          </div>
        </div>
      </aside>
    </section>
  );
}

function parseTags(value: string) {
  const seen = new Set<string>();
  return value
    .split(/[,\n]/)
    .map((tag) => tag.trim().replace(/\s+/g, " "))
    .filter(Boolean)
    .map((tag) => tag.slice(0, 32))
    .filter((tag) => {
      const key = tag.toLowerCase();
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    })
    .slice(0, 8);
}

function prepareSubmission(draft: Draft): {
  data: PreparedSubmission;
  errors: string[];
} {
  const title = draft.title.trim();
  const summary = draft.summary.trim();
  const detail = draft.detail.trim();
  const tags = parseTags(draft.tags);
  const demoUrl = draft.demoUrl.trim();
  const coverUrl = draft.coverUrl.trim();
  const toolStack = draft.toolStack.trim();
  const errors: string[] = [];

  if (title.length < 3) errors.push("Add a title with at least 3 characters.");
  if (summary.length < 20)
    errors.push("Add a short summary with at least 20 characters.");
  if (detail.length < 30)
    errors.push("Add play instructions with at least 30 characters.");
  if (!isHttpUrl(demoUrl))
    errors.push("Add a valid public Demo URL starting with http or https.");
  if (
    coverUrl &&
    !isHttpUrl(coverUrl) &&
    coverUrl !== "/assets/cover-upload.png"
  ) {
    errors.push("Use a valid cover image URL or leave it blank.");
  }
  if (!toolStack) errors.push("Add the tools used to build the work.");
  if (!tags.length) errors.push("Add at least one tag.");

  return {
    data: {
      title: title.slice(0, 80),
      summary: summary.slice(0, 160),
      detail: detail.slice(0, 1200),
      category: draft.category,
      tags,
      demoUrl,
      coverUrl: coverUrl || null,
      toolStack: toolStack.slice(0, 120),
    },
    errors,
  };
}

function isHttpUrl(value: string) {
  try {
    const url = new URL(value);
    return url.protocol === "http:" || url.protocol === "https:";
  } catch {
    return false;
  }
}

function getPreviewCover(value: string) {
  const cover = value.trim();
  if (!cover) return "/assets/cover-upload.png";
  if (cover === "/assets/cover-upload.png" || cover.startsWith("https://"))
    return cover;
  return "/assets/cover-upload.png";
}
