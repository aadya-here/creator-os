import type { Lang } from "../landing/copy";

const en = {
  signin: { title: "Welcome back", sub: "Sign in to your deals.", switch: "New to Kolabo?", switchLink: "Create an account" },
  signup: { title: "Create your account", sub: "Every brand deal, one place. Free forever.", switch: "Already on Kolabo?", switchLink: "Sign in" },
  google: "Continue with Google",
  or: "or use your phone",
  phone: "Mobile number",
  sendCode: "Get code on SMS",
  waiting: "Waiting for verification…",
  phoneNote: "A secure window opens to send and check your SMS code.",
  waitingNote: "Finish in the window that opened. Closed it? Tap the button again.",
  checking: "Checking…",
  verified: "Verified!",
  notConfigured: "Phone sign-in isn't set up yet (missing NEXT_PUBLIC_PHONE_EMAIL_CLIENT_ID).",
  terms: "By continuing you agree to Kolabo's Terms and Privacy Policy.",
  errors: {
    invalid: "We couldn't confirm that number. Please try again.",
    invalid_phone: "Enter a 10-digit mobile number",
    different_number: "The number that was verified doesn't match the one you entered. Check it and try again.",
    popup_blocked: "Your browser blocked the verification window. Allow pop-ups for this site and try again.",
    used: "That verification was already used. Please verify again.",
    india_only: "Kolabo works with Indian (+91) mobile numbers for now.",
    fetch_failed: "We couldn't reach the verification service. Please try again.",
    phone_taken: "This number is already linked to another Kolabo account.",
    server_error: "Something went wrong. Please try again.",
    oauth: "Google sign-in didn't finish. Please try again.",
    not_signed_in: "Please sign in again.",
    network: "No internet? Check your connection and try again.",
  } as Record<string, string>,
  app: {
    linkTitle: "Add your mobile number",
    linkBody: "Needed before your first invoice, and lets you sign in with just your phone.",
    linkLater: "Later",
    linked: "Mobile verified",
    signout: "Sign out",
  },
};

export type AuthCopy = typeof en;

const hi: AuthCopy = {
  signin: { title: "Wapas swagat hai", sub: "Apni deals pe chalo.", switch: "Kolabo pe naye ho?", switchLink: "Account banao" },
  signup: { title: "Apna account banao", sub: "Har brand deal, ek jagah. Hamesha free.", switch: "Pehle se account hai?", switchLink: "Sign in karo" },
  google: "Google se aage badho",
  or: "ya phone number se",
  phone: "Mobile number",
  sendCode: "SMS pe code pao",
  waiting: "Verification ka intezaar…",
  phoneNote: "Ek secure window khulegi jahan SMS code aayega aur check hoga.",
  waitingNote: "Jo window khuli hai, wahan poora karo. Band ho gayi? Button phir dabao.",
  checking: "Check kar rahe hain…",
  verified: "Ho gaya!",
  notConfigured: "Phone sign-in abhi set up nahi hai (NEXT_PUBLIC_PHONE_EMAIL_CLIENT_ID missing).",
  terms: "Aage badh kar aap Kolabo ki Terms aur Privacy Policy maante ho.",
  errors: {
    invalid: "Number confirm nahi ho paya. Phir se try karo.",
    invalid_phone: "10 digit ka mobile number daalo",
    different_number: "Jo number verify hua, woh aapke daale number se alag hai. Check karke phir try karo.",
    popup_blocked: "Browser ne verification window rok di. Is site ke liye pop-ups allow karo aur phir try karo.",
    used: "Yeh verification pehle use ho chuka hai. Phir se verify karo.",
    india_only: "Abhi Kolabo sirf Indian (+91) mobile numbers ke saath chalta hai.",
    fetch_failed: "Verification service tak nahi pahunch paaye. Phir se try karo.",
    phone_taken: "Yeh number kisi aur Kolabo account se juda hai.",
    server_error: "Kuch gadbad ho gayi. Phir se try karo.",
    oauth: "Google sign-in poora nahi hua. Phir se try karo.",
    not_signed_in: "Phir se sign in karo.",
    network: "Internet nahi hai? Connection check karke phir try karo.",
  },
  app: {
    linkTitle: "Apna mobile number jodo",
    linkBody: "Pehle invoice se pehle zaroori hai, aur phir sirf phone se sign in kar paoge.",
    linkLater: "Baad mein",
    linked: "Mobile verified",
    signout: "Sign out",
  },
};

export const authCopy: Record<Lang, AuthCopy> = { en, hi };
