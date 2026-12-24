# Kamala Homes

An Android app for buying and selling property around Kamalanagar. Sellers list, the office approves,
buyers enquire and make offers in a chat that includes the office, and the office records the sale and commission.

It is a private service. It is not connected with the Chakma Autonomous District Council.

## Going online (one time, about 15 minutes, free)

Until this is done the app runs in **demo mode**: sample data, on one phone only.
Only the owner can do these steps because they need the owner's Google account.

1. Open https://console.firebase.google.com and choose **Create a project**. Name it `Kamala Homes`. Turn Google Analytics off.
2. On the project page choose the **Android** icon. Package name: `in.kamalahomes.app`. Choose **Register app**, then **Download google-services.json**. Skip the remaining steps on that page.
3. In the menu open **Authentication**, choose **Get started**, then **Email/Password**, switch it on and save.
4. In the menu open **Firestore Database**, choose **Create database**, location **asia-south1 (Mumbai)**, **production mode**.
5. In Firestore open the **Rules** tab, delete what is there, paste all of [`firebase/firestore.rules`](firebase/firestore.rules), and choose **Publish**.
6. Give `google-services.json` to whoever builds the app. It goes in `realestate/app/`.

Then install the new build **before sharing it with anyone**, create an account, and on the Account page
choose **Make this account the office**. The first account to do this becomes the office for good.

## For developers

- Kotlin and Jetpack Compose, in `app/`. `Backend` has two versions: `DemoBackend` (no `google-services.json`) and `FirebaseBackend`.
- `firebase/firestore.rules` is the security boundary. It hides phone numbers from buyers and stops sellers approving themselves or changing the commission.
- Photos are stored in Firestore as small JPEGs, because Firebase Storage needs a paid plan.
- There are no push notifications yet. They need a server or a paid Firebase plan.

```
./gradlew :app:testDebugUnitTest       # screens and logic
cd firebase && npm install && npm test # security rules
firebase/run-online-test.sh            # online code against local emulators
./gradlew :app:assembleRelease         # installable app
```

Release builds need `keystore.properties` and `kamala-homes.jks` in this folder. Both are kept out of git and held by the owner.
Raise `versionCode` in `app/build.gradle.kts` for every update.
