import React from 'react';
import { mediaUrl } from '../lib/api';
import { initials } from '../lib/format';

// Soft colours with dark letters. The same person always gets the same one.
const COLOURS = ['#cdbfff', '#f3cf9c', '#b9e3cd', '#f5bfcb', '#bcd7f5'];
const colourOf = (name: string) => COLOURS[[...name].reduce((hash, c) => (hash * 31 + c.charCodeAt(0)) % 9973, 7) % COLOURS.length];

const Avatar: React.FC<{ name: string; photo?: string | null; large?: boolean }> = ({ name, photo, large }) => (
  <span aria-hidden style={{ background: colourOf(name) }} className={`relative flex shrink-0 items-center justify-center overflow-hidden rounded-full font-bold text-[#1f1a2b] ${large ? 'size-16 text-xl sm:size-20 sm:text-2xl' : 'size-10 text-sm'}`}>
    {initials(name)}
    {photo && <img src={mediaUrl(photo)} alt="" className="absolute inset-0 h-full w-full object-cover" />}
  </span>
);

export default Avatar;
