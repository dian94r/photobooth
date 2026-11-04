"use client";

import { useState, useRef, useEffect, Suspense, type FormEvent } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { AuthField, AuthLayout, AuthMessage, authErrorMessage, authStyles as styles } from "@/components/auth/auth-ui";

function LoginContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [oauthLoading, setOauthLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const busy = useRef(false);

  useEffect(() => {
    const authError = searchParams.get("error");
    if (authError === "access_schema_unavailable") {
      setError("Konfigurasi database belum sesuai dengan versi aplikasi. Administrator perlu memeriksa migrasi database sebelum Anda dapat masuk.");
    } else if (authError === "access_check_failed") {
      setError("Akses akun belum dapat diperiksa karena terjadi kesalahan koneksi atau database. Coba lagi atau hubungi administrator.");
    } else if (authError === "account_access_unavailable") {
      setError("Akun Anda belum memiliki akses tenant aktif. Hubungi administrator untuk memeriksa keanggotaan dan status akun Anda.");
    } else if (authError) {
      setError("Proses masuk belum berhasil. Silakan coba lagi atau hubungi administrator.");
    }
  }, [searchParams]);

  const handleBack = () => {
    if (window.history.length > 1) router.back();
    else router.push("/");
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (busy.current) return;
    const form = event.currentTarget;
    const errors: Record<string, string> = {};
    if (!(form.elements.namedItem("email") as HTMLInputElement).validity.valid) errors.email = "Masukkan alamat email yang valid.";
    if (!password) errors.password = "Masukkan kata sandi Anda.";
    setFieldErrors(errors);
    if (Object.keys(errors).length) {
      (form.elements.namedItem(Object.keys(errors)[0]) as HTMLInputElement)?.focus();
      return;
    }
    busy.current = true;
    setLoading(true);
    setError(null);
    try {
      const supabase = createClient();
      const { error: authError } = await supabase.auth.signInWithPassword({ email, password });
      if (authError) {
        setError(authErrorMessage(authError, "Tidak dapat masuk. Periksa email dan kata sandi, lalu coba lagi."));
        return;
      }
      router.push("/dashboard");
    } catch {
      setError("Tidak dapat terhubung. Periksa koneksi Anda, lalu coba lagi.");
    } finally {
      busy.current = false;
      setLoading(false);
    }
  };

  const handleGoogleLogin = async () => {
    if (busy.current) return;
    busy.current = true;
    setOauthLoading(true);
    setError(null);
    try {
      const { error: authError } = await createClient().auth.signInWithOAuth({
        provider: "google",
        options: { redirectTo: `${window.location.origin}/auth/callback` },
      });
      if (authError) throw authError;
    } catch {
      setError("Tidak dapat melanjutkan dengan Google. Silakan coba lagi.");
      setOauthLoading(false);
      busy.current = false;
    }
  };

  const disabled = loading || oauthLoading;
  return (
    <AuthLayout title="Selamat datang kembali" description="Masuk untuk melanjutkan pengelolaan photobooth Anda." onBack={handleBack}
      footer={<>Belum punya akun? <Link href="/register" className={styles.link}>Daftar sekarang</Link></>}>
      {error && <AuthMessage>{error}</AuthMessage>}
      <button type="button" onClick={handleGoogleLogin} disabled={disabled} className={styles.google}>
        <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true">
          <path d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" fill="#4285F4" />
          <path d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" fill="#34A853" />
          <path d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" fill="#FBBC05" />
          <path d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" fill="#EA4335" />
        </svg>
        {oauthLoading ? "Menghubungkan ke Google..." : "Lanjutkan dengan Google"}
      </button>
      <div className={styles.divider}>atau masuk dengan email</div>
      <form className={styles.form} onSubmit={handleSubmit} noValidate aria-busy={disabled}>
        <AuthField id="email" name="email" type="email" label="Alamat Email" required autoComplete="email" placeholder="nama@email.com" value={email} onChange={event => { setEmail(event.target.value); setFieldErrors(current => ({ ...current, email: "" })); }} error={fieldErrors.email} disabled={disabled} />
        <AuthField id="password" name="password" type="password" label="Kata Sandi" required autoComplete="current-password" placeholder="Masukkan kata sandi" value={password} onChange={event => { setPassword(event.target.value); setFieldErrors(current => ({ ...current, password: "" })); }} error={fieldErrors.password} disabled={disabled} />
        <button id="btn-login-submit" type="submit" disabled={disabled} className={styles.primary}>{loading ? "Sedang masuk..." : "Masuk"}</button>
      </form>
    </AuthLayout>
  );
}

export default function LoginPage() {
  return <Suspense fallback={<AuthLayout title="Memuat halaman masuk" description="Mohon tunggu sebentar."><p role="status">Memuat...</p></AuthLayout>}><LoginContent /></Suspense>;
}
