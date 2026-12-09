import { HabitForm } from './habit-form';

export default function NewHabitPage() {
  return (
    <main className="content">
      <span className="eyebrow">New habit</span>
      <h1 className="title" style={{ fontSize: 26 }}>Make it small enough that it can’t fail</h1>
      <HabitForm />
    </main>
  );
}
