import { ShieldAlert, ShieldCheck } from 'lucide-react';

export function PrivacyBadge({ verification }) {
  if (!verification) return null;
  if (verification.verified) {
    return (
      <span className="badge badge-strong">
        <ShieldCheck size={14} aria-hidden="true" />
        <span>
          Privacy Verified · {verification.excludedItemsCount} items &amp; {verification.excludedTermsCount} terms excluded
        </span>
      </span>
    );
  }
  return (
    <span className="badge badge-private">
      <ShieldAlert size={14} aria-hidden="true" />
      <span>Privacy Alert · {verification.findings.length} potential leak(s) flagged</span>
    </span>
  );
}
