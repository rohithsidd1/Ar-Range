// Sign-in, update-needed and crash screens, including the three screens
// that render before the store exists (via sharedTr).

import type {Lang} from '../../store/persist';

type Dict = Record<string, string>;

const en: Dict = {
  loginTitle: 'Sign in',
  loginEmail: 'Email',
  loginPassword: 'Password',
  loginShowPassword: 'Show password',
  loginHidePassword: 'Hide password',
  loginSigningIn: 'Signing in',
  loginFooter: 'No account? Ask your manager.',
  loginWrongPassword: 'Wrong password',
  loginSessionEnded: 'Session ended',
  loginSessionAgain: 'Sign in again',
  loginAccountOff: 'Account off',
  loginAccountManager: 'Ask your manager',
  loginNoInternet: 'No internet',
  loginTryAgain: 'Try again',
  updateNeededTitle: 'Update needed',
  reloadWord: 'Reload',
  crashTitle: 'Something broke',
  crashBody: 'Your work is saved',
  crashCopy: 'Copy details',
  crashCopied: 'Copied',
  homeWord: 'Home',
};

const te: Dict = {
  loginTitle: 'సైన్ ఇన్',
  loginEmail: 'ఇమెయిల్',
  loginPassword: 'పాస్‌వర్డ్',
  loginShowPassword: 'పాస్‌వర్డ్ చూపించు',
  loginHidePassword: 'పాస్‌వర్డ్ దాచండి',
  loginSigningIn: 'సైన్ ఇన్ అవుతోంది',
  loginFooter: 'ఖాతా లేదా? మేనేజర్‌ను అడగండి.',
  loginWrongPassword: 'తప్పు పాస్‌వర్డ్',
  loginSessionEnded: 'సెషన్ ముగిసింది',
  loginSessionAgain: 'మళ్లీ సైన్ ఇన్ చేయండి',
  loginAccountOff: 'ఖాతా ఆఫ్‌లో ఉంది',
  loginAccountManager: 'మేనేజర్‌ను అడగండి',
  loginNoInternet: 'ఇంటర్నెట్ లేదు',
  loginTryAgain: 'మళ్లీ ప్రయత్నించండి',
  updateNeededTitle: 'అప్‌డేట్ అవసరం',
  reloadWord: 'మళ్లీ లోడ్ చేయండి',
  crashTitle: 'ఏదో పెరపెట్టింది',
  crashBody: 'మీ పని సేవ్ అయ్యింది',
  crashCopy: 'వివరాలు కాపీ చేయండి',
  crashCopied: 'కాపీ అయ్యింది',
  homeWord: 'హోమ్',
};

const hi: Dict = {
  loginTitle: 'साइन इन',
  loginEmail: 'ईमेल',
  loginPassword: 'पासवर्ड',
  loginShowPassword: 'पासवर्ड दिखाएं',
  loginHidePassword: 'पासवर्ड छिपाएं',
  loginSigningIn: 'साइन इन हो रहा है',
  loginFooter: 'खाता नहीं है? अपने मैनेजर से पूछें।',
  loginWrongPassword: 'गलत पासवर्ड',
  loginSessionEnded: 'सत्र समाप्त',
  loginSessionAgain: 'फिर से साइन इन करें',
  loginAccountOff: 'खाता बंद है',
  loginAccountManager: 'अपने मैनेजर से पूछें',
  loginNoInternet: 'इंटरनेट नहीं',
  loginTryAgain: 'फिर कोशिश करें',
  updateNeededTitle: 'अपडेट ज़रूरी है',
  reloadWord: 'फिर से लोड करें',
  crashTitle: 'कुछ गड़बड़ हो गई',
  crashBody: 'आपका काम सेव है',
  crashCopy: 'विवरण कॉपी करें',
  crashCopied: 'कॉपी हो गया',
  homeWord: 'होम',
};

export const auth: Record<Lang, Dict> = {en, te, hi};
