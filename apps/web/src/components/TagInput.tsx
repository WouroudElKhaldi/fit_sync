import React, { useState } from 'react';

const TagInput: React.FC<{ label: string; values: string[]; onChange: (values: string[]) => void }> = ({ label, values, onChange }) => {
  const [text, setText] = useState('');
  const add = () => {
    const value = text.trim();
    if (value && !values.includes(value)) onChange([...values, value]);
    setText('');
  };
  return (
    <div className="flex flex-col gap-2">
      <label className="label">
        {label}
        <span className="flex gap-2">
          <input
            className="field"
            value={text}
            maxLength={120}
            onChange={(e) => setText(e.target.value)}
            onKeyDown={(e) => {
              if (e.key !== 'Enter') return;
              e.preventDefault();
              add();
            }}
          />
          <button type="button" className="btn-secondary" onClick={add}>Add</button>
        </span>
      </label>
      {values.length > 0 && (
        <ul className="flex flex-wrap gap-2">
          {values.map((value) => (
            <li key={value} className="pill !py-1 !pr-1">
              {value}
              <button type="button" aria-label={`Remove ${value}`} className="flex size-6 items-center justify-center rounded-full hover:bg-surface-bright" onClick={() => onChange(values.filter((v) => v !== value))}>
                <span className="material-symbols-outlined !text-[16px]" aria-hidden>close</span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
};

export default TagInput;
