"use client";
import { useEffect, useState } from "react";
import type { User } from "@supabase/supabase-js";
import { getSupabaseBrowserClient } from "@/lib/supabase";
import { workspacePath } from "@/lib/workspace-path";
import { Wordmark } from "./Wordmark";
import { AccountClient, type StudioView } from "./AccountClient";
import { PlayerAccount } from "./PlayerAccount";
import { AdminDashboard } from "./AdminDashboard";
import { UploadForm } from "./UploadForm";
import Link from "next/link";

type Area = "account" | "creator" | "upload" | "admin";
export function Workspace({
  area,
  view = "overview",
}: {
  area: Area;
  view?: StudioView;
}) {
  const [db] = useState(getSupabaseBrowserClient);
  const [user, setUser] = useState<User | null>(null);
  const [ready, setReady] = useState(false);
  const [email, setEmail] = useState("");
  const [message, setMessage] = useState("");
  const [member, setMember] = useState<boolean | null>(null);
  useEffect(() => {
    if (!db) {
      setReady(true);
      return;
    }
    const { data } = db.auth.onAuthStateChange((_event, session) => {
      setUser(session?.user ?? null);
      setReady(true);
    });
    return () => data.subscription.unsubscribe();
  }, [db]);
  useEffect(() => {
    const url = new URL(location.href);
    if (
      area === "account" &&
      (url.searchParams.has("submitted") || /^#work-/.test(url.hash))
    ) {
      location.replace(
        workspacePath("/creator/submissions" + url.search + url.hash),
      );
    } else if (user && area === "account") {
      const path = workspacePath(
        url.searchParams.get("next") ??
          sessionStorage.getItem("oeeco.login-destination"),
      );
      sessionStorage.removeItem("oeeco.login-destination");
      if (path !== "/account") location.replace(path);
    }
  }, [area, user]);
  useEffect(() => {
    let active = true;
    setMember(null);
    if (db && user && (area === "creator" || area === "upload")) {
      db.from("creator_members")
        .select("user_id")
        .eq("user_id", user.id)
        .maybeSingle()
        .then(({ data, error }) => {
          if (!active) return;
          if (error)
            setMessage("Creator membership is unavailable. Please refresh.");
          else setMember(Boolean(data));
        });
    }
    return () => {
      active = false;
    };
  }, [db, user?.id, area]);
  async function login(method: "email" | "google") {
    if (!db) return;
    const path = workspacePath(
      location.pathname + location.search + location.hash,
    );
    if (method === "google")
      sessionStorage.setItem("oeeco.login-destination", path);
    const callback = location.origin + "/account";
    const { error } =
      method === "google"
        ? await db.auth.signInWithOAuth({
            provider: "google",
            options: { redirectTo: callback },
          })
        : await db.auth.signInWithOtp({
            email: email.trim(),
            options: { emailRedirectTo: location.origin + path },
          });
    setMessage(
      error?.message ||
        (method === "email" ? "Check your email for the sign-in link." : ""),
    );
  }
  if (user && db && ready) {
    if (area === "account")
      return <PlayerAccount key={user.id} db={db} user={user} />;
    if (area === "admin") return <AdminDashboard key={user.id} db={db} />;
    if (member === null)
      return <p role="status">{message || "Loading Creator Studio…"}</p>;
    if (area === "upload" && !member)
      return (
        <section className="surface detail-body">
          <h1>Create your creator profile</h1>
          <Link href="/creator">Enter Creator Studio</Link>
        </section>
      );
    if (area === "upload")
      return <UploadForm key={user.id} db={db} user={user} />;
    return (
      <AccountClient
        key={user.id}
        supabase={db}
        user={user}
        member={member}
        view={view}
        onJoin={() => setMember(true)}
      />
    );
  }
  return (
    <section className="account-shell account-entry surface">
      <Wordmark />
      <h1 className="page-title">
        {area === "account"
          ? "Account"
          : area === "admin"
            ? "Owner administration"
            : area === "upload"
              ? "Submit to oeeco"
              : "Creator Studio"}
      </h1>
      {area === "creator" && <p>Publish an independent browser game, manage versions and follow review feedback. <Link href="/guidelines">Submission guidelines</Link></p>}
      {area === "upload" && (
        <p>
          Share a playable browser game URL, a cover and instructions. You can
          save a draft in Creator Studio and submit it for Owner review.{" "}
          <Link href="/guidelines">Submission guidelines</Link>
        </p>
      )}
      {db ? (
        <div className="form-grid">
          <button
            disabled={!ready}
            className="solid-button"
            onClick={() => login("google")}
          >
            Continue with Google
          </button>
          <form
            className="form-grid"
            onSubmit={(e) => {
              e.preventDefault();
              void login("email");
            }}
          >
            <label className="field">
              Email
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
            </label>
            <button className="ghost-button">Send magic link</button>
          </form>
        </div>
      ) : (
        <p>Sign-in is unavailable in this environment. <Link href="/categories/game">Play as a guest</Link></p>
      )}
      <p role="status">{message}</p>
    </section>
  );
}
