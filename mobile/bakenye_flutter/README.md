# Bakenye Android MVP

This is a new Flutter application, kept separate from the existing React web app.

## Current scope

- Native Android app shell and bottom navigation.
- Home, Learn, Heritage and Profile sections.
- Optional Supabase initialization through compile-time public credentials.
- Email/password sign-up, sign-in and sign-out when Supabase is configured.
- Mobile adapter for the existing Bakenye learning tables and server-side `submit_learning_attempt` RPC.
- Device-local progress storage foundation; the current preview lesson does not write completion records.
- No fabricated Lukenye vocabulary, translations or recordings.

## Build locally

Install Flutter stable, then run:

```sh
cd mobile/bakenye_flutter
flutter create --platforms=android --org org.bakenye --project-name bakenye --no-pub .
flutter pub get
flutter analyze
flutter test
flutter build apk --debug
```

To enable the Supabase client in a build, pass the public project URL and anon/publishable key:

```sh
flutter build apk --debug \
  --dart-define=SUPABASE_URL=https://YOUR_PROJECT.supabase.co \
  --dart-define=SUPABASE_ANON_KEY=YOUR_PUBLIC_ANON_OR_PUBLISHABLE_KEY
```

Never put a Supabase service-role key in the mobile app.

The mobile repository adapter follows the existing learning-engine contract (`learning_courses`, `learning_lessons`, `learning_progress`, and `submit_learning_attempt`). The mobile app does not create or alter database tables. Cloud progress requires the learning-engine migrations to be deployed to the configured Bakenye project and tested with real learner accounts. The mobile app never reads answer keys or scores exercises locally.

The first CI APK is a debug/test artifact. It is not a signed Play Store release and must be installed and tested on a real Android device before being called ready.
