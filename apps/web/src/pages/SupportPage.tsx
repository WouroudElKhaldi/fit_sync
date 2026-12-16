import React, { useState } from 'react';
import { PageHeader } from '../components/Page';
import { useAuth } from '../context/AuthContext';
import { api } from '../lib/api';

const TOPICS = ['Something is broken', 'Question', 'Idea', 'Complaint'];

const SupportPage: React.FC = () => {
  const { user } = useAuth();
  const [topic, setTopic] = useState(TOPICS[0]);
  const [message, setMessage] = useState('');
  const [state, setState] = useState<'idle' | 'sending' | 'sent'>('idle');
  const [problem, setProblem] = useState('');

  const send = async (e: React.FormEvent) => {
    e.preventDefault();
    setState('sending');
    setProblem('');
    try {
      await api('POST', '/support/complain', { complaint: `[${topic}] ${message}` });
      setMessage('');
      setState('sent');
    } catch (error) {
      setState('idle');
      setProblem((error as Error).message);
    }
  };

  return (
    <>
      <PageHeader athlete="curls" tone="peach" title="Support" note={`The answer comes to ${user?.email}`} />
      <form onSubmit={send} className="card flex max-w-2xl flex-col gap-4">
        <label className="label">
          What is it about?
          <select className="field" value={topic} onChange={(e) => setTopic(e.target.value)}>{TOPICS.map((t) => <option key={t}>{t}</option>)}</select>
        </label>
        <label className="label">Your message<textarea className="field" rows={6} maxLength={4900} value={message} onChange={(e) => { setMessage(e.target.value); setState('idle'); }} required /></label>
        {problem && <p role="alert" className="text-error">{problem}</p>}
        <div className="flex items-center gap-3">
          <button type="submit" disabled={state === 'sending'} className="btn-primary">{state === 'sending' ? 'Sending…' : 'Send'}</button>
          {state === 'sent' && <span role="status" className="text-good">Sent. Thank you.</span>}
        </div>
      </form>
      <p className="mt-6 max-w-2xl text-xs text-on-surface-variant">
        Photos by Shixart1985 and Nenad Stojkovic, from <a className="underline" href="https://commons.wikimedia.org/wiki/Category:Photographs_by_Nenad_Stojkovic" target="_blank" rel="noreferrer">Wikimedia Commons</a>, <a className="underline" href="https://creativecommons.org/licenses/by/2.0/" target="_blank" rel="noreferrer">CC BY 2.0</a>, cropped.
      </p>
    </>
  );
};

export default SupportPage;
