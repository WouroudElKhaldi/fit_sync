import React from 'react';
import { initials } from '../lib/format';

const Avatar: React.FC<{ name: string; large?: boolean }> = ({ name, large }) => (
  <span aria-hidden className={`flex shrink-0 items-center justify-center rounded-full bg-primary-container font-bold ${large ? 'size-16 text-xl' : 'size-10 text-sm'}`}>
    {initials(name)}
  </span>
);

export default Avatar;
