// Only registration and a deliberate resend can request mail. Signing in
// before following the first link must not trigger a second Firebase send.
export async function pendingVerification(user, mode, send, storage = localStorage) {
  const key = 'digitalwave.verifyAfter.' + user.uid;
  const now = Date.now();
  let retryAt = Number(storage.getItem(key)) || 0;
  let message = 'Verify your email before signing in. Check your inbox and spam folder for the link.';
  if (mode === 'register' || (mode === 'resend' && now >= retryAt)) {
    try {
      await send(user);
      message = 'Verification email sent. Open the link in your inbox or spam folder, then sign in.';
      retryAt = Date.now() + 60000;
    } catch (error) {
      if (error.code === 'auth/too-many-requests') {
        message = 'Verification emails are temporarily limited. Check your inbox and spam folder for an earlier link, or request a new one later.';
        retryAt = Date.now() + 120000;
      } else {
        message = 'Your account exists, but we couldn’t send the verification email. Check your connection and request another link.';
        retryAt = Date.now() + 15000;
      }
    }
    storage.setItem(key, String(retryAt));
  }
  return { verificationPending: true, message, retryAt };
}
