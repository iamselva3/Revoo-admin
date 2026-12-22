import React, { useState, useRef, useEffect, useLayoutEffect, useId } from 'react';
import { createPortal } from 'react-dom';
import { ChevronDown, Check, Search } from 'lucide-react';

export interface SelectOption {
  value: string | number;
  label: string;
  icon?: React.ReactNode;
  hint?: string;
}
interface ModernSelectProps {
  options: SelectOption[];
  value: string | number;
  onChange: (value: any) => void;
  placeholder?: string;
  label?: string;
  className?: string;
  disabled?: boolean;
}

export const ModernSelect: React.FC<ModernSelectProps> = ({ options, value, onChange, placeholder = 'Select option...', label, className = '', disabled = false }) => {
  const [isOpen, setIsOpen] = useState(false);
  const [search, setSearch] = useState('');
  const [position, setPosition] = useState({ left: 0, top: 0, width: 0, maxHeight: 280 });
  const triggerRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const searchRef = useRef<HTMLInputElement>(null);
  const id = useId();
  const selectedOption = options.find((opt) => String(opt.value) === String(value));
  const filteredOptions = options.filter((opt) => opt.label.toLowerCase().includes(search.toLowerCase()));

  useEffect(() => { if (disabled) setIsOpen(false); }, [disabled]);
  useLayoutEffect(() => {
    if (!isOpen) return;
    const update = () => {
      const rect = triggerRef.current?.getBoundingClientRect();
      if (!rect) return;
      const below = window.innerHeight - rect.bottom - 16;
      const above = rect.top - 16;
      const upwards = below < 220 && above > below;
      const maxHeight = Math.min(300, Math.max(80, upwards ? above : below));
      const width = Math.min(Math.max(rect.width, 180), window.innerWidth - 24);
      setPosition({ left: Math.max(12, Math.min(rect.left, window.innerWidth - width - 12)), top: upwards ? Math.max(8, rect.top - Math.min(menuRef.current?.scrollHeight || 300, maxHeight) - 6) : rect.bottom + 6, width, maxHeight });
    };
    update();
    window.addEventListener('resize', update);
    const onScroll = (event: Event) => { if (!menuRef.current?.contains(event.target as Node)) update(); };
    window.addEventListener('scroll', onScroll, true);
    return () => { window.removeEventListener('resize', update); window.removeEventListener('scroll', onScroll, true); };
  }, [isOpen, search, options.length]);

  useEffect(() => {
    if (!isOpen) return;
    const onOutside = (event: PointerEvent) => {
      if (!triggerRef.current?.contains(event.target as Node) && !menuRef.current?.contains(event.target as Node)) setIsOpen(false);
    };
    document.addEventListener('pointerdown', onOutside);
    const frame = requestAnimationFrame(() => {
      if (searchRef.current) searchRef.current.focus();
      else (menuRef.current?.querySelector<HTMLElement>('[aria-selected="true"]') || menuRef.current?.querySelector<HTMLElement>('[role="option"]'))?.focus();
    });
    return () => { document.removeEventListener('pointerdown', onOutside); cancelAnimationFrame(frame); };
  }, [isOpen]);

  const onMenuKey = (event: React.KeyboardEvent) => {
    if (event.key === 'Escape') { event.preventDefault(); event.stopPropagation(); setIsOpen(false); triggerRef.current?.focus(); return; }
    if (event.key === 'Tab') {
      event.preventDefault();
      const controls = Array.from(document.querySelectorAll<HTMLElement>('a[href], button:not(:disabled), input:not(:disabled), select:not(:disabled), textarea:not(:disabled), [tabindex="0"]'))
        .filter((node) => node.getClientRects().length > 0 && !menuRef.current?.contains(node));
      const index = controls.indexOf(triggerRef.current!);
      setIsOpen(false);
      (controls[index + (event.shiftKey ? -1 : 1)] || triggerRef.current)?.focus();
      return;
    }
    const items = Array.from(menuRef.current?.querySelectorAll<HTMLButtonElement>('[role="option"]') || []);
    const index = items.indexOf(document.activeElement as HTMLButtonElement);
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault();
      items[(index + (event.key === 'ArrowDown' ? 1 : -1) + items.length) % items.length]?.focus();
    } else if (index >= 0 && (event.key === 'Home' || event.key === 'End')) {
      event.preventDefault(); items[event.key === 'Home' ? 0 : items.length - 1]?.focus();
    }
  };

  return <div className={className}>
    {label && <label id={`${id}-label`} className="mb-1.5 block text-xs font-semibold text-slate-700">{label}</label>}
    <button ref={triggerRef} type="button" disabled={disabled} aria-haspopup="listbox" aria-expanded={isOpen} aria-controls={isOpen ? `${id}-options` : undefined} aria-label={`${label || placeholder}${selectedOption ? `: ${selectedOption.label}` : ''}`} onKeyDown={(event) => { if (event.key === 'ArrowDown' || event.key === 'ArrowUp') { event.preventDefault(); setSearch(''); setIsOpen(true); } }} onClick={() => { setSearch(''); setIsOpen((open) => !open); }} className={`flex w-full items-center justify-between gap-2 rounded-lg border bg-white px-3 py-2.5 text-left text-xs font-medium transition-colors ${isOpen ? 'border-amber-400 ring-2 ring-amber-400/10' : 'border-slate-200 hover:border-slate-300'} ${disabled ? 'cursor-not-allowed opacity-50' : ''}`}>
      <span className="flex min-w-0 items-center gap-2">{selectedOption?.icon && <span className="shrink-0">{selectedOption.icon}</span>}<span className={`truncate ${selectedOption ? 'text-slate-900' : 'text-slate-400'}`}>{selectedOption?.label || placeholder}</span></span>
      <ChevronDown className={`h-4 w-4 shrink-0 text-slate-400 transition-transform ${isOpen ? 'rotate-180' : ''}`} />
    </button>
    {isOpen && createPortal(<div ref={menuRef} onKeyDown={onMenuKey} style={{ position: 'fixed', ...position, zIndex: 200 }} className="flex flex-col overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xl">
      {options.length > 5 && <div className="shrink-0 border-b border-slate-100 bg-slate-50/80 p-2"><div className="relative"><Search className="pointer-events-none absolute left-2.5 top-2.5 h-3.5 w-3.5 text-slate-400" /><input ref={searchRef} type="text" value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Filter options..." aria-label="Filter options" className="w-full rounded-lg border border-slate-200 bg-white py-2 pl-8 pr-2.5 text-xs text-slate-900 focus:outline-none focus:border-amber-400" /></div></div>}
      <div id={`${id}-options`} role="listbox" aria-label={label || placeholder} className="min-h-0 overflow-y-auto p-1.5">
        {filteredOptions.length === 0 ? <p className="p-3 text-center text-xs text-slate-400">No matching options</p> : filteredOptions.map((opt) => {
          const selected = String(opt.value) === String(value);
          return <button key={String(opt.value)} type="button" role="option" aria-selected={selected} onClick={() => { onChange(opt.value); setIsOpen(false); triggerRef.current?.focus(); }} className={`flex w-full items-center justify-between gap-2 rounded-lg p-2.5 text-left text-xs font-medium ${selected ? 'bg-amber-50 text-amber-800' : 'text-slate-700 hover:bg-slate-50'}`}>
            <span className="flex min-w-0 items-center gap-2">{opt.icon && <span className="shrink-0">{opt.icon}</span>}<span className="truncate">{opt.label}</span>{opt.hint && <span className="text-[10px] font-normal text-slate-400">{opt.hint}</span>}</span>{selected && <Check className="h-3.5 w-3.5 shrink-0 text-amber-600" />}
          </button>;
        })}
      </div>
    </div>, document.body)}
  </div>;
};
