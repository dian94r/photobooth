"use client";

import { useState, type InputHTMLAttributes, type ReactNode } from "react";
import Link from "next/link";
import { AlertCircle, ArrowLeft, CheckCircle2, Eye, EyeOff } from "lucide-react";
import styles from "./auth.module.css";

export function AuthLayout({ title, description, onBack, children, footer }: {
  title: string;
  description: string;
  onBack?: () => void;
  children: ReactNode;
  footer?: ReactNode;
}) {
  return (
    <main className={styles.page} lang="id">
      <div className={styles.container}>
        <div className={styles.topbar}>
          {onBack ? <button type="button" onClick={onBack} className={styles.back}><ArrowLeft size={16} aria-hidden="true" />Kembali</button> : <Link href="/" className={styles.back}><ArrowLeft size={16} aria-hidden="true" />Beranda</Link>}
          <Link href="/" className={styles.brand}>Photobooth <span>Cloud</span></Link>
        </div>
        <section className={styles.card} aria-labelledby="auth-title">
          <header className={styles.header}>
            <h1 id="auth-title">{title}</h1>
            <p>{description}</p>
          </header>
          {children}
          {footer && <div className={styles.footer}>{footer}</div>}
        </section>
        <p className={styles.caption}>Satu tempat untuk mengelola pengalaman photobooth Anda.</p>
      </div>
    </main>
  );
}

type FieldProps = InputHTMLAttributes<HTMLInputElement> & {
  id: string;
  label: string;
  error?: string;
  hint?: string;
};

export function AuthField({ id, label, error, hint, type = "text", ...props }: FieldProps) {
  const [visible, setVisible] = useState(false);
  const isPassword = type === "password";
  const descriptions = [hint && `${id}-hint`, error && `${id}-error`].filter(Boolean).join(" ") || undefined;
  return (
    <div className={styles.field}>
      <label htmlFor={id}>{label}</label>
      <div className={styles.inputWrap}>
        <input {...props} id={id} type={isPassword && visible ? "text" : type}
          className={`${styles.input} ${isPassword ? styles.password : ""}`}
          aria-invalid={!!error} aria-describedby={descriptions} />
        {isPassword && <button type="button" className={styles.visibility} disabled={props.disabled}
          aria-label={`${visible ? "Sembunyikan" : "Tampilkan"} ${label.toLowerCase()}`}
          aria-pressed={visible} aria-controls={id} onClick={() => setVisible(current => !current)}>
          {visible ? <EyeOff size={19} aria-hidden="true" /> : <Eye size={19} aria-hidden="true" />}
        </button>}
      </div>
      {hint && <p id={`${id}-hint`} className={styles.hint}>{hint}</p>}
      {error && <p id={`${id}-error`} className={styles.fieldError}><AlertCircle size={14} aria-hidden="true" />{error}</p>}
    </div>
  );
}

export function AuthMessage({ children, success = false }: { children: ReactNode; success?: boolean }) {
  const Icon = success ? CheckCircle2 : AlertCircle;
  return <div role={success ? "status" : "alert"} className={`${styles.message} ${success ? styles.success : ""}`}><Icon size={19} aria-hidden="true" /><div>{children}</div></div>;
}

export function authErrorMessage(error: unknown, fallback: string) {
  const code = (error as { code?: string } | null)?.code;
  if (code === "invalid_credentials") return "Email atau kata sandi tidak sesuai. Silakan coba lagi.";
  if (code === "email_not_confirmed") return "Verifikasi alamat email Anda sebelum masuk.";
  if (code === "signup_disabled") return "Pendaftaran belum tersedia. Hubungi administrator untuk akses akun.";
  if (code === "over_request_rate_limit" || code === "over_email_send_rate_limit") return "Terlalu banyak percobaan. Tunggu sebentar sebelum mencoba lagi.";
  if (code === "user_already_exists") return "Akun belum dapat didaftarkan. Coba masuk atau gunakan alamat email lain.";
  return fallback;
}

export { styles as authStyles };
