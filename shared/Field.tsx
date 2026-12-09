import type { ElementType, ReactNode } from 'react';
import { controls, typography } from './styles.ts';

/**
 * Satu isian formulir: label + kontrol dengan gaya seragam.
 *
 * @param {string} id            penghubung label ↔ kontrol (`htmlFor`)
 * @param {string} label         teks label
 * @param {string} [as]          elemen kontrol: `input` (bawaan), `select`, `textarea`
 * @param {string} [className]   kelas tambahan untuk pembungkus
 * @param {...object} props      diteruskan ke elemen kontrol (value, onChange, required, dll.)
 */
export const Field = ({
  id,
  label,
  as: Control = 'input',
  className = '',
  children = undefined,
  ...props
}: {
  id: string;
  label: string;
  as?: ElementType;
  className?: string;
  children?: ReactNode;
  [key: string]: any;
}) => {
  const controlClass = Control === 'select' ? controls.select : controls.input;

  return (
    <div className={className}>
      <label htmlFor={id} className={typography.fieldLabel}>
        {label}
      </label>
      <Control id={id} className={controlClass} {...props}>
        {children}
      </Control>
    </div>
  );
};
