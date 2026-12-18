import { followUpInfo } from '../utils/dates';

// Reminder strip: how many follow-ups are overdue, and what's due this week.
export default function FollowUpPanel({ followUps, onOpen }) {
  if (!followUps) return null;
  const { overdue, upcoming } = followUps;
  if (overdue === 0 && upcoming.length === 0) return null;

  return (
    <section className="followups" aria-label="Follow-up reminders">
      <strong>Follow-ups</strong>
      {overdue > 0 && (
        <span className="chip chip-overdue">{overdue} overdue</span>
      )}
      {upcoming.map((a) => (
        <button key={a.id} className="chip chip-soon" onClick={() => onOpen(a)} title="Open application">
          {a.company}: {followUpInfo(a.followUpDate)?.label.replace('Follow up ', '')}
        </button>
      ))}
    </section>
  );
}
