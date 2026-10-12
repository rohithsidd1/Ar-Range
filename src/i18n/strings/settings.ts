// Staff Settings screen. Generic words (theme, language, cancel, save,
// sign out, back) come from shared.*.

import type {Lang} from '../../store/persist';

type Dict = Record<string, string>;

const en: Dict = {
  settingsTitle: 'SETTINGS',
  settingsScanning: 'Scanning',
  settingsCamera: 'Camera',
  settingsOn: 'ON',
  settingsOff: 'OFF',
  settingsDisplay: 'Display',
  settingsThemeSystem: 'System',
  settingsGodown: 'Godown',
  settingsPeople: 'People',
  settingsGodownName: 'Godown name',
  settingsGodownSaved: 'Godown name saved.',
  settingsRename: 'Rename',
  settingsSignOutTitle: 'Sign out?',
  settingsSignOutBody: 'You will need your email and password to sign back in.',
  settingsMore: 'More',
  settingsGallery: 'Design gallery',
  settingsNotifications: 'Notifications',
};

const te: Dict = {
  settingsTitle: 'సెట్టింగ్స్',
  settingsScanning: 'స్కానింగ్',
  settingsCamera: 'కెమెరా',
  settingsOn: 'ఆన్',
  settingsOff: 'ఆఫ్',
  settingsDisplay: 'డిస్‌ప్లే',
  settingsThemeSystem: 'సిస్టమ్',
  settingsGodown: 'గోడౌన్',
  settingsPeople: 'వ్యక్తులు',
  settingsGodownName: 'గోడౌన్ పేరు',
  settingsGodownSaved: 'గోడౌన్ పేరు సేవ్ అయ్యింది.',
  settingsRename: 'పేరు మార్చండి',
  settingsSignOutTitle: 'బయటకు వెళ్లాలా?',
  settingsSignOutBody: 'మళ్లీ సైన్ ఇన్‌కు ఇమెయిల్, పాస్‌వర్డ్ కావాలి.',
  settingsMore: 'మరిన్ని',
  settingsGallery: 'డిజైన్ గ్యాలరీ',
  settingsNotifications: 'నోటీసులు',
};

const hi: Dict = {
  settingsTitle: 'सेटिंग्स',
  settingsScanning: 'स्कैनिंग',
  settingsCamera: 'कैमरा',
  settingsOn: 'चालू',
  settingsOff: 'बंद',
  settingsDisplay: 'डिस्प्ले',
  settingsThemeSystem: 'सिस्टम',
  settingsGodown: 'गोदाम',
  settingsPeople: 'लोग',
  settingsGodownName: 'गोदाम का नाम',
  settingsGodownSaved: 'गोदाम का नाम सेव हुआ।',
  settingsRename: 'नाम बदलें',
  settingsSignOutTitle: 'बाहर जाएँ?',
  settingsSignOutBody: 'वापस साइन इन के लिए ईमेल और पासवर्ड चाहिए।',
  settingsMore: 'और',
  settingsGallery: 'डिज़ाइन गैलरी',
  settingsNotifications: 'सूचनाएँ',
};

export const settings: Record<Lang, Dict> = {en, te, hi};
