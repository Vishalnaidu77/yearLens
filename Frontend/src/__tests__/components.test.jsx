import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { ConfidenceBadge } from '../components/ConfidenceBadge.jsx';
import { PrivacyBadge } from '../components/PrivacyBadge.jsx';
import { PulseChart } from '../components/PulseChart.jsx';
import { WorkspaceProvider } from '../context/WorkspaceContext.jsx';

describe('YearLens core UI components', () => {
  it('renders accessible confidence badges with icon + text', () => {
    render(
      <div>
        <ConfidenceBadge level="strong" />
        <ConfidenceBadge level="thin" />
      </div>
    );
    expect(screen.getByText('Strong Evidence')).toBeInTheDocument();
    expect(screen.getByText('Thin Evidence')).toBeInTheDocument();
  });

  it('renders PrivacyBadge verified vs alert state clearly', () => {
    const { rerender } = render(
      <PrivacyBadge verification={{ verified: true, excludedItemsCount: 3, excludedTermsCount: 2, findings: [] }} />
    );
    expect(screen.getByText(/Privacy Verified/i)).toHaveTextContent('3 items & 2 terms excluded');

    rerender(
      <PrivacyBadge verification={{ verified: false, excludedItemsCount: 3, excludedTermsCount: 2, findings: [{ message: 'Leak' }] }} />
    );
    expect(screen.getByText(/Privacy Alert/i)).toHaveTextContent('1 potential leak');
  });

  it('renders accessible PulseChart marking empty months honestly as Thin/No Data', () => {
    const pulse = [
      { month: '2025-03', label: 'Mar', energyScore: -3, dataCoverage: 'partial', evidenceCount: 4, summary: 'Crunch month', evidenceIds: [] },
      { month: '2025-08', label: 'Aug', energyScore: null, dataCoverage: 'none', evidenceCount: 0, summary: 'No entries recorded.', evidenceIds: [] },
    ];
    render(
      <WorkspaceProvider>
        <PulseChart monthlyPulse={pulse} />
      </WorkspaceProvider>
    );

    const augBtn = screen.getByRole('button', { name: /Aug: no recorded data/i });
    fireEvent.click(augBtn);
    expect(screen.getAllByText(/No entries recorded\./i).length).toBeGreaterThanOrEqual(1);
    expect(screen.getByRole('table', { name: /Monthly Pulse Data Summary/i })).toBeInTheDocument();
  });
});
