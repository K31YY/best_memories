import { useEffect, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import {
  Heart,
  ImagePlus,
  KeyRound,
  Loader2,
  Lock,
  Save,
  ShieldCheck,
  Trash2,
  Undo2,
  UserRound,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import authService from '../services/authService';
import { getErrorMessage } from '../services/api';
import { settingsService } from '../services/contentService';
import { toDateInputValue } from '../utils/date';
import { prepareImage } from '../utils/image';

const MAX_IMAGE_BYTES = 8 * 1024 * 1024;

/** Dashboard profile tab: couple profile, account details and password. */
export function ProfilePanel() {
  const { settings, user, applySettings, applyUser } = useAuth();
  const toast = useToast();
  const location = useLocation();
  const navigate = useNavigate();
  const heroFieldRef = useRef<HTMLDivElement>(null);
  const [heroHighlight, setHeroHighlight] = useState(false);

  const [yourName, setYourName] = useState('');
  const [partnerName, setPartnerName] = useState('');
  const [tagline, setTagline] = useState('');
  const [anniversary, setAnniversary] = useState('');
  const [heroFile, setHeroFile] = useState<{ main: File; thumb: File | null; preview: string } | null>(null);
  const [removeHero, setRemoveHero] = useState(false);
  const [coupleSaving, setCoupleSaving] = useState(false);
  const [coupleError, setCoupleError] = useState<string | null>(null);

  const [accountName, setAccountName] = useState('');
  const [accountEmail, setAccountEmail] = useState('');
  const [accountSaving, setAccountSaving] = useState(false);
  const [accountError, setAccountError] = useState<string | null>(null);

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [passwordSaving, setPasswordSaving] = useState(false);
  const [passwordError, setPasswordError] = useState<string | null>(null);

  useEffect(() => {
    if (!settings) return;
    setYourName(settings.yourName);
    setPartnerName(settings.partnerName);
    setTagline(settings.tagline);
    setAnniversary(toDateInputValue(settings.anniversaryDate));
  }, [settings]);

  useEffect(() => {
    if (!user) return;
    setAccountName(user.name);
    setAccountEmail(user.email);
  }, [user]);

  // Deep link from the homepage hero ("Change photo") lands straight on the field.
  useEffect(() => {
    if (location.hash !== '#hero-photo') return;
    heroFieldRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    setHeroHighlight(true);
    // Drop the hash so coming back to this tab does not yank the page again.
    navigate(`${location.pathname}${location.search}`, { replace: true });
  }, [location.hash, location.pathname, location.search, navigate]);

  useEffect(() => {
    if (!heroHighlight) return undefined;
    const timer = window.setTimeout(() => setHeroHighlight(false), 2600);
    return () => window.clearTimeout(timer);
  }, [heroHighlight]);

  useEffect(
    () => () => {
      if (heroFile) URL.revokeObjectURL(heroFile.preview);
    },
    [heroFile]
  );

  const handleHeroFile = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const picked = event.target.files?.[0];
    event.target.value = '';
    if (!picked) return;
    if (!['image/jpeg', 'image/jpg', 'image/png', 'image/webp'].includes(picked.type)) {
      setCoupleError('Only JPG, PNG or WebP photos can be used here.');
      return;
    }
    if (picked.size > MAX_IMAGE_BYTES) {
      setCoupleError('That photo is larger than 8MB.');
      return;
    }
    setCoupleError(null);
    setRemoveHero(false);
    const prepared = await prepareImage(picked);
    setHeroFile({ main: prepared.main, thumb: prepared.thumb, preview: URL.createObjectURL(picked) });
  };

  const handleCoupleSave = async (event: React.FormEvent) => {
    event.preventDefault();
    setCoupleError(null);

    if (!yourName.trim() || !partnerName.trim()) {
      setCoupleError('Both names are needed — this story has two of you in it.');
      return;
    }

    setCoupleSaving(true);
    try {
      const updated = await settingsService.update(
        {
          yourName: yourName.trim(),
          partnerName: partnerName.trim(),
          tagline: tagline.trim(),
          anniversaryDate: anniversary || undefined,
          removeHeroImage: removeHero || undefined,
        },
        heroFile?.main ?? null,
        heroFile?.thumb ?? null
      );
      applySettings(updated);
      setHeroFile(null);
      setRemoveHero(false);
      toast.success('Our profile is updated', 'The homepage has been refreshed with your changes.');
    } catch (error) {
      setCoupleError(getErrorMessage(error));
    } finally {
      setCoupleSaving(false);
    }
  };

  const handleAccountSave = async (event: React.FormEvent) => {
    event.preventDefault();
    setAccountError(null);
    if (!accountName.trim()) {
      setAccountError('Your name cannot be empty.');
      return;
    }

    setAccountSaving(true);
    try {
      const updated = await authService.updateAccount(accountName.trim(), accountEmail.trim());
      applyUser(updated);
      toast.success('Account updated', 'Your sign-in details are saved.');
    } catch (error) {
      setAccountError(getErrorMessage(error));
    } finally {
      setAccountSaving(false);
    }
  };

  const handlePasswordSave = async (event: React.FormEvent) => {
    event.preventDefault();
    setPasswordError(null);
    if (newPassword.length < 8) {
      setPasswordError('Your new password needs at least 8 characters.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setPasswordError('Those two passwords do not match.');
      return;
    }
    if (newPassword === currentPassword) {
      setPasswordError('Please choose a password different from the current one.');
      return;
    }

    setPasswordSaving(true);
    try {
      const message = await authService.changePassword(currentPassword, newPassword);
      toast.success('Password changed', message);
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
    } catch (error) {
      setPasswordError(getErrorMessage(error));
    } finally {
      setPasswordSaving(false);
    }
  };

  const heroPreview = heroFile?.preview || (!removeHero ? settings?.heroImage?.thumbUrl || settings?.heroImage?.url : undefined);
  const hasHero = Boolean(settings?.heroImage?.url || heroFile);

  return (
    <div className="grid gap-6 lg:grid-cols-2">
      {/* Couple profile */}
      <form onSubmit={handleCoupleSave} className="surface p-6 sm:p-7">
        <header>
          <p className="eyebrow flex items-center gap-1.5">
            <Heart size={11} fill="currentColor" strokeWidth={0} /> couple profile
          </p>
          <h2 className="mt-2 text-xl">The two of us</h2>
          <p className="mt-1 text-xs leading-relaxed text-ink-300">
            These names appear on the homepage, in letters and in the navigation.
          </p>
        </header>

        <div className="mt-5 grid gap-4 sm:grid-cols-2">
          <div>
            <label className="field-label" htmlFor="profile-your-name">
              Your name
            </label>
            <input
              id="profile-your-name"
              className="field"
              maxLength={80}
              value={yourName}
              onChange={(event) => setYourName(event.target.value)}
              placeholder="Me"
            />
          </div>
          <div>
            <label className="field-label" htmlFor="profile-partner-name">
              Partner&apos;s name
            </label>
            <input
              id="profile-partner-name"
              className="field"
              maxLength={80}
              value={partnerName}
              onChange={(event) => setPartnerName(event.target.value)}
              placeholder="My Love"
            />
          </div>
        </div>

        <div className="mt-4">
          <label className="field-label" htmlFor="profile-tagline">
            Homepage headline
          </label>
          <input
            id="profile-tagline"
            className="field"
            maxLength={200}
            value={tagline}
            onChange={(event) => setTagline(event.target.value)}
            placeholder="Every Moment With You Is My Favorite Memory."
          />
        </div>

        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          <div>
            <label className="field-label" htmlFor="profile-anniversary">
              Anniversary
            </label>
            <input
              id="profile-anniversary"
              type="date"
              className="field"
              value={anniversary}
              onChange={(event) => setAnniversary(event.target.value)}
            />
          </div>

          <div
            ref={heroFieldRef}
            id="hero-photo"
            className={`scroll-mt-28 rounded-2xl transition ${heroHighlight ? 'ring-2 ring-blush-400 ring-offset-2 ring-offset-panel' : ''}`}
          >
            <span className="field-label">Hero photo</span>
            <div className="flex items-center gap-2">
              <div className="relative grid h-12 w-12 shrink-0 place-items-center overflow-hidden rounded-2xl border border-edge bg-gradient-to-br from-blush-200 to-cream-200 text-blush-600">
                {heroPreview ? (
                  <img src={heroPreview} alt="Our couple photo" className="h-full w-full object-cover" />
                ) : (
                  <Heart size={16} fill="currentColor" strokeWidth={0} />
                )}
              </div>

              <label className="btn-secondary cursor-pointer px-3 py-2 text-[11px]">
                <ImagePlus size={13} /> Choose
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  className="sr-only"
                  onChange={handleHeroFile}
                />
              </label>

              {hasHero ? (
                <button
                  type="button"
                  className="btn-icon h-9 w-9"
                  onClick={() => {
                    if (heroFile) setHeroFile(null);
                    else setRemoveHero((value) => !value);
                  }}
                  aria-label={removeHero ? 'Keep the current hero photo' : 'Remove the hero photo'}
                  title={removeHero ? 'Keep the current hero photo' : 'Remove the hero photo'}
                >
                  {removeHero ? <Undo2 size={13} /> : <Trash2 size={13} />}
                </button>
              ) : null}
            </div>
            <p className="mt-2 text-[11px] leading-relaxed text-ink-300">
              Pick a photo, then press &ldquo;Save our profile&rdquo; below to apply it to the homepage.
            </p>
          </div>
        </div>

        {coupleError ? (
          <p role="alert" className="mt-4 rounded-2xl border border-blush-300 bg-blush-50 px-4 py-3 text-sm text-blush-700">
            {coupleError}
          </p>
        ) : null}

        <button type="submit" className="btn-primary mt-5 w-full sm:w-auto" disabled={coupleSaving}>
          {coupleSaving ? <Loader2 size={15} className="animate-spin" /> : <Save size={15} />}
          {coupleSaving ? 'Saving...' : 'Save our profile'}
        </button>
      </form>

      <div className="space-y-6">
        {/* Account */}
        <form onSubmit={handleAccountSave} className="surface p-6 sm:p-7">
          <header>
            <p className="eyebrow flex items-center gap-1.5">
              <UserRound size={11} /> account
            </p>
            <h2 className="mt-2 text-xl">How you sign in</h2>
            <p className="mt-1 text-xs leading-relaxed text-ink-300">
              Both accounts can read and edit everything. There is no public registration.
            </p>
          </header>

          <div className="mt-5 space-y-4">
            <div>
              <label className="field-label" htmlFor="profile-account-name">
                Name
              </label>
              <input
                id="profile-account-name"
                className="field"
                maxLength={80}
                value={accountName}
                onChange={(event) => setAccountName(event.target.value)}
              />
            </div>
            <div>
              <label className="field-label" htmlFor="profile-account-email">
                Email
              </label>
              <input
                id="profile-account-email"
                type="email"
                className="field"
                value={accountEmail}
                onChange={(event) => setAccountEmail(event.target.value)}
              />
            </div>
          </div>

          {accountError ? (
            <p role="alert" className="mt-4 rounded-2xl border border-blush-300 bg-blush-50 px-4 py-3 text-sm text-blush-700">
              {accountError}
            </p>
          ) : null}

          <button type="submit" className="btn-secondary mt-5 w-full sm:w-auto" disabled={accountSaving}>
            {accountSaving ? <Loader2 size={15} className="animate-spin" /> : <Save size={15} />}
            {accountSaving ? 'Saving...' : 'Save account'}
          </button>
        </form>

        {/* Password */}
        <form onSubmit={handlePasswordSave} className="surface p-6 sm:p-7">
          <header>
            <p className="eyebrow flex items-center gap-1.5">
              <KeyRound size={11} /> password
            </p>
            <h2 className="mt-2 text-xl">Keep our world locked</h2>
            <p className="mt-1 text-xs leading-relaxed text-ink-300">
              Choose something only the two of you would guess — at least 8 characters.
            </p>
          </header>

          <div className="mt-5 space-y-4">
            <div>
              <label className="field-label" htmlFor="profile-current-password">
                Current password
              </label>
              <input
                id="profile-current-password"
                type="password"
                autoComplete="current-password"
                className="field"
                value={currentPassword}
                onChange={(event) => setCurrentPassword(event.target.value)}
              />
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="field-label" htmlFor="profile-new-password">
                  New password
                </label>
                <input
                  id="profile-new-password"
                  type="password"
                  autoComplete="new-password"
                  className="field"
                  value={newPassword}
                  onChange={(event) => setNewPassword(event.target.value)}
                />
              </div>
              <div>
                <label className="field-label" htmlFor="profile-confirm-password">
                  Confirm
                </label>
                <input
                  id="profile-confirm-password"
                  type="password"
                  autoComplete="new-password"
                  className="field"
                  value={confirmPassword}
                  onChange={(event) => setConfirmPassword(event.target.value)}
                />
              </div>
            </div>
          </div>

          {passwordError ? (
            <p role="alert" className="mt-4 rounded-2xl border border-blush-300 bg-blush-50 px-4 py-3 text-sm text-blush-700">
              {passwordError}
            </p>
          ) : null}

          <button type="submit" className="btn-secondary mt-5 w-full sm:w-auto" disabled={passwordSaving}>
            {passwordSaving ? <Loader2 size={15} className="animate-spin" /> : <Lock size={15} />}
            {passwordSaving ? 'Changing...' : 'Change password'}
          </button>
        </form>
      </div>

      {/* Security notes */}
      <section className="surface p-6 sm:p-7 lg:col-span-2">
        <header className="flex items-start gap-3">
          <span className="grid h-10 w-10 shrink-0 place-items-center rounded-2xl bg-gradient-to-br from-blush-200 to-cream-200 text-blush-700">
            <ShieldCheck size={18} />
          </span>
          <div>
            <h2 className="text-lg">Open to read, yours to edit</h2>
            <p className="mt-1 text-xs leading-relaxed text-ink-300">
              Anyone with the link can wander through the photos, letters and dates. Only signed-in owners can change
              them.
            </p>
          </div>
        </header>

        <ul className="mt-5 grid gap-3 text-xs leading-relaxed text-ink-300 sm:grid-cols-3">
          <li className="rounded-2xl border border-blush-200/70 bg-panel px-4 py-3">
            <p className="font-medium text-ink-500">Sessions</p>
            <p className="mt-1">JWT kept in an httpOnly, SameSite=strict cookie; writes are CSRF protected.</p>
          </li>
          <li className="rounded-2xl border border-blush-200/70 bg-panel px-4 py-3">
            <p className="font-medium text-ink-500">Images</p>
            <p className="mt-1">Readable by anyone with the link; served and cached by our own API.</p>
          </li>
          <li className="rounded-2xl border border-blush-200/70 bg-panel px-4 py-3">
            <p className="font-medium text-ink-500">Editing</p>
            <p className="mt-1">Every write needs the admin session plus a CSRF token.</p>
          </li>
        </ul>
      </section>
    </div>
  );
}

export default ProfilePanel;
