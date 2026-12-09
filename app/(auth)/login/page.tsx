import { LoginForm } from './login-form';

export default function LoginPage() {
  return (
    <main className="screen">
      <div className="content" style={{ justifyContent: 'center' }}>
        <h1 className="title">Small enough that it can’t fail.</h1>
        <p style={{ margin: 0, color: 'var(--ink-2)' }}>Sign in with your email. We’ll send you a link.</p>
        <LoginForm />
      </div>
    </main>
  );
}
