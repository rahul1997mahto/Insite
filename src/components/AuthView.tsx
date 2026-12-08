import React, { useState } from 'react';
import { ArrowRight, CheckCircle2, Phone, ShieldCheck } from 'lucide-react';
import { usePortal } from '../context/PortalContext';
import { INSITE_COMPANY, LanguageCode } from '../types/portal';
import { t } from '../utils/i18n';
import { PWAInstallButton } from './PWAInstallButton';

export const AuthView: React.FC = () => {
  const {
    language,
    setLanguage,
    sendOtp,
    verifyOtp,
    signInWithGoogle,
    loginDemoRole,
  } = usePortal();

  const [phone, setPhone] = useState('9820112233');
  const [otp, setOtp] = useState('');
  const [otpSent, setOtpSent] = useState(false);
  const [statusMessage, setStatusMessage] = useState('');
  const [errorMessage, setErrorMessage] = useState('');
  const [busy, setBusy] = useState(false);

  const handleSendOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage('');
    setStatusMessage('');
    setBusy(true);
    try {
      const res = await sendOtp(phone);
      setOtpSent(true);
      setStatusMessage(res.message);
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Unable to send OTP.');
    } finally {
      setBusy(false);
    }
  };

  const handleVerifyOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage('');
    setBusy(true);
    try {
      const ok = await verifyOtp(phone, otp);
      if (!ok) {
        setErrorMessage('Invalid OTP. For quick preview, enter 123456.');
      }
    } finally {
      setBusy(false);
    }
  };

  const handleGoogleLogin = async () => {
    setErrorMessage('');
    setBusy(true);
    try {
      await signInWithGoogle();
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Google Sign-In failed.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="min-h-screen bg-neutral-50 flex flex-col justify-between">
      {/* Top utility strip */}
      <header className="w-full border-b border-neutral-200 bg-white px-4 sm:px-8 py-3 flex items-center justify-between gap-4">
        <div className="flex items-center gap-3 min-w-0">
          <img
            src={INSITE_COMPANY.logoPath}
            alt="InSite Build"
            className="w-9 h-9 rounded-lg object-contain bg-black shrink-0"
            referrerPolicy="no-referrer"
          />
          <span className="font-display font-bold text-base sm:text-lg text-neutral-950 whitespace-nowrap truncate">
            {t(language, 'appName')}
          </span>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <div className="inline-flex rounded-lg bg-neutral-100 p-0.5" role="group" aria-label="Language switcher">
            {(['en', 'hi', 'mr'] as LanguageCode[]).map((code) => (
              <button
                key={code}
                type="button"
                onClick={() => setLanguage(code)}
                className={`px-2.5 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap min-h-[36px] ${
                  language === code
                    ? 'bg-black text-white'
                    : 'text-neutral-600 hover:text-neutral-950'
                }`}
              >
                {code === 'en' ? 'EN' : code === 'hi' ? 'हिंदी' : 'मराठी'}
              </button>
            ))}
          </div>
          <PWAInstallButton label={t(language, 'installApp')} compact />
        </div>
      </header>

      {/* Main Split Content */}
      <main className="flex-1 max-w-6xl w-full mx-auto px-4 sm:px-8 py-8 lg:py-14 grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-center">
        {/* Left: Brand Identity */}
        <section className="lg:col-span-6 space-y-6">
          <div className="inline-flex items-center gap-3 bg-black text-white px-4 py-3 rounded-2xl">
            <img
              src={INSITE_COMPANY.logoPath}
              alt="InSite Build monogram"
              className="w-12 h-12 object-contain"
              referrerPolicy="no-referrer"
            />
            <div>
              <p className="font-display text-lg font-bold leading-tight">{INSITE_COMPANY.name}</p>
              <p className="text-xs text-neutral-300">{t(language, 'companyTagline')}</p>
            </div>
          </div>

          <div className="space-y-3">
            <h1 className="font-display text-3xl sm:text-4xl lg:text-5xl font-bold tracking-tight text-neutral-950 leading-[1.12]">
              {t(language, 'loginTitle')}
            </h1>
            <p className="text-base text-neutral-600 max-w-xl leading-relaxed">
              {t(language, 'loginSubtitle')}
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2 border-t border-neutral-200 text-sm text-neutral-700">
            <div>
              <p className="font-semibold text-neutral-950">{INSITE_COMPANY.proprietor}</p>
              <p className="text-xs text-neutral-500 mt-0.5">{INSITE_COMPANY.address}</p>
            </div>
            <div className="space-y-1 font-mono-num text-xs">
              <p className="text-neutral-900 font-semibold">Ph: {INSITE_COMPANY.phone}</p>
              <p className="text-neutral-600">{INSITE_COMPANY.email}</p>
            </div>
          </div>
        </section>

        {/* Right: Mobile + OTP + Google + Quick Role Preview */}
        <section className="lg:col-span-6">
          <div className="bg-white border border-neutral-200 rounded-2xl p-6 sm:p-8 space-y-6">
            <form onSubmit={otpSent ? handleVerifyOtp : handleSendOtp} className="space-y-4">
              <div>
                <label htmlFor="login-phone" className="block text-sm font-semibold text-neutral-900 mb-1.5">
                  {t(language, 'mobileLabel')}
                </label>
                <div className="flex items-center border border-neutral-300 rounded-xl overflow-hidden focus-within:border-black focus-within:ring-1 focus-within:ring-black bg-white">
                  <span className="px-3.5 py-2.5 bg-neutral-100 text-sm font-mono-num font-semibold text-neutral-700 border-r border-neutral-300">
                    +91
                  </span>
                  <input
                    id="login-phone"
                    type="tel"
                    inputMode="numeric"
                    maxLength={10}
                    value={phone}
                    onChange={(e) => setPhone(e.target.value.replace(/\D/g, ''))}
                    placeholder={t(language, 'mobilePlaceholder')}
                    className="w-full px-3.5 py-2.5 text-sm font-mono-num text-neutral-950 focus:outline-none min-h-[44px]"
                    required
                  />
                </div>
                <p className="mt-1.5 text-xs text-neutral-500">
                  Sample: Client <span className="font-mono-num">9820112233</span> · Consultant{' '}
                  <span className="font-mono-num">9820445566</span> · Admin{' '}
                  <span className="font-mono-num">9321854419</span>
                </p>
              </div>

              {otpSent && (
                <div>
                  <label htmlFor="login-otp" className="block text-sm font-semibold text-neutral-900 mb-1.5">
                    {t(language, 'otpLabel')}
                  </label>
                  <input
                    id="login-otp"
                    type="text"
                    inputMode="numeric"
                    maxLength={6}
                    value={otp}
                    onChange={(e) => setOtp(e.target.value.replace(/\D/g, ''))}
                    placeholder={t(language, 'otpPlaceholder')}
                    className="w-full px-3.5 py-2.5 text-sm font-mono-num border border-neutral-300 rounded-xl focus:outline-none focus:border-black focus:ring-1 focus:ring-black min-h-[44px]"
                    required
                  />
                </div>
              )}

              {statusMessage && (
                <p className="text-xs text-neutral-700 bg-neutral-100 border border-neutral-200 rounded-lg px-3 py-2 flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 text-neutral-900 shrink-0" />
                  <span>{statusMessage}</span>
                </p>
              )}

              {errorMessage && (
                <p className="text-xs text-[#FF0000] bg-red-50 border border-red-200 rounded-lg px-3 py-2">
                  {errorMessage}
                </p>
              )}

              <div className="flex flex-col sm:flex-row gap-3">
                <button
                  type="submit"
                  disabled={busy}
                  className="flex-1 inline-flex items-center justify-center gap-2 rounded-xl bg-[#FF0000] px-5 py-3 text-sm font-semibold text-white hover:bg-red-700 transition-colors min-h-[48px] disabled:opacity-60"
                >
                  <span>{otpSent ? t(language, 'verifyOtp') : t(language, 'sendOtp')}</span>
                  <ArrowRight className="w-4 h-4" />
                </button>

                {otpSent && (
                  <button
                    type="button"
                    onClick={() => {
                      setOtpSent(false);
                      setOtp('');
                      setStatusMessage('');
                    }}
                    className="px-4 py-3 rounded-xl border border-neutral-300 text-sm font-semibold text-neutral-700 hover:bg-neutral-100 min-h-[48px]"
                  >
                    Change Number
                  </button>
                )}
              </div>
            </form>

            <div className="relative flex items-center py-1">
              <div className="flex-grow border-t border-neutral-200" />
              <span className="shrink mx-3 text-xs text-neutral-400">or</span>
              <div className="flex-grow border-t border-neutral-200" />
            </div>

            <button
              type="button"
              onClick={handleGoogleLogin}
              disabled={busy}
              className="w-full inline-flex items-center justify-center gap-2.5 rounded-xl border border-neutral-300 bg-white px-4 py-2.5 text-sm font-semibold text-neutral-900 hover:bg-neutral-100 transition-colors min-h-[44px]"
            >
              <ShieldCheck className="w-4 h-4 text-neutral-700" />
              <span>{t(language, 'signInGoogle')}</span>
            </button>

            {/* Quick Role Preview for instant access */}
            <div className="pt-4 border-t border-neutral-200 space-y-2.5">
              <p className="text-xs font-semibold text-neutral-500">
                {t(language, 'demoAccessTitle')}
              </p>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => loginDemoRole('client')}
                  className="flex-1 min-w-[96px] px-3 py-2.5 rounded-xl bg-neutral-100 hover:bg-black hover:text-white text-neutral-900 text-xs font-semibold transition-colors min-h-[44px] whitespace-nowrap"
                >
                  {t(language, 'roleClient')}
                </button>
                <button
                  type="button"
                  onClick={() => loginDemoRole('consultant')}
                  className="flex-1 min-w-[165px] px-3 py-2.5 rounded-xl bg-neutral-100 hover:bg-black hover:text-white text-neutral-900 text-xs font-semibold transition-colors min-h-[44px] whitespace-nowrap"
                >
                  {t(language, 'roleConsultant')}
                </button>
                <button
                  type="button"
                  onClick={() => loginDemoRole('admin')}
                  className="flex-1 min-w-[118px] px-3 py-2.5 rounded-xl bg-black hover:bg-neutral-800 text-white text-xs font-semibold transition-colors min-h-[44px] whitespace-nowrap"
                >
                  {t(language, 'roleAdmin')}
                </button>
              </div>
            </div>
          </div>
        </section>
      </main>

      {/* Footer */}
      <footer className="border-t border-neutral-200 bg-white px-4 sm:px-8 py-4 text-xs text-neutral-500 flex flex-wrap items-center justify-between gap-2">
        <span>© 2026 {INSITE_COMPANY.fullName}</span>
        <a
          href={`tel:+91${INSITE_COMPANY.phone}`}
          className="inline-flex items-center gap-1.5 font-semibold text-neutral-900 hover:text-[#FF0000]"
        >
          <Phone className="w-3.5 h-3.5" />
          <span>{INSITE_COMPANY.phoneIntl}</span>
        </a>
      </footer>
    </div>
  );
};
