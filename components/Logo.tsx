import React from 'react';
import type { Theme } from '../services/placeAccent';

/** Decorative: always shown next to the name or a status message, so it has no alt text. */
export const Logo: React.FC<{ theme: Theme; className: string }> = ({ theme, className }) => (
  <img
    src={`${import.meta.env.BASE_URL}${theme === 'dark' ? 'logo_white.svg' : 'logo_black.svg'}`}
    alt=""
    width={500}
    height={500}
    draggable={false}
    className={className}
  />
);
