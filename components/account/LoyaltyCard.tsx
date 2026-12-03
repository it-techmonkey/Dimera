import { cardSize, cardState, rewards } from "@/lib/loyalty";

/** The salon's loyalty card: the front, and the back with this customer's stamps. */
export default function LoyaltyCard({ completed }: { completed: number }) {
  const state = cardState(completed);

  return (
    <div className="lc-wrap">
      <div className="lc-card lc-front" role="img" aria-label="Dimera Beauty Salon loyalty card">
        <svg className="lc-art" viewBox="0 0 420 260" aria-hidden="true" preserveAspectRatio="xMidYMid slice">
          <defs>
            <linearGradient id="lc-gold" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0" stopColor="#e6c98f" />
              <stop offset="0.5" stopColor="#b98a4a" />
              <stop offset="1" stopColor="#d9b676" />
            </linearGradient>
          </defs>
          {/* Soft swooshes in the corners. */}
          <path d="M-10 150 C20 70 90 20 190 -10" fill="none" stroke="url(#lc-gold)" strokeWidth="2" opacity="0.7" />
          <path d="M-10 175 C25 95 95 45 175 12" fill="none" stroke="#fff" strokeWidth="1" opacity="0.5" />
          <path d="M250 262 C330 230 390 205 430 168" fill="none" stroke="url(#lc-gold)" strokeWidth="2" opacity="0.8" />
          <path d="M270 270 C340 245 395 225 430 190" fill="none" stroke="#fff" strokeWidth="1" opacity="0.5" />
          {/* A woman in profile, in gold line. */}
          <g fill="none" stroke="url(#lc-gold)" strokeLinecap="round" strokeLinejoin="round">
            <path strokeWidth="2.2" d="M148 52 C158 70 162 86 163 100 C164 110 172 118 178 124 C174 128 168 128 164 131 C168 135 169 139 165 142 C161 144 163 148 166 150 C168 156 163 161 159 166 C153 173 144 177 135 179 C137 196 132 216 128 238" />
            <path strokeWidth="1.6" d="M127 96 C134 100 142 99 148 94" />
            <path strokeWidth="1.2" d="M129 98 l-3 4 M135 100 l-2 5 M142 99 l-1 5" />
            <path strokeWidth="1.6" d="M124 84 C133 78 144 78 152 84" />
            <path strokeWidth="1.8" d="M146 52 C112 40 78 60 62 100 C52 128 56 160 66 196 C70 210 74 224 80 240" />
            <path strokeWidth="1.8" d="M143 60 C112 56 86 82 78 116 C72 146 76 178 86 210 C90 224 94 236 100 248" />
            <path strokeWidth="1.5" d="M141 70 C118 72 100 96 96 126 C92 152 98 180 108 206" />
            <path strokeWidth="1.3" d="M139 82 C122 88 112 108 111 132 C110 154 116 176 124 196" />
            <path strokeWidth="1.2" opacity="0.8" d="M152 50 C176 56 188 76 190 96" />
          </g>
          <g fill="none" stroke="#fff" strokeWidth="0.8" opacity="0.5" strokeLinecap="round">
            <path d="M149 54 C159 72 163 88 164 102" />
            <path d="M147 54 C113 42 79 62 63 102" />
          </g>
        </svg>
        <div className="lc-brand">
          <span className="lc-name">DIMERA</span>
          <span className="lc-sub">
            <i /> BEAUTY SALON <i />
          </span>
          <span className="lc-kind">LOYALTY CARD</span>
        </div>
      </div>

      <div className="lc-card lc-back">
        <svg className="lc-art" viewBox="0 0 420 260" aria-hidden="true" preserveAspectRatio="xMidYMid slice">
          <defs>
            <linearGradient id="lc-gold2" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0" stopColor="#e6c98f" />
              <stop offset="0.5" stopColor="#b98a4a" />
              <stop offset="1" stopColor="#d9b676" />
            </linearGradient>
          </defs>
          <path d="M-10 70 C40 10 110 -4 190 -12" fill="none" stroke="url(#lc-gold2)" strokeWidth="2" opacity="0.7" />
          <path d="M240 275 C310 240 380 232 430 205" fill="none" stroke="url(#lc-gold2)" strokeWidth="2" opacity="0.8" />
          <path d="M250 285 C320 252 385 246 430 222" fill="none" stroke="#fff" strokeWidth="1" opacity="0.5" />
        </svg>
        <p className="lc-title">
          <i /> BEAUTY REWARDS <i />
        </p>
        <ol className="lc-stamps" aria-label={`${state.stamps} of ${cardSize} stamps`}>
          {Array.from({ length: cardSize }, (_, i) => {
            const n = i + 1;
            const reward = rewards.find((r) => r.at === n);
            const stamped = n <= state.stamps;
            const isNext = !state.full && n === state.stamps + 1;
            const free = reward?.at === cardSize;
            return (
              <li
                key={n}
                className="lc-slot"
                aria-label={`Visit ${n}${reward ? `: ${reward.label}` : ""}${stamped ? ", stamped" : isNext ? ", next" : ""}`}
              >
                <span
                  className={`lc-stamp ${stamped ? "is-stamped" : ""} ${reward ? "is-reward" : ""} ${isNext ? "is-next" : ""}`}
                >
                  {free ? (
                    <svg viewBox="0 0 24 24" className="lc-gift" aria-hidden="true">
                      <path d="M4 10h16v10H4zM3 7h18v3H3zM12 7v13M12 7c-2-4-6-4-6-1.5S10 7 12 7zm0 0c2-4 6-4 6-1.5S14 7 12 7z" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinejoin="round" />
                    </svg>
                  ) : reward ? (
                    <b className="lc-pct">{reward.short}</b>
                  ) : stamped ? (
                    <svg viewBox="0 0 24 24" className="lc-check" aria-hidden="true">
                      <path d="M5 12.5l4.2 4.2L19 7" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
                    </svg>
                  ) : (
                    <span className="lc-num">{n}</span>
                  )}
                  {stamped && reward && (
                    <svg viewBox="0 0 24 24" className="lc-tick" aria-hidden="true">
                      <path d="M5 12.5l4.2 4.2L19 7" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
                    </svg>
                  )}
                </span>
                <span className={`lc-cap ${reward ? "has-reward" : ""}`}>
                  {reward ? (free ? "Free service" : "OFF") : isNext ? "Next" : ""}
                </span>
              </li>
            );
          })}
        </ol>
      </div>
    </div>
  );
}
