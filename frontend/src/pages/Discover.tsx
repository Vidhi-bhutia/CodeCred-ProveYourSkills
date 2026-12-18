import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  ArrowUpRight,
  Check,
  Code2,
  Github,
  Copy,
  Mail,
  Share2,
  Plus,
  Search,
  Sparkles,
  Info,
  Users,
} from "lucide-react";
import { api, send, type User, type Stats } from "../api";
import { useApp } from "../context";
import { format } from "../shared";
import { Avatar, PageHeading, Empty } from "../components/ui";
export type Developer = {
  user: User;
  analytics: Stats;
  match: { score: number; explanation: string } | null;
  isFollowing: boolean;
};
type GitHubDeveloper = {
  id: number;
  login: string;
  name: string;
  avatar: string;
  hasPublicEmail: boolean;
};

function GitHubResult({ developer }: { developer: GitHubDeveloper }) {
  const { notify, user } = useApp();
  const [sending, setSending] = useState(false);
  const site = new URL("/", window.location.origin).href;
  const subject = "Try CodeCred";
  const message =
    "Hi @" +
    developer.login +
    ", check out CodeCred. It turns your public GitHub projects into a developer profile. " +
    site;
  async function copyInvite(text = message) {
    try {
      await navigator.clipboard.writeText(text);
      notify(text === site ? "CodeCred link copied." : "Invitation copied.");
    } catch {
      notify("Select the invitation text to copy it.");
    }
  }
  async function shareInvite() {
    try {
      await navigator.share({ title: subject, text: message });
    } catch (error) {
      if (!(error instanceof DOMException && error.name === "AbortError"))
        await copyInvite();
    }
  }
  async function sendDirectInvite() {
    if (!user) {
      notify("Sign in with GitHub to send a direct invitation.");
      return;
    }
    setSending(true);
    try {
      await api("/discover/github/invite", send("POST", { login: developer.login }));
      notify("Invitation sent to the public GitHub email address.");
    } catch (error) {
      notify((error as Error).message);
    } finally {
      setSending(false);
    }
  }
  return (
    <article className="github-result">
      <img
        src={developer.avatar}
        alt=""
        width={48}
        height={48}
        loading="lazy"
      />
      <div className="github-result-identity">
        <h3>{developer.name}</h3>
        <a
          href={"https://github.com/" + encodeURIComponent(developer.login)}
          target="_blank"
          rel="noreferrer"
          className="text-link"
        >
          @{developer.login} on GitHub <ArrowUpRight size={15} />
        </a>
      </div>
      <details className="github-invite">
        <summary>Tell this person about CodeCred</summary>
        <p>{message}</p>
        <div className="github-share-actions">
          <button
            className="button secondary small"
            onClick={() => void copyInvite()}
          >
            <Copy size={15} /> Copy invite
          </button>
          {developer.hasPublicEmail ? (
            <button
              className="button secondary small"
              disabled={sending}
              onClick={() => void sendDirectInvite()}
            >
              <Mail size={15} /> {sending ? "Sending…" : "Email directly"}
            </button>
          ) : (
            <a
              className="button secondary small"
              href={
                "mailto:?subject=" +
                encodeURIComponent(subject) +
                "&body=" +
                encodeURIComponent(message)
              }
            >
              <Mail size={15} /> Email draft
            </a>
          )}
          <button
            className="button secondary small"
            onClick={() => void copyInvite(site)}
          >
            Copy link
          </button>
          <a
            className="button secondary small"
            href={"https://wa.me/?text=" + encodeURIComponent(message)}
            target="_blank"
            rel="noreferrer"
          >
            WhatsApp
          </a>
          <small className="github-email-note">
            {developer.hasPublicEmail
              ? "Public GitHub email available"
              : "GitHub has not published an email for this account"}
          </small>
          {typeof navigator.share === "function" && (
            <button
              className="button secondary small"
              onClick={() => void shareInvite()}
            >
              <Share2 size={15} /> Share
            </button>
          )}
        </div>
      </details>
    </article>
  );
}

export function Discover() {
  const { version } = useApp();
  const [q, setQ] = useState(""),
    [skill, setSkill] = useState(""),
    [items, setItems] = useState<Developer[]>([]),
    [loading, setLoading] = useState(true),
    [error, setError] = useState("");
  const [lookup, setLookup] = useState<{
    query: string;
    items?: GitHubDeveloper[];
    error?: string;
  } | null>(null);
  async function searchGitHub(event: React.FormEvent) {
    event.preventDefault();
    const query = q.trim();
    const request = { query };
    setLookup(request);
    try {
      const items = await api<GitHubDeveloper[]>(
        "/discover/github?" + new URLSearchParams({ q: query }),
      );
      setLookup((current) =>
        current === request ? { query, items } : current,
      );
    } catch (error) {
      setLookup((current) =>
        current === request
          ? { query, error: (error as Error).message }
          : current,
      );
    }
  }
  const githubResults = lookup?.query === q.trim() ? lookup : null;
  useEffect(() => {
    let live = true;
    setLoading(true);
    const t = setTimeout(
      () =>
        api<Developer[]>(`/discover?${new URLSearchParams({ q, skill })}`)
          .then((data) => {
            if (live) {
              setItems(data);
              setError("");
            }
          })
          .catch((e) => {
            if (live) setError(e.message);
          })
          .finally(() => {
            if (live) setLoading(false);
          }),
      300,
    );
    return () => {
      live = false;
      clearTimeout(t);
    };
  }, [q, skill, version]);
  return (
    <>
      <div className="workspace-hero">
        <PageHeading
          title="Discover developers"
          text="Find CodeCred profiles or look up a developer on GitHub."
        />
      </div>
      <form className="filter-toolbar discover-filters" onSubmit={searchGitHub}>
        <div className="search-input">
          <Search size={17} />
          <input
            aria-label="Search developers"
            value={q}
            maxLength={80}
            onChange={(e) => {
              setQ(e.target.value);
              setLookup(null);
            }}
            placeholder="Name or GitHub username"
          />
        </div>
        <div className="search-input">
          <Code2 size={17} />
          <input
            aria-label="Filter by technology"
            value={skill}
            maxLength={40}
            onChange={(e) => setSkill(e.target.value)}
            placeholder="Language or technology…"
          />
        </div>
        <button
          className="button primary"
          disabled={
            q.trim().replace(/^@/, "").length < 1 ||
            (!!githubResults && !githubResults.items && !githubResults.error)
          }
        >
          <Github size={17} /> Search GitHub
        </button>
      </form>
      {githubResults && (
        <section className="github-results" aria-label="GitHub results">
          <h2>GitHub results</h2>
          {githubResults.error ? (
            <p role="status">{githubResults.error}</p>
          ) : !githubResults.items ? (
            <p role="status">Searching GitHub…</p>
          ) : githubResults.items.length ? (
            githubResults.items.map((developer) => (
              <GitHubResult key={developer.id} developer={developer} />
            ))
          ) : (
            <p role="status">
              No additional GitHub accounts found for this search.
            </p>
          )}
        </section>
      )}
      <div className="section-heading">
        <h2>CodeCred developers</h2>
        <span className="muted">Public profiles · discovery enabled</span>
      </div>
      {error ? (
        <div className="error">{error}</div>
      ) : loading ? (
        <div className="skeleton">
          <div />
          <div />
        </div>
      ) : items.length ? (
        <div className="developer-grid">
          {items.map((d) => (
            <DeveloperCard key={d.user.id} developer={d} />
          ))}
        </div>
      ) : (
        <section className="card">
          <Empty
            icon={Users}
            title={
              q || skill
                ? "No builders found for this search."
                : "A community starts with its builders."
            }
            text={
              q || skill
                ? "Try another username or evidenced technology."
                : "Public profiles appear here only when their owners explicitly enable discovery. Yours could be the first."
            }
            action={
              <Link className="button secondary" to="/settings">
                Manage discovery preferences <ArrowUpRight size={16} />
              </Link>
            }
          />
        </section>
      )}
    </>
  );
}

export function DeveloperCard({ developer: d }: { developer: Developer }) {
  const { user, notify, changed } = useApp();
  const [busy, setBusy] = useState(false);
  async function follow() {
    if (!user) {
      notify("Sign in with GitHub to follow developers.");
      return;
    }
    setBusy(true);
    try {
      await api(
        `/profiles/${d.user.username}/follow`,
        send("PUT", { enabled: !d.isFollowing }),
      );
      changed();
    } catch (e) {
      notify((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <article className="developer-card">
      <div className="developer-top">
        <Avatar user={d.user} size={54} />
        {d.match && d.analytics.totalLoc > 0 && (
          <span className="match">
            <Sparkles size={13} />
            {d.match.score}% overlap
          </span>
        )}
      </div>
      <Link to={`/u/${d.user.username}`}>
        <h3>{d.user.displayName}</h3>
      </Link>
      <span className="muted">@{d.user.username}</span>
      <p>{d.user.bio || "Building a developer identity through real work."}</p>
      <div className="tag-row">
        {d.analytics.tags.slice(0, 4).map((t) => (
          <span className="tag" key={t}>
            {t}
          </span>
        ))}
      </div>
      <small>
        {format(d.analytics.totalLoc)} repository lines ·{" "}
        {d.analytics.repositoryCount} eligible repositories
      </small>
      {d.match && (
        <div className="match-explanation">
          <Info size={13} />
          {d.match.explanation}
        </div>
      )}
      <div className="developer-actions">
        <Link className="text-link" to={`/u/${d.user.username}`}>
          View profile <ArrowUpRight size={14} />
        </Link>
        <button
          disabled={busy}
          className={`button small ${d.isFollowing ? "secondary" : "primary"}`}
          onClick={follow}
        >
          {d.isFollowing ? <Check size={14} /> : <Plus size={14} />}{" "}
          {d.isFollowing ? "Following" : "Follow"}
        </button>
      </div>
    </article>
  );
}
