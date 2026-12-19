# Bakenye Android MVP

This is a new Flutter application, kept separate from the existing React web app.

## Current scope

- Native Android app shell and bottom navigation.
- Home, Learn, Heritage and Profile sections.
- Optional Supabase initialization through compile-time defines.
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

The first CI APK is a debug/test artifact. It is not a signed Play Store release and must be installed and tested on a real Android device before being called ready.
