'use client';

// sudoku vs 공통 UI. 규격은 docs/design-system.md §5.
import Link from '@/components/link';
import { useCallback, useEffect, useRef, useState, type InputHTMLAttributes, type ReactNode } from 'react';
import { useAccount } from '@/components/account';
import { useFriendList } from '@/components/friends';

/* ---------- 아이콘 (와이어프레임 세트: 24 격자, 선 2px, 둥근 끝) ---------- */
const ICONS = {
  back: '<path d="M15 5l-7 7 7 7"/>',
  next: '<path d="M9 5l7 7-7 7"/>',
  arrow: '<path d="M5 12h14M13 6l6 6-6 6"/>',
  down: '<path d="M6 9l6 6 6-6"/>',
  hint: '<path d="M12 3c.8 5.4 3.6 8.2 9 9-5.4.8-8.2 3.6-9 9-.8-5.4-3.6-8.2-9-9 5.4-.8 8.2-3.6 9-9z"/>',
  auto: '<rect x="3.5" y="3.5" width="17" height="17" rx="5"/><g fill="currentColor" stroke="none"><circle cx="8.3" cy="8.3" r="1.3"/><circle cx="12" cy="8.3" r="1.3"/><circle cx="15.7" cy="8.3" r="1.3"/><circle cx="8.3" cy="12" r="1.3"/><circle cx="15.7" cy="12" r="1.3"/><circle cx="8.3" cy="15.7" r="1.3"/><circle cx="12" cy="15.7" r="1.3"/></g>',
  memo: '<path d="M4 20l1.2-4.2L15.8 5.2a2.1 2.1 0 0 1 3 3L8.2 18.8 4 20z"/><path d="M13.8 7.2l3 3"/>',
  erase: '<path d="M9 20h11"/><path d="M5.2 15.3l9.1-9.1a2 2 0 0 1 2.8 0l1.7 1.7a2 2 0 0 1 0 2.8L10 19.5H8.4z"/><path d="M9.5 11l4.5 4.5"/>',
  undo: '<path d="M8.5 4.5L4 9l4.5 4.5"/><path d="M4.5 9H14a5.5 5.5 0 0 1 0 11h-4"/>',
  lock: '<rect x="5" y="10.5" width="14" height="10" rx="3"/><path d="M8 10.5V8a4 4 0 0 1 8 0v2.5"/><path d="M12 14.5v2"/>',
  check: '<path d="M5 12.5l4.5 4.5L19 7.5"/>',
  star: '<path d="M12 3.6l2.5 5.2 5.7.8-4.1 4 1 5.7L12 16.6l-5.1 2.7 1-5.7-4.1-4 5.7-.8z" fill="currentColor" stroke-width="1.4"/>',
  close: '<path d="M6 6l12 12M18 6L6 18"/>',
  home: '<path d="M4 10.8L12 4l8 6.8V19a2 2 0 0 1-2 2h-3.5v-5.5h-5V21H6a2 2 0 0 1-2-2z"/>',
  learn: '<path d="M12 7C10 5.4 7.2 4.8 4 5.2v13.3c3.2-.4 6 .2 8 1.8 2-1.6 4.8-2.2 8-1.8V5.2C16.8 4.8 14 5.4 12 7zM12 7v13"/>',
  stage: '<rect x="4" y="4" width="16" height="16" rx="4.5"/><path d="M9.3 4v16M14.7 4v16M4 9.3h16M4 14.7h16"/>',
  friends: '<circle cx="9" cy="8.5" r="3.3"/><path d="M3.2 19.5c.7-3.3 3-5.2 5.8-5.2s5.1 1.9 5.8 5.2"/><circle cx="16.8" cy="9.2" r="2.6"/><path d="M16 14.4c2.6-.2 4.5 1.5 5 4.6"/>',
  rank: '<path d="M4 8.5l4.2 3.8L12 6l3.8 6.3L20 8.5 18.6 19H5.4z"/><path d="M8 15.5h8"/>',
  bolt: '<path d="M13.5 3L6 13.5h5.2L10.5 21 18 10.5h-5.2z"/>',
  party: '<path d="M4 20.5l4.2-11.3 7.1 7.1z"/><path d="M14.5 3.5v2.2M20.5 9.5h-2.2M18.6 5.4L17 7M12.2 9.4c1-1.5 1-3 .2-4.4M14.6 11.8c1.5-1 3-1 4.4-.2"/>',
  mail: '<rect x="3.5" y="5.5" width="17" height="13" rx="3"/><path d="M4.5 7.5l7.5 5.5 7.5-5.5"/>',
  copy: '<rect x="8.5" y="8.5" width="11.5" height="11.5" rx="3"/><path d="M15.5 8.5V7A2.5 2.5 0 0 0 13 4.5H7A2.5 2.5 0 0 0 4.5 7v6A2.5 2.5 0 0 0 7 15.5h1.5"/>',
  tip: '<path d="M9.5 18h5M10.5 21h3M12 3a6 6 0 0 0-3.6 10.8c.7.5 1.1 1.3 1.1 2.2h5c0-.9.4-1.7 1.1-2.2A6 6 0 0 0 12 3z"/>',
} as const;
export type IconName = keyof typeof ICONS;

export function Icon({ name, size = 20, className = '' }: { name: IconName; size?: number; className?: string }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
      className={`inline-block shrink-0 ${className}`}
      dangerouslySetInnerHTML={{ __html: ICONS[name] }}
    />
  );
}

/* ---------- 버튼 클래스 ---------- */
const press = 'transition-[transform,background-color] duration-[120ms] active:scale-[0.97] disabled:cursor-not-allowed disabled:opacity-40 disabled:active:scale-100';
export const btn = {
  primary: `${press} inline-flex h-[52px] items-center justify-center gap-2 rounded-lg bg-primary px-5 text-base font-bold text-white active:bg-primary-pressed`,
  line: `${press} inline-flex h-[52px] items-center justify-center gap-2 rounded-lg px-5 text-base font-bold text-plum-800 shadow-[inset_0_0_0_1.5px_var(--color-line)] active:bg-sunken`,
  soft: `${press} inline-flex h-[52px] items-center justify-center gap-2 rounded-lg bg-accent px-5 text-base font-bold text-plum-800`,
  sm: `${press} inline-flex h-11 items-center justify-center gap-1 rounded-md bg-primary px-4 text-sm font-bold text-white active:bg-primary-pressed`,
};

/* ---------- 로고 · 상단 바 · 탭 바 ---------- */
export function Logo({ size = 'md' }: { size?: 'md' | 'lg' }) {
  return (
    <span className={`font-num font-black leading-none text-brand ${size === 'lg' ? 'text-[44px]' : 'text-[24px]'}`}>
      sudoku
      <span className="ml-[0.18em] inline-block rotate-[-8deg] rounded-full bg-accent px-[0.32em] pt-[0.06em] pb-[0.14em] align-[0.08em] text-[0.72em] text-plum-800 shadow-[0_0.06em_0_var(--color-plum-800)]">
        vs
      </span>
    </span>
  );
}

// 앱을 열 때 한 번(탭 세션마다) 로고 + 한 줄 설명을 띄운다. 탭하면 바로 넘어간다.
// 서버에서는 보이는 상태로 그려야 첫 화면이 비쳐 보이지 않는다.
export function Splash() {
  const [state, setState] = useState<'show' | 'closing' | 'gone'>('show');
  useEffect(() => {
    try { if (sessionStorage.getItem('splash')) return setState('gone'); sessionStorage.setItem('splash', '1'); } catch {}
    const t = setTimeout(() => setState('closing'), 1600);
    return () => clearTimeout(t);
  }, []);
  if (state === 'gone') return null;
  return (
    <div
      data-closing={state === 'closing' ? '' : undefined}
      onClick={() => setState('closing')}
      onAnimationEnd={() => state === 'closing' && setState('gone')}
      className="anim-fade fixed inset-0 z-50 flex flex-col items-center justify-center gap-4 bg-bg"
    >
      <span className="anim-pop"><Logo size="lg" /></span>
      <p className="anim-in text-muted [animation-delay:250ms] [animation-fill-mode:both]">스도쿠를 푸는 방법을 알려주는 길잡이</p>
    </div>
  );
}

// 오른쪽: 로그인하면 승점 알약 + 이니셜 아바타(→ /me), 아니면 "로그인" 알약(→ /login).
function AccountSlot() {
  const { ready, profile } = useAccount();
  if (!ready) return null;
  if (!profile)
    return <Link href="/login" className="inline-flex h-11 items-center rounded-full px-4 text-sm font-bold text-plum-800 shadow-[inset_0_0_0_1.5px_var(--color-line)] active:bg-sunken">로그인</Link>;
  return (
    <div className="flex items-center gap-1">
      <span className="rounded-full bg-sunken px-3 py-1 text-caption font-bold text-plum-800"><span className="font-num">{profile.points.toLocaleString('ko-KR')}</span>점</span>
      <Link href="/me" aria-label="내 정보" className="grid h-11 w-11 place-items-center">
        <span aria-hidden className="grid h-9 w-9 place-items-center rounded-full bg-primary font-display text-base text-white">{profile.nickname.slice(0, 1).toUpperCase()}</span>
      </Link>
    </div>
  );
}

// 로그인 중인데 계정 정보를 다시 불러오지 못했을 때(이미 불러온 계정은 그대로 보여준다)
function UnstableBanner() {
  const { error, profile, refresh } = useAccount();
  if (!error || !profile) return null;
  return (
    <div role="alert" className="anim-in mx-4 mb-2 flex items-center justify-between gap-2 rounded-lg bg-danger-soft px-4 py-2 text-sm text-danger">
      <span>연결이 불안정해요</span>
      <button type="button" onClick={() => void refresh()} className="inline-flex h-11 items-center px-2 font-bold underline underline-offset-4">다시 시도</button>
    </div>
  );
}

export function TopBar({ right }: { right?: ReactNode }) {
  return (
    <>
      <header className="flex h-14 shrink-0 items-center justify-between px-4">
        <Link href="/" aria-label="sudoku vs 홈" className="flex h-11 items-center"><Logo /></Link>
        {right ?? <AccountSlot />}
      </header>
      <UnstableBanner />
    </>
  );
}

// 비로그인 안내 배너(accent 바탕)
export function LoginBanner({ children }: { children: ReactNode }) {
  const { profile } = useAccount();
  if (profile) return null;
  return (
    <div className="flex items-center justify-between gap-3 rounded-lg bg-accent px-4 py-3 text-sm text-plum-800">
      <span className="min-w-0">{children}</span>
      <Link href="/login" className="inline-flex h-11 shrink-0 items-center rounded-md bg-surface px-4 text-sm font-bold">로그인</Link>
    </div>
  );
}

export function BackBar({ href, title, right }: { href: string; title?: ReactNode; right?: ReactNode }) {
  return (
    <header className="flex h-14 shrink-0 items-center gap-1 px-2">
      <Link href={href} aria-label="뒤로" className="grid h-11 w-11 place-items-center rounded-md text-brand-strong active:bg-sunken">
        <Icon name="back" size={24} />
      </Link>
      <div className="min-w-0 flex-1 truncate text-lg font-bold">{title ?? <Logo />}</div>
      {right}
    </header>
  );
}

const TABS: { href: string; icon: IconName; label: string }[] = [
  { href: '/', icon: 'home', label: '홈' },
  { href: '/learn', icon: 'learn', label: '배우기' },
  { href: '/stages', icon: 'stage', label: '스테이지' },
  { href: '/friends', icon: 'friends', label: '친구' },
  { href: '/ranking', icon: 'rank', label: '순위' },
];

// incoming: 친구 화면처럼 목록을 이미 가진 화면이 넘기는 받은 요청 수(동작 뒤 바로 맞춰지게)
export function TabBar({ active, incoming }: { active: '/' | '/learn' | '/stages' | '/friends' | '/ranking'; incoming?: number }) {
  // 친구 화면처럼 수를 넘겨받으면 따로 불러오지 않는다
  const fetched = useFriendList(incoming === undefined).rows?.filter((r) => r.state === 'incoming').length ?? 0;
  const n = incoming ?? fetched;
  return (
    <nav aria-label="주 메뉴" className="fixed inset-x-0 bottom-0 z-10 border-t border-line bg-bg pb-[env(safe-area-inset-bottom)]">
      <ul className="mx-auto flex h-16 max-w-[480px]">
        {TABS.map((t) => {
          const badge = t.href === '/friends' && n > 0 ? n : 0;
          return (
            <li key={t.href} className="flex-1">
              <Link href={t.href} aria-current={active === t.href ? 'page' : undefined}
                aria-label={badge ? `${t.label}, 받은 요청 ${badge}개` : undefined}
                className={`flex h-full flex-col items-center justify-center gap-0.5 text-caption transition-colors duration-[120ms] ${active === t.href ? 'font-bold text-brand-strong' : 'text-muted'}`}>
                <span className="relative">
                  <Icon name={t.icon} size={24} />
                  {badge > 0 && (
                    <span aria-hidden className="absolute -top-1.5 -right-2.5 grid h-[18px] min-w-[18px] place-items-center rounded-full bg-danger px-1 font-num text-[11px] font-bold text-white">
                      {badge > 9 ? '9+' : badge}
                    </span>
                  )}
                </span>
                <span>{t.label}</span>
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}


// 닫힐 때 바로 빼지 않고 마지막 모습을 ms 동안 남겨 사라지는 애니메이션([data-closing], globals.css)을 튼다.
// 사용: <Presence show={!!x}>{x && <Modal …/>}</Presence> — 닫힌 뒤엔 children 대신 마지막 children을 보여준다.
export function Presence({ show, children, ms = 140 }: { show: boolean; children: ReactNode; ms?: number }) {
  const [last, setLast] = useState<ReactNode>(show ? children : null);
  const [closing, setClosing] = useState(false);
  if (show && last !== children) setLast(children);
  if (show && closing) setClosing(false);
  if (!show && last !== null && !closing) setClosing(true);
  useEffect(() => {
    if (!closing) return;
    const t = setTimeout(() => { setLast(null); setClosing(false); }, ms);
    return () => clearTimeout(t);
  }, [closing, ms]);
  if (!show && last === null) return null;
  return <div className="contents" data-closing={closing ? '' : undefined} inert={closing}>{show ? children : last}</div>;
}

/* ---------- 작은 부품 ---------- */
export function Stars({ n, size = 16, className = '' }: { n: number; size?: number; className?: string }) {
  return (
    <span role="img" aria-label={`별 ${n}개`} className={`inline-flex gap-0.5 ${className}`}>
      {[0, 1, 2].map((i) => <Icon key={i} name="star" size={size} className={`transition-colors duration-200 ${i < n ? 'text-brand' : 'text-cream-200'}`} />)}
    </span>
  );
}

export function ProgressBar({ value, onBrand, className = '' }: { value: number; onBrand?: boolean; className?: string }) {
  return (
    <div className={`h-2 overflow-hidden rounded-full ${onBrand ? 'bg-white/30' : 'bg-sunken'} ${className}`} role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(value * 100)}>
      <div className={`h-full origin-left rounded-full transition-transform duration-[320ms] ease-out ${onBrand ? 'bg-accent' : 'bg-brand'}`} style={{ transform: `scaleX(${value})` }} />
    </div>
  );
}

export const Chip = ({ children }: { children: ReactNode }) => (
  <span className="inline-flex items-center rounded-full bg-sunken px-3 py-1 text-caption font-medium whitespace-nowrap text-plum-800">{children}</span>
);

export const Badge = ({ children, tone = 'sunken' }: { children: ReactNode; tone?: 'sunken' | 'accent' | 'danger' | 'success' }) => {
  const t = { sunken: 'bg-sunken text-plum-800', accent: 'bg-accent text-plum-800', danger: 'bg-danger-soft text-danger', success: 'bg-success-soft text-success' }[tone];
  return <span className={`inline-flex items-center gap-1 rounded-sm px-2 py-0.5 text-caption font-bold whitespace-nowrap ${t}`}>{children}</span>;
};

export function Bubble({ title, children, tone = 'surface' }: { title?: ReactNode; children: ReactNode; tone?: 'surface' | 'danger' }) {
  return (
    <div aria-live="polite" className={`anim-in rounded-lg px-4 py-3 text-sm leading-relaxed shadow-float ${tone === 'danger' ? 'bg-danger-soft' : 'bg-surface'}`}>
      {title && <div className="mb-0.5 text-caption font-bold text-brand-strong">{title}</div>}
      <div className="whitespace-pre-line">{children}</div>
    </div>
  );
}

export function Modal({ children, label }: { children: ReactNode; label: string }) {
  return (
    <div className="anim-fade fixed inset-0 z-40 flex items-center justify-center bg-scrim px-6">
      <div role="dialog" aria-modal aria-label={label} className="anim-dialog flex w-full max-w-[400px] flex-col items-stretch gap-3 rounded-2xl bg-bg p-6 text-center">
        {children}
      </div>
    </div>
  );
}

export function Sheet({ children, label, onClose }: { children: ReactNode; label: string; onClose: () => void }) {
  useEffect(() => {
    const h = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', h);
    return () => window.removeEventListener('keydown', h);
  }, [onClose]);
  return (
    <div className="anim-fade fixed inset-0 z-40 flex flex-col justify-end bg-scrim" onClick={onClose}>
      <div role="dialog" aria-modal aria-label={label} onClick={(e) => e.stopPropagation()}
        className="anim-sheet relative mx-auto flex w-full max-w-[480px] flex-col gap-3 rounded-t-2xl bg-bg px-5 pt-3 pb-[calc(2rem+env(safe-area-inset-bottom))]">
        <div className="mx-auto h-1 w-[38px] rounded-full bg-black/15" />
        <button type="button" onClick={onClose} aria-label="닫기" className="absolute top-2 right-2 grid h-11 w-11 place-items-center rounded-md text-muted active:bg-sunken">
          <Icon name="close" />
        </button>
        {children}
      </div>
    </div>
  );
}

// 2.5초 뒤 사라지는 토스트. [화면에 둘 요소, 띄우기 함수]
export function useToast(): [ReactNode, (msg: string) => void] {
  const [msg, setMsg] = useState<{ text: string; id: number } | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const show = useCallback((text: string) => {
    clearTimeout(timer.current);
    setMsg({ text, id: Date.now() });
    timer.current = setTimeout(() => setMsg(null), 2500);
  }, []);
  useEffect(() => () => clearTimeout(timer.current), []);
  const node = (
    <div aria-live="polite" className="pointer-events-none fixed inset-x-0 top-[38%] z-50 flex justify-center px-4">
      <Presence show={!!msg}>{msg && <span key={msg.id} className="anim-in rounded-full bg-toast px-4 py-2 text-sm text-white">{msg.text}</span>}</Presence>
    </div>
  );
  return [node, show];
}

/* ---------- 입력칸: 라벨 · 입력 · 한 줄 메시지 (오류는 칸 바로 아래, aria-describedby로 연결) ---------- */
export function Field({ label, id, msg, tone, ...input }: {
  label: string; id: string; msg?: string | null; tone?: 'err' | 'ok';
} & InputHTMLAttributes<HTMLInputElement>) {
  const [show, setShow] = useState(false);
  const isPw = input.type === 'password';
  const ring = tone === 'err' ? 'shadow-[inset_0_0_0_2px_var(--color-danger)]'
    : tone === 'ok' ? 'shadow-[inset_0_0_0_2px_var(--color-success)]'
    : 'shadow-[inset_0_0_0_1.5px_var(--color-line)] focus:shadow-[inset_0_0_0_2px_var(--color-brand)]';
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} className="text-sm font-bold">{label}</label>
      <div className="relative">
        <input
          {...input} id={id} type={isPw && show ? 'text' : input.type}
          aria-invalid={tone === 'err' || undefined} aria-describedby={msg ? `${id}-msg` : undefined}
          className={`h-12 w-full rounded-lg bg-surface px-4 text-base outline-none ${isPw ? 'pr-14' : ''} ${ring}`}
        />
        {isPw && (
          <button type="button" onClick={() => setShow((v) => !v)} aria-pressed={show}
            className="absolute inset-y-0 right-0 grid w-14 place-items-center text-caption font-bold text-brand-strong">
            {show ? '숨기기' : '보기'}
          </button>
        )}
      </div>
      <p key={msg ?? ''} id={`${id}-msg`} aria-live="polite" className={`anim-fade text-caption empty:hidden ${tone === 'err' ? 'text-danger' : tone === 'ok' ? 'text-success' : 'text-muted'}`}>{msg}</p>
    </div>
  );
}
