module.exports = {
  root: true,
  extends: '@react-native',
  rules: {
    'react-native/no-raw-text': ['error', {skip: ['Kicker', 'Chip', 'PrimaryButton', 'Hairline', 'BellControl', 'ReloadControl', 'Field', 'ScanMark', 'SearchBar', 'PrimaryButton', 'OutlineButton', 'Kicker', 'Hairline', 'Chip', 'EmptyWarn', 'DashedNote']}],
  },
};
