"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useState } from "react";
import Icon from "@/components/icon";
import { apiFetch } from "@/lib/api-client";
import { bookstoreAuth } from "@/lib/auth-client";

type Item = { id: string; productId: string; accessType: string; createdAt: string; title: string; format: string; available: boolean };

export default function Library() {
  const [items, setItems] = useState<Item[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState<string | null>(null);
  const [audio, setAudio] = useState<{ id: string; url: string } | null>(null);
  const [signedIn, setSignedIn] = useState(false);

  useEffect(() => {
    let active = true;
    async function loadLibrary() {
      try {
        const { data: { session } } = await bookstoreAuth.auth.getSession();
        if (!active) return;
        setSignedIn(Boolean(session));
        if (!session) return;
        const response = await apiFetch("/api/account/library", { headers: { Authorization: "Bearer " + session.access_token } });
        const data = await response.json();
        if (!response.ok) throw new Error(data.error || "Could not load your library.");
        if (active) setItems(data.items || []);
      } catch (reason) {
        if (active) setError(reason instanceof Error ? reason.message : "Could not load your library.");
      } finally {
        if (active) setLoading(false);
      }
    }
    void loadLibrary();
    return () => { active = false; };
  }, []);

  async function openFile(item: Item) {
    setBusy(item.id);
    setError("");
    try {
      const { data: { session } } = await bookstoreAuth.auth.getSession();
      if (!session) throw new Error("Please sign in again.");
      const response = await apiFetch("/api/library/" + item.productId, { headers: { Authorization: "Bearer " + session.access_token } });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "File is not available.");
      if (item.accessType === "audiobook") {
        setAudio({ id: item.id, url: data.url });
      } else {
        const anchor = document.createElement("a");
        anchor.href = data.url;
        anchor.download = "The-Pilgrims-Journey.pdf";
        anchor.rel = "noopener";
        document.body.appendChild(anchor);
        anchor.click();
        anchor.remove();
      }
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Could not open your book.");
    } finally {
      setBusy(null);
    }
  }

  return <>
    <section className="library-hero"><div className="container library-hero-grid"><div><span className="eyebrow">YOUR DIGITAL SHELF</span><h1>Books and learning<br/><em>for your journey.</em></h1><p>Find your purchased digital editions and confirmed program enrollments in one place.</p><div className="library-hero-actions"><Link className="button button-gold" href="/books">Explore the book</Link><Link className="button button-ghost" href="/programs">Browse programs</Link></div></div><div className="library-hero-art"><Image src="https://images.unsplash.com/photo-1468273519810-d3fe4c125cdb?auto=format&fit=crop&w=1200&q=85" alt="A warm library filled with books for a reading journey" width={1200} height={800} priority/><span>YOUR READING JOURNEY</span></div></div></section>
    <section className="section-pad"><div className="container"><div className="library-section-heading"><div><span className="eyebrow">ACCOUNT LIBRARY</span><h2>My collection</h2></div>{signedIn && !loading && <span className="library-count">{items.length} {items.length === 1 ? "item" : "items"}</span>}</div>{loading ? <div className="library-loading" role="status"><span className="loading-dot"/>Checking your account library…</div> : items.length === 0 ? <div className="empty-state library-empty"><Icon name="book" size={36}/><h2>{signedIn ? "Your digital shelf is empty" : "Sign in to see your library"}</h2><p>{signedIn ? "After you purchase a digital edition or enroll in a program, it will appear here once payment is verified." : "Your purchased digital editions and program enrollments are saved to your account."}</p><Link href={signedIn ? "/books" : "/account?next=/library"} className="button button-dark">{signedIn ? "Explore the book" : "Sign in or create an account"}</Link></div> : <div className="library-grid">{items.map((item) => <article className="library-card library-card-upgraded" key={item.id}><div className={"library-card-art " + (item.accessType === "program" ? "program-art" : item.accessType === "audiobook" ? "audio-art" : "ebook-art")}><Icon name={item.accessType === "audiobook" ? "headphones" : "book"} size={34}/><span>{item.accessType === "program" ? "LEARNING" : item.format.toUpperCase()}</span></div><div className="library-card-copy"><span className="eyebrow">{item.format}</span><h3>{item.title}</h3><p>{item.accessType === "program" ? "Enrollment confirmed. Contact the program team to arrange access to course materials." : item.available ? "Your digital edition is ready to open." : "Your purchase is confirmed; the digital file is being prepared."}</p>{item.accessType !== "program" && <><button className="button button-gold button-full" disabled={!item.available || busy === item.id} onClick={() => void openFile(item)}>{busy === item.id ? "Opening…" : item.accessType === "audiobook" ? "Load audiobook" : "Download eBook"}</button>{audio?.id === item.id && <audio className="audio-player" controls preload="none" src={audio.url}>Your browser does not support audio playback.</audio>}</>}</div></article>)}</div>}{error && <p className="form-error" role="alert">{error}</p>}</div></section>
  </>;
}
