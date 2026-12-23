"use client";

import { FormEvent, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { getSupabaseBrowserClient } from "@/lib/supabase";
import { Building2, LockKeyhole, Mail, UserRound } from "lucide-react";

export default function LoginPage() {
  const router = useRouter();
  const supabase = getSupabaseBrowserClient();
  const [mode, setMode] = useState<"login" | "signup">("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [fullName, setFullName] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");

  useEffect(() => {
    if (!supabase) return;
    supabase.auth.getSession().then(({ data }) => {
      if (data.session) router.replace("/dashboard");
    });
  }, [router, supabase]);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!supabase) {
      setMessage("Supabase is not configured. Add the project URL and anon key to .env.local.");
      return;
    }
    setBusy(true);
    setMessage("");
    try {
      if (mode === "signup") {
        const { data, error } = await supabase.auth.signUp({
          email: email.trim(),
          password,
          options: { data: { full_name: fullName.trim() } },
        });
        if (error) throw error;
        if (data.session) router.replace("/dashboard");
        else setMessage("Account created. Check your email to confirm your account, then sign in.");
      } else {
        const { error } = await supabase.auth.signInWithPassword({
          email: email.trim(),
          password,
        });
        if (error) throw error;
        router.replace("/dashboard");
        router.refresh();
      }
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Unable to authenticate. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="authShell">
      <section className="authCard">
        <div className="authBrand"><div className="authLogo"><Building2 size={25} /></div><div><strong>BuildCost Pakistan</strong><span>Construction estimation & management</span></div></div>
        <h1>{mode === "login" ? "Welcome back" : "Create your account"}</h1>
        <p className="authIntro">Sign in to access your company workspace.</p>
        <form onSubmit={submit} className="authForm">
          {mode === "signup" && <label><span>Full name</span><div className="authInput"><UserRound size={17}/><input required value={fullName} onChange={e=>setFullName(e.target.value)} placeholder="Your full name" autoComplete="name"/></div></label>}
          <label><span>Email address</span><div className="authInput"><Mail size={17}/><input required type="email" value={email} onChange={e=>setEmail(e.target.value)} placeholder="you@company.com" autoComplete="email"/></div></label>
          <label><span>Password</span><div className="authInput"><LockKeyhole size={17}/><input required minLength={8} type="password" value={password} onChange={e=>setPassword(e.target.value)} placeholder="At least 8 characters" autoComplete={mode === "login" ? "current-password" : "new-password"}/></div></label>
          <button className="authSubmit" disabled={busy}>{busy ? "Please wait…" : mode === "login" ? "Sign in" : "Create account"}</button>
        </form>
        {message && <p className="authMessage" role="status">{message}</p>}
        <p className="authSwitch">{mode === "login" ? "New team member?" : "Already have an account?"} <button onClick={()=>{setMode(mode === "login" ? "signup" : "login");setMessage("");}}>{mode === "login" ? "Create account" : "Sign in"}</button></p>
        <p className="authSecurity">New accounts receive the Staff role by default. An administrator must assign any elevated role.</p>
      </section>
    </main>
  );
}
