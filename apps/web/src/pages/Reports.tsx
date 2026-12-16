import type { PersonCard, WorkoutFacts } from '@fitsync/shared-types';
import React, { useState } from 'react';
import Avatar from '../components/Avatar';
import { Empty, Loading, PageHeader, Problem } from '../components/Page';
import { api } from '../lib/api';
import { shortDate } from '../lib/format';
import { useApi } from '../lib/useApi';

interface Report { id: string; reason: string; createdAt: string; reporter: PersonCard; post: { id: string; facts: WorkoutFacts; user: PersonCard } | null; comment: { id: string; text: string; user: PersonCard } | null }

/** What people reported. Keep it, or delete it. */
const Reports: React.FC = () => {
  const { data, error, reload } = useApi<Report[]>('/social/reports');
  const [problem, setProblem] = useState('');
  const finish = (job: Promise<unknown>) => job.then(reload, (e: Error) => setProblem(e.message));
  return (
    <>
      <PageHeader athlete="hammer" tone="peach" title="Reports" note="Posts and comments somebody complained about" />
      {(error || problem) && <Problem message={error ?? problem} onRetry={reload} />}
      {!data && !error && <Loading />}
      {data?.length === 0 && <div className="card"><Empty icon="flag" title="Nothing reported" /></div>}
      <ul className="flex flex-col gap-4">
        {data?.map(({ id, reason, createdAt, reporter, post, comment }) => {
          const author = (comment ?? post)?.user;
          return (
            <li key={id} className="card flex flex-wrap items-center gap-4">
              {author && <Avatar name={author.fullName} photo={author.avatar} />}
              <div className="min-w-60 flex-1">
                <p className="font-semibold">{comment ? `“${comment.text}”` : `Workout post: ${post?.facts.title ?? 'deleted'}`}</p>
                <p className="text-on-surface-variant">By {author?.fullName ?? 'somebody who left'}. {reporter.fullName} says: {reason}. {shortDate(createdAt)}</p>
              </div>
              <button type="button" className="btn-secondary" onClick={() => finish(api('DELETE', `/social/reports/${id}`))}>Keep it</button>
              {(comment || post) && <button type="button" className="btn-danger" onClick={() => finish(api('DELETE', comment ? `/social/comments/${comment.id}` : `/social/posts/${post!.id}`))}>Delete {comment ? 'comment' : 'post'}</button>}
            </li>
          );
        })}
      </ul>
    </>
  );
};

export default Reports;
