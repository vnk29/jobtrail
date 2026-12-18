import { createEvent, fireEvent, render, screen, within } from '@testing-library/react';
import BoardView from './BoardView';
import StatsBar from './StatsBar';

const apps = [
  { id: 'a1', company: 'Acme', role: 'Dev', status: 'applied' },
  { id: 'a2', company: 'Globex', role: 'QA', status: 'applied' },
  { id: 'a3', company: 'Initech', role: 'PM', status: 'offer' },
];

// jsdom has no DataTransfer, so a minimal stand-in is shared between events.
function makeDataTransfer() {
  const store = {};
  return { setData: (k, v) => { store[k] = v; }, getData: (k) => store[k] ?? '', effectAllowed: '', dropEffect: '' };
}

function drag(card, column) {
  const dataTransfer = makeDataTransfer();
  for (const [el, type] of [[card, 'dragStart'], [column, 'dragOver'], [column, 'drop']]) {
    const event = createEvent[type](el);
    Object.defineProperty(event, 'dataTransfer', { value: dataTransfer });
    fireEvent(el, event);
  }
}

const renderBoard = () => {
  const handlers = { onEdit: vi.fn(), onDelete: vi.fn(), onStatusChange: vi.fn() };
  render(<BoardView items={apps} {...handlers} />);
  return handlers;
};

describe('BoardView', () => {
  it('puts every application in its status column with counts', () => {
    renderBoard();
    const applied = screen.getByTestId('column-applied');
    expect(within(applied).getAllByRole('article')).toHaveLength(2);
    expect(within(applied).getByText('2')).toBeInTheDocument();
    expect(within(screen.getByTestId('column-offer')).getByText('Initech', { exact: false })).toBeInTheDocument();
    expect(within(screen.getByTestId('column-wishlist')).getByText('Drop here')).toBeInTheDocument();
  });

  it('changes status when a card is dropped on another column', () => {
    const { onStatusChange } = renderBoard();
    drag(screen.getByRole('article', { name: 'Dev at Acme' }), screen.getByTestId('column-interviewing'));
    expect(onStatusChange).toHaveBeenCalledWith(apps[0], 'interviewing');
  });

  it('does nothing when a card is dropped on its own column', () => {
    const { onStatusChange } = renderBoard();
    drag(screen.getByRole('article', { name: 'Dev at Acme' }), screen.getByTestId('column-applied'));
    expect(onStatusChange).not.toHaveBeenCalled();
  });

  it('supports changing status from the keyboard with the dropdown', () => {
    const { onStatusChange } = renderBoard();
    fireEvent.change(screen.getByLabelText('Status for Globex'), { target: { value: 'rejected' } });
    expect(onStatusChange).toHaveBeenCalledWith(apps[1], 'rejected');
  });

  it('wires edit and delete buttons', () => {
    const { onEdit, onDelete } = renderBoard();
    fireEvent.click(screen.getByRole('button', { name: 'Edit Initech' }));
    fireEvent.click(screen.getByRole('button', { name: 'Delete Initech' }));
    expect(onEdit).toHaveBeenCalledWith(apps[2]);
    expect(onDelete).toHaveBeenCalledWith(apps[2]);
  });
});

describe('StatsBar', () => {
  const stats = { total: 3, byStatus: { wishlist: 0, applied: 2, interviewing: 0, offer: 1, rejected: 0 }, responseRate: 33 };

  it('shows counts and response rate, and toggles the status filter', () => {
    const onSelect = vi.fn();
    const { rerender } = render(<StatsBar stats={stats} active="" onSelect={onSelect} />);
    expect(screen.getByRole('button', { name: /2\s*Applied/ })).toBeInTheDocument();
    expect(screen.getByText('33%')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /Applied/ }));
    expect(onSelect).toHaveBeenLastCalledWith('applied');

    // Clicking the active filter again clears it
    rerender(<StatsBar stats={stats} active="applied" onSelect={onSelect} />);
    expect(screen.getByRole('button', { name: /Applied/ })).toHaveAttribute('aria-pressed', 'true');
    fireEvent.click(screen.getByRole('button', { name: /Applied/ }));
    expect(onSelect).toHaveBeenLastCalledWith('');
  });

  it('renders zeros before stats have loaded', () => {
    render(<StatsBar stats={null} active="" onSelect={() => {}} />);
    expect(screen.getByRole('button', { name: /0\s*All/ })).toBeInTheDocument();
  });
});
