"use client";
import { useCallback, useEffect, useState } from "react";
import type { SupabaseClient } from "@supabase/supabase-js";
type Submission = {
  id: string;
  version_id: string;
  public_version_id: string | null;
  public_status: string;
  status: string;
  creator_id: string;
  title: string;
  category: string;
  description: string;
  summary: string;
  demo_url: string;
  cover_url: string;
  tags: string[];
  revision: number;
};
type Dashboard = {
  starts: number;
  works: Submission[];
  native: { game_id: string; visible: boolean }[];
  users: { id: string; username: string; display_name: string }[];
  members: { user_id: string; submissions_enabled: boolean }[];
  events: {
    id: number;
    action: string;
    work_id: string;
    native_game_id: string;
    note: string;
    happened_at: string;
    actor_id: string;
    version_id: string;
  }[];
};
const tabs = [
  "Overview",
  "Submission Review",
  "Game Management",
  "Creator Management",
  "User Management",
] as const;
export function AdminDashboard({ db }: { db: SupabaseClient }) {
  const [data, setData] = useState<Dashboard | null>(null),
    [message, setMessage] = useState("Loading…");
  const [tab, setTab] = useState<(typeof tabs)[number]>("Overview"),
    [query, setQuery] = useState("");
  const [editing, setEditing] = useState<Submission | null>(null);
  const [notes, setNotes] = useState<Record<string, string>>({}),
    [busy, setBusy] = useState(false);
  const request = useCallback(
    async (body?: object) => {
      const session = (await db.auth.getSession()).data.session;
      const res = await fetch("/api/admin", {
        method: body ? "POST" : "GET",
        cache: "no-store",
        headers: {
          Authorization: "Bearer " + (session?.access_token || ""),
          "Content-Type": "application/json",
        },
        ...(body ? { body: JSON.stringify(body) } : {}),
      });
      const value = await res.json();
      if (!res.ok) throw new Error(value.error || "Request failed");
      return value;
    },
    [db],
  );
  useEffect(() => {
    let active = true;
    request()
      .then((v) => {
        if (active) {
          setData(v);
          setMessage("");
        }
      })
      .catch((e) => {
        if (active) setMessage(e.message);
      });
    return () => {
      active = false;
    };
  }, [request]);
  async function act(body: object) {
    setBusy(true);
    try {
      await request(body);
      setData(await request());
      setMessage("Saved.");
      return true;
    } catch (e) {
      setMessage(e instanceof Error ? e.message : "Request failed");
      return false;
    } finally {
      setBusy(false);
    }
  }
  if (!data)
    return (
      <section className="surface detail-body">
        <h1>Owner administration</h1>
        <p role="status">{message}</p>
      </section>
    );
  const matches = (...fields: string[]) =>
    fields.join(" ").toLowerCase().includes(query.toLowerCase());
  const review = (work: Submission, action: string) =>
    act({
      kind: "review",
      id: work.id,
      version: work.version_id,
      expected: work.status,
      action,
      note: notes[work.id] || "",
    });
  const games = data.works.filter((w) => w.category === "game");
  return (
    <section className="account-shell surface">
      <h1>Owner administration</h1>
      <nav className="action-row" aria-label="Administration">
        {tabs.map((t) => (
          <button
            className={tab === t ? "solid-button" : "ghost-button"}
            key={t}
            onClick={() => {
              setTab(t);
              setQuery("");
            }}
          >
            {t}
          </button>
        ))}
      </nav>
      <h2>{tab}</h2>
      {tab !== "Overview" && (
        <label className="field">
          Search
          <input value={query} onChange={(e) => setQuery(e.target.value)} />
        </label>
      )}
      {tab === "Overview" && (
        <>
          <p>
            {data.users.length} players · {data.members.length} creators ·{" "}
            {data.starts} recorded game starts ·{" "}
            {games.length + data.native.length} games ·{" "}
            {
              data.works.filter((w) =>
                ["pending", "in_review"].includes(w.status),
              ).length
            }{" "}
            awaiting review
          </p>
          <h3>Review history</h3>
          {data.events.map((e) => (
            <p key={e.id}>
              {e.happened_at} · {e.action} ·{" "}
              {e.native_game_id ||
                data.works.find((w) => w.id === e.work_id)?.title ||
                e.work_id}{" "}
              · {e.note}
            </p>
          ))}
        </>
      )}
      {tab === "Submission Review" &&
        data.works
          .filter((w) => matches(w.title, w.status, w.category))
          .map((w) => (
            <article className="detail-body surface" key={w.id}>
              <h3>{w.title}</h3>
              <p>
                {w.category} · Version {w.revision} · {w.status} ·{" "}
                {data.users.find((u) => u.id === w.creator_id)?.display_name}
              </p>
              <p>{w.summary}</p>
              <p>{w.description}</p>
              <p>{w.tags?.join(", ")}</p>
              {/^https?:\/\//i.test(w.demo_url) && (
                <a href={w.demo_url} target="_blank" rel="noreferrer">
                  Test submitted version
                </a>
              )}
              {/^https?:\/\//i.test(w.cover_url) && (
                <p>
                  <a href={w.cover_url} target="_blank" rel="noreferrer">
                    Inspect submitted cover
                  </a>
                </p>
              )}
              {["pending", "in_review"].includes(w.status) && (
                <>
                  <label className="field">
                    Review feedback
                    <textarea
                      maxLength={600}
                      value={notes[w.id] || ""}
                      onChange={(e) =>
                        setNotes({ ...notes, [w.id]: e.target.value })
                      }
                    />
                  </label>
                  <div className="action-row">
                    {(w.status === "pending"
                      ? ["start", "revise", "reject", "approve"]
                      : ["revise", "reject", "approve"]
                    ).map((action) => (
                      <button
                        className="ghost-button"
                        disabled={busy}
                        key={action}
                        onClick={() => review(w, action)}
                      >
                        {
                          {
                            start: "Start review",
                            revise: "Request changes",
                            reject: "Reject",
                            approve: "Approve and publish",
                          }[action]
                        }
                      </button>
                    ))}
                  </div>
                </>
              )}
            </article>
          ))}
      {tab === "Game Management" && (
        <>
          {data.native
            .filter((g) => matches(g.game_id))
            .map((g) => (
              <p key={g.game_id}>
                {g.game_id} · {g.visible ? "Published" : "Hidden"}{" "}
                <button
                  className="ghost-button"
                  disabled={busy}
                  onClick={() =>
                    act({ kind: "native", id: g.game_id, visible: !g.visible })
                  }
                >
                  {g.visible ? "Hide" : "Restore"}
                </button>
              </p>
            ))}
          {games
            .filter((w) => matches(w.title))
            .map((w) => (
              <p key={w.id}>
                {w.title} · {w.public_status}{" "}
                {w.public_version_id && (
                  <button
                    className="ghost-button"
                    disabled={busy}
                    onClick={() =>
                      act({
                        kind: "review",
                        id: w.id,
                        version: w.public_version_id,
                        expected: w.public_status,
                        action:
                          w.public_status === "published" ? "hide" : "restore",
                      })
                    }
                  >
                    {w.public_status === "published" ? "Hide" : "Restore"}
                  </button>
                )}{" "}
                <button
                  className="ghost-button"
                  disabled={["pending", "in_review"].includes(w.status)}
                  onClick={() => setEditing(w)}
                >
                  Edit game details
                </button>
              </p>
            ))}
          {editing && (
            <form
              className="form-grid"
              onSubmit={async (e) => {
                e.preventDefault();
                const payload = Object.fromEntries(
                  new FormData(e.currentTarget),
                );
                const saved = await act({
                  kind: "edit",
                  id: editing.id,
                  version: editing.version_id,
                  payload,
                });
                if (saved) setEditing(null);
              }}
              key={editing.version_id}
            >
              <h3>Edit game details</h3>
              {(
                [
                  "title",
                  "summary",
                  "description",
                  "demo_url",
                  "cover_url",
                ] as const
              ).map((field) => (
                <label className="field" key={field}>
                  {
                    {
                      title: "Game title",
                      summary: "Summary",
                      description: "How to play",
                      demo_url: "Game URL",
                      cover_url: "Cover URL",
                    }[field]
                  }
                  <input
                    name={field}
                    required={field !== "cover_url"}
                    defaultValue={editing[field] || ""}
                  />
                </label>
              ))}
              <button className="solid-button" disabled={busy}>
                Save version for review
              </button>
              <button
                type="button"
                className="ghost-button"
                onClick={() => setEditing(null)}
              >
                Cancel
              </button>
            </form>
          )}
        </>
      )}
      {(tab === "User Management" || tab === "Creator Management") &&
        data.users
          .filter((u) => matches(u.username, u.display_name, u.id))
          .map((u) => {
            const member = data.members.find((m) => m.user_id === u.id);
            if (tab === "Creator Management" && !member) return null;
            return (
              <article className="detail-body" key={u.id}>
                <strong>{u.display_name}</strong> · @{u.username} ·{" "}
                {member ? "Creator" : "Player"}
                {member && tab === "Creator Management" && (
                  <p>
                    {data.works.filter((w) => w.creator_id === u.id).length}{" "}
                    submissions ·{" "}
                    <button
                      className="ghost-button"
                      disabled={busy}
                      onClick={() =>
                        act({
                          kind: "creator",
                          id: u.id,
                          enabled: !member.submissions_enabled,
                        })
                      }
                    >
                      {member.submissions_enabled
                        ? "Pause submissions"
                        : "Resume submissions"}
                    </button>
                  </p>
                )}
              </article>
            );
          })}
      <p role="status">{message}</p>
    </section>
  );
}
