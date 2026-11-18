"use server";

import { redirect } from "next/navigation";
import { createSession, destroySession, hashPassword, verifyPassword } from "@/lib/auth";
import { db, tx } from "@/lib/db";
import type { ActionState } from "@/lib/types";

function safeNext(value: FormDataEntryValue | null): string | null {
  const next = typeof value === "string" ? value : "";
  return next.startsWith("/") && !next.startsWith("//") ? next : null;
}

export async function signup(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const name = String(formData.get("name") ?? "").trim();
  const email = String(formData.get("email") ?? "").trim().toLowerCase();
  const password = String(formData.get("password") ?? "");

  if (!name) return { error: "Enter your name." };
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return { error: "Enter a valid email address." };
  if (password.length < 8) return { error: "Use at least 8 characters for your password." };

  const exists = db().prepare("SELECT 1 FROM users WHERE email = ?").get(email);
  if (exists) return { error: "An account with that email already exists. Try logging in instead." };

  const hash = hashPassword(password);
  const userId = tx(() => {
    const result = db().prepare("INSERT INTO users (email, name, password_hash) VALUES (?, ?, ?)").run(email, name, hash);
    const id = Number(result.lastInsertRowid);
    db().prepare("INSERT INTO players (user_id, name) VALUES (?, ?)").run(id, name.split(/\s+/)[0] || name);
    return id;
  });

  createSession(userId);
  redirect("/dashboard?welcome=1");
}

export async function login(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const email = String(formData.get("email") ?? "").trim().toLowerCase();
  const password = String(formData.get("password") ?? "");
  if (!email || !password) return { error: "Enter your email and password." };

  const user = db().prepare("SELECT id, password_hash FROM users WHERE email = ?").get(email) as
    | { id: number; password_hash: string }
    | undefined;
  if (!user || !verifyPassword(password, user.password_hash)) {
    return { error: "That email and password don't match an account." };
  }

  createSession(user.id);
  redirect(safeNext(formData.get("next")) ?? "/dashboard");
}

export async function logout() {
  destroySession();
  redirect("/");
}
