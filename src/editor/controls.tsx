import React, { useEffect, useId, useLayoutEffect, useRef, useState } from 'react';
import { showPointer } from './layout';

// The boxes and menus every view uses.

/**
 * What a box shows. While someone types it keeps their exact words, even when
 * the file has them written another way. It lets go when they leave the box,
 * or when `tick` says the text changed some other way.
 */
export const useTyped = (value: string, write: (words: string) => void, tick: number) => {
  const [typed, setTyped] = useState<string | null>(null);
  useEffect(() => setTyped(null), [tick]);
  return {
    value: typed ?? value,
    onChange: (e: { target: { value: string } }) => {
      setTyped(e.target.value);
      write(e.target.value);
    },
    onBlur: () => setTyped(null),
  };
};

interface FieldProps extends Omit<React.InputHTMLAttributes<HTMLInputElement>, 'value' | 'onChange'> {
  label: string;
  value: string;
  write: (words: string) => void;
  tick: number;
  /** For people who can see what the box is from where it stands. */
  hideLabel?: boolean;
  hint?: string;
  /** Says what is wrong with the words, while they are there. They are not written then. */
  check?: (words: string) => string | undefined;
}
export const Field: React.FC<FieldProps> = ({ label, value, write, tick, hideLabel, hint, check, className = '', ...rest }) => {
  const id = useId();
  const typed = useTyped(value, (words) => check?.(words) === undefined && write(words), tick);
  const problem = check?.(typed.value);
  return (
    <div className={`ski-field ${className}`}>
      <label htmlFor={id} className={hideLabel ? 'ski-hidden' : undefined}>{label}{hint && <small> {hint}</small>}</label>
      <input id={id} type="text" autoComplete="off" {...rest} {...typed} aria-invalid={problem ? true : undefined} aria-describedby={problem && `${id}-problem`} />
      {problem && <p id={`${id}-problem`} className="ski-warning" role="status">{problem}</p>}
    </div>
  );
};

/** A box that grows with its words. */
export const Growing: React.FC<React.TextareaHTMLAttributes<HTMLTextAreaElement> & { box?: React.RefObject<HTMLTextAreaElement | null> }> = ({ box, ...rest }) => {
  const own = useRef<HTMLTextAreaElement>(null);
  const ref = box ?? own;
  const grow = () => {
    const el = ref.current;
    if (!el) return;
    // Measuring makes it short for a moment, and what it stands in would scroll up.
    const around = el.closest<HTMLElement>('.ski-things, .ski-notes');
    const at = around?.scrollTop ?? 0;
    el.style.height = 'auto';
    el.style.height = `${el.scrollHeight + 2}px`;
    if (around && around.scrollTop !== at) around.scrollTop = at;
    if (document.activeElement === el && el.closest('[data-keyboard]')) showPointer(el);
  };
  useLayoutEffect(grow, [rest.value, ref]);
  // Words wrap at other places once the box is wider or narrower.
  useEffect(() => {
    const el = ref.current!;
    let width = el.clientWidth;
    const watch = new ResizeObserver(() => {
      if (el.clientWidth === width) return;
      width = el.clientWidth;
      grow();
    });
    watch.observe(el);
    return () => watch.disconnect();
  }, [ref]);
  return <textarea ref={ref} rows={1} {...rest} />;
};

export const Choice: React.FC<{ label: string; value: string; options: { value: string; label: string }[]; onChoose: (value: string) => void; hideLabel?: boolean }> = ({ label, value, options, onChoose, hideLabel }) => {
  const id = useId();
  return (
    <div className="ski-choice">
      <label htmlFor={id} className={hideLabel ? 'ski-hidden' : undefined}>{label}</label>
      <select id={id} value={value} onChange={(e) => onChoose(e.target.value)}>
        {options.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
      </select>
    </div>
  );
};

/** Two or three choices, all in sight. */
export const Pick: React.FC<{ label: string; value: string; options: { value: string; label: string; disabled?: boolean }[]; onChoose: (value: string) => void }> = ({ label, value, options, onChoose }) => (
  <div className="ski-pick" role="group" aria-label={label}>
    {options.map((option) => (
      <button key={option.value} type="button" aria-pressed={option.value === value} disabled={option.disabled} onClick={() => onChoose(option.value)}>{option.label}</button>
    ))}
  </div>
);

export const IconButton: React.FC<React.ButtonHTMLAttributes<HTMLButtonElement> & { name: string }> = ({ name, children, title, ...rest }) => (
  <button type="button" className="ski-icon" aria-label={name} title={title ?? name} {...rest}>{children}</button>
);

/** A button that opens a short list of others. Esc and a click elsewhere close it. */
export const Menu: React.FC<{ name: string; icon: React.ReactNode; items: { name: string; icon: React.ReactNode; run: () => void }[]; hideName?: boolean }> = ({ name, icon, items, hideName }) => {
  const [open, setOpen] = useState(false);
  const all = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (!open) return;
    all.current?.querySelector<HTMLElement>('[role=menuitem]')?.focus();
    const away = (e: PointerEvent) => !all.current?.contains(e.target as Node) && setOpen(false);
    document.addEventListener('pointerdown', away);
    return () => document.removeEventListener('pointerdown', away);
  }, [open]);
  const onKeyDown = (e: React.KeyboardEvent) => {
    if (!open) return;
    const buttons = [...all.current!.querySelectorAll<HTMLElement>('[role=menuitem]')];
    const at = buttons.indexOf(document.activeElement as HTMLElement);
    const to = { ArrowDown: at + 1, ArrowUp: at - 1, Home: 0, End: buttons.length - 1 }[e.key];
    if (to !== undefined) buttons.at(to % buttons.length)?.focus();
    else if (e.key === 'Escape') {
      setOpen(false);
      button.current?.focus();
    } else if (e.key === 'Tab') return setOpen(false);
    else return;
    e.preventDefault();
    e.stopPropagation();
  };
  return (
    <div className="ski-menu" ref={all} onKeyDown={onKeyDown}>
      <button ref={button} type="button" className={hideName ? 'ski-icon' : 'ski-button'} aria-label={hideName ? name : undefined} aria-haspopup="menu" aria-expanded={open} onClick={() => setOpen(!open)}>{icon}{!hideName && name}</button>
      {open && (
        <div role="menu" aria-label={name}>
          {items.map((item) => (
            <button key={item.name} type="button" role="menuitem" tabIndex={-1} onClick={() => { setOpen(false); button.current?.focus(); item.run(); }}>{item.icon}{item.name}</button>
          ))}
        </div>
      )}
    </div>
  );
};

export const Dialog: React.FC<{ title: string; onClose: () => void; children: React.ReactNode }> = ({ title, onClose, children }) => {
  const box = useRef<HTMLDialogElement>(null);
  const id = useId();
  useEffect(() => box.current?.showModal(), []);
  return (
    <dialog ref={box} className="ski-dialog" aria-labelledby={id} onClose={onClose} onKeyDown={(e) => e.stopPropagation()}>
      <h2 id={id}>{title}</h2>
      {children}
    </dialog>
  );
};
