"use client";

import { useRef, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { createClient } from "@/lib/supabase/client";
import { AuthField, AuthLayout, AuthMessage, authErrorMessage, authStyles as styles } from "@/components/auth/auth-ui";

export default function RegisterPage() {
  const router = useRouter();
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [success, setSuccess] = useState(false);
  const busy = useRef(false);

  const handleBack = () => {
    if (window.history.length > 1) router.back();
    else router.push("/");
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (busy.current) return;
    const form = event.currentTarget;
    const errors: Record<string, string> = {};
    if (fullName.trim().length < 2) errors.fullName = "Nama lengkap minimal 2 karakter.";
    if (!(form.elements.namedItem("email") as HTMLInputElement).validity.valid) errors.email = "Masukkan alamat email yang valid.";
    if (password.length < 8) errors.password = "Kata sandi minimal 8 karakter.";
    if (password !== confirmPassword || !confirmPassword) errors.confirmPassword = "Konfirmasi kata sandi harus sama dengan kata sandi.";
    setError(null);
    setFieldErrors(errors);
    if (Object.keys(errors).length) {
      (form.elements.namedItem(Object.keys(errors)[0]) as HTMLInputElement)?.focus();
      return;
    }
    busy.current = true;
    setLoading(true);
    try {
      const { data, error: signUpError } = await createClient().auth.signUp({
        email,
        password,
        options: { data: { full_name: fullName.trim() }, emailRedirectTo: `${window.location.origin}/auth/callback` },
      });
      if (signUpError) {
        setError(authErrorMessage(signUpError, "Pendaftaran belum berhasil. Periksa data Anda atau coba lagi nanti."));
        return;
      }
      if (data.session) window.location.href = "/auth/callback?next=/dashboard";
      else setSuccess(true);
    } catch {
      setError("Tidak dapat terhubung. Periksa koneksi Anda, lalu coba lagi.");
    } finally {
      busy.current = false;
      setLoading(false);
    }
  };

  function clearFieldError(field: string) {
    setFieldErrors(current => ({ ...current, [field]: "" }));
  }

  if (success) return (
    <AuthLayout title="Periksa email Anda" description="Selesaikan verifikasi untuk melanjutkan." onBack={handleBack}>
      <AuthMessage success>Jika alamat email dapat didaftarkan, petunjuk verifikasi akan dikirim ke <strong>{email}</strong>. Periksa kotak masuk atau folder spam Anda.</AuthMessage>
      <Link href="/login" className={styles.primary}>Kembali ke halaman masuk</Link>
    </AuthLayout>
  );

  return (
    <AuthLayout title="Buat akun Anda" description="Mulai kelola photobooth Anda bersama Photobooth Cloud." onBack={handleBack}
      footer={<>Sudah punya akun? <Link href="/login" className={styles.link}>Masuk</Link></>}>
      {error && <AuthMessage>{error}</AuthMessage>}
      <form className={styles.form} onSubmit={handleSubmit} noValidate aria-busy={loading}>
        <AuthField id="fullName" name="fullName" label="Nama Lengkap" required autoComplete="name" placeholder="Masukkan nama lengkap" value={fullName} onChange={event => { setFullName(event.target.value); clearFieldError("fullName"); }} error={fieldErrors.fullName} disabled={loading} />
        <AuthField id="email" name="email" type="email" label="Alamat Email" required autoComplete="email" placeholder="nama@email.com" value={email} onChange={event => { setEmail(event.target.value); clearFieldError("email"); }} error={fieldErrors.email} disabled={loading} />
        <AuthField id="password" name="password" type="password" label="Kata Sandi" required minLength={8} autoComplete="new-password" placeholder="Masukkan kata sandi" hint="Gunakan minimal 8 karakter." value={password} onChange={event => { setPassword(event.target.value); clearFieldError("password"); }} error={fieldErrors.password} disabled={loading} />
        <AuthField id="confirmPassword" name="confirmPassword" type="password" label="Konfirmasi Kata Sandi" required minLength={8} autoComplete="new-password" placeholder="Ulangi kata sandi" value={confirmPassword} onChange={event => { setConfirmPassword(event.target.value); clearFieldError("confirmPassword"); }} error={fieldErrors.confirmPassword} disabled={loading} />
        <button id="btn-register-submit" type="submit" disabled={loading} className={styles.primary}>{loading ? "Mendaftarkan akun..." : "Daftar Sekarang"}</button>
      </form>
    </AuthLayout>
  );
}
