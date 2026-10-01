module.exports = {
  root: true,
  extends: '@react-native',
  rules: {
    'react-native/no-raw-text': ['error', {skip: ['Kicker', 'Chip', 'PrimaryButton', 'Hairline', 'BellControl', 'Field', 'ScanMark', 'SearchBar', 'OutlineButton', 'EmptyWarn', 'DashedNote']}],
  },
};
