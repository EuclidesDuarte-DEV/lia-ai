# LIA AI Mobile — native prototype
Same LIA Worker and account, no Educa+ resources. This is an early native source prototype, not a released app.
- Android: MediaProjection requires consent, foreground notification and explicit capture via notification. Open LIA to review the frame and submit a question. Protected surfaces remain protected. No background upload or remote click control.
- iOS: ReplayKit broadcast extension, system broadcast picker, App Group. Schedule one local capture in 8 seconds, switch apps, return and review it. Stop broadcast in Control Center. No continuous server streaming, no background conversation yet.
- Native wrappers load only https://lia-ai.educamaisdigital.workers.dev/conversar and hand one user-selected JPEG to the existing web UI; existing account and quota apply. Frames are never sent automatically.
- Build Android using Gradle 8.9 + JDK 17 + Android SDK 35. iOS requires macOS, Xcode and XcodeGen; configure bundle IDs, signing and matching App Group entitlement for both targets. The placeholder group group.dev.liaai.mobile must be registered to your team.
- Real device validation required; no app store publishing or paid developer membership has been authorized.
