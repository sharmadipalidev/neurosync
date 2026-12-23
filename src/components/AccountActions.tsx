"use client";

import { useEffect, useId, useRef, useState } from "react";
import Link from "next/link";
import { Check, ChevronDown, CreditCard, EllipsisVertical, LogOut, Monitor, Moon, Settings, ShieldCheck, Sun } from "lucide-react";
import { useTheme } from "next-themes";
import styles from "./account-actions.module.css";

const themeOptions = [
  { value: "light", label: "Light", icon: Sun },
  { value: "dark", label: "Dark", icon: Moon },
  { value: "system", label: "System", icon: Monitor },
] as const;

export function AccountActions({
  isAdmin,
  onSettings,
  onBilling,
  onLogout,
}: {
  isAdmin: boolean;
  onSettings?: () => void;
  onBilling?: () => void;
  onLogout: () => void;
}) {
  const { theme, setTheme } = useTheme();
  const [open, setOpen] = useState(false);
  const [themeOpen, setThemeOpen] = useState(false);
  const container = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const menuId = useId();
  const themeId = useId();

  const close = () => {
    setOpen(false);
    setThemeOpen(false);
  };

  useEffect(() => {
    if (!open) return;
    const outsideClick = (event: PointerEvent) => {
      if (event.target instanceof Node && !container.current?.contains(event.target)) close();
    };
    const escape = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        close();
        trigger.current?.focus();
      }
    };
    document.addEventListener("pointerdown", outsideClick);
    document.addEventListener("keydown", escape);
    return () => {
      document.removeEventListener("pointerdown", outsideClick);
      document.removeEventListener("keydown", escape);
    };
  }, [open]);

  return (
    <div ref={container} className={styles.actions}>
      <button
        ref={trigger}
        type="button"
        className={styles.trigger}
        aria-label="Account actions"
        title="Account actions"
        aria-expanded={open}
        aria-controls={open ? menuId : undefined}
        onClick={() => open ? close() : setOpen(true)}
      >
        <EllipsisVertical size={19} strokeWidth={2} />
      </button>
      {open && (
        <div id={menuId} role="group" aria-label="Account actions" className={styles.menu}>
          {onSettings ? (
            <button type="button" className={styles.item} onClick={() => { close(); onSettings(); }}>
              <Settings size={17} /> Settings
            </button>
          ) : (
            <Link href="/gmail?view=settings" className={styles.item} onClick={close}>
              <Settings size={17} /> Settings
            </Link>
          )}
          {onBilling ? (
            <button type="button" className={styles.item} onClick={() => { close(); onBilling(); }}>
              <CreditCard size={17} /> Billing
            </button>
          ) : (
            <Link href="/gmail?view=billing" className={styles.item} onClick={close}>
              <CreditCard size={17} /> Billing
            </Link>
          )}
          {isAdmin && (
            <Link href="/admin" className={styles.item} onClick={close}>
              <ShieldCheck size={17} /> Admin console
            </Link>
          )}
          <button type="button" className={styles.item} aria-expanded={themeOpen} aria-controls={themeOpen ? themeId : undefined} onClick={() => setThemeOpen(value => !value)}>
            <Sun size={17} /> Theme
            <span className={styles.currentTheme}>{themeOptions.find(option => option.value === theme)?.label ?? "System"}</span>
            <ChevronDown size={14} className={themeOpen ? styles.rotated : undefined} />
          </button>
          {themeOpen && (
            <div id={themeId} role="group" aria-label="Theme selection" className={styles.themeOptions}>
              {themeOptions.map(({ value, label, icon: Icon }) => (
                <button key={value} type="button" className={styles.item} aria-pressed={theme === value} onClick={() => setTheme(value)}>
                  <Icon size={16} /> {label}{theme === value && <Check size={15} className={styles.check} />}
                </button>
              ))}
            </div>
          )}
          <div className={styles.divider} />
          <button type="button" className={styles.item} onClick={() => { close(); onLogout(); }}><LogOut size={17} /> Logout</button>
        </div>
      )}
    </div>
  );
}
