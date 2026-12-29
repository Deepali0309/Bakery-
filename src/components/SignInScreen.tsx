import { useState } from 'react';
import { Wheat } from 'lucide-react';

interface SignInScreenProps {
  onSignIn: () => Promise<void>;
  loading: boolean;
  error: string | null;
}

const HERO_IMAGE = '/src/assets/images/bakery_signin_hero_1798525315539.jpg';

export function SignInScreen({ onSignIn, loading, error }: SignInScreenProps) {
  const [imgFailed, setImgFailed] = useState(false);

  return (
    <main className="min-h-screen grid lg:grid-cols-2 items-stretch bg-[#F7F7F5]">
      {/* Left editorial photography column */}
      <div className="relative hidden lg:block overflow-hidden bg-[#292524]">
        {!imgFailed ? (
          <img
            src={HERO_IMAGE}
            alt="Artisan sourdough loaves and croissants arranged on a pale marble bakery counter in morning light"
            referrerPolicy="no-referrer"
            onError={() => setImgFailed(true)}
            className="w-full h-full object-cover object-center"
          />
        ) : (
          <div className="w-full h-full bg-gradient-to-br from-[#292524] via-[#3F3A36] to-[#166534]/70 flex items-center justify-center">
            <Wheat className="w-16 h-16 text-white/40" />
          </div>
        )}
        <div
          className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/20 to-transparent"
          aria-hidden="true"
        />
        <div className="absolute inset-x-0 bottom-0 p-10 text-white">
          <p className="font-display text-2xl font-semibold tracking-tight leading-snug max-w-md [text-wrap:balance]">
            Built for early mornings at the counter and calm evenings with the books.
          </p>
          <p className="mt-3 text-sm text-white/80">
            Daily sales · Ingredient costs · Profit margins · Recurring bills
          </p>
        </div>
      </div>

      {/* Right sign-in panel */}
      <div className="flex flex-col justify-between p-8 sm:p-12 lg:p-16">
        <div>
          <span className="font-display text-xl font-bold tracking-tight text-[#1C1917] whitespace-nowrap">
            Flour &amp; Ledger
          </span>
        </div>

        <div className="my-12 max-w-md w-full mx-auto lg:mx-0">
          <h1 className="font-display text-4xl sm:text-[2.75rem] font-semibold tracking-tight text-[#1C1917] leading-[1.12] [text-wrap:balance]">
            Track every loaf sold and dollar spent.
          </h1>
          <p className="mt-4 text-[15px] leading-relaxed text-[#57534E]">
            A focused income and expense ledger for bakeries. Log counter sales, wholesale invoices,
            flour deliveries, wages, and monthly rent in one clear view.
          </p>

          <div className="mt-8 pt-8 border-t border-[#E7E5E4]">
            <button
              type="button"
              onClick={() => void onSignIn()}
              disabled={loading}
              className="w-full sm:w-auto inline-flex items-center justify-center gap-3 px-6 py-3 text-sm font-medium text-white bg-[#166534] rounded-lg hover:bg-[#14532D] disabled:opacity-60 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
                <path
                  fill="currentColor"
                  d="M21.35 11.1h-9.18v2.73h5.51c-.24 1.4-1.01 2.59-2.16 3.38v2.8h3.49c2.04-1.88 3.22-4.65 3.22-7.95 0-.64-.06-1.26-.18-1.96Z"
                  opacity="0.95"
                />
                <path
                  fill="currentColor"
                  d="M12.17 22c2.92 0 5.37-.97 7.16-2.62l-3.49-2.8c-.97.65-2.21 1.04-3.67 1.04-2.82 0-5.21-1.9-6.06-4.46H2.5v2.88A10.8 10.8 0 0 0 12.17 22Z"
                  opacity="0.85"
                />
                <path
                  fill="currentColor"
                  d="M6.11 13.16a6.45 6.45 0 0 1 0-4.12V6.16H2.5a10.8 10.8 0 0 0 0 9.88l3.61-2.88Z"
                  opacity="0.75"
                />
                <path
                  fill="currentColor"
                  d="M12.17 4.58c1.59 0 3.01.55 4.13 1.62l3.1-3.1C17.53 1.35 15.09.2 12.17.2 7.95.2 4.3 2.62 2.5 6.16l3.61 2.88c.85-2.56 3.24-4.46 6.06-4.46Z"
                  opacity="0.9"
                />
              </svg>
              {loading ? 'Signing in...' : 'Continue with Google'}
            </button>

            {error && (
              <p role="alert" className="mt-4 text-sm text-[#B91C1C]">
                {error}
              </p>
            )}

            <p className="mt-4 text-xs text-[#78716C] leading-relaxed">
              Your bakery entries are stored privately under your Google account and synced across devices.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-3 text-xs text-[#78716C]">
          <span>Income &amp; Expense Tracking</span>
          <span aria-hidden="true">·</span>
          <span>Category Budgets</span>
          <span aria-hidden="true">·</span>
          <span>CSV Export</span>
        </div>
      </div>
    </main>
  );
}
