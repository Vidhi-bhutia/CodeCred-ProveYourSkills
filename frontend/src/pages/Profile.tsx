import { ContributionActivity } from "../components/ContributionActivity";
import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import {
  ArrowUpRight,
  Code2,
  Github,
  Globe,
  MapPin,
  Plus,
  Settings,
  ShieldCheck,
  Star,
  X,
  ExternalLink,
  Heart,
  Copy,
  Lock,
  ChartNoAxesCombined,
  Download,
  Link2,
} from "lucide-react";
import { api, send, type User, type Repo, type Stats } from "../api";
import { useApp } from "../context";
import { date } from "../shared";
import {
  Avatar,
  Empty,
  FeatureButton,
  LanguageChart,
  Methodology,
} from "../components/ui";
import { RepoCard } from "../components/RepoCard";
export function Profile() {
  const { username } = useParams();
  const { user, notify, version, changed } = useApp();
  const [data, setData] = useState<any>(null),
    [error, setError] = useState(""),
    [connections, setConnections] = useState<User[] | null>(null),
    [busy, setBusy] = useState(false);
  useEffect(() => {
    setData(null);
    setError("");
    api(`/profiles/${username}`)
      .then(setData)
      .catch((e) => setError(e.message));
    void api(`/profiles/${username}/view`, send("POST")).catch(() => {});
  }, [username, version]);
  if (error)
    return (
      <Empty icon={Lock} title="This profile isn’t available." text={error} />
    );
  if (!data)
    return (
      <div className="skeleton">
        <div />
        <div />
      </div>
    );
  const owner = user?.id === data.user.id,
    profile: User = data.user,
    stats: Stats = data.analytics;
  async function social(kind: string, enabled: boolean) {
    if (!user) {
      notify("Sign in with GitHub to connect with this developer.");
      return;
    }
    setBusy(true);
    try {
      await api(`/profiles/${username}/${kind}`, send("PUT", { enabled }));
      changed();
    } catch (e) {
      notify((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  function escapeHtml(value: unknown) {
    return String(value ?? "")
      .replaceAll("&", "&amp;")
      .replaceAll("<", "&lt;")
      .replaceAll(">", "&gt;")
      .replaceAll('"', "&quot;")
      .replaceAll("'", "&#039;");
  }
  async function downloadProfile() {
    const profileUrl = window.location.href;
    const metric = (label: string, value: number | null | undefined) =>
      `<div class="metric"><strong>${value === null || value === undefined ? "Unavailable" : value.toLocaleString()}</strong><span>${escapeHtml(label)}</span></div>`;
    const languageRows = stats.languages
      .map(
        (language) =>
          `<tr><td><span class="swatch"></span>${escapeHtml(language.name)}</td><td>${language.loc.toLocaleString()} LOC</td><td>${language.percentage}%</td></tr>`,
      )
      .join("");
    const badgeRows = stats.badges
      .map(
        (badge) =>
          `<div class="highlight"><span class="highlight-mark">✓</span><div><strong>${escapeHtml(badge.name)}</strong><p>${escapeHtml(badge.reason)}</p></div></div>`,
      )
      .join("");
    const repositoryRows = data.repositories
      .map(
        (repo: Repo) =>
          `<article class="repo"><div class="repo-heading"><div><h3>${escapeHtml(repo.name)}</h3><p>${escapeHtml(repo.fullName)}</p></div><a href="${escapeHtml(repo.url)}">View on GitHub ↗</a></div><p>${escapeHtml(repo.description || "No description provided.")}</p><div class="repo-meta"><span>${escapeHtml(repo.language || "Mixed stack")}</span><span>${(repo.loc || 0).toLocaleString()} analyzed lines</span><span>${(repo.tags || []).slice(0, 4).map(escapeHtml).join(" · ")}</span></div></article>`,
      )
      .join("");
    const tagRows = stats.tags
      .map((tag) => `<span class="tag">${escapeHtml(tag)}</span>`)
      .join("");
    const generated = new Date().toLocaleDateString(undefined, {
      month: "long",
      day: "numeric",
      year: "numeric",
    });
    const html = `<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${escapeHtml(profile.displayName)} · CodeCred profile</title><style>
      :root{color-scheme:light;--ink:#17231d;--muted:#607267;--green:#176b45;--pale:#edf3e8;--line:#dfe7df;--paper:#fbfcf9}*{box-sizing:border-box}body{margin:0;background:#edf1eb;color:var(--ink);font-family:Inter,ui-sans-serif,system-ui,-apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif;line-height:1.55}.page{max-width:1040px;margin:32px auto;padding:0 24px}.sheet{background:var(--paper);border:1px solid var(--line);border-radius:22px;overflow:hidden;box-shadow:0 18px 55px #17231d12}.masthead{padding:42px 48px;background:linear-gradient(130deg,#163e31,#2c7955);color:#fff}.brand{font-size:15px;letter-spacing:.18em;text-transform:uppercase;font-weight:800;color:#c9f0d7}.masthead h1{font-size:46px;letter-spacing:-.05em;line-height:1.05;margin:42px 0 7px}.masthead .handle{font-size:17px;color:#d4f1de}.masthead .bio{max-width:760px;color:#e8f7ec;margin:20px 0 0;font-size:16px}.links{display:flex;flex-wrap:wrap;gap:10px;margin-top:23px}.links a{color:#fff;border:1px solid #b9e2c7;border-radius:99px;padding:6px 12px;text-decoration:none;font-size:13px}.content{padding:38px 48px}.section{margin-top:38px}.section:first-child{margin-top:0}.section h2{font-size:21px;letter-spacing:-.02em;margin:0 0 5px}.section-intro{color:var(--muted);margin:0 0 18px}.metrics{display:grid;grid-template-columns:repeat(5,1fr);gap:10px;margin-top:22px}.metric{border:1px solid var(--line);background:#fff;border-radius:12px;padding:15px}.metric strong{display:block;font-size:22px;letter-spacing:-.03em}.metric span{display:block;color:var(--muted);font-size:12px;margin-top:4px}.evidence-grid{display:grid;grid-template-columns:1fr 1fr;gap:30px;align-items:start}.language-table{width:100%;border-collapse:collapse;background:#fff;border:1px solid var(--line);border-radius:12px;overflow:hidden}.language-table td{padding:10px 13px;border-bottom:1px solid #edf1ed;font-size:13px}.language-table tr:last-child td{border-bottom:0}.language-table td:nth-child(2),.language-table td:nth-child(3){text-align:right;font-variant-numeric:tabular-nums}.language-table td:nth-child(3){font-weight:700}.swatch{width:8px;height:8px;border-radius:50%;background:var(--green);display:inline-block;margin-right:8px}.tags{display:flex;flex-wrap:wrap;gap:7px;margin-top:14px}.tag{background:var(--pale);color:#214f3e;border:1px solid #d7e5d5;border-radius:7px;padding:5px 9px;font-size:12px}.highlights{display:grid;gap:11px}.highlight{display:flex;gap:12px;padding:14px;border:1px solid var(--line);border-radius:12px;background:#fff}.highlight-mark{display:grid;place-items:center;width:28px;height:28px;border-radius:8px;background:var(--pale);color:var(--green);font-weight:800}.highlight strong{font-size:14px}.highlight p{margin:3px 0 0;color:var(--muted);font-size:13px}.repo{padding:19px 0;border-top:1px solid var(--line)}.repo:first-of-type{border-top:0}.repo-heading{display:flex;justify-content:space-between;gap:20px;align-items:start}.repo h3{margin:0;font-size:17px}.repo-heading p{color:var(--muted);margin:3px 0 0;font-size:12px}.repo-heading a,.footer a{color:var(--green);font-weight:700;text-decoration:none;font-size:13px}.repo>p{margin:12px 0;color:#45584c;font-size:14px}.repo-meta{display:flex;flex-wrap:wrap;gap:8px;color:var(--muted);font-size:12px}.repo-meta span{padding:4px 8px;border:1px solid var(--line);border-radius:6px;background:#fff}.footer{padding:20px 48px;border-top:1px solid var(--line);color:var(--muted);font-size:12px;display:flex;justify-content:space-between;gap:18px;flex-wrap:wrap}@media(max-width:700px){.page{margin:0;padding:0}.sheet{border-radius:0;border-left:0;border-right:0}.masthead,.content{padding:30px 24px}.masthead h1{font-size:36px}.metrics{grid-template-columns:repeat(2,1fr)}.evidence-grid{grid-template-columns:1fr}.repo-heading{display:block}.repo-heading a{display:inline-block;margin-top:8px}}@media print{body{background:#fff}.page{max-width:none;margin:0;padding:0}.sheet{box-shadow:none;border:0}.masthead{print-color-adjust:exact;-webkit-print-color-adjust:exact}.section{break-inside:avoid}}
    </style></head><body><main class="page"><article class="sheet"><header class="masthead"><div class="brand">CODECRED · EVIDENCE PROFILE</div><h1>${escapeHtml(profile.displayName)}</h1><div class="handle">@${escapeHtml(profile.githubLogin)}</div><p class="bio">${escapeHtml(profile.bio || "Developer building in public through real repository work.")}</p><div class="links"><a href="${escapeHtml(profileUrl)}">Open CodeCred profile ↗</a><a href="https://github.com/${escapeHtml(profile.githubLogin)}">GitHub ↗</a>${profile.website || profile.portfolio ? `<a href="${escapeHtml(profile.website || profile.portfolio)}">Website ↗</a>` : ""}${profile.linkedin ? `<a href="${escapeHtml(profile.linkedin)}">LinkedIn ↗</a>` : ""}</div></header><div class="content"><section class="section"><h2>Repository evidence</h2><p class="section-intro">Account-wide analysis from ${stats.analyzedCount.toLocaleString()} of ${stats.repositoryCount.toLocaleString()} eligible public repositories. Featured repositories are curated for presentation.</p><div class="metrics">${metric("Analyzed lines", stats.totalLoc)}${metric("Repositories analyzed", stats.analyzedCount)}${metric("Languages evidenced", stats.languages.length)}${metric("Personal commits", stats.commits)}${metric("PRs merged", stats.mergedPullRequests)}</div></section><section class="section"><div class="evidence-grid"><div><h2>Technology fingerprint</h2><p class="section-intro">Every language below is supported by analyzed source lines.</p><table class="language-table"><tbody>${languageRows}</tbody></table><div class="tags">${tagRows}</div></div><div><h2>Evidence highlights</h2><p class="section-intro">Milestones calculated from repository evidence.</p><div class="highlights">${badgeRows || `<div class="highlight"><span class="highlight-mark">·</span><div><strong>Evidence is building</strong><p>More analyzed repositories will unlock evidence highlights.</p></div></div>`}</div></div></div></section><section class="section"><h2>Activity evidence</h2><p class="section-intro">Personal GitHub activity measured across eligible public repositories.</p><div class="metrics">${metric("PRs created", stats.pullRequests)}${metric("Issues created", stats.issues)}${metric("Issues closed", stats.closedIssues)}${metric("Repositories measured", stats.activityCoverage.commits)}${metric("Profile views", profile.views)}</div></section><section class="section"><h2>Featured repositories</h2><p class="section-intro">Selected projects that represent the work behind this profile.</p>${repositoryRows || `<p class="section-intro">No featured repositories selected yet.</p>`}</section></div><footer class="footer"><span>Generated ${generated} by CodeCred</span><a href="${escapeHtml(profileUrl)}">${escapeHtml(profileUrl)}</a></footer></article></main></body></html>`;
    const blob = new Blob([html], { type: "text/html;charset=utf-8" });
    const link = document.createElement("a");
    link.href = URL.createObjectURL(blob);
    link.download = `${profile.githubLogin || profile.username}-codecred-profile.html`;
    link.click();
    URL.revokeObjectURL(link.href);
    if (owner) {
      await api(`/profiles/${username}/download`, send("POST")).catch(() => {});
    }
    notify("Profile downloaded. Your CodeCred link is included.");
  }
  return (
    <>
      <div className="profile-cover">
        <span className="mono">&lt; a little more proof /&gt;</span>
        <Code2 size={130} />
      </div>
      <section className="profile-intro">
        <Avatar user={profile} size={96} />
        <div className="profile-actions">
          {owner ? (
            <Link className="button secondary" to="/settings">
              Edit profile <Settings size={15} />
            </Link>
          ) : (
            <>
              <button
                className="button primary"
                disabled={busy}
                onClick={() => social("follow", !data.isFollowing)}
              >
                {data.isFollowing ? "Following" : "Follow developer"}
                <Plus size={16} />
              </button>
              <button
                className="button secondary"
                disabled={busy}
                onClick={() => social("kudos", !data.hasKudos)}
              >
                <Heart
                  size={16}
                  fill={data.hasKudos ? "currentColor" : "none"}
                />{" "}
                {data.kudos} kudos
              </button>
            </>
          )}
          <button
            className="button secondary"
            onClick={async () => {
              try {
                await navigator.clipboard.writeText(window.location.href);
                notify("Profile link copied.");
              } catch {
                notify("Copy the profile URL from your address bar.");
              }
            }}
          >
            <Copy size={15} /> Share
          </button>
          <button
            className="button secondary"
            onClick={() => void downloadProfile()}
          >
            <Download size={15} /> Download profile
          </button>
        </div>
        <h1>
          {profile.displayName}
          <ShieldCheck size={23} />
        </h1>
        <span className="muted">
          @{profile.username} · Joined {date(profile.joinedAt)}
        </span>
        <p className="profile-bio">
          {profile.bio || "A developer story, still being written."}
        </p>
        <div className="profile-links">
          {profile.location && (
            <span>
              <MapPin size={15} />
              {profile.location}
            </span>
          )}
          <a
            href={`https://github.com/${profile.githubLogin}`}
            target="_blank"
            rel="noreferrer"
          >
            <Github size={15} />
            {profile.githubLogin}
            <ArrowUpRight size={12} />
          </a>
          <a href={window.location.href} className="codecred-profile-link">
            <Link2 size={15} /> CodeCred profile
          </a>
          {(profile.website || profile.portfolio) && (
            <a
              href={profile.website || profile.portfolio}
              target="_blank"
              rel="noreferrer"
            >
              <Globe size={15} /> Website
            </a>
          )}
          {profile.linkedin && (
            <a href={profile.linkedin} target="_blank" rel="noreferrer">
              LinkedIn <ArrowUpRight size={12} />
            </a>
          )}
          <span>
            {profile.visibility === "private" ? (
              <Lock size={14} />
            ) : (
              <Globe size={14} />
            )}{" "}
            {profile.visibility} profile
          </span>
        </div>
        <div className="profile-counts">
          <span>
            <strong>{data.kudos}</strong> kudos
          </span>
          {["followers", "following"].map((kind) => (
            <button
              key={kind}
              onClick={async () => {
                try {
                  setConnections(
                    await api(`/profiles/${username}/connections?kind=${kind}`),
                  );
                } catch (e) {
                  notify((e as Error).message);
                }
              }}
            >
              <strong>{data[kind]}</strong> {kind}
            </button>
          ))}
          <span>
            <strong>{profile.views}</strong> profile views
          </span>
          <a
            href={`https://github.com/${profile.githubLogin}`}
            target="_blank"
            rel="noreferrer"
          >
            Follow on GitHub <ExternalLink size={12} />
          </a>
        </div>
      </section>
      {connections && (
        <div className="connections card">
          <div className="section-heading">
            <h3>Public connections</h3>
            <button
              aria-label="Close connections"
              onClick={() => setConnections(null)}
            >
              <X size={18} />
            </button>
          </div>
          {connections.length ? (
            connections.map((u) => (
              <Link
                key={u.id}
                to={`/u/${u.username}`}
                onClick={() => setConnections(null)}
              >
                <Avatar user={u} size={30} />
                {u.displayName}
                <span className="muted">@{u.username}</span>
              </Link>
            ))
          ) : (
            <p className="muted">No public connections to show.</p>
          )}
        </div>
      )}
      <div className="tag-row profile-tags">
        {stats.tags.map((tag) => (
          <span
            className="tag"
            key={tag}
            title="Supported by account repository analysis"
          >
            {tag}
          </span>
        ))}
      </div>
      <div className="info-strip">
        <ShieldCheck size={19} />
        <span>
          Account-wide evidence: {stats.analyzedCount} of{" "}
          {stats.repositoryCount} eligible public repositories analyzed.{" "}
          {stats.featuredCount} featured for presentation.{" "}
          {stats.skippedCount > 0
            ? `${stats.skippedCount} repositories could not be analyzed; their LOC is excluded.`
            : "Unfeatured repositories still contribute to these analytics."}
        </span>
      </div>
      <div className="profile-evidence">
        <div className="card">
          <div className="card-heading">
            <div>
              <h2>Technology fingerprint</h2>
              <p>
                Evidence from {stats.analyzedCount} analyzed public
                repositories.
              </p>
            </div>
            <ShieldCheck size={20} />
          </div>
          <LanguageChart stats={stats} />
        </div>
        <div className="card">
          <div className="card-heading">
            <div>
              <h2>Evidence highlights</h2>
              <p>Milestones calculated from your analyzed repositories.</p>
            </div>
            <Star size={19} />
          </div>
          {stats.badges.length ? (
            <div className="badge-list">
              {stats.badges.map((b) => (
                <div key={b.name}>
                  <span>
                    <ShieldCheck size={25} />
                  </span>
                  <div>
                    <strong>{b.name}</strong>
                    <p>{b.reason}</p>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <Empty
              icon={Star}
              title="Room for your first achievement."
              text="Badges are awarded for measurable repository evidence."
            />
          )}
        </div>
      </div>
      <div className="section-heading">
        <div>
          <h2>Featured Repositories</h2>
          <p>A curated showcase, independent of account analytics.</p>
        </div>
        {owner && <FeatureButton />}
      </div>
      {data.repositories.length ? (
        <div className="repo-grid">
          {data.repositories.map((r: Repo) => (
            <RepoCard key={r._id} repo={r} owner={owner} />
          ))}
        </div>
      ) : (
        <section className="card">
          <Empty
            title="The next great project starts somewhere."
            text="No repositories are featured yet. Account analytics are still calculated from all eligible public repositories."
            action={owner && <FeatureButton />}
          />
        </section>
      )}
      <ContributionActivity stats={stats} />
      <Methodology />
    </>
  );
}
