import React from 'react';
import SEO from '../components/SEO';

export default function Contribute() {
  return (
    <main className="pt-24 min-h-screen bg-heritage-cream">
      <SEO
        title="Community Contributions Temporarily Paused"
        description="Community media submissions are temporarily paused while Bakenye completes its privacy, consent, storage, and moderation safeguards."
      />

      <section className="bg-heritage-brown py-20 px-4">
        <div className="max-w-4xl mx-auto text-center">
          <h1 className="text-4xl md:text-6xl font-serif font-bold text-white mb-6">
            Community Contributions
          </h1>
          <p className="text-heritage-sand text-lg">
            Protecting cultural knowledge starts with protecting the people who share it.
          </p>
        </div>
      </section>

      <section className="max-w-3xl mx-auto px-4 py-20">
        <div
          role="status"
          className="bg-white border border-heritage-brown/10 rounded-3xl p-8 md:p-12 shadow-sm"
        >
          <h2 className="text-2xl font-serif font-bold text-heritage-brown mb-4">
            Submissions are temporarily paused
          </h2>
          <p className="text-heritage-brown/75 leading-relaxed mb-4">
            The public contribution form is unavailable while the team completes
            the required privacy, consent, secure-storage, and moderation controls.
            This includes photographs, documents, and oral-history recordings.
          </p>
          <p className="text-heritage-brown/75 leading-relaxed">
            Please do not submit recordings or personal information about elders
            or other community members through older Bakenye forms or upload links.
            Official archive recordings will be handled through an authorized,
            reviewed process.
          </p>
        </div>
      </section>
    </main>
  );
}
