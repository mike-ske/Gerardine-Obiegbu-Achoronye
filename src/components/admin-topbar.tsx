"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { bookstoreAuth } from "@/lib/auth-client";

export default function AdminTopbar({ subtitle, title = "Bookstore operations" }: { subtitle: string; title?: string }) {
  const [email, setEmail] = useState("");

  useEffect(() => {
    bookstoreAuth.auth.getSession().then(({ data }) => setEmail(data.session?.user.email || "Bookstore admin"));
  }, []);

  return <header className="admin-topbar"><div><span className="admin-top-eyebrow">STORE MANAGEMENT</span><h1>{title}</h1><p>{subtitle}</p></div><div className="admin-profile"><span className="admin-avatar">{email.slice(0, 1).toUpperCase() || "G"}</span><span><b>{email || "Bookstore admin"}</b><small>Administrator</small></span><Link href="/admin/manage/profile" className="admin-profile-link">Manage profile</Link></div></header>;
}
