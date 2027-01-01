"use client";

import { useState } from "react";

export default function LoginPage() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [message, setMessage] = useState("");
  return <main className="auth-shell"><div className="auth-card"><div className="brand"><span className="brand-mark">B</span><span>BLACKBOX</span></div><p className="eyebrow">TRADING SIMULATOR</p><h1>Enter the cockpit.</h1><p className="muted">Sign in to review your decisions and practice with virtual money.</p><form onSubmit={async (event) => { event.preventDefault(); setMessage("Authentication is handled by the API session service."); }}><label>Email<input type="email" required value={email} onChange={(event) => setEmail(event.target.value)} placeholder="you@example.com" /></label><label>Password<input type="password" required value={password} onChange={(event) => setPassword(event.target.value)} placeholder="••••••••" /></label><button className="primary" type="submit">Sign in</button></form>{message && <div className="notice">{message}</div>}<a href="/">Continue in demo mode →</a></div></main>;
}
