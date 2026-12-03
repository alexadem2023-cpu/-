import {
  Building2,
  Check,
  CheckCircle2,
  Coffee,
  Copy,
  Edit3,
  Globe,
  LogOut,
  Moon,
  PauseCircle,
  PlayCircle,
  Plus,
  Search,
  Shield,
  Sun,
  UserCheck,
  X,
} from 'lucide-react';
import React, {useCallback, useEffect, useMemo, useState} from 'react';
import {BottomSheet} from '../components/BottomSheet';
import {ConfirmDialog} from '../components/ConfirmDialog';
import {Toast} from '../components/Toast';
import {useAuth} from '../contexts/AuthContext';
import {useSettings} from '../contexts/SettingsContext';
import {
  createCafeWithAdmin,
  fetchCafesForOwner,
  OwnerCafeItem,
  toggleCafeStatusByOwner,
  updateCafeNameByOwner,
} from '../services/ownerService';
import {Cafe, LanguageCode} from '../types/models';
import {mapAuthError} from '../utils/authErrors';
import {formatDateTime} from '../utils/formatters';

interface OwnerCafesPageProps {
  standalone?: boolean;
}

export const OwnerCafesPage: React.FC<OwnerCafesPageProps> = ({standalone = false}) => {
  const {t, language, setLanguage, theme, toggleTheme} = useSettings();
  const {user, ownerUid, ownerEmail, logout} = useAuth();

  const [items, setItems] = useState<OwnerCafeItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [toast, setToast] = useState<{message: string; variant: 'success' | 'danger'} | null>(
    null
  );
  const [createdNotice, setCreatedNotice] = useState<{
    cafeName: string;
    cafeCode: string;
    adminUsername: string;
    tempPassword: string;
  } | null>(null);
  const [copiedCreds, setCopiedCreds] = useState(false);

  // Create modal state
  const [createOpen, setCreateOpen] = useState(false);
  const [cafeName, setCafeName] = useState('');
  const [cafeCode, setCafeCode] = useState('');
  const [adminFullName, setAdminFullName] = useState('');
  const [adminUsername, setAdminUsername] = useState('');
  const [adminPassword, setAdminPassword] = useState('');
  const [adminPhone, setAdminPhone] = useState('');
  const [createError, setCreateError] = useState('');
  const [creating, setCreating] = useState(false);

  // Rename modal state
  const [renameTarget, setRenameTarget] = useState<Cafe | null>(null);
  const [newCafeName, setNewCafeName] = useState('');
  const [renameError, setRenameError] = useState('');
  const [renaming, setRenaming] = useState(false);

  // Toggle status confirm state
  const [toggleTarget, setToggleTarget] = useState<Cafe | null>(null);
  const [toggling, setToggling] = useState(false);

  const resolvedOwnerUid = ownerUid || user?.uid || '';
  const resolvedOwnerLabel = user?.username || 'owner';

  useEffect(() => {
    return () => {
      setCreatedNotice(null);
    };
  }, []);

  const loadCafes = useCallback(async () => {
    setLoading(true);
    try {
      const list = await fetchCafesForOwner();
      setItems(list);
    } catch (err) {
      setToast({message: mapAuthError(err, t), variant: 'danger'});
    } finally {
      setLoading(false);
    }
  }, [t]);

  useEffect(() => {
    void loadCafes();
  }, [loadCafes]);

  const cycleLanguage = () => {
    const order: LanguageCode[] = ['ar', 'en', 'fr'];
    const idx = order.indexOf(language);
    setLanguage(order[(idx + 1) % order.length]);
  };

  const filteredItems = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return items;
    return items.filter(({cafe, admin}) => {
      return (
        cafe.name.toLowerCase().includes(q) ||
        cafe.cafeCode.toLowerCase().includes(q) ||
        (admin?.fullName || '').toLowerCase().includes(q) ||
        (admin?.username || '').toLowerCase().includes(q)
      );
    });
  }, [items, searchQuery]);

  const stats = useMemo(() => {
    const total = items.length;
    const active = items.filter((it) => it.cafe.status !== 'suspended').length;
    return {
      total,
      active,
      suspended: total - active,
    };
  }, [items]);

  const resetCreateForm = () => {
    setCafeName('');
    setCafeCode('');
    setAdminFullName('');
    setAdminUsername('');
    setAdminPassword('');
    setAdminPhone('');
    setCreateError('');
  };

  const handleCreateSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!resolvedOwnerUid) return;
    setCreateError('');
    if (adminPassword.length < 8) {
      setCreateError(t.auth.errors.weakPassword);
      return;
    }
    const capturedPassword = adminPassword;
    setCreating(true);
    try {
      const created = await createCafeWithAdmin({
        cafeName,
        cafeCode,
        adminFullName,
        adminUsername,
        adminPassword: capturedPassword,
        adminPhone,
        ownerUid: resolvedOwnerUid,
        ownerLabel: resolvedOwnerLabel,
      });
      setItems((prev) => [created, ...prev]);
      setCreateOpen(false);
      resetCreateForm();
      setCopiedCreds(false);
      setCreatedNotice({
        cafeName: created.cafe.name,
        cafeCode: created.cafe.cafeCode,
        adminUsername: created.admin?.username || adminUsername.trim().toLowerCase(),
        tempPassword: capturedPassword,
      });
      setToast({
        message: `${t.owner.createdSuccess} ${t.owner.createdHandoffNotice}`,
        variant: 'success',
      });
    } catch (err) {
      setCreateError(mapAuthError(err, t));
    } finally {
      setCreating(false);
    }
  };

  const handleCopyCredentials = async () => {
    if (!createdNotice) return;
    const text = [
      `${t.owner.cafeNameLabel}: ${createdNotice.cafeName}`,
      `${t.owner.cafeCodeBadge} ${createdNotice.cafeCode}`,
      `${t.owner.adminUsernameLabel}: ${createdNotice.adminUsername}`,
      `${t.owner.tempPasswordLabel} ${createdNotice.tempPassword}`,
    ].join('\n');
    try {
      await navigator.clipboard.writeText(text);
      setCopiedCreds(true);
      window.setTimeout(() => setCopiedCreds(false), 2500);
    } catch {
      const el = document.createElement('textarea');
      el.value = text;
      el.style.position = 'fixed';
      el.style.opacity = '0';
      document.body.appendChild(el);
      el.select();
      document.execCommand('copy');
      document.body.removeChild(el);
      setCopiedCreds(true);
      window.setTimeout(() => setCopiedCreds(false), 2500);
    }
  };

  const handleRenameSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!renameTarget || !resolvedOwnerUid) return;
    setRenameError('');
    setRenaming(true);
    try {
      const trimmed = newCafeName.trim();
      await updateCafeNameByOwner({
        cafe: renameTarget,
        newName: trimmed,
        ownerUid: resolvedOwnerUid,
        ownerLabel: resolvedOwnerLabel,
      });
      setItems((prev) =>
        prev.map((it) =>
          it.cafe.cafeId === renameTarget.cafeId
            ? {...it, cafe: {...it.cafe, name: trimmed, updatedAt: new Date()}}
            : it
        )
      );
      setRenameTarget(null);
      setToast({message: t.owner.updatedSuccess, variant: 'success'});
    } catch (err) {
      setRenameError(mapAuthError(err, t));
    } finally {
      setRenaming(false);
    }
  };

  const handleToggleConfirm = async () => {
    if (!toggleTarget || !resolvedOwnerUid) return;
    setToggling(true);
    const nextStatus = toggleTarget.status === 'suspended' ? 'active' : 'suspended';
    try {
      await toggleCafeStatusByOwner({
        cafe: toggleTarget,
        nextStatus,
        ownerUid: resolvedOwnerUid,
        ownerLabel: resolvedOwnerLabel,
      });
      setItems((prev) =>
        prev.map((it) =>
          it.cafe.cafeId === toggleTarget.cafeId
            ? {...it, cafe: {...it.cafe, status: nextStatus, updatedAt: new Date()}}
            : it
        )
      );
      setToggleTarget(null);
      setToast({message: t.owner.statusChangedSuccess, variant: 'success'});
    } catch (err) {
      setToast({message: mapAuthError(err, t), variant: 'danger'});
    } finally {
      setToggling(false);
    }
  };

  const content = (
    <div className="space-y-6">
      <Toast
        open={Boolean(toast)}
        message={toast?.message || ''}
        variant={toast?.variant || 'info'}
        floating
        duration={3500}
        onClose={() => setToast(null)}
      />

      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2.5">
            <h1 className="text-2xl font-bold tracking-tight text-stone-900 dark:text-stone-100">
              {t.owner.title}
            </h1>
            {standalone && (
              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-amber-100 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300 text-xs font-semibold">
                <Shield className="w-3.5 h-3.5" />
                {t.owner.standaloneBadge}
              </span>
            )}
          </div>
          <p className="text-sm text-stone-600 dark:text-stone-400">{t.owner.subtitle}</p>
        </div>

        <button
          type="button"
          onClick={() => {
            resetCreateForm();
            setCreateOpen(true);
          }}
          className="min-h-[46px] px-4 inline-flex items-center justify-center gap-2 rounded-xl bg-[#3B2314] dark:bg-amber-600 text-white text-sm font-semibold hover:opacity-95 transition-opacity shrink-0"
        >
          <Plus className="w-4 h-4" />
          <span>{t.owner.createCafeButton}</span>
        </button>
      </div>

      {/* Created Cafe Handoff Notice */}
      {createdNotice && (
        <div
          role="status"
          className="rounded-2xl border border-amber-300 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/40 p-4 flex items-start justify-between gap-3"
        >
          <div className="flex items-start gap-2.5 min-w-0 flex-1">
            <CheckCircle2 className="w-5 h-5 text-emerald-700 dark:text-emerald-400 shrink-0 mt-0.5" />
            <div className="space-y-2 text-xs sm:text-sm min-w-0 flex-1">
              <p className="font-bold text-stone-900 dark:text-stone-100">
                {t.owner.createdSuccess}
              </p>
              <p className="font-semibold text-amber-900 dark:text-amber-200">
                {t.owner.createdHandoffNotice}
              </p>
              <div className="rounded-xl border border-amber-200 dark:border-amber-800/70 bg-white/80 dark:bg-stone-900/80 p-3 space-y-1 text-xs font-mono-tabular text-stone-800 dark:text-stone-200">
                <p>
                  <span className="text-stone-500 dark:text-stone-400">{t.owner.cafeCodeBadge}</span>{' '}
                  <strong dir="ltr">{createdNotice.cafeCode}</strong>
                </p>
                <p>
                  <span className="text-stone-500 dark:text-stone-400">{t.owner.adminUsernameLabel}:</span>{' '}
                  <strong dir="ltr">{createdNotice.adminUsername}</strong>
                </p>
                <p>
                  <span className="text-stone-500 dark:text-stone-400">{t.owner.tempPasswordLabel}</span>{' '}
                  <strong dir="ltr">{createdNotice.tempPassword}</strong>
                </p>
              </div>
              <button
                type="button"
                onClick={() => void handleCopyCredentials()}
                className="min-h-[38px] px-3.5 inline-flex items-center gap-1.5 rounded-xl bg-[#3B2314] dark:bg-amber-600 text-white text-xs font-semibold hover:opacity-95 transition-opacity"
              >
                {copiedCreds ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                <span>{copiedCreds ? t.owner.credentialsCopied : t.owner.copyCredentialsButton}</span>
              </button>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setCreatedNotice(null)}
            aria-label={t.common.close}
            className="min-h-[32px] min-w-[32px] flex items-center justify-center rounded-lg text-stone-500 hover:text-stone-800 dark:text-stone-400 dark:hover:text-stone-200 shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Summary KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
        <div className="rounded-2xl border border-stone-200 dark:border-stone-800 bg-white dark:bg-stone-900 p-4 flex items-center justify-between">
          <div>
            <p className="text-xs font-medium text-stone-500 dark:text-stone-400">
              {t.owner.totalCafes}
            </p>
            <p className="text-2xl font-bold font-mono-tabular mt-1">{stats.total}</p>
          </div>
          <div className="w-10 h-10 rounded-xl bg-stone-100 dark:bg-stone-800 text-[#3B2314] dark:text-amber-500 flex items-center justify-center">
            <Building2 className="w-5 h-5" />
          </div>
        </div>

        <div className="rounded-2xl border border-stone-200 dark:border-stone-800 bg-white dark:bg-stone-900 p-4 flex items-center justify-between">
          <div>
            <p className="text-xs font-medium text-stone-500 dark:text-stone-400">
              {t.owner.activeCafes}
            </p>
            <p className="text-2xl font-bold font-mono-tabular text-emerald-700 dark:text-emerald-400 mt-1">
              {stats.active}
            </p>
          </div>
          <div className="w-10 h-10 rounded-xl bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-400 flex items-center justify-center">
            <CheckCircle2 className="w-5 h-5" />
          </div>
        </div>

        <div className="rounded-2xl border border-stone-200 dark:border-stone-800 bg-white dark:bg-stone-900 p-4 flex items-center justify-between">
          <div>
            <p className="text-xs font-medium text-stone-500 dark:text-stone-400">
              {t.owner.suspendedCafes}
            </p>
            <p className="text-2xl font-bold font-mono-tabular text-rose-700 dark:text-rose-400 mt-1">
              {stats.suspended}
            </p>
          </div>
          <div className="w-10 h-10 rounded-xl bg-rose-50 dark:bg-rose-950/50 text-rose-700 dark:text-rose-400 flex items-center justify-center">
            <PauseCircle className="w-5 h-5" />
          </div>
        </div>
      </div>

      {/* Search Bar */}
      <div className="relative">
        <Search className="w-4 h-4 text-stone-400 absolute top-1/2 -translate-y-1/2 start-3.5 pointer-events-none" />
        <input
          type="text"
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          placeholder={t.owner.searchPlaceholder}
          className="w-full min-h-[46px] ps-10 pe-4 rounded-xl border border-stone-200 dark:border-stone-800 bg-white dark:bg-stone-900 text-sm text-stone-900 dark:text-stone-100 focus:outline-none focus:ring-2 focus:ring-amber-600/40"
        />
      </div>

      {/* Cafes List */}
      {loading ? (
        <div className="py-12 text-center text-sm text-stone-500 dark:text-stone-400">
          {t.common.loading}
        </div>
      ) : filteredItems.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-stone-300 dark:border-stone-700 bg-white/60 dark:bg-stone-900/60 p-10 text-center space-y-2">
          <Building2 className="w-8 h-8 mx-auto text-stone-400" />
          <p className="text-base font-semibold text-stone-800 dark:text-stone-200">
            {t.owner.emptyTitle}
          </p>
          <p className="text-sm text-stone-500 dark:text-stone-400">{t.owner.emptyDesc}</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {filteredItems.map(({cafe, admin}) => {
            const isSuspended = cafe.status === 'suspended';
            return (
              <div
                key={cafe.cafeId}
                className="rounded-2xl border border-stone-200 dark:border-stone-800 bg-white dark:bg-stone-900 p-5 space-y-4 shadow-xs"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <h2 className="text-base font-bold text-stone-900 dark:text-stone-100 truncate">
                        {cafe.name}
                      </h2>
                      {cafe.isLegacyEmail && (
                        <span className="px-2 py-0.5 rounded-full bg-amber-100 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300 text-[11px] font-semibold">
                          {t.owner.legacyBadge}
                        </span>
                      )}
                    </div>
                    <div className="flex items-center gap-2 text-xs text-stone-500 dark:text-stone-400">
                      <span>{t.owner.cafeCodeBadge}</span>
                      <code
                        dir="ltr"
                        className="px-2 py-0.5 rounded-md bg-stone-100 dark:bg-stone-800 font-mono-tabular text-stone-800 dark:text-stone-200"
                      >
                        {cafe.cafeCode}
                      </code>
                    </div>
                  </div>

                  <span
                    className={`px-2.5 py-1 rounded-full text-xs font-semibold shrink-0 ${
                      isSuspended
                        ? 'bg-rose-100 dark:bg-rose-950/60 text-rose-700 dark:text-rose-300'
                        : 'bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300'
                    }`}
                  >
                    {isSuspended ? t.common.suspended : t.common.active}
                  </span>
                </div>

                <div className="rounded-xl bg-stone-50 dark:bg-stone-800/60 p-3.5 space-y-1.5 text-xs">
                  <div className="flex items-center gap-2 text-stone-700 dark:text-stone-200">
                    <UserCheck className="w-4 h-4 text-amber-700 dark:text-amber-500 shrink-0" />
                    <span className="text-stone-500 dark:text-stone-400">{t.owner.adminLabel}</span>
                    {admin ? (
                      <span className="font-semibold truncate">
                        {admin.fullName}{' '}
                        <span dir="ltr" className="font-mono-tabular text-stone-500 dark:text-stone-400">
                          (@{admin.username})
                        </span>
                      </span>
                    ) : (
                      <span className="text-stone-400">{t.owner.noAdminLinked}</span>
                    )}
                  </div>
                  <div className="flex items-center justify-between text-stone-500 dark:text-stone-400">
                    <span>
                      {t.owner.createdAtLabel} {formatDateTime(cafe.createdAt, language)}
                    </span>
                    {admin?.phone && (
                      <span dir="ltr" className="font-mono-tabular">
                        {admin.phone}
                      </span>
                    )}
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => {
                      setRenameTarget(cafe);
                      setNewCafeName(cafe.name);
                      setRenameError('');
                    }}
                    className="flex-1 min-h-[42px] px-3 inline-flex items-center justify-center gap-1.5 rounded-xl border border-stone-200 dark:border-stone-700 text-xs font-semibold text-stone-800 dark:text-stone-200 hover:bg-stone-50 dark:hover:bg-stone-800 transition-colors"
                  >
                    <Edit3 className="w-3.5 h-3.5" />
                    <span>{t.owner.editNameAction}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setToggleTarget(cafe)}
                    className={`flex-1 min-h-[42px] px-3 inline-flex items-center justify-center gap-1.5 rounded-xl text-xs font-semibold transition-colors ${
                      isSuspended
                        ? 'bg-emerald-700 hover:bg-emerald-800 text-white'
                        : 'border border-rose-200 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/40 text-rose-700 dark:text-rose-300 hover:bg-rose-100 dark:hover:bg-rose-950/70'
                    }`}
                  >
                    {isSuspended ? (
                      <PlayCircle className="w-3.5 h-3.5" />
                    ) : (
                      <PauseCircle className="w-3.5 h-3.5" />
                    )}
                    <span>{isSuspended ? t.owner.activateAction : t.owner.suspendAction}</span>
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Create Cafe & Admin Sheet */}
      <BottomSheet
        open={createOpen}
        title={t.owner.createCafeTitle}
        onClose={() => {
          if (!creating) setCreateOpen(false);
        }}
      >
        <form onSubmit={(e) => void handleCreateSubmit(e)} className="space-y-4">
          {createError && (
            <div
              role="alert"
              className="rounded-xl border border-rose-200 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/40 px-3.5 py-2.5 text-xs font-medium text-rose-800 dark:text-rose-200"
            >
              {createError}
            </div>
          )}

          <div>
            <label className="block text-xs font-medium text-stone-700 dark:text-stone-300 mb-1.5">
              {t.owner.cafeNameLabel}
            </label>
            <input
              type="text"
              required
              value={cafeName}
              onChange={(e) => setCafeName(e.target.value)}
              placeholder={t.owner.cafeNamePlaceholder}
              className="w-full min-h-[46px] rounded-xl border border-stone-200 dark:border-stone-700 bg-stone-50 dark:bg-stone-800 px-3.5 text-sm text-stone-900 dark:text-stone-100 focus:outline-none focus:ring-2 focus:ring-amber-600/40"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-stone-700 dark:text-stone-300 mb-1.5">
              {t.owner.cafeCodeLabel}
            </label>
            <input
              type="text"
              required
              dir="ltr"
              value={cafeCode}
              onChange={(e) =>
                setCafeCode(e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, ''))
              }
              placeholder={t.owner.cafeCodePlaceholder}
              className="w-full min-h-[46px] rounded-xl border border-stone-200 dark:border-stone-700 bg-stone-50 dark:bg-stone-800 px-3.5 text-sm font-mono-tabular text-stone-900 dark:text-stone-100 focus:outline-none focus:ring-2 focus:ring-amber-600/40"
            />
            <p className="mt-1 text-[11px] text-stone-500 dark:text-stone-400">
              {t.owner.cafeCodeHint}
            </p>
          </div>

          <div className="pt-2 border-t border-stone-200 dark:border-stone-800 space-y-3.5">
            <h4 className="text-xs font-bold uppercase tracking-wider text-stone-500 dark:text-stone-400">
              {t.owner.adminSectionTitle}
            </h4>

            <div>
              <label className="block text-xs font-medium text-stone-700 dark:text-stone-300 mb-1.5">
                {t.owner.adminFullNameLabel}
              </label>
              <input
                type="text"
                required
                value={adminFullName}
                onChange={(e) => setAdminFullName(e.target.value)}
                placeholder={t.owner.adminFullNamePlaceholder}
                className="w-full min-h-[46px] rounded-xl border border-stone-200 dark:border-stone-700 bg-stone-50 dark:bg-stone-800 px-3.5 text-sm text-stone-900 dark:text-stone-100 focus:outline-none focus:ring-2 focus:ring-amber-600/40"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-stone-700 dark:text-stone-300 mb-1.5">
                  {t.owner.adminUsernameLabel}
                </label>
                <input
                  type="text"
                  required
                  dir="ltr"
                  value={adminUsername}
                  onChange={(e) => setAdminUsername(e.target.value)}
                  placeholder={t.owner.adminUsernamePlaceholder}
                  className="w-full min-h-[46px] rounded-xl border border-stone-200 dark:border-stone-700 bg-stone-50 dark:bg-stone-800 px-3.5 text-sm text-stone-900 dark:text-stone-100 focus:outline-none focus:ring-2 focus:ring-amber-600/40"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-stone-700 dark:text-stone-300 mb-1.5">
                  {t.owner.adminPhoneLabel}
                </label>
                <input
                  type="tel"
                  dir="ltr"
                  value={adminPhone}
                  onChange={(e) => setAdminPhone(e.target.value)}
                  placeholder={t.owner.adminPhonePlaceholder}
                  className="w-full min-h-[46px] rounded-xl border border-stone-200 dark:border-stone-700 bg-stone-50 dark:bg-stone-800 px-3.5 text-sm font-mono-tabular text-stone-900 dark:text-stone-100 focus:outline-none focus:ring-2 focus:ring-amber-600/40"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-stone-700 dark:text-stone-300 mb-1.5">
                {t.owner.adminPasswordLabel}
              </label>
              <input
                type="password"
                required
                minLength={8}
                dir="ltr"
                value={adminPassword}
                onChange={(e) => setAdminPassword(e.target.value)}
                placeholder={t.owner.adminPasswordPlaceholder}
                className="w-full min-h-[46px] rounded-xl border border-stone-200 dark:border-stone-700 bg-stone-50 dark:bg-stone-800 px-3.5 text-sm text-stone-900 dark:text-stone-100 focus:outline-none focus:ring-2 focus:ring-amber-600/40"
              />
            </div>

            <p className="text-[11px] text-stone-500 dark:text-stone-400">
              {t.owner.adminLoginHint}
            </p>
          </div>

          <div className="flex flex-col-reverse sm:flex-row gap-2.5 pt-2">
            <button
              type="button"
              disabled={creating}
              onClick={() => setCreateOpen(false)}
              className="w-full min-h-[46px] rounded-xl border border-stone-200 dark:border-stone-700 text-sm font-medium text-stone-700 dark:text-stone-200 hover:bg-stone-50 dark:hover:bg-stone-800"
            >
              {t.common.cancel}
            </button>
            <button
              type="submit"
              disabled={creating}
              className="w-full min-h-[46px] rounded-xl bg-[#3B2314] dark:bg-amber-600 text-white text-sm font-semibold hover:opacity-95 disabled:opacity-60"
            >
              {creating ? t.common.loading : t.common.create}
            </button>
          </div>
        </form>
      </BottomSheet>

      {/* Rename Cafe Sheet */}
      <BottomSheet
        open={Boolean(renameTarget)}
        title={t.owner.editNameTitle}
        onClose={() => {
          if (!renaming) setRenameTarget(null);
        }}
      >
        <form onSubmit={(e) => void handleRenameSubmit(e)} className="space-y-4">
          {renameError && (
            <div
              role="alert"
              className="rounded-xl border border-rose-200 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/40 px-3.5 py-2.5 text-xs font-medium text-rose-800 dark:text-rose-200"
            >
              {renameError}
            </div>
          )}

          <div>
            <label className="block text-xs font-medium text-stone-700 dark:text-stone-300 mb-1.5">
              {t.owner.cafeNameLabel}
            </label>
            <input
              type="text"
              required
              value={newCafeName}
              onChange={(e) => setNewCafeName(e.target.value)}
              placeholder={t.owner.cafeNamePlaceholder}
              className="w-full min-h-[46px] rounded-xl border border-stone-200 dark:border-stone-700 bg-stone-50 dark:bg-stone-800 px-3.5 text-sm text-stone-900 dark:text-stone-100 focus:outline-none focus:ring-2 focus:ring-amber-600/40"
            />
          </div>

          <div className="flex flex-col-reverse sm:flex-row gap-2.5">
            <button
              type="button"
              disabled={renaming}
              onClick={() => setRenameTarget(null)}
              className="w-full min-h-[46px] rounded-xl border border-stone-200 dark:border-stone-700 text-sm font-medium text-stone-700 dark:text-stone-200 hover:bg-stone-50 dark:hover:bg-stone-800"
            >
              {t.common.cancel}
            </button>
            <button
              type="submit"
              disabled={renaming}
              className="w-full min-h-[46px] rounded-xl bg-[#3B2314] dark:bg-amber-600 text-white text-sm font-semibold hover:opacity-95 disabled:opacity-60"
            >
              {renaming ? t.common.loading : t.common.save}
            </button>
          </div>
        </form>
      </BottomSheet>

      {/* Suspend / Activate Confirmation */}
      <ConfirmDialog
        open={Boolean(toggleTarget)}
        title={t.owner.toggleConfirmTitle}
        description={
          toggleTarget?.status === 'suspended'
            ? t.owner.toggleConfirmActivateDesc
            : t.owner.toggleConfirmSuspendDesc
        }
        confirmLabel={
          toggleTarget?.status === 'suspended' ? t.owner.activateAction : t.owner.suspendAction
        }
        danger={toggleTarget?.status !== 'suspended'}
        loading={toggling}
        onConfirm={() => void handleToggleConfirm()}
        onCancel={() => {
          if (!toggling) setToggleTarget(null);
        }}
      />
    </div>
  );

  if (!standalone) {
    return content;
  }

  return (
    <div className="min-h-screen flex flex-col bg-[#FAF9F6] dark:bg-[#12100E] text-stone-900 dark:text-stone-100">
      <header className="sticky top-0 z-30 border-b border-stone-200 dark:border-stone-800 bg-[#FAF9F6]/90 dark:bg-[#12100E]/90 backdrop-blur-md">
        <div className="max-w-5xl mx-auto px-4 h-16 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-[#3B2314] dark:bg-amber-600 text-white flex items-center justify-center shrink-0">
              <Coffee className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <p className="text-sm font-bold truncate">{t.appName}</p>
              {ownerEmail && (
                <p dir="ltr" className="text-xs text-stone-500 dark:text-stone-400 truncate">
                  {ownerEmail}
                </p>
              )}
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={cycleLanguage}
              className="min-h-[42px] px-3 flex items-center gap-1.5 rounded-xl border border-stone-200 dark:border-stone-800 bg-white dark:bg-stone-900 text-xs font-medium text-stone-700 dark:text-stone-200 hover:bg-stone-50 dark:hover:bg-stone-800 transition-colors"
            >
              <Globe className="w-4 h-4" />
              <span className="uppercase font-mono-tabular">{language}</span>
            </button>

            <button
              type="button"
              onClick={toggleTheme}
              aria-label={t.settings.themeLabel}
              className="min-h-[42px] min-w-[42px] flex items-center justify-center rounded-xl border border-stone-200 dark:border-stone-800 bg-white dark:bg-stone-900 text-stone-700 dark:text-stone-200 hover:bg-stone-50 dark:hover:bg-stone-800 transition-colors"
            >
              {theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>

            <button
              type="button"
              onClick={() => void logout()}
              className="min-h-[42px] px-3.5 inline-flex items-center gap-1.5 rounded-xl border border-stone-200 dark:border-stone-800 bg-white dark:bg-stone-900 text-xs font-semibold text-rose-700 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition-colors"
            >
              <LogOut className="w-4 h-4" />
              <span className="hidden sm:inline">{t.auth.signOutButton}</span>
            </button>
          </div>
        </div>
      </header>

      <main className="flex-1 max-w-5xl w-full mx-auto px-4 py-6 sm:py-8">{content}</main>
    </div>
  );
};
