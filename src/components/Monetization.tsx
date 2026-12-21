import { Link } from 'react-router-dom';
import { ADS, getEntitlements } from '../config/entitlements';
import { ArrowRight, Sparkles } from './icons';

/**
 * Reusable advertising slot. Renders NOTHING while ADS.enabled is false (the default), so no
 * ad provider is contacted and no space is reserved. Never place this next to upload, process or
 * download controls — only in content areas, sidebars between informational sections, or the footer.
 *
 * Integration checklist (when a provider has approved the site): set ADS.enabled, add the provider
 * script, relax the CSP in public/_headers for that provider's domains, and update the privacy/cookie pages.
 */
export function AdSlot({ placement, className }: { placement: 'content' | 'sidebar' | 'between-sections' | 'footer'; className?: string }) {
  const ent = getEntitlements();
  if (!ADS.enabled || ent.plan.adFree) return null;
  return (
    <aside aria-label="Advertisement" data-ad-placement={placement} className={className}>
      <div className="label-mono mb-1 text-center">Advertisement</div>
      <div className="grid min-h-[90px] place-items-center rounded-lg border border-dashed border-line text-xs text-muted">Ad provider not configured</div>
    </aside>
  );
}

/** Honest upgrade prompt: points to the pricing page. There is no checkout and no fake purchase button. */
export function UpgradePrompt({ reason }: { reason?: string }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-accent/40 bg-accent-soft p-4">
      <div className="flex items-start gap-3">
        <Sparkles className="mt-0.5 h-5 w-5 shrink-0 text-accent-deep" aria-hidden />
        <p className="text-sm leading-6"><strong>{reason ?? 'Need more headroom?'}</strong> A Premium plan with larger batches and extra workflow features is planned. It is not available yet, and everything on this page stays free.</p>
      </div>
      <Link to="/pricing" className="inline-flex min-h-[44px] items-center gap-1.5 rounded-lg border border-ink/20 bg-surface px-4 text-sm font-semibold hover:border-ink/50">See what is planned <ArrowRight className="h-4 w-4" aria-hidden /></Link>
    </div>
  );
}
