# Motion brief

SignalFlow is a dashboard people open many times a day, so motion is crisp and
rare. Every animation below answers "why does this move?" in one line. Decisions
follow the *Animations on the Web* course (animations.dev skills: `animate`,
`motion-react`, `animation-accessibility`, `animation-performance`).

| Element | Animates? | Why | Spec |
| --- | --- | --- | --- |
| ⌘K command menu | **No** | Keyboard-triggered, opened 100+ times a day | Instant open/close |
| Sidebar collapse (⌘B) | **No** | Keyboard-triggered, frequent | Snaps |
| Nav active state | **No** | Tens of times a day; must track the click exactly | Colour change only |
| Buttons | Press | Feedback, felt not seen | `scale(0.97)`, 150 ms, ease-out-quad |
| KPI numbers | Yes | State change when range/template switches | NumberFlow digit roll (respects reduced motion) |
| Funnel template pill / stage marker / onboarding choice | Yes | Spatial consistency: the selection *moves* | `layoutId`, spring 0.3–0.35 s, bounce 0 |
| Funnel stage detail, experiment detail, onboarding preview | Yes | Prevent a jarring swap of a large surface | `popLayout` crossfade: 8 px + opacity + 2 px blur, spring 0.3 s; exit 120 ms |
| Live activity feed | Yes | New events must be noticed without stealing focus | Enter −8 px + fade + blur, `layout` so rows glide; oldest fades out |
| Bars (funnel snapshot, channels, devices) | Yes | Show change on data swap | `transform: scaleX()` only, 500 ms ease-out-expo |
| Recommendation cards | Yes, once | First-look content, ordered by priority | 50 ms stagger, most important first |
| Copy-link button | Yes | Confirms the action | Icon/label swap, `popLayout`, 250 ms |
| Charts (Bklit UI) | Yes | Reveal on data change | Library defaults |

**Performance.** Only `transform`, `opacity` and small `filter: blur(≤2px)` are
animated; bars use `scaleX` rather than `width`.

**Reduced motion.** `<MotionConfig reducedMotion="user">` keeps opacity and
colour and drops movement app-wide; the press scale and the live pulse are
disabled under `prefers-reduced-motion`.
