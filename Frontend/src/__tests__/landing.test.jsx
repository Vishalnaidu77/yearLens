import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import App from '../App.jsx';

describe('Public landing page', () => {
  it('renders the overview and links to its sections', () => {
    render(<MemoryRouter initialEntries={['/']}><App /></MemoryRouter>);
    expect(screen.getByRole('heading', { name: 'Make sense of your year.' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Explore the workflow' })).toHaveAttribute('href', '#workflow');
    expect(screen.getByRole('heading', { name: 'From evidence to reflection' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'A reflection you can use' })).toBeInTheDocument();
  });
});
