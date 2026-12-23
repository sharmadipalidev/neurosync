import Link from "next/link";

export default function PrivacyPage() {
  return (
    <main className="min-h-screen bg-bg-base text-text-primary">
      <article className="mx-auto max-w-3xl space-y-6 px-6 py-12">
        <Link href="/" className="text-sm text-text-secondary underline">NeuroSync home</Link>
        <h1 className="text-3xl font-semibold">Privacy and Google data</h1>
        <p>NeuroSync uses Google sign-in to identify your account. Gmail and Calendar connections require additional authorization and let you manage your own workspace.</p>
        <h2 className="text-xl font-semibold">Data and access</h2>
        <p>Your connection credentials are encrypted in our database. Gmail records, conversations, and tasks are associated with your user account. Administrators can see account profiles, connection indicators, and application request counts. They do not receive Gmail messages, Calendar events, AI conversations, tasks, or OAuth credential values through the admin dashboard.</p>
        <h2 className="text-xl font-semibold">AI assistant</h2>
        <p>If you enable AI processing, NeuroSync sends your prompts and relevant information from your connected Google services to OpenAI to fulfill your requests. You can revoke this consent in the assistant at any time. Your conversations are stored in your workspace and can be deleted there.</p>
        <h2 className="text-xl font-semibold">Manage connections</h2>
        <p>You can disconnect your integrations from your workspace and revoke NeuroSync’s Google permissions in your Google Account settings. Disconnecting removes stored integration credentials and cached records associated with that connection. Tasks and assistant conversations remain in your account until you delete them. Administrative audit records contain account identifiers, access decisions and timestamps.</p>
        <h2 className="text-xl font-semibold">Google Limited Use</h2>
        <p>NeuroSync’s use of information received from Google APIs follows the <a className="underline" href="https://developers.google.com/terms/api-services-user-data-policy">Google API Services User Data Policy</a>, including its Limited Use requirements.</p>
      </article>
    </main>
  );
}
