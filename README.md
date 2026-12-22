# DigitalWave for Windows

DigitalWave (DW) is a Windows x64 client for project boards, chat, meetings, notes and files. It uses the same team accounts as the web client.

## Get DigitalWave

[Download the latest Windows installer](https://github.com/RafaelAlvizo/DigitalWaveDesktop/releases/latest/download/DigitalWave-Setup-x64.exe) · [Release notes](https://github.com/RafaelAlvizo/DigitalWaveDesktop/releases/latest)

The main window checks for updates at startup, on focus and once a minute while open. Choose **Install update** to download the installer, verify it and restart DigitalWave. Choose **Later** to keep working. Find the installed version’s notes under **Inbox → Updates**.

## Start using DigitalWave

1. Select **Create account**, use your email and follow the verification link. If it hasn’t arrived, check your spam folder or use **Resend verification email** on the sign-in screen. Select **Keep me signed in** on a private device.
2. Use **Project boards → +** to create a board. The default ticket prefix is DW.
3. Open **Administration → Members → Invite member**. The invitation grants access after the recipient signs in with that verified email. Share your app address separately. DigitalWave does not send an invitation email.
4. Members see all current and future team boards as viewers. Private backlog and ideas are for administrators. Use **Board settings → Members** to assign editor or board administrator roles. Admin invitations grant workspace administration.
5. Switch spaces from the team selector in the top bar. Use **Settings → Sign out** on a shared device.

## Build

Use Node.js 22 or 24, Windows x64 with .NET Framework and PowerShell. Copy .env.example to .env.local and fill in the DigitalWave Firebase web configuration. Run npm ci, npm test and npm run installer. The installer is written under release. Normal builds prepare pinned speech files and verify checksums.

The four shared client modules under functions/core belong to the client. The private backend, its credentials and Firebase deployment configuration are maintained separately. The backend is required for account provisioning and all privileged writes.
