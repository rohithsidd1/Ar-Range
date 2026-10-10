const translatedChildren = [
  {
    selector: 'JSXText[value=/[A-Za-z\\u00c0-\\u02ff\\u0900-\\u097f\\u0c00-\\u0c7f]/]',
    message: 'Use t()/sharedTr() for visible copy; digits and punctuation are allowed.',
  },
  {
    selector: 'JSXElement[openingElement.name.name="T"] > JSXExpressionContainer > Literal[value=/[A-Za-z\\u00c0-\\u02ff\\u0900-\\u097f\\u0c00-\\u0c7f]/]',
    message: 'Translate string-literal children of <T> with t()/sharedTr().',
  },
];

module.exports = {
  root: true,
  extends: '@react-native',
  rules: {
    'react-native/no-raw-text': ['error', {skip: ['T', 'Kicker', 'Chip', 'PrimaryButton', 'Hairline', 'BellControl', 'Field', 'ScanMark', 'SearchBar', 'OutlineButton', 'EmptyWarn', 'DashedNote']}],
    'no-restricted-syntax': [
      'error',
      ...translatedChildren,
    ],
  },
  overrides: [
    {
      // DESIGN SYSTEM v2, Part B: <T> is the only way to render text.
      // Prompt 16: scoped to src/ui/**. Prompt 17: the rebuilt staff
      // shell (Login/Home/Settings/Users/UserDetail/CreateUser/
      // Notifications) is added below. src/ui/scan/**, src/ui/picker/**
      // and the remaining screens are rebuilt in Prompts 18-20.
      files: [
        'src/ui/**/*.tsx',
        'src/ui/**/*.ts',
        'src/screens/LoginScreen.tsx',
        'src/screens/HomeScreen.tsx',
        'src/screens/SettingsScreen.tsx',
        'src/screens/UsersScreen.tsx',
        'src/screens/UserDetailScreen.tsx',
        'src/screens/CreateUserScreen.tsx',
        'src/screens/NotificationsScreen.tsx',
        'src/screens/dev/GalleryScreen.tsx',
        'src/screens/PickerHomeScreen.tsx',
        'src/screens/picker/**/*.tsx',
        'src/screens/picker/**/*.ts',
        'src/ui/picker/**/*.tsx',
        'src/ui/picker/**/*.ts',
        // Step 9a — the racks group, split by component.
        'src/screens/RacksScreen.tsx',
        'src/screens/RackDetailScreen.tsx',
        'src/screens/CreateRackScreen.tsx',
        'src/screens/EditRackScreen.tsx',
        'src/screens/StockScreen.tsx',
        'src/screens/racks/**/*.tsx',
        'src/screens/racks/**/*.ts',
        // Prompt 18 — inventory screens.
        'src/screens/CatalogScreen.tsx',
        'src/screens/SkuDetailScreen.tsx',
        'src/screens/CreateSkuScreen.tsx',
        'src/screens/FindStockScreen.tsx',
        'src/screens/FindScanScreen.tsx',
        'src/screens/HistoryScreen.tsx',
        'src/screens/MovementDetailScreen.tsx',
        'src/screens/RackQrScreen.tsx',
        'src/screens/LabelsPdfScreen.tsx',
        // Step 8 — the stock flows and the Inbox, as directories: they are
        // split by component now, so naming files would miss half of them.
        'src/screens/stock/**/*.tsx',
        'src/screens/stock/**/*.ts',
        'src/screens/inbox/**/*.tsx',
        'src/screens/inbox/**/*.ts',
        'src/ui/scan/ScanChrome.tsx',
        'src/ui/scan/CatalogPicker.tsx',
        'src/ui/scan/LinesList.tsx',
        'src/ui/scan/QtyEditor.tsx',
        'src/screens/SheetsScreen.tsx',
        'src/screens/sheet/SheetDetailScreen.tsx',
        'src/screens/sheet/SheetHeader.tsx',
        'src/screens/sheet/SheetActions.tsx',
        'src/screens/sheet/SheetLines.tsx',
        'src/screens/sheet/SheetIssues.tsx',
        'src/screens/sheet/SheetTimeline.tsx',
        'src/screens/sheet/shared.tsx',
      ],
      excludedFiles: ['src/ui/T.tsx'],
      rules: {
        'no-restricted-imports': [
          'error',
          {
            paths: [
              {
                name: 'react-native',
                importNames: ['Text'],
                message:
                  'Use <T> from src/ui/T.tsx instead of raw react-native Text (DESIGN.md).',
              },
            ],
          },
        ],
      },
    },
    {
      // Visible copy uses translation keys; testID attributes are not children.
      files: ['src/screens/**/*.tsx', 'src/screens/**/*.ts', 'src/ui/**/*.tsx', 'src/ui/**/*.ts'],
      excludedFiles: ['**/__tests__/**'],
      rules: {
        'no-restricted-syntax': [
          'error',
          ...translatedChildren,
        ],
      },
    },
    {
      // DESIGN SYSTEM v2, Part B: no fontSize:/fontFamily: literals —
      // type comes from tokens via <T> (src/theme/ is the only place
      // that maps roles to sizes). T.tsx itself is exempt: mapping
      // tokens to sizes is its job. Same Prompt-17 widening as above.
      files: [
        'src/ui/**/*.tsx',
        'src/ui/**/*.ts',
        'src/screens/LoginScreen.tsx',
        'src/screens/HomeScreen.tsx',
        'src/screens/SettingsScreen.tsx',
        'src/screens/UsersScreen.tsx',
        'src/screens/UserDetailScreen.tsx',
        'src/screens/CreateUserScreen.tsx',
        'src/screens/NotificationsScreen.tsx',
        'src/screens/dev/GalleryScreen.tsx',
        'src/screens/PickerHomeScreen.tsx',
        'src/screens/picker/**/*.tsx',
        'src/screens/picker/**/*.ts',
        'src/ui/picker/**/*.tsx',
        'src/ui/picker/**/*.ts',
        // Step 9a — the racks group, split by component.
        'src/screens/RacksScreen.tsx',
        'src/screens/RackDetailScreen.tsx',
        'src/screens/CreateRackScreen.tsx',
        'src/screens/EditRackScreen.tsx',
        'src/screens/StockScreen.tsx',
        'src/screens/racks/**/*.tsx',
        'src/screens/racks/**/*.ts',
        // Prompt 18 — inventory screens.
        'src/screens/CatalogScreen.tsx',
        'src/screens/SkuDetailScreen.tsx',
        'src/screens/CreateSkuScreen.tsx',
        'src/screens/FindStockScreen.tsx',
        'src/screens/FindScanScreen.tsx',
        'src/screens/HistoryScreen.tsx',
        'src/screens/MovementDetailScreen.tsx',
        'src/screens/RackQrScreen.tsx',
        'src/screens/LabelsPdfScreen.tsx',
        // Step 8 — the stock flows and the Inbox, as directories: they are
        // split by component now, so naming files would miss half of them.
        'src/screens/stock/**/*.tsx',
        'src/screens/stock/**/*.ts',
        'src/screens/inbox/**/*.tsx',
        'src/screens/inbox/**/*.ts',
        'src/ui/scan/ScanChrome.tsx',
        'src/ui/scan/CatalogPicker.tsx',
        'src/ui/scan/LinesList.tsx',
        'src/ui/scan/QtyEditor.tsx',
        'src/screens/SheetsScreen.tsx',
        'src/screens/sheet/SheetDetailScreen.tsx',
        'src/screens/sheet/SheetHeader.tsx',
        'src/screens/sheet/SheetActions.tsx',
        'src/screens/sheet/SheetLines.tsx',
        'src/screens/sheet/SheetIssues.tsx',
        'src/screens/sheet/SheetTimeline.tsx',
        'src/screens/sheet/shared.tsx',
      ],
      excludedFiles: ['src/ui/T.tsx'],
      rules: {
        'no-restricted-syntax': [
          'error',
          ...translatedChildren,
          {
            selector: 'Property[key.name="fontSize"]',
            message: 'No fontSize: literals — use <T v="..."> roles (DESIGN.md).',
          },
          {
            selector: 'Property[key.name="fontFamily"]',
            message: 'No fontFamily: literals — use <T v="..."> roles (DESIGN.md).',
          },
        ],
      },
    },
  ],
};
