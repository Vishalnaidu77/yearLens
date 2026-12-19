import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, useLocation, useNavigate } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { StageNav } from '../components/StageNav.jsx';
import { WorkspaceProvider, useWorkspace } from '../context/WorkspaceContext.jsx';

function NavigationProbe() {
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const { setStage } = useWorkspace();

  return (
    <>
      <output aria-label="Current path">{pathname}</output>
      <button onClick={() => navigate(-1)}>Go back</button>
      <button onClick={() => setStage('story')}>Open story</button>
    </>
  );
}

describe('Workflow navigation', () => {
  afterEach(() => vi.restoreAllMocks());

  it('opens a direct link and supports navigation and history', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue({
      ok: true,
      json: async () => ({
        id: 'test',
        stats: { evidenceCount: 0 },
        chatHistory: [],
        revisions: [],
      }),
    });

    render(
      <MemoryRouter initialEntries={['/insights']}>
        <WorkspaceProvider>
          <StageNav />
          <NavigationProbe />
        </WorkspaceProvider>
      </MemoryRouter>
    );

    expect(screen.getByRole('link', { name: 'Insights' })).toHaveAttribute('aria-current', 'step');
    fireEvent.click(screen.getByRole('link', { name: 'Ask & Challenge' }));
    expect(screen.getByLabelText('Current path')).toHaveTextContent('/chat');
    fireEvent.click(screen.getByRole('button', { name: 'Go back' }));
    expect(screen.getByLabelText('Current path')).toHaveTextContent('/insights');
    fireEvent.click(screen.getByRole('button', { name: 'Open story' }));
    expect(screen.getByLabelText('Current path')).toHaveTextContent('/story');
    await waitFor(() => expect(screen.getByRole('link', { name: 'Shareable Story' })).toHaveAttribute('aria-current', 'step'));
  });
});
