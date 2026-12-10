"use client";
import { useEffect, useState } from "react";
import type { SupabaseClient, User } from "@supabase/supabase-js";
import Link from "next/link";
import { lastGameKey, recentGameKey } from "@/lib/game-history";
export function PlayerAccount({
  db,
  user,
}: {
  db: SupabaseClient;
  user: User;
}) {
  const [name, setName] = useState(""),
    [avatar, setAvatar] = useState(""),
    [message, setMessage] = useState("");
  const [recent, setRecent] = useState<{ id: string; title: string }[]>([]);
  useEffect(() => {
    let active = true;
    db.from("profiles")
      .select("display_name,avatar_url")
      .eq("id", user.id)
      .single()
      .then(({ data, error }) => {
        if (!active) return;
        if (error) setMessage(error.message);
        if (data) {
          setName(data.display_name);
          setAvatar(data.avatar_url || "");
        }
      });
    try {
      const ids: string[] = JSON.parse(
        localStorage.getItem(recentGameKey) || "[]",
      );
      const ordered = [
        ...new Set([localStorage.getItem(lastGameKey), ...ids].filter(Boolean)),
      ];
      fetch("/api/games/catalog")
        .then((r) => r.json())
        .then((games: { id: string; title: string }[]) => {
          if (active)
            setRecent(
              ordered.flatMap((id) => games.filter((game) => game.id === id)),
            );
        })
        .catch(() => {
          if (active) setMessage("Game history is unavailable.");
        });
    } catch {
      /* Storage is optional. */
    }
    return () => {
      active = false;
    };
  }, [db, user.id]);
  return (
    <section className="account-shell surface">
      <h1>My Account</h1>
      <p>{user.email}</p>
      <form
        className="form-grid"
        onSubmit={async (e) => {
          e.preventDefault();
          if (avatar && !/^https:\/\//i.test(avatar)) {
            setMessage("Use an HTTPS avatar URL.");
            return;
          }
          const { error } = await db
            .from("profiles")
            .update({ display_name: name.trim(), avatar_url: avatar || null })
            .eq("id", user.id)
            .select("id")
            .single();
          setMessage(error?.message || "Profile saved.");
        }}
      >
        <h2>Profile</h2>
        <label className="field">
          Display name
          <input
            required
            minLength={2}
            maxLength={60}
            value={name}
            onChange={(e) => setName(e.target.value)}
          />
        </label>
        <label className="field">
          Avatar URL
          <input
            type="url"
            value={avatar}
            onChange={(e) => setAvatar(e.target.value)}
          />
        </label>
        <button className="solid-button">Save profile</button>
      </form>
      <h2>Recently played on this device</h2>
      {recent.length ? (
        <ul>
          {recent.map((g) => (
            <li key={g.id}>
              <Link href={"/works/" + g.id}>{g.title}</Link>
            </li>
          ))}
        </ul>
      ) : (
        <p>No recorded starts on this device yet.</p>
      )}
      <h2>Account settings</h2>
      <div className="action-row">
        <Link className="ghost-button" href="/creator">
          Enter Creator Studio
        </Link>
        <button className="ghost-button" onClick={() => db.auth.signOut()}>
          Sign out
        </button>
      </div>
      <p role="status">{message}</p>
    </section>
  );
}
