import { useState } from "react";
import { useReplyToDiscussion, useResolveDiscussion } from "../../api/queries";
import type { Discussion } from "../../api/types";
import { Button } from "../../components/Button";
import { Markdown } from "../../components/Markdown";
import { useI18n } from "../../i18n";
import { relativeTime } from "../../lib/format";

interface Props {
  discussion: Discussion;
  projectId: number;
  iid: number;
  /** URL web project, untuk link relatif di Markdown. */
  projectUrl?: string;
}

/** Satu thread komentar: status, isi, balas, dan tandai selesai. */
export function ThreadCard({ discussion, projectId, iid, projectUrl }: Props) {
  const { t } = useI18n();
  const reply = useReplyToDiscussion(projectId, iid);
  const resolve = useResolveDiscussion(projectId, iid);
  const [draft, setDraft] = useState<string | null>(null);

  const notes = discussion.notes.filter((n) => !n.system);
  if (notes.length === 0) return null;
  const first = notes[0];
  const resolvable = first.resolvable;
  const resolved = resolvable && Boolean(first.resolved);

  function send() {
    if (!draft?.trim()) return;
    reply.mutate({ discussionId: discussion.id, body: draft }, { onSuccess: () => setDraft(null) });
  }

  return (
    <article className={resolved ? "thread-card thread-card-resolved" : "thread-card"}>
      {notes.map((note, i) => (
        <div key={note.id} className="thread-note">
          <div className="thread-note-head">
            <strong>{note.author.name}</strong>
            <span className="muted">{relativeTime(note.createdAt)}</span>
            {i === 0 && resolvable && (
              <span className={resolved ? "pill pill-success" : "pill pill-warning"}>
                {resolved ? t("thread.resolved") : t("thread.unresolved")}
              </span>
            )}
          </div>
          <Markdown text={note.body} baseUrl={projectUrl} />
        </div>
      ))}

      {draft !== null ? (
        <div className="comment-box">
          <textarea
            autoFocus
            rows={3}
            placeholder={t("thread.replyPlaceholder")}
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
          />
          <div className="comment-box-actions">
            <Button onClick={() => setDraft(null)}>{t("thread.cancel")}</Button>
            <Button variant="primary" onClick={send} disabled={reply.isPending || !draft.trim()}>
              {reply.isPending ? t("thread.sending") : t("thread.send")}
            </Button>
          </div>
        </div>
      ) : (
        <div className="thread-actions">
          <Button onClick={() => setDraft("")}>{t("thread.reply")}</Button>
          {resolvable && (
            <Button
              onClick={() => resolve.mutate({ discussionId: discussion.id, resolved: !resolved })}
              disabled={resolve.isPending}
            >
              {resolved ? t("thread.unresolve") : t("thread.resolve")}
            </Button>
          )}
        </div>
      )}

      {(reply.error || resolve.error) && <p className="error">{String(reply.error ?? resolve.error)}</p>}
    </article>
  );
}
