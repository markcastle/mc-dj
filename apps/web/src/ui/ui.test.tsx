// @vitest-environment jsdom
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { Button, Card, DataList, DataRow, PageHeader, StatusBadge } from '.';
import { statusStyles, type Status } from './status';

describe('StatusBadge', () => {
  it.each(Object.keys(statusStyles) as Status[])('shows an icon and a word for %s', (status) => {
    render(<StatusBadge status={status} />);
    const { word, icon } = statusStyles[status];
    expect(screen.getByText(word)).toBeInTheDocument();
    expect(screen.getByText(icon)).toHaveAttribute('aria-hidden', 'true');
  });

  it('gives every status a different icon and word', () => {
    const styles = Object.values(statusStyles);
    expect(new Set(styles.map((s) => s.icon)).size).toBe(styles.length);
    expect(new Set(styles.map((s) => s.word)).size).toBe(styles.length);
  });

  it('prefers a custom label', () => {
    render(<StatusBadge status="unknown" label="Not asked yet" />);
    expect(screen.getByText('Not asked yet')).toBeInTheDocument();
    expect(screen.queryByText('Not tested')).not.toBeInTheDocument();
  });
});

describe('Button', () => {
  it('does not submit forms by default and forwards clicks', async () => {
    const onClick = vi.fn();
    render(<Button onClick={onClick}>Go</Button>);
    const button = screen.getByRole('button', { name: 'Go' });
    expect(button).toHaveAttribute('type', 'button');
    await userEvent.click(button);
    expect(onClick).toHaveBeenCalledOnce();
  });

  it('does nothing while disabled', async () => {
    const onClick = vi.fn();
    render(
      <Button variant="primary" disabled onClick={onClick}>
        Go
      </Button>,
    );
    await userEvent.click(screen.getByRole('button', { name: 'Go' }));
    expect(onClick).not.toHaveBeenCalled();
  });
});

describe('Card', () => {
  it('is a region named by its title', () => {
    render(
      <Card title="Browser" description="What is running">
        content
      </Card>,
    );
    expect(screen.getByRole('region', { name: 'Browser' })).toHaveTextContent('content');
    expect(screen.getByText('What is running')).toBeInTheDocument();
  });

  it('leaves the description out when there is none', () => {
    render(<Card title="Browser">content</Card>);
    expect(screen.queryByRole('paragraph')).not.toBeInTheDocument();
  });
});

describe('DataRow', () => {
  it('pairs a term with its value and hint', () => {
    render(
      <DataList>
        <DataRow label="Name" value="Chrome" hint="The browser in use" />
        <DataRow label="Version" value="150" />
      </DataList>,
    );
    expect(screen.getAllByRole('term').map((e) => e.textContent)).toEqual(['Name', 'Version']);
    expect(screen.getAllByRole('definition').map((e) => e.textContent)).toEqual([
      'Chrome',
      'The browser in use',
      '150',
    ]);
  });
});

describe('PageHeader', () => {
  it('shows a level two heading, a summary and any actions', () => {
    render(<PageHeader title="MIDI" summary="Listen in" actions={<Button>Start</Button>} />);
    expect(screen.getByRole('heading', { level: 2, name: 'MIDI' })).toBeInTheDocument();
    expect(screen.getByText('Listen in')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Start' })).toBeInTheDocument();
  });
});
